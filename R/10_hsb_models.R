# Fit the four HS&B models of the lecture (Raudenbush & Bryk 2002, Ch. 4 sequence) with lme4 (REML),
# compute the Raudenbush-Bryk chi-square statistics, boundary likelihood-ratio tests, proportions of
# variance explained and empirical Bayes estimates. Writes lab/hsb-data.js (students, school OLS and EB
# estimates for the interactive page) and summary tables in data/.
source("R/00_common.R")
set.seed(20261209)
d <- hsb_data()
J <- length(unique(d$school))

# ---- descriptives (student level for Y and SES; school level for SECTOR and MEANSES) ----
sch <- unique(d[, c("school", "sector", "meanses")])
desc <- data.frame(
  variable = c("MATHACH", "SES", "SECTOR", "MEANSES"),
  level = c(1, 1, 2, 2),
  mean = c(mean(d$y), mean(d$SES), mean(sch$sector), mean(sch$meanses)),
  sd = c(sd(d$y), sd(d$SES), sd(sch$sector), sd(sch$meanses)))
nj <- as.vector(table(d$school))

# ---- the four models ----
m0 <- lm(y ~ 1, d)
m1 <- lmer(y ~ 1 + (1 | school), d, REML = TRUE)
m2 <- lmer(y ~ meanses + (1 | school), d, REML = TRUE)
m3 <- lmer(y ~ cses + (cses | school), d, REML = TRUE)
m3a <- lmer(y ~ cses + (1 | school), d, REML = TRUE)   # same fixed part, no random slope (for the LRT)
m4 <- lmer(y ~ meanses + sector + cses + meanses:cses + sector:cses + (cses | school), d, REML = TRUE)
m4a <- lmer(y ~ meanses + sector + cses + meanses:cses + sector:cses + (1 | school), d, REML = TRUE)

# ---- Raudenbush-Bryk chi-square tests built from school-by-school OLS estimates ----
ols <- do.call(rbind, lapply(split(d, d$school), function(s) {
  b1 <- sum(s$cses * s$y) / sum(s$cses^2)
  data.frame(school = s$school[1], n = nrow(s), ybar = mean(s$y), b0 = mean(s$y), b1 = b1,
             sxx = sum(s$cses^2), sector = s$sector[1], meanses = s$meanses[1])
}))
rb_chisq <- function(est, pred, v) sum((est - pred)^2 / v)
s2 <- function(fit) sigma(fit)^2
g <- function(fit, nm) unname(fixef(fit)[nm])
H <- list(
  m1_tau00 = rb_chisq(ols$b0, g(m1, "(Intercept)"), s2(m1) / ols$n),
  m2_tau00 = rb_chisq(ols$b0, g(m2, "(Intercept)") + g(m2, "meanses") * ols$meanses, s2(m2) / ols$n),
  m3_tau00 = rb_chisq(ols$b0, g(m3, "(Intercept)"), s2(m3) / ols$n),
  m3_tau11 = rb_chisq(ols$b1, g(m3, "cses"), s2(m3) / ols$sxx),
  m4_tau00 = rb_chisq(ols$b0, g(m4, "(Intercept)") + g(m4, "meanses") * ols$meanses + g(m4, "sector") * ols$sector, s2(m4) / ols$n),
  m4_tau11 = rb_chisq(ols$b1, g(m4, "cses") + g(m4, "meanses:cses") * ols$meanses + g(m4, "sector:cses") * ols$sector, s2(m4) / ols$sxx))
H_df <- c(m1_tau00 = J - 1, m2_tau00 = J - 2, m3_tau00 = J - 1, m3_tau11 = J - 1, m4_tau00 = J - 3, m4_tau11 = J - 3)
H_p <- mapply(function(h, df) pchisq(h, df, lower.tail = FALSE), unlist(H), H_df)

# ---- likelihood-ratio tests on the boundary (REML, same fixed part) ----
lr <- function(big, small) as.numeric(2 * (logLik(big, REML = TRUE) - logLik(small, REML = TRUE)))
lrt <- list(
  m1_tau00 = { s <- lr(m1, m0); c(stat = s, p_naive = pchisq(s, 1, lower.tail = FALSE), p_mix = 0.5 * pchisq(s, 1, lower.tail = FALSE)) },
  m3_slope = { s <- lr(m3, m3a); c(stat = s, p_naive = pchisq(s, 2, lower.tail = FALSE),
                                   p_mix = 0.5 * pchisq(s, 1, lower.tail = FALSE) + 0.5 * pchisq(s, 2, lower.tail = FALSE)) },
  m4_slope = { s <- lr(m4, m4a); c(stat = s, p_naive = pchisq(s, 2, lower.tail = FALSE),
                                   p_mix = 0.5 * pchisq(s, 1, lower.tail = FALSE) + 0.5 * pchisq(s, 2, lower.tail = FALSE)) })

# ---- variance components, CIs and proportions of variance explained ----
fits <- list(m1 = m1, m2 = m2, m3 = m3, m4 = m4)
vc <- lapply(fits, var_components)
vci <- lapply(fits, varcomp_ci)
fx <- lapply(fits, fixed_table)
icc <- function(v) unname(v["tau00"] / (v["tau00"] + v["sigma2"]))
pve <- c(
  level2_means_m2 = unname((vc$m1["tau00"] - vc$m2["tau00"]) / vc$m1["tau00"]),
  level1_m3 = unname((vc$m1["sigma2"] - vc$m3["sigma2"]) / vc$m1["sigma2"]),
  intercepts_m4 = unname((vc$m3["tau00"] - vc$m4["tau00"]) / vc$m3["tau00"]),
  slopes_m4 = unname((vc$m3["tau11"] - vc$m4["tau11"]) / vc$m3["tau11"]))
cor01_m3 <- unname(vc$m3["tau01"] / sqrt(vc$m3["tau00"] * vc$m3["tau11"]))

# ---- estimation: GLS view of Model 1 and ML versus REML ----
# Given (tau00, sigma2), the GLS estimate of gamma00 is the precision-weighted mean of the school means,
# with weights 1 / Delta_j, Delta_j = tau00 + sigma2 / n_j; lme4's REML estimate is exactly this at the REML variances.
delta <- unname(vc$m1["tau00"] + vc$m1["sigma2"] / ols$n)
g00_gls <- sum(ols$ybar / delta) / sum(1 / delta)
se_gls <- sqrt(1 / sum(1 / delta))
stopifnot(abs(g00_gls - fixef(m1)[[1]]) < 1e-4, abs(se_gls - fx$m1$se[1]) < 1e-4)
vc_ml1 <- var_components(refitML(m1))

# ---- empirical Bayes (BLUP-based) school coefficients versus OLS ----
eb3 <- coef(m3)$school
eb1 <- coef(m1)$school
lambda1 <- vc$m1["tau00"] / (vc$m1["tau00"] + vc$m1["sigma2"] / ols$n)
schools <- data.frame(ols, eb_b0 = eb3[ols$school, "(Intercept)"], eb_b1 = eb3[ols$school, "cses"],
                      eb_m1 = eb1[ols$school, "(Intercept)"], lambda_m1 = unname(lambda1))
# Check the closed form for the random-intercept model: EB = lambda * ybar + (1 - lambda) * gamma00.
stopifnot(max(abs(schools$eb_m1 - (schools$lambda_m1 * schools$ybar + (1 - schools$lambda_m1) * fixef(m1)[1]))) < 1e-6)

# ---- predicted SES slopes from model 4, by sector and school mean SES, with 95% CIs ----
V4 <- as.matrix(vcov(m4))
grid <- expand.grid(cses = seq(-1.5, 1.5, by = 0.1), sector = c(0, 1), meanses = c(-0.41, 0, 0.41))
Xg <- cbind(1, grid$meanses, grid$sector, grid$cses, grid$meanses * grid$cses, grid$sector * grid$cses)
colnames(Xg) <- names(fixef(m4))
grid$fit <- as.vector(Xg %*% fixef(m4))
grid$se <- sqrt(rowSums((Xg %*% V4) * Xg))
grid$lo <- grid$fit - 1.96 * grid$se
grid$hi <- grid$fit + 1.96 * grid$se
write.csv(grid, file.path(DATA_DIR, "hsb_m4_predicted.csv"), row.names = FALSE)

# ---- exports ----
write.csv(desc, file.path(DATA_DIR, "hsb_descriptives.csv"), row.names = FALSE)
write.csv(schools, file.path(DATA_DIR, "hsb_schools.csv"), row.names = FALSE)
for (k in names(fx)) write.csv(fx[[k]], file.path(DATA_DIR, paste0("hsb_fixed_", k, ".csv")), row.names = FALSE)

numbers <- c(
  n_students = nrow(d), n_schools = J, n_public = sum(sch$sector == 0), n_catholic = sum(sch$sector == 1),
  nj_mean = mean(nj), nj_min = min(nj), nj_max = max(nj),
  y_mean = desc$mean[1], y_sd = desc$sd[1], ses_mean = desc$mean[2], ses_sd = desc$sd[2],
  sector_mean = desc$mean[3], sector_sd = desc$sd[3], meanses_mean = desc$mean[4], meanses_sd = desc$sd[4],
  m1_g00 = g(m1, "(Intercept)"), m1_g00_se = fx$m1$se[1], m1_tau00 = vc$m1[["tau00"]], m1_sigma2 = vc$m1[["sigma2"]],
  m1_icc = icc(vc$m1), m1_H = H$m1_tau00,
  m2_g00 = g(m2, "(Intercept)"), m2_g00_se = fx$m2$se[1], m2_g01 = g(m2, "meanses"), m2_g01_se = fx$m2$se[2], m2_g01_t = fx$m2$t[2],
  m2_tau00 = vc$m2[["tau00"]], m2_sigma2 = vc$m2[["sigma2"]], m2_icc = icc(vc$m2), m2_H = H$m2_tau00,
  m3_g00 = g(m3, "(Intercept)"), m3_g00_se = fx$m3$se[1], m3_g10 = g(m3, "cses"), m3_g10_se = fx$m3$se[2], m3_g10_t = fx$m3$t[2],
  m3_tau00 = vc$m3[["tau00"]], m3_tau11 = vc$m3[["tau11"]], m3_tau01 = vc$m3[["tau01"]], m3_sigma2 = vc$m3[["sigma2"]],
  m3_cor01 = cor01_m3, m3_H00 = H$m3_tau00, m3_H11 = H$m3_tau11,
  m4_g00 = g(m4, "(Intercept)"), m4_g01 = g(m4, "meanses"), m4_g02 = g(m4, "sector"),
  m4_g10 = g(m4, "cses"), m4_g11 = g(m4, "meanses:cses"), m4_g12 = g(m4, "sector:cses"),
  m4_tau00 = vc$m4[["tau00"]], m4_tau11 = vc$m4[["tau11"]], m4_sigma2 = vc$m4[["sigma2"]],
  m4_H00 = H$m4_tau00, m4_H11 = H$m4_tau11, m4_H11_p = H_p[["m4_tau11"]], m3_H11_p = H_p[["m3_tau11"]],
  pve_level2_m2 = pve[["level2_means_m2"]], pve_level1_m3 = pve[["level1_m3"]],
  pve_intercepts_m4 = pve[["intercepts_m4"]], pve_slopes_m4 = pve[["slopes_m4"]],
  lrt_m1_stat = lrt$m1_tau00[["stat"]], lrt_m3_stat = lrt$m3_slope[["stat"]], lrt_m3_pmix = lrt$m3_slope[["p_mix"]],
  lrt_m4_stat = lrt$m4_slope[["stat"]], lrt_m4_pmix = lrt$m4_slope[["p_mix"]], lrt_m4_pnaive = lrt$m4_slope[["p_naive"]],
  lambda_min = min(schools$lambda_m1), lambda_max = max(schools$lambda_m1),
  m1_gls_g00 = g00_gls, m1_gls_se = se_gls, mean_of_school_means = mean(ols$ybar), student_mean = mean(d$y),
  delta_min = min(delta), delta_max = max(delta),
  m1_ml_tau00 = vc_ml1[["tau00"]], m1_ml_sigma2 = vc_ml1[["sigma2"]])
write.csv(data.frame(key = names(numbers), value = unname(numbers)), file.path(DATA_DIR, "hsb_numbers.csv"), row.names = FALSE)

model_out <- lapply(names(fits), function(k) list(
  id = k, formula = deparse(formula(fits[[k]]), width.cutoff = 200L),
  fixed = fx[[k]], varcomp = as.list(vc[[k]]), varcomp_ci = lapply(vci[[k]], unname),
  loglik_reml = as.numeric(logLik(fits[[k]])), deviance_ml = as.numeric(-2 * logLik(refitML(fits[[k]])))))
names(model_out) <- names(fits)
write(toJSON(list(models = model_out, H = H, H_df = as.list(H_df), H_p = as.list(H_p), lrt = lrt, pve = as.list(pve)),
             auto_unbox = TRUE, digits = 6, pretty = TRUE), file.path(DATA_DIR, "hsb_model_results.json"))

# Student-level points per school for the shrinkage explorer (rounded to keep the file small).
pts <- lapply(split(d, d$school), function(s) list(x = r2(s$cses, 3), y = r2(s$y, 2)))
write_js(list(schools = lapply(seq_len(nrow(schools)), function(i) as.list(schools[i, ])),
              points = pts, gamma = as.list(fixef(m3)), vc_m3 = as.list(vc$m3),
              gamma_m1 = unname(fixef(m1)[1]), vc_m1 = as.list(vc$m1)),
         file.path(LAB_DIR, "hsb-data.js"), "HSB")

cat(sprintf("%-20s %10.3f\n", names(numbers), numbers), sep = "")
cat("\nModel 4 fixed effects\n"); print(fx$m4, digits = 3)
cat("\nVariance component CIs (m3, m4)\n"); str(vci$m3); str(vci$m4)
