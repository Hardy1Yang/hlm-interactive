# Pre-fit every combination offered by the lab's model builder on the HS&B data (REML, lme4).
# Switches: level-1 predictor X (none / group-mean centred / grand-mean centred SES),
# level-2 predictors of the intercept (none / MEANSES / MEANSES + SECTOR),
# random slope u1j (no / yes), level-2 predictors of the slope (none / MEANSES + SECTOR).
source("R/00_common.R")
d <- hsb_data()

rb_name <- function(x, w0, u1, w1) {
  if (x == "none") return(if (w0 == "none") "One-way ANOVA with random effects" else "Means-as-outcomes regression")
  if (x == "grand" && w0 == "none" && u1 == 0 && w1 == "none") return("One-way ANCOVA with random effects")
  if (x == "group" && w0 == "none" && u1 == 1 && w1 == "none") return("Random-coefficient regression")
  if (x == "group" && w0 != "none" && u1 == 1 && w1 != "none") return("Intercepts- and slopes-as-outcomes")
  if (x == "group" && w0 != "none" && u1 == 0 && w1 != "none") return("Nonrandomly varying slopes")
  ""
}

grid <- rbind(
  expand.grid(x = "none", w0 = c("none", "meanses", "both"), u1 = 0, w1 = "none", stringsAsFactors = FALSE),
  expand.grid(x = c("group", "grand"), w0 = c("none", "meanses", "both"), u1 = c(0, 1), w1 = c("none", "both"),
              stringsAsFactors = FALSE))

ids <- sort(unique(d$school))
meta <- do.call(rbind, lapply(split(d, d$school)[ids], function(s) data.frame(
  id = s$school[1], n = nrow(s), sector = s$sector[1], meanses = s$meanses[1],
  xbar = mean(s$SES), xmin = min(s$SES), xmax = max(s$SES))))
stopifnot(identical(meta$id, ids))

w_terms <- function(w) switch(w, none = character(0), meanses = "meanses", both = c("meanses", "sector"))

fit_one <- function(x, w0, u1, w1) {
  xv <- switch(x, none = NULL, group = "cses", grand = "gses")
  rhs <- c(w_terms(w0), xv, if (!is.null(xv) && length(w_terms(w1))) paste0(w_terms(w1), ":", xv))
  re <- if (u1 == 1) paste0("(", xv, " | school)") else "(1 | school)"
  f <- as.formula(paste("y ~", paste(c(if (length(rhs)) rhs else "1", re), collapse = " + ")))
  fit <- suppressMessages(suppressWarnings(lmer(f, d, REML = TRUE)))
  fx <- fixed_table(fit)
  fx$term <- gsub("cses|gses", "X", fx$term)
  # School-specific coefficients (fixed + BLUP), in the order of `ids`, for the animated school lines.
  cf <- coef(fit)$school[ids, , drop = FALSE]
  b0 <- cf[, "(Intercept)"] + (if ("meanses" %in% names(cf)) cf[, "meanses"] * meta$meanses else 0) +
    (if ("sector" %in% names(cf)) cf[, "sector"] * meta$sector else 0)
  b1 <- if (is.null(xv)) rep(0, length(ids)) else cf[, xv] +
    (if (paste0("meanses:", xv) %in% names(cf)) cf[, paste0("meanses:", xv)] * meta$meanses else 0) +
    (if (paste0("sector:", xv) %in% names(cf)) cf[, paste0("sector:", xv)] * meta$sector else 0)
  list(key = paste(x, w0, u1, w1, sep = "|"), name = rb_name(x, w0, u1, w1),
       lme4 = paste0("lmer(", gsub("y ~", "MATHACH ~", deparse(f, width.cutoff = 200L)), ", data = hsb)"),
       fixed = fx, varcomp = as.list(var_components(fit)),
       center = x, b0 = round(unname(b0), 4), b1 = round(unname(b1), 4),
       singular = isSingular(fit), loglik_reml = as.numeric(logLik(fit)),
       deviance_ml = as.numeric(-2 * logLik(refitML(fit))), npar = attr(logLik(fit), "df"))
}

res <- lapply(seq_len(nrow(grid)), function(i) do.call(fit_one, as.list(grid[i, ])))
names(res) <- vapply(res, `[[`, "", "key")
write_js(list(models = res, schools = list(id = meta$id, n = meta$n, sector = meta$sector, meanses = meta$meanses,
                                           xbar = round(meta$xbar, 3), xmin = round(meta$xmin, 3), xmax = round(meta$xmax, 3)),
              grand_mean_ses = mean(d$SES)),
         file.path(LAB_DIR, "builder-models.js"), "HLM_MODELS")
write(toJSON(res, auto_unbox = TRUE, digits = 6, pretty = TRUE), file.path(DATA_DIR, "builder_models.json"))
cat(length(res), "models\n")
for (r in res) cat(sprintf("%-26s %-36s tau00=%6.2f sigma2=%6.2f %s\n", r$key, r$name, r$varcomp$tau00, r$varcomp$sigma2,
                           if (r$singular) "[singular]" else ""))
