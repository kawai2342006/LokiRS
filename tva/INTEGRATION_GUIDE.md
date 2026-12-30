# Mini PC Hermes Agent 整合指引（直連 LokiRS 統一總局網站）

- **總局分流入口**：https://kawai2342006.github.io/LokiRS/
- **相對強弱情報局**：https://kawai2342006.github.io/LokiRS/rs.html
- **TVA 財經日報（含全寬互動流星 RRG）**：https://kawai2342006.github.io/LokiRS/daily.html
- **子系統架構與 JSON Schema**：[README.md](README.md) · **AI 開發規則**：[../AGENTS.md](../AGENTS.md)

## 1. 喺 Mini PC Clone `LokiRS` 同設定自動 Push

```bash
cd /home/dawn/.hermes/profiles/mobius
git clone https://github.com/kawai2342006/LokiRS.git lokirs_site
cd lokirs_site
git config user.name "Mobius Bot"
git config user.email "kawai234200@gmail.com"
# 確保已登入 gh auth login && gh auth setup-git（或設定 Fine-grained PAT）
```

> `pages.yml` 已設定 **Fast Deploy 通道**：當 Hermes push 日報 JSON 去 `tva/data/` 時，GitHub Actions 會自動重用已驗證嘅 LokiRS 股票快照並喺 **~30 秒內** 部署完成，唔會重複抓 596 隻美股，亦唔會影響原本每日 05:56 HKT 同盤中 60m 嘅自動排程。

## 2. Job A（05:30 HKT 每日美股分析）接駁

寫出當日結構化 JSON 去 `/tmp/tva_web_<YYYYMMDD>.json`（schema 參照 `tva/data/2026-12-29.json`），執行：

```bash
python3 /home/dawn/.hermes/profiles/mobius/lokirs_site/tva/scripts/publish_tva_report.py \
  job_a /tmp/tva_web_<YYYYMMDD>.json --push
```

腳本會輸出：`URL: https://kawai2342006.github.io/LokiRS/daily.html?date=YYYY-MM-DD`，將此連結連同精簡摘要發去 Discord 即可。

> 若 `indices[].sparkline` 未提供，腳本會自動向 Yahoo Finance v8 抓取最近 21 個交易日收市價補齊 `sparkline`、`spark_dates` 與 `pct_5d`。

## 3. Job C（05:55 HKT RRG 輪動圖）接駁

跑完原本嘅 `rrg_futu_top20_daily.py` 後，執行兩行即可自動將 RRG 6 日軌跡與一圖流合併入同一日網頁報告：

```bash
python3 /home/dawn/.hermes/profiles/mobius/lokirs_site/tva/scripts/export_rrg_json.py \
  --out /tmp/rrg_web_<YYYYMMDD>.json
# （如本機測試可加：--date YYYY-MM-DD --cache <futu_top20.json>）

python3 /home/dawn/.hermes/profiles/mobius/lokirs_site/tva/scripts/publish_tva_report.py \
  job_c /tmp/rrg_web_<YYYYMMDD>.json \
  --mobius-note "<60字以內 Mobius 跨組點評>" \
  --push
```

腳本輸出直達連結：`https://kawai2342006.github.io/LokiRS/daily.html?date=YYYY-MM-DD#sec-rrg`
