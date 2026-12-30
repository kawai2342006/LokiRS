#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Export Job C RRG V5 + One-Glance telemetry to JSON for the TVA Interactive Web Report.

Drop-in companion for Hermes Job C (05:55 HKT):
- Reads the exact same Futu Top20 single-source cache written by Job A:
    /home/dawn/.hermes/profiles/mobius/state/rrg-charts/futu_top20.json
- Uses the exact V5 RRG math (EMA5/26, EMA8/28, SMA9, frozen cross-sectional Z-score)
  and the exact One-Glance group rules (有力 / 動能先行 / 力度轉弱).
- Runs with pure Python stdlib (no yfinance/matplotlib dependency required!), OR
  can read custom cache/date via CLI flags.

Usage:
  python3 scripts/export_rrg_json.py --out /tmp/rrg_web.json
  python3 scripts/export_rrg_json.py --date 2026-12-29 --cache reference_data/futu_top20.json --out /tmp/rrg_web.json
"""
import argparse
import json
import math
import os
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

BENCHMARK = "SPY"
COMMON_DAYS = 50
TRAIL_POINTS = 6
A_FAST, A_SLOW = 5, 26
C_FAST, C_SLOW = 8, 28
D_SMA = 9
Z_SCALE = 5.0
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
DEFAULT_CACHE = "/home/dawn/.hermes/profiles/mobius/state/rrg-charts/futu_top20.json"
DEFAULT_FORCE = "/home/dawn/.hermes/profiles/mobius/state/rrg-charts/oneglance_force.json"

QZH = {"Leading": "領先", "Weakening": "轉弱", "Improving": "改善", "Lagging": "落後"}
ARROW = {
    (1, 1): "↗", (1, -1): "↘", (-1, 1): "↖", (-1, -1): "↙",
    (1, 0): "→", (-1, 0): "←", (0, 1): "↑", (0, -1): "↓", (0, 0): "·",
}


def fetch_series(sym: str):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?interval=1d&range=6mo"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode("utf-8"))
        res = data["chart"]["result"][0]
        ts = res.get("timestamp") or []
        ind = res["indicators"]
        adj = (ind.get("adjclose") or [{}])[0].get("adjclose") or ind["quote"][0]["close"]
        ny = timezone(timedelta(hours=-5))
        out = {}
        for t, v in zip(ts, adj):
            if v is None or (isinstance(v, float) and math.isnan(v)):
                continue
            d = datetime.fromtimestamp(t, tz=ny).strftime("%Y-%m-%d")
            out[d] = float(v)
        return out
    except Exception:
        return None


def ema(vals, span):
    alpha = 2.0 / (span + 1.0)
    res = [None] * len(vals)
    cur = vals[0]
    for i, x in enumerate(vals):
        cur = x if i == 0 else alpha * x + (1.0 - alpha) * cur
        if i >= span - 1:
            res[i] = cur
    return res


def sma(vals, window):
    res = [None] * len(vals)
    for i in range(len(vals)):
        if i >= window - 1:
            sl = vals[i - window + 1 : i + 1]
            if all(v is not None for v in sl):
                res[i] = sum(sl) / window
    return res


def quadrant(x, y):
    if x >= 100 and y >= 100:
        return "Leading"
    if x >= 100:
        return "Weakening"
    if y >= 100:
        return "Improving"
    return "Lagging"


def avg_rank(values):
    order = sorted(range(len(values)), key=lambda i: -values[i])
    ranks = [0.0] * len(values)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and abs(values[order[j + 1]] - values[order[i]]) < 1e-12:
            j += 1
        r = (i + j) / 2 + 1
        for k in range(i, j + 1):
            ranks[order[k]] = r
        i = j + 1
    return ranks


def sentence(f):
    q1, dx1, dy1, spd = f["q1"], f["dx1"], f["dy1"], f["speed"] or 0.0
    if q1 == "Leading":
        if f["diag"]: return "跳過轉弱，直入領先"
        if f["cross"] and spd >= 3.0: return "剛入領先，力度加速"
        if f["cross"] and f["consec"] <= 3 and dy1 >= 2.0: return "動能回暖，重上領先"
        if f["consec"] >= 5 and spd < 1.5: return "站穩領先，走勢平緩"
        if spd < 0.7: return "剛入領先，力度偏弱"
        if dx1 < 0.5: return "強度橫行，動能仍升"
        return "雙線齊升，趨勢延續"
    if q1 == "Improving":
        return "剛破動能線，待確認" if f["consec"] <= 1 else "動能已過，強度待追"
    if q1 == "Lagging":
        if dy1 >= 6.0: return "動能急升，靜待過線"
        if dy1 >= 3.0: return "弱區回升，動能轉強"
        return "跌勢放緩，仍在弱區"
    if spd and spd < 0.7 and f["consec"] <= 2:
        return "剛入轉弱，動能放慢"
    return "強度回落，動能企穩"


def sentence_strong(f):
    q1, dx1, dy1, spd = f["q1"], f["dx1"], f["dy1"], f["speed"] or 0.0
    if q1 == "Leading":
        if f["diag"]: return "一步由落後跳入領先，力度夠但未確認站穩"
        if f["cross"] and spd >= 3.0: return "剛跨線入領先，屬加速型推進，留意可否延續"
        if f["cross"] and f["consec"] <= 3 and dy1 >= 2.0: return "動能先回暖帶動重返領先，強度未算厚"
        if f["consec"] >= 5 and spd < 1.5: return "已在領先區多日，最新一段放緩，高位整固"
        if spd < 0.7: return "剛入領先但最新一段幾乎無推進，力度未跟上"
        if dx1 < 0.5: return "強度橫行、動能向上，似橫向鞏固多於突破"
        return "強度動能同步向上，趨勢延續，未見轉弱訊號"
    return sentence(f)


def note_line(f):
    n = f["consec"]
    b1 = f"{QZH[f['q1']]}首日" if n <= 1 else (
        f"{QZH[f['q1']]}連續 {n} 個交易日" if n < 6 else f"{QZH[f['q1']]}連續 6+ 個交易日"
    )
    return f"{b1} · 強度 {f['dx1']:+.1f}／動能 {f['dy1']:+.1f}"


def headline(facts, strong, momentum, weak):
    lag_up = sum(1 for f in facts if f["q1"] == "Lagging" and f["dy1"] >= 3.0)
    lead = sum(1 for f in facts if f["q1"] == "Leading")
    if momentum and lag_up >= 3:
        return "落後區集體向上、動能先行，但強度仍未過線；留意有幾多隻真係跨得過分界。"
    if lead >= len(facts) * 0.5:
        return "領先群仍佔多數，焦點係動能有冇擴散到落後區，而唔止靠幾隻權重股。"
    if len(weak) >= len(momentum) + len(strong):
        return "多數標的力度放慢或折返，動能未齊，等訊號確認好過追。"
    return "訊號分散：有真突破，亦有只係彈一彈；分組睇清楚再落決定。"


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", default=DEFAULT_CACHE, help="Path to futu_top20.json")
    ap.add_argument("--date", default="", help="Target US session date YYYY-MM-DD (default: cache.date)")
    ap.add_argument("--out", required=True, help="Output JSON file path")
    args = ap.parse_args()

    cache = json.loads(Path(args.cache).read_text(encoding="utf-8-sig"))
    tickers = cache["list"]
    heat = cache.get("heat", {})
    target_date = args.date or cache.get("date")

    spy_map = fetch_series(BENCHMARK)
    if not spy_map:
        raise SystemExit("ERROR: failed to fetch benchmark SPY")

    all_dates = sorted(spy_map.keys())
    if target_date:
        all_dates = [d for d in all_dates if d <= target_date]
    win_dates = all_dates[-COMMON_DAYS:]
    if len(win_dates) < COMMON_DAYS:
        raise SystemExit(f"ERROR: only {len(win_dates)} SPY sessions available")
    t_date = win_dates[-1]

    series, skipped, valid = {}, [], []
    for sym in tickers:
        m = fetch_series(sym)
        if not m:
            skipped.append({"ticker": sym, "reason": "no data returned by source"})
            continue
        if t_date not in m:
            skipped.append({"ticker": sym, "reason": f"missing close on target day {t_date}"})
            continue
        avail = [d for d in win_dates if d in m]
        if len(avail) < COMMON_DAYS:
            skipped.append({"ticker": sym, "reason": f"incomplete history ({len(avail)}/{COMMON_DAYS} common days)"})
            continue
        series[sym] = [m[d] for d in win_dates]
        valid.append(sym)

    spy_vals = [spy_map[d] for d in win_dates]
    A, D = {}, {}
    for sym in valid:
        rs = [series[sym][i] / spy_vals[i] for i in range(COMMON_DAYS)]
        af, as_ = ema(rs, A_FAST), ema(rs, A_SLOW)
        a = [100.0 * af[i] / as_[i] if (af[i] is not None and as_[i] is not None) else None for i in range(COMMON_DAYS)]
        cf, cs = ema(rs, C_FAST), ema(rs, C_SLOW)
        c = [100.0 * cf[i] / cs[i] if (cf[i] is not None and cs[i] is not None) else None for i in range(COMMON_DAYS)]
        csma = sma(c, D_SMA)
        d = [100.0 * c[i] / csma[i] if (c[i] is not None and csma[i] is not None) else None for i in range(COMMON_DAYS)]
        A[sym], D[sym] = a, d

    a_T = [A[sym][-1] for sym in valid]
    d_T = [D[sym][-1] for sym in valid]
    muA = sum(a_T) / len(a_T)
    sgA = math.sqrt(sum((v - muA) ** 2 for v in a_T) / len(a_T))
    muD = sum(d_T) / len(d_T)
    sgD = math.sqrt(sum((v - muD) ** 2 for v in d_T) / len(d_T))
    dates6 = win_dates[-TRAIL_POINTS:]

    forced_weak = set()
    if os.path.exists(DEFAULT_FORCE):
        try:
            forced_weak = set(json.loads(Path(DEFAULT_FORCE).read_text(encoding="utf-8")).get(t_date, {}).get("weak_extra", []))
        except Exception:
            pass

    stocks = []
    for sym in valid:
        a6, d6 = A[sym][-TRAIL_POINTS:], D[sym][-TRAIL_POINTS:]
        if any(v is None for v in a6) or any(v is None for v in d6):
            skipped.append({"ticker": sym, "reason": "NaN in indicator tail"})
            continue
        x6 = [round(100.0 + Z_SCALE * (v - muA) / sgA, 3) for v in a6]
        y6 = [round(100.0 + Z_SCALE * (v - muD) / sgD, 3) for v in d6]
        qs = [quadrant(x, y) for x, y in zip(x6, y6)]
        dx1, dy1 = x6[-1] - x6[-2], y6[-1] - y6[-2]
        dx5, dy5 = x6[-1] - x6[0], y6[-1] - y6[0]
        segs = [math.hypot(x6[i + 1] - x6[i], y6[i + 1] - y6[i]) for i in range(len(x6) - 1)]
        avg_prev = sum(segs[:-1]) / max(len(segs) - 1, 1)
        speed = (segs[-1] / avg_prev) if avg_prev > 1e-9 else None
        cross = ""
        for i in range(len(qs) - 1, 0, -1):
            if qs[i - 1] != qs[-1]:
                cross = dates6[i][5:]
                break
        consec = 0
        for q in reversed(qs):
            if q == qs[-1]: consec += 1
            else: break
        diag = any(((x6[i - 1] >= 100) != (x6[i] >= 100)) and ((y6[i - 1] >= 100) != (y6[i] >= 100)) for i in range(1, len(x6)))
        sx = 1 if dx1 > 1e-9 else (-1 if dx1 < -1e-9 else 0)
        sy = 1 if dy1 > 1e-9 else (-1 if dy1 < -1e-9 else 0)

        stocks.append({
            "ticker": sym,
            "heat": heat.get(sym, 0),
            "x6": x6, "y6": y6,
            "x": round(x6[-1], 2), "y": round(y6[-1], 2),
            "q0": qs[0], "q1": qs[-1], "q1_zh": QZH[qs[-1]], "qs": qs,
            "dx1": round(dx1, 2), "dy1": round(dy1, 2),
            "dx5": round(dx5, 2), "dy5": round(dy5, 2),
            "speed": round(speed, 2) if speed is not None else None,
            "consec": consec, "cross": cross, "diag": diag,
            "crossed_any": qs[0] != qs[-1],
            "up_right": bool(dx1 > 0 or dy1 > 0),
            "dir_arrow": ARROW[(sx, sy)],
        })

    rx, ry = avg_rank([s["x"] for s in stocks]), avg_rank([s["y"] for s in stocks])
    for s, a, b in zip(stocks, rx, ry):
        s["rk_c"] = round(0.5 * a + 0.5 * b, 2)

    strong, momentum, weak, downward = [], [], [], []
    for s in stocks:
        if not s["up_right"]:
            s["group"] = "downward"
            s["summary"] = sentence(s)
            s["note"] = note_line(s)
            downward.append(s["ticker"])
            continue
        if s["q1"] == "Leading" and s["dx1"] > 0 and s["dy1"] > 0 and (s["dy1"] >= 1.2 or s["dx1"] >= 0.5):
            s["group"] = "strong"
            s["summary"] = sentence_strong(s)
            s["note"] = note_line(s)
            strong.append(s)
        elif s["ticker"] in forced_weak:
            s["group"] = "weak"
            s["summary"] = sentence(s)
            s["note"] = note_line(s)
            weak.append(s)
        elif s["q1"] == "Improving" or (s["q1"] == "Lagging" and s["dy1"] >= 3.0 and s["dx1"] >= 0.8):
            s["group"] = "momentum"
            s["summary"] = sentence(s)
            s["note"] = note_line(s)
            momentum.append(s)
        else:
            s["group"] = "weak"
            s["summary"] = sentence(s)
            s["note"] = note_line(s)
            weak.append(s)

    strong.sort(key=lambda f: (f["rk_c"], -f["y"], -f["x"], f["ticker"]))
    momentum.sort(key=lambda f: (-f["y"], -f["x"], f["ticker"]))
    weak.sort(key=lambda f: (f["speed"] if f["speed"] is not None else 9e9, f["ticker"]))

    counts = {q: sum(1 for s in stocks if s["q1"] == q) for q in ["Leading", "Weakening", "Improving", "Lagging"]}
    out = {
        "status": "ready",
        "as_of": t_date,
        "benchmark": BENCHMARK,
        "list_name": "Futu Top20",
        "dates": dates6,
        "n_valid": len(stocks),
        "n_list": len(tickers),
        "quadrant_counts": counts,
        "headline": headline(stocks, strong, momentum, weak),
        "groups": {
            "strong": [s["ticker"] for s in strong],
            "momentum": [s["ticker"] for s in momentum],
            "weak": [s["ticker"] for s in weak],
            "downward": downward,
        },
        "skipped": skipped,
        "stocks": sorted(stocks, key=lambda s: -s["x"]),
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"RRG_JSON: {out_path} (as_of={t_date}, valid={len(stocks)}/{len(tickers)})")


if __name__ == "__main__":
    main()
