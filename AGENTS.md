# AGENTS.md — AI Agent 交接與開發指引（LokiRS × TVA 統一網站）

> 給日後接手呢個 repo 嘅 AI Agent：改動任何程式前請先快速睇完呢份文件，入面列出晒架構、硬性不變條件、踩過嘅坑同驗證／部署流程。

## 1. 專案總覽與線上入口

呢個 repo（`kawai2342006/LokiRS`）係由兩個系統合併而成嘅 **TVA 金融情報總局** 靜態網站（零框架、原生 HTML/CSS/ES Modules + Python 3.11+ 標準庫）：

| 頁面 | 線上網址 | 主要檔案 | 用途 |
|---|---|---|---|
| **00 總局分流頁** | https://kawai2342006.github.io/LokiRS/ | `index.html`, `assets/portal.css`, `assets/portal.js`, `assets/portal-bg.jpg`, `assets/portal-rs.jpg`, `assets/portal-daily.jpg` | 極簡雙圖分流入口 + 活體分岔時間線 + TVA 總部大廳背景；保留 `?tab=...` / `#rankings` → `./rs.html` 同 `?date=...` → `./daily.html` 舊連結自動導向 |
| **01 相對強弱情報局** | https://kawai2342006.github.io/LokiRS/rs.html | `rs.html`, `assets/app.js`, `assets/home.js`, `assets/rankings.js`, `assets/ranking-ui.js`, `assets/charts.js`, `assets/sentiment.js`, `assets/publication.js`, `data/*.json` | 原有 LokiRS 跨市場 32 項資產 + 596 隻美股 RS 排名、板塊熱力圖、自選清單、走勢比較、恐懼貪婪 |
| **02 TVA 財經日報** | https://kawai2342006.github.io/LokiRS/daily.html | `daily.html`, `tva/daily.css`, `tva/daily.js`, `tva/data/*.json`, `tva/scripts/*.py` | Hermes Mini PC Job A（05:30 HKT）+ Job C RRG（05:55 HKT）合併互動報告，含 60fps 發光流星 RRG Canvas |

共用視覺與特效層（三頁共用）：
- `assets/styles.css`（基礎 TVA 黑松綠 `#091b14` × 古銅金 `#cdb477` token）
- `assets/visuals.css`（3D 玻璃感、CRT 微掃描線、Loki 游標準星、全螢幕 6 階段 TVA 時間門、時間溜滑特效）
- `assets/motion.js`（時間織布機光絲 Canvas、游標光環／準星、卡片 3D 傾斜與 `.glow-surface`、Frame-0 無縫時間門轉場、印章時間溜滑彩蛋）

詳細日報子系統說明見 [tva/README.md](tva/README.md) 與 [tva/INTEGRATION_GUIDE.md](tva/INTEGRATION_GUIDE.md)。

---

## 2. 硬性規則與重要設計決定（改 Code 前必讀）

### 數據與判斷規則
1. **NQ100 市場寬度僅供參考**：`daily.html` Section 01 右側 `市場寬度與動能` 屬獨立參考數據，**不可**計入 Mobius 任何投資判斷、標題、總結或動態狀態燈（`timelineBadge` 只讀官方指數 + VIX）。
2. **禁止捏造市場數據**：`tva/data/YYYY-MM-DD.json` 內嘅價格、21 日 sparkline、5D%、RRG 軌跡必須來自真實資料（Yahoo Finance v8 / Futu 快取）。
3. **保留舊 URL 相容性**：`index.html` 內嘅 `?tab=home|stocks|watchlist|compare` / `#rankings` 導向 `rs.html`，`?date=` 導向 `daily.html`，不可移除。
4. **唔好改動 `LokiRS` 原有資料測試與定時排程**：`tests/return-columns.test.js` 讀取 `rs.html`；`.github/workflows/pages.yml` 每日 05:56 HKT 同紐約盤中 60m 排程必須保持完整。

### UI／UX 硬性細節（用戶已逐項確認）
5. **總局分流頁（`index.html`）**：保持極簡，只用兩張視覺封面大卡＋活體分岔時間線＋TVA 背景大廳圖，唔好加返多餘長文簡介。手機版 `.portal-visual-card` 必須保留 `width: 100%; max-width: 100%; min-height: 220px;`（舊嘅 `min-height: 250px` 配 `aspect-ratio` 會令卡片突出右金框）。
6. **TVA 財經日報文案精簡要求**（切勿加返以下已移除字眼）：
   - 頂部唔要 `JOB A + JOB C RRG 已合併` / `自動合併`
   - 右上 `EDITION TELEMETRY` 唔要 `RRG 19/20 已合併`
   - 大標題下唔要副標題 `由 Mobius 財經組每日自動整理……`
   - 4 張大市指數卡下方唔要 `macro-pulse-bar`（10Y/30Y/DXY/WTI/黃金/BTC/板塊廣度小條）
   - Section 03 標題保持 `🔥 熱度主題標籤`（唔好加括號教學）
   - Section 06 單股遙測全景模式唔要 `目前展示全部標的 6 日流星軌跡……` 說明句
7. **Section 01 預設全部收合**（所有 `.acc-item` 不可加 `open`）。
8. **Section 02 MAG9**：桌面版表格與 `💬 MAG9 整體觀察` 左右並列（`.mag9-split`）；第 1 欄（SVG 公司 Logo + 代號 + 名稱）必須置左對齊。
9. **Section 05 異動零命中精簡版**：`movers.length === 0` 時只顯示 `0｜今日無個股符合買盤主導爆量條件` + 連續零命中日數 + `TIMELINE CLEAR` 印章；**唔要**列返 `STAGE 1 / STAGE 2`、收位攔截示範或點評。
10. **Section 06 流星 RRG Canvas**：
    - 預設 `rrgSelected = null`（全局全景，唔好預選 `NVDA`）
    - 預設 `rrgPlaying = true`、`rrgSpeed = 2.0`（速度按鈕只留 `1× / 1.5× / 2×`，唔要 `0.5×`）
    - RRG 滾輪只捲動頁面。預設按全部可見股票完整軌跡自動取景，保留 100 基準線。用 ＋／− 按鈕或全螢幕雙指手勢縮放（50%–600%），拖曳平移，雙擊或按百分比還原全景。
    - 置頂 `#dailyJumpbar` 最左保留 `← 總局分流`（`<a class="jump-btn jump-home-link" href="./">`）

---

## 3. 已踩過嘅技術坑（千祈唔好改番轉頭）

1. **外層面板光暈穿透子卡（Ghost Glow Bleed）**：
   - `assets/motion.js` 會為 `.daily-panel:not(.no-panel-glow)` 加上 `.glow-surface`（400px 滑鼠光暈）。
   - 如果面板入面有子卡片（`.heat-card`、`.og-card-btn`、`.catalyst-card`、`.sec-hl-box`），**必須**喺外層 `<article>` 加上 `no-panel-glow` 並令子卡片用實色底（如 `#071510` / `#091b14` / `#06130e`），否則滑鼠行過卡片空隙時底層大光暈會透出嚟誤亮隔離卡片。
   - 另外 `motion.js` 喺懸停 `.tilt-card` 時強制 `glow = null`，確保同一時間只亮一張卡。
2. **無縫 TVA 時間門（Zero-Gap Timedoor）**：
   - 統一使用淡琥珀通透光膜（前半段開門、Frame-0 橋接、後半段閉合三段視覺 100% 一致）。
   - 三頁 `<head>` 內聯同步檢查 `sessionStorage.getItem('tva_timedoor_arriving') === '1'` 並設定 `html[data-timedoor="arriving"]`，喺瀏覽器畫第一幀像素之前已經畫出門框。
   - `motion.js` 嘅 `pageshow` listener **必須**保留 `if (!event.persisted) return;`！因為正常載入頁面時都會觸發 `pageshow`，少咗呢行會即時清走 `.is-arriving-hold` 導致中間閃現無門割裂空檔。
   - 點擊跳轉時先 `fetch(dest.href)` 預熱 HTML 快取，440ms 後跳轉；抵達目標頁待內容畫好（`daily.html` 聽 `tva:page-ready`，`rs.html` 監聽 `#dashboard` 解除 `hidden`）再由上下壓成水平雷射線 → 左右縮成中心亮點 Flare 消失。
3. **手機版置頂導覽列（`#dailyJumpbar`）防抖動**：
   - 用佔位槽 `#dailyJumpbarSlot` + `#jumpbarSentinel` `IntersectionObserver` 切換 `.is-pinned`（`position: fixed; top: 0`）。
   - 手機版（`max-width: 700px`）必須停用 `.daily-jumpbar.is-pinned` 嘅 `backdrop-filter` 並用實色底 `#071610`（淺色 `#fbf7ee`），避免行動瀏覽器掉幀抖動。
   - `setActiveJump()` 只可以直接改 `nav.scrollLeft`，**切勿**喺 `window.scrollTo({ behavior: 'smooth' })` 途中呼叫 `btn.scrollIntoView()`，會中斷頁面捲動。
4. **Windows Python 缺 `tzdata`**：
   - 本機 Windows 跑 `scripts/build.py` 或部分原有 `tests/test_*.py` 會因為 `ZoneInfo("America/New_York")` 缺 `tzdata` 而失敗，但 GitHub Actions `ubuntu-latest` 全部正常通過。
   - `tva/scripts/publish_tva_report.py` 與 `tva/scripts/export_rrg_json.py` 特意用固定偏移 `timezone(timedelta(hours=-5))` / `+8` 同純 stdlib，跨平台可直接執行。
5. **快取更新（Cache Busting）**：
   - 每次修改 CSS/JS 檔案，必須同步遞增 `index.html`、`rs.html`、`daily.html` 內對應嘅 `?v=x.y.z` query string（GitHub Pages CDN 快取會保留舊版幾分鐘至幾小時）。

---

## 4. 驗證與部署指令

```bash
# 語法檢查與單元測試（全部 25 項 Node 測試必須全過）
node --check assets/motion.js assets/portal.js tva/daily.js
node --test tests/*.test.js
python -m py_compile tva/scripts/publish_tva_report.py tva/scripts/export_rrg_json.py

# 本機靜態預覽（需要 HTTP server，不可用 file://）
python -m http.server 8770 --bind 127.0.0.1

# 推送部署（只 stage 相關檔案，切勿加入 __pycache__/）
git pull --rebase --autostash origin main
git push origin main
gh run list -L 3
```

### Fast Deploy 通道說明
`.github/workflows/pages.yml` 喺 `push` 事件且 `data/latest.json`、`data/home.json` 已存在時，會自動跳過重抓 596 隻美股，直接打包 `_site/` 並喺 **~30 秒內**部署完成；因此 Hermes Mini PC 每日 push `tva/data/` 既快又唔會打擾原本定時爬蟲排程。

---

## 5. 目前資產版本基準（截至 `ab13821`）

| 檔案 | 目前 `?v=` | 備註 |
|---|---|---|
| `assets/visuals.css` | `2.3.0` | 共用三頁：Loki 視覺、CRT、游標準星、無縫 Timedoor |
| `assets/motion.js` | `2.3.0` | 共用三頁：時間織布機、單卡光暈、時間門橋接、時間溜滑 |
| `assets/portal.css` | `2.3.0` | 分流頁：TVA 拱廳背景、活體分岔時間線、手機寬度對齊 |
| `assets/portal.js` | `2.1.0` | 分流頁：主題同步、日期角標、分岔線懸停充能 |
| `tva/daily.css` | `2.9.2` | 日報樣式：`no-panel-glow` 實色子卡、置頂返回按鈕、深淺主題 |
| `tva/daily.js` | `2.9.2` | 日報控制器：Hero 走勢線、MAG9 Logo、流星 RRG 2×、精簡文案 |
| `assets/app.js` | `1.8.1` | 原有 LokiRS 主程式 |
| `assets/styles.css` | `1.6.1` | 原有 LokiRS 基礎樣式 |

> **切勿刪除** GitHub 上舊有獨立測試 repo `kawai2342006/tva-daily-report`（除非用戶明確要求刪除）。
