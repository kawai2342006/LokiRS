# TVA 財經日報子系統（`tva/` & `daily.html`）

呢個資料夾承載 **TVA 財經日報** 嘅所有樣式、前端邏輯、日報數據同 Mini PC Hermes Agent 發佈腳本，整合喺 `LokiRS` 統一網站內。

- **線上網址**：https://kawai2342006.github.io/LokiRS/daily.html
- **指定日期直連**：`https://kawai2342006.github.io/LokiRS/daily.html?date=YYYY-MM-DD`
- **直跳 RRG 輪動圖**：`https://kawai2342006.github.io/LokiRS/daily.html?date=YYYY-MM-DD#sec-rrg`
- **AI 開發規則與踩坑紀錄**：[../AGENTS.md](../AGENTS.md)
- **Mini PC Hermes 接駁指引**：[INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)

---

## 檔案結構

```text
tva/
├── daily.css                  # 日報排版、深淺色報紙主題、MAG9 Logo、RRG 控制台、檔案印章、手機適配
├── daily.js                   # 主控制器（原生 ES Module，無框架）
├── INTEGRATION_GUIDE.md       # Hermes Mini PC Job A / Job C 接駁與自動 push 指令
├── README.md                  # 本文件
├── data/
│   ├── index.json             # 報告索引清單（latest + reports[]，供頂部日期下拉選單使用）
│   └── YYYY-MM-DD.json        # 當日完整結構化日報（Job A 寫入 + Job C 合併 rrg 欄位）
└── scripts/
    ├── publish_tva_report.py  # 純 stdlib 發佈器：自動補齊 21D 指數走勢線、合併 Job A/C、更新 index.json、git push
    └── export_rrg_json.py     # 純 stdlib RRG V5 匯出器：讀 futu_top20.json 快取計 6 日軌跡與一圖流分組
```

---

## 頁面區塊結構（`daily.html`）

| 區塊 ID | 標題 | 核心功能與視覺設計 |
|---|---|---|
| Top Masthead + Jumpbar | `TVA 日報` + `#dailyJumpbar` | 日期切換、展開全部、深淺色切換、右上角動態大市狀態燈（`TIMELINE STABLE` / `BRANCH MONITORED` / `NEXUS WARNING`）＋ **置頂跳轉列最左 `← 總局分流`** |
| Hero | `EXECUTIVE VERDICT` + 4 大市卡 | Mobius 一句總結（連 `MOBIUS FILED` 印章）+ `S&P 500` / `道瓊斯` / `納斯達克` / `VIX` 四張卡片（真實 21 日發光走勢線 + `1D / 5D` 升跌） |
| `#sec-overview` | `01 大市情緒與結構` | 左：情緒總覽 + 5 張拆解卡片（**預設全部收合**）；右：`NQ100` 寬度監測（**標明僅供參考，不計入下文投資判斷**） |
| `#sec-mag9` | `02 MAG9 核心變異體追蹤` | 桌面版**左右並列**：左邊 4 欄可排序表格（內嵌 9 間公司向量 SVG Logo、`股票` 欄置左、點擊行睇底部點評）；右邊 `MAG9 整體觀察` |
| `#sec-heat` | `03 富途綜合熱度 TOP 20` | `🔥 熱度主題標籤`（點選亮燈對應標的）、升跌／ETF／正股篩選、搜尋、熱度／漲跌幅排序；外框帶 `no-panel-glow` 防止底層透光 |
| `#sec-sectors` | `04 13 大板塊資金流向` | 支援切換「雙向對稱條形圖」／「領升 / 領跌分組」＋ 3 張亮點卡（`no-panel-glow`）＋ 可展開板塊點評 |
| `#sec-movers` | `05 成交量異常個股篩選` | 零命中時精簡顯示 `0`＋連續零命中日數＋`TIMELINE CLEAR` 印章；有命中時顯示個股卡片＋`VARIANT DETECTED` 印章 |
| `#sec-rrg` | `06 RRG 相對強弱輪動圖 & 一圖流` | 全寬高 DPI HTML5 `<canvas>` 60fps 發光流星彗尾雷達＋全息星塵／脈衝波紋／掃描扇面；Catmull-Rom 曲線插值、**預設全局全景**（`rrgSelected = null`）、**預設 `2×` 自動循環**（`1× / 1.5× / 2×`）、滾輪可直接捲頁，**全軌跡自動取景＋按鈕縮放（50%–600%）＋拖曳平移＋雙擊還原**；下方為單股遙測與一圖流三組控制台（`no-panel-glow`） |
| `#sec-news` | `07 多元宇宙重大新聞` | 分類篩選、點擊展開完整分析與市場影響 |
| `#sec-upcoming` | `08 明日 / 下週重點關注` | 雙時間經濟日曆（高影響標註紅線 `NEXUS · HIGH IMPACT`）＋ 財報窗口與關鍵催化劑（`no-panel-glow`） |

---

## 日報 JSON Schema（`tva/data/YYYY-MM-DD.json`）

頂層欄位（對照 `tva/data/2026-12-29.json`）：

```text
schema_version      string   # Schema 版本
report_date         string   # "YYYY-MM-DD"（美股交易日）
report_date_hk      string   # "YYYY年MM月DD日（週X）"
issue_no            string   # 期號，例如 "4,447"
updated_at_hkt      string   # 更新時間戳
kicker              string   # 主標題上方眉標
headline            string   # 當日主標題
summary_one_liner   string   # Mobius 一句總結
macro_pulse         array    # 保留欄位（目前 UI 不顯示於 Hero 下方）
indices             array[4] # { name, symbol, close, pct, pct_5d, points, inverted, note, sparkline[], spark_dates[] }
breadth             object   # { index_name, source, data_date, stale, stale_note, disclaimer, gauges[], regime }
market_sentiment    string   # Section 01 核心情緒段落
market_commentary   array    # Section 01 拆解卡片陣列（預設收合）
mag9                object   # { summary_stat, stocks[], commentary[] }
futu_heat           object   # { stocks[], themes[] }
sectors             object   # { items[], highlights[], commentary }
unusual_volume      object   # { stage_label, matched_count, streak_zero_days, streak_dates, movers[], ... }
rrg                 object   # { status, as_of, benchmark, list_name, dates[], n_valid, n_list, quadrant_counts, headline, groups, skipped[], stocks[], mobius_note }
news                array    # 新聞陣列（category, headline, summary, detail, impact, tickers[]）
upcoming            object   # { window_label, calendar[], earnings, catalysts[] }
```

> **注意**：`publish_tva_report.py` 在執行 `job_a` 時，若 `indices[].sparkline` 為空或少於 5 點，會自動從 Yahoo Finance v8 抓取最近 21 個交易日收市價補齊 `sparkline`、`spark_dates` 與 `pct_5d`。

---

## MAG9 內嵌品牌 Logo

`tva/daily.js` 內建 `COMPANY_LOGOS` SVG 字典，支援：
`AAPL`, `MSFT`, `NVDA`, `GOOGL` (`GOOG`), `AMZN`, `META`, `TSLA`, `SPCX`, `ANT` (`ANTH`)。
未收錄嘅新代號會自動退回雙字母古銅方徽章（`.mag-logo-fallback`）。

---

## RRG V5 計算與腳本參數

- `tva/scripts/export_rrg_json.py`：純 Python 標準庫，公式與 Hermes live `rrg_v5_render.py` 一致（`EMA5/26`, `EMA8/28`, `SMA9`, `Z_SCALE = 5.0`, `COMMON_DAYS = 50`, `TRAIL_POINTS = 6`）。
  - 常用參數：`--date YYYY-MM-DD`、`--cache <path/to/futu_top20.json>`、`--out <output.json>`
- `tva/scripts/publish_tva_report.py`：
  - `job_a <json_path> [--push]`：發佈當日日報並自動補齊指數 21 日走勢線。
  - `job_c <rrg_json_path> [--mobius-note "..."] [--push]`：將 RRG 資料合併至同日日報（不覆蓋 Job A 內容）。
  - `--push` 會先執行 `git pull --rebase --autostash origin main` 避免撞期，再 commit & push 觸發 GitHub Actions Fast Deploy。
