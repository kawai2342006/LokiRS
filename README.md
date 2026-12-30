# LokiTVA 金融情報總局（LokiRS × TVA 財經日報）

以免費公開來源計算的跨市場與美股情報平台，採用 **Loki Archive / TVA 黑松綠 × 古銅金** 電影感視覺系統（支援切換「淺色報紙」模式），獨立部署到 GitHub Pages。前端使用原生 HTML／CSS／ES Modules（零框架），資料更新與日報發佈使用 Python 3.11+ 標準函式庫。

> **AI Agent 接手請先讀：[AGENTS.md](AGENTS.md)**（架構、硬性規則、已踩過嘅坑、快取版本與部署清單）

## 線上入口

- **00 總局分流頁（雙圖入口）**：https://kawai2342006.github.io/LokiRS/
- **01 相對強弱情報局（LokiRS）**：https://kawai2342006.github.io/LokiRS/rs.html
- **02 TVA 財經日報（含流星 RRG）**：https://kawai2342006.github.io/LokiRS/daily.html

舊連結 `?tab=home|stocks|watchlist|compare` / `#rankings` 會自動轉向 `rs.html`；`?date=YYYY-MM-DD` 會自動轉向 `daily.html`。

## 統一總局與 TVA 日報升級亮點（2026-12）

- **極簡視覺分流頁 (`index.html`)**：專屬 **TVA 總部大廳 × 時間織布機** 背景原畫（`assets/portal-bg.jpg`）、兩張專屬封面大卡（`portal-rs.jpg` / `portal-daily.jpg`）、懸停充能嘅活體分岔時間線（`NEXUS SPLIT`）。
- **Loki × TVA 電影感 VFX (`assets/motion.js` / `assets/visuals.css`)**：時間織布機流動光絲背景、微 CRT 掃描線、PC 翡翠古銅游標光環與 RRG 準星、**無縫 Frame-0 全螢幕淡琥珀 TVA 時間門轉場**、右上角 TVA/LRS 印章「時間溜滑」彩蛋、檔案印章（`MOBIUS FILED` / `TIMELINE CLEAR` / `VARIANT DETECTED`）與 `NEXUS · HIGH IMPACT` 紅線日曆警報。
- **TVA 財經日報 (`daily.html` / `tva/`)**：詳見 [tva/README.md](tva/README.md) 與 [tva/INTEGRATION_GUIDE.md](tva/INTEGRATION_GUIDE.md)。
  - 4 張大市指數卡內嵌真實 21 日發光走勢線（Sparkline）及 `1D / 5D` 升跌。
  - `01 大市` 卡片預設全部收合；`NQ100` 寬度欄僅供參考不計入投資判斷。
  - `02 MAG9` 表格與「整體觀察」左右並列，內嵌 9 間公司向量 SVG Logo。
  - `03 富途熱度 TOP 20`、`04 板塊`、`05 精簡異動`、`07 新聞`、`08 日曆`，所有內嵌子卡面板已隔離防止光暈透光。
  - `06 RRG` 升級為 **60fps 發光流星彗尾 Canvas**（全息雷達星塵＋波紋＋掃描扇面），預設全局全景與 `2×` 自動循環播放（`1× / 1.5× / 2×`），按完整軌跡自動取景，支援按鈕縮放、拖曳平移與雙擊還原，滾輪留畀頁面捲動。
  - 置頂零抖動導覽列最左設 **`← 總局分流`** 快速返回門戶。

### Fast Deploy 部署通道
`.github/workflows/pages.yml` 已為 `push` 事件啟用快速靜態部署（重用已驗證嘅 `data/latest.json` / `data/home.json`，**~30 秒**完成），方便 Hermes Mini PC 每日推送 `tva/data/` 而不影響原有每日 05:56 HKT 及盤中 60m 自動抓價排程。

---

# 以下為原有 LokiRS 核心系統說明

## v1.4.1 — 3D／兩周超額

美股排名新增 **3D 超額**（1D 與一週之間）及 **兩周超額**（一週與一個月之間）。排序、數值篩選、自選清單、個股詳情及 CSV 同步支援。超額數值改標示百分點 `pp`；「計算方法」補上超額與長線百分位的例子。

開啟 `preview/LokiRS_3D_2Week_Preview.html` 可離線預覽，選「美股排名」查看新增欄位。定義、修改檔案及部署步驟見 [README_RETURN_COLUMNS.md](README_RETURN_COLUMNS.md)。本次沿用附件的 2026-11-09 收市快照，未抓取新行情或部署網站。

## v1.4.0 — 2026-11-10 更新流程與最新分數覆核

美股快照更新至 **2026-11-09 收市**，股票池同步核對為 596 隻。美股頁新增每 60 秒自動檢查、返回分頁時檢查、較舊版本拒收，以及抓價工作流程入口。Yahoo 日線延遲時，先以完整交易時段核對可恢復的收市資料，再重試未解決缺值；保留來源標記與獨立派息驗證。五時段計分權重不變。

安裝與量化差異見 [README_NOV10_REFRESH.md](README_NOV10_REFRESH.md)，逐股結果見 [reports/comparison-2026-11-09.csv](reports/comparison-2026-11-09.csv)。本更新包未推送或部署到現有 GitHub 網站；「重讀已發布快照」及「抓取最新行情」的作用已在頁面上分開說明。

## v1.3.3 — 收市後更新恐懼與貪婪

原定時更新已運作，但 GitHub runner 讀取 MacroMicro／CNN 端點遇到 403／418，令情緒資料保留 10 月 30 日。新增有日期的公開 CNN 數據鏡像後備，並加獨立收市後情緒更新與 Pages 部署工作流程。詳見 [README_SENTIMENT_AUTO.md](README_SENTIMENT_AUTO.md)。

## v1.3.2 — 2026-11-06 美股核對

同一交易日對比 LazyRS 591 筆公開排名，LokiRS 589 股之中 588 股可排名。五時段權重毋須修改；修補 10 隻股票已核實派息但 Yahoo 調整價暫缺的日線。共同股票的平均分數差距由 0.01827 減至 0.01226，平均名次差距由 1.91 減至 1.01。完整結果、來源與安裝方式見 [README_NOV06_DIVIDENDS.md](README_NOV06_DIVIDENDS.md)，逐股差異見 [reports/comparison-2026-11-06.csv](reports/comparison-2026-11-06.csv)。

## v1.3.1 日期與發佈修正

修正跨日報價與排名基準不一致，新增日線完整性及寫出前驗證。11 月 4 日公式覆核與安裝方式見 [README_NOV04_FIX.md](README_NOV04_FIX.md)。

## v1.3 美股排名校準

美股綜合分數改為 1H／4H／1D／5D／20D 五時段權重，已用兩日公開快照與獨立行情核對。安裝、更新及比較命令見 [README_CALIBRATION.md](README_CALIBRATION.md)，完整結果見 [校準紀錄](docs/CALIBRATION.md)。

## v1.2 主頁更新

詳細安裝與更新步驟見 [README_HOME.md](README_HOME.md)。更新包的預設入口是跨市場主頁，原有美股排名、自選及走勢比較保留。

可先開啟 `preview/LokiRS_Home_Preview.html` 看離線效果，再將更新檔案上傳到現有 repository 根目錄。`preview/` 不需要發布。網站字體已自託管，`assets/fonts/` 必須一併上傳。

## 功能

- 六項市場快照、規則摘要、市場寬度、VIX、Crypto 市值及 RS Pulse。
- 32 項跨市場資產的相對強弱、五日輪動、分類搜尋、排序與 CSV 匯出。
- 穩定幣供應、BTC 市佔、港股通南向淨買入。
- 596 隻美股及 37 個板塊 ETF 對照、多時段超額、Top 10、長線 RS 與持續日數。
- 裝置本機自選、最多 10 隻股票／跨市場資產比較、SVG 匯出。
- 紙紋／純色閱讀模式、原有設定相容、手機響應式版面及鍵盤搜尋。

## 本機執行

```bash
python scripts/serve.py
# 開啟 http://localhost:5173
```

正式網站入口需要 HTTP 服務；專用離線預覽檔可以直接開啟。

```bash
python scripts/update_home.py   # 只更新首頁
python scripts/update_data.py   # 更新美股，然後更新首頁
python scripts/build.py         # 輸出到 _site/
```

GitHub 更新工作流程隨新版提供，設定方法見 README_HOME。頁面上的更新／自動檢查只重讀已發布的檔案。

## 驗證

```bash
python -m unittest discover -s tests -v
node --test tests/*.test.js
node --check assets/app.js
node --check assets/home.js
node --check assets/motion.js
node --check assets/portal.js
node --check tva/daily.js
python scripts/build.py
```

當次另完成 40 項模擬 DOM 互動檢查；真實瀏覽器與手機視覺驗收受預覽環境限制而未完成。

[主頁來源及公式](docs/HOME_REFERENCE_MAP.md) · [主頁驗證](docs/HOME_VALIDATION.md) · [Loki Archive 設計規格](docs/LOKI_THEME.md)

LokiRS 延續原 OpenRS 的公開替代公式；原站完整 LazyRS 權重未經核實。本站排名可能與原頁不同。行情、股票池、指標及來源限制另見網頁「計算方法」與原有 [數據驗證](docs/VALIDATION.md)。

程式碼 MIT；行情內容與字體依各自來源授權。字體授權附於 `assets/fonts/`。
