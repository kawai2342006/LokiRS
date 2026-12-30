# TVA 財經日報｜LokiRS 手機版開發交接

## 交畀下一位 AI 嘅任務

用戶已確認滿意 PC 版。請保留現有設計、美術素材、財經數據同互動功能，繼續完成手機版。最重要係世界樹同 06 RRG 魔法星盤，手機睇都要有震撼感，同時方便閱讀、單手操作同滑頁。完成後提供預覽畀用戶確認。未獲指示前，請勿自行推送或部署。

- [網站](https://kawai2342006.github.io/LokiRS/daily.html) · [本地入口](daily.html)
- 專案根目錄 `C:\Users\GaryWong\Desktop\Create\Github\LokiRS`
- 目前改動留喺本地工作區，未提交。先執行 `git status --short`，留意多個 CSS、JS、測試同圖片仍然係未追蹤檔案，單睇 `git diff` 會漏咗。
- 寫交接檔時已核對，MAG9 行內點評、頂欄橫排、日曆時間換行修正已寫入。最後一輪修改後嘅畫面同完整測試結果仍待驗證。預定嘅手機離線 HTML 尚未產生。
- 設計沿用 Loki／TVA 嘅翡翠綠、黃銅金、魔法光絲、古典報章字體同透明玻璃儀器。

## 已完成清單

### PC 版已獲用戶確認

- [x] Loki 黃金頭盔、TVA 印章、透明 Header、綠色發光導航。
- [x] 世界樹全景、沿樹枝流動嘅金綠光絲、滑鼠視差。
- [x] 報章式標題、透明 Mobius 一句總結、深色同淺色報紙模式。
- [x] 四大指數監察儀器，包含黃銅切角、玻璃厚度、編號刻度、發光走勢線、最新價格光點同移入邊框動畫。
- [x] 01–08 獨立場景同章節編號儀錶。

| 章節 | 主題 |
| --- | --- |
| 01 大市 | TVA 時間儀器 |
| 02 MAG9 | Loki 黃金頭盔 |
| 03 熱度榜 | TVA 雷達掃描 |
| 04 板塊 | 阿斯嘉德金色宮殿 |
| 05 異動 | 橙色時間傳送門 |
| 06 RRG | 魔法天文星盤 |
| 07 新聞 | TVA 復古電傳打字機 |
| 08 焦點日曆 | 黃金沙漏 |

### RRG 及手機版已實作

- [x] RRG 四象限星雲、流星雨光軌（已移除中央星盤、橢圓軌道、同心圓、刻度圈同雷達掃描）、十字／八角星芒彗頭、星塵微粒及股票標籤避讓。
- [x] 播放、暫停、倒播、變速、時間軸、縮放、全螢幕（含 embedded webview `.expanded` fallback）、流星光效開關、離開可視範圍暫停繪圖。
- [x] 手機直向世界樹主幹置中，保留原圖同 SVG 光絲，標題放喺樹根下方。
- [x] 精簡頂欄、移除重複日期、橫掃吸頂章節導航、底部彈出目錄、返回頁首。
- [x] 手機版 Mobius 總結、2×2 指數卡、八章背景重新裁切。
- [x] RRG 分組、象限、股票原生選單。點選流星或揀股可暫停並顯示當刻強度同動能。
- [x] 普通模式保留上下滑頁。全螢幕支援單指拖曳同雙指縮放，橫向有精簡操作列。
- [x] 已用瀏覽器模擬多個尺寸，試過目錄跳轉、選股、篩選、空結果、全螢幕、放大、重設及退出。未做真機多指驗證。

## 未完成清單

### P0｜先驗收中斷前最後一批修改

- [x] 320px、360px、375px 確認日期、展開及主題切換保持同一行，唔會遮住樹冠（並修正手機 `<select>` 垂直置中及單一原生箭咀）。
- [x] 02 MAG9 同屏睇到股票、收市、今日、5 日四欄。已測排序、點選、再次點選收起、轉選另一股，確認點評喺對應行下方，並微調 `Anthropic` 單行顯示。PC 仍保留原有點評區及 `#mag9Spotlight`。
- [x] 06 窄屏檢查縮放、聚焦、重設、全螢幕、播放同「流星光效」按鈕冇被裁切。確認讀數同圖表對齊、X 軸刻度自動拉開間距唔重疊。
- [x] 08 檢查跨日 FOMC 等長時間文字可以換行，完整顯示香港及美東時間。檢查 06 一圖流長標籤無橫向溢出。
- [x] 重跑 JS 語法、Node 測試（33/33 PASS）、`git diff --check`（PASS）。Windows 本機 Python 缺 `tzdata`，`unittest` 為 59 PASS / 23 `ZoneInfoNotFoundError` / 1 項既有 `test_sentiment` 斷言；`scripts/build.py` 亦需於 Linux/`tzdata` 環境執行（已核對會完整複製 `daily.html`、`assets/`、`data/`、`tva/`）。

### P1｜閱讀、互動同效能

| 建議測試尺寸 | 重點 |
| --- | --- |
| 320×568、360×800、375×812 | 細屏、按鈕、長數字及換行 |
| 390×844、430×932 | 主力直向畫面、樹冠、標題、總結 |
| 568×320、844×390 | 橫向全螢幕、時間軸同退出鍵 |
| 768×1024、1023px、1024px | 平板及 PC 樣式切換 |
| 1440×900 或更闊 | PC 版回歸驗收 |

- [x] 已以瀏覽器模擬測試 320×568、360×800、375×812、390×844、430×932、568×320、844×390、768×1024、1023px、1024px、1440×900：深淺模式、展開全部、精簡模式、章節跳轉同 0px 橫向溢出（並修正 PC 1440px Canvas 寬度鎖死溢出同淺色播放列按鈕對比）。
- [x] 已逐章檢查插圖主體、對比、字級、觸控範圍及橫向溢出；已驗證 03 搜尋篩選＋空狀態、07 新聞展開收合。
- [ ] 真機測試 iPhone Safari 安全區、底部工具列、全螢幕備用模式及 Android 觸控（目前只完成瀏覽器模擬，未有實體手機驗證）。
- [x] 瀏覽器模擬確認 RRG 普通模式保留 `touch-action: pan-y` 可直接碌頁，全螢幕為 `touch-action: none`、`x=0` 無左偏，並已透過 `tests/observatory.test.js` 驗證單指拖曳同雙指縮放數學計算；實體雙指手勢仍待真機測試。
- [x] 檢查橫直切換（`844×390` ↔ `568×320`）、Canvas 尺寸、股票讀數、密集標籤、時間軸、流星光效切換及退出全螢幕後頁面捲動恢復正常。
- [ ] 檢查低效能手機實際耗電情況（程式已保留 `prefers-reduced-motion` 及 `IntersectionObserver` 離屏暫停繪圖，但實機效能待測）。

### P2｜交付

- [x] 驗證 PC 版視覺及原有滑鼠操作，保留已確認嘅設計（僅按用戶最新指示將 06 RRG 更新為無星盤流星雨視覺）。
- [x] 產生並驗證最新獨立離線預覽 [`preview/TVA-Daily-Mobile.html`](preview/TVA-Daily-Mobile.html)（4.67 MB，由 `tva/scripts/build_mobile_preview.py` 產生，內嵌字體、圖片含 `helmet.png`、CSS、JS 同日報 JSON；實測 1 個請求 / 0 失敗 / 0 Console 錯誤）。保留舊 PC 預覽。
- [x] 交付前檢查 Git 狀態及差異；未獲用戶確認前**未推送、未部署**。

## 程式及素材位置

| 檔案 | 用途 |
| --- | --- |
| [daily.html](daily.html) | Header、世界樹 SVG、導航、手機目錄、資源載入 |
| [tva/mobile.css](tva/mobile.css) | 手機及平板樣式，主要修改位置 |
| [tva/daily.css](tva/daily.css) | 共用基礎樣式及全螢幕 |
| [tva/desktop.css](tva/desktop.css) | PC 視覺基礎，手機亦會繼承 |
| [tva/chapters.css](tva/chapters.css) | 八章場景、動畫及星盤背景 |
| [tva/daily.js](tva/daily.js) | 日報渲染、目錄、MAG9、RRG 畫布及事件 |
| [tva/observatory.js](tva/observatory.js) | 星盤、光軌、標籤避讓、觸控座標計算 |
| [tests/observatory.test.js](tests/observatory.test.js) | RRG 測試，包含拖曳及縮放計算 |

現有圖片全部喺 `tva/`，可直接沿用。

- `helmet.png`、`world-tree.webp`
- `timeline-instruments.webp`、`timeline-realms.webp`、`timeline-archive.webp`
- `celestial-map.webp`、`rrg-sky.webp`

注意 `desktop.css` 同 `chapters.css` 目前會喺所有螢幕載入，最後由 `mobile.css` 覆蓋 1024px 以下樣式。改共用規則時要同步驗證兩邊。世界樹圖片與光絲共用 `.tree-plane`，調整裁切時要保持對齊。

## 本地檢查指令

喺專案根目錄用 PowerShell 執行。若 5147 已有預覽服務，可直接開 [本機日報](http://127.0.0.1:5147/daily.html)。

```powershell
git status --short
git diff --check
node --check tva/daily.js
node --test tests/*.test.js
python -B -X utf8 -m unittest discover -s tests
python -B -X utf8 scripts/build.py
python -m http.server 5147 --bind 127.0.0.1
```

上次建置驗證使用臨時專案副本，避免覆蓋工作區產物。預覽檔案原有目錄如下。

```text
C:\Users\GaryWong\.codex\visualizations\2026\12\30\01a2c66f-ea4a-7c30-a802-bdf20ddb6744
```
