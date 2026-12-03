# HLM 互動內容

用四個例子操作 hierarchical linear models（linear mixed models）的互動頁面。每張卡片都可以直接調整參數，模擬在瀏覽器內即時計算。

| 卡片 | 可以做什麼 | 資料 |
|:--|:--|:--|
| 例一 早餐與 GPA | 依序播放 disaggregation、aggregation 與班內關係，看同一份資料的斜率從 −0.33、−1.00 變成 +1.00 | Woltman et al. (2012), Table 2 |
| 例二 整班分派的實驗 | 調整 ICC、每班人數、班級數，即時模擬 1000 份資料，比較把學生當獨立樣本的 t-test 與多層次分析的 Type I error | 瀏覽器內模擬 |
| 例三 High School and Beyond（HS&B，1982 年美國高中生調查）的 160 所學校 | 在各校 OLS 與四個子模型（或 27 種自訂組合）之間切換，160 條學校迴歸線以動畫移動；點選學校看 shrinkage；同時顯示式子、lme4 寫法與估計值 | High School and Beyond（R 套件 nlme），以 lme4 REML 估計 |
| 例四 受試者 × 題目 | 調整題目 SD 等設定，模擬 by-subject（F1）、by-item（F2）與 min F′ 的 Type I error | 瀏覽器內模擬，對照 Baayen et al. (2008) |

## 使用

- 開啟 `docs/index.html`，或在 GitHub 儲存庫的 Settings → Pages 選 **Deploy from a branch**（分支 `main`、資料夾 `/docs`）後開啟網址。
- 只顯示一張卡片：網址加 `?card=breakfast`、`cluster`、`hsb` 或 `crossed`；加 `&embed=1` 去掉標題列（適合嵌入投影片）。例三可用 `&model=ols` 或模型代碼（如 `group|none|1|none`）指定起始模型。
- 數學式由 MathJax（CDN）顯示，需要網路；卡片的資料都在本頁。

## 檔案

```
docs/     發布的頁面（index.html 與 lab/ 相同內容）
lab/      頁面原始檔：hlm-lab.html、cards-core.js、card-*.js、stats.js、樣式
          hsb-data.js、builder-models.js 由 R 產生
R/        00_common.R、10_hsb_models.R（HS&B 四個模型與每校 OLS／EB）、20_model_builder.R（27 種模型組合）
tests/    check_lab.py：檢查頁面無錯誤、四張卡片都載入
```

更新 HS&B 的估計值並發布：

```bash
Rscript R/10_hsb_models.R && Rscript R/20_model_builder.R   # 需要 R 套件 lme4、nlme、jsonlite
./publish.sh                                               # 複製 lab/ 到 docs/ 並檢查（需要 Python playwright）
```

## 參考文獻

- Baayen, R. H., Davidson, D. J., & Bates, D. M. (2008). Mixed-effects modeling with crossed random effects for subjects and items. *Journal of Memory and Language, 59*, 390–412.
- Raudenbush, S. W., & Bryk, A. S. (2002). *Hierarchical linear models: Applications and data analysis methods* (2nd ed.). Sage.
- Woltman, H., Feldstain, A., MacKay, J. C., & Rocchi, M. (2012). An introduction to hierarchical linear modeling. *Tutorials in Quantitative Methods for Psychology, 8*(1), 52–69.
