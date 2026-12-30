#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TVA 財經日報 Web Publisher for LokiRS unified site (https://kawai2342006.github.io/LokiRS/daily.html).

Merges Job A (05:30 HKT) + Job C (05:55 HKT RRG) into tva/data/YYYY-MM-DD.json,
updates tva/data/index.json, and optionally pushes to kawai2342006/LokiRS (triggers
the fast static/TVA GitHub Pages deploy path in ~30s without re-scraping 596 stocks).

Zero external dependencies (Python 3.9+ stdlib only).

Usage:
  python3 tva/scripts/publish_tva_report.py job_a /tmp/tva_web_data.json --push
  python3 tva/scripts/publish_tva_report.py job_c /tmp/rrg_web_data.json --mobius-note "一句跨組點評" --push
"""
import argparse
import json
import math
import os
import subprocess
import sys
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "tva" / "data"
INDEX_PATH = DATA_DIR / "index.json"
DEFAULT_DAILY_URL = os.environ.get(
    "TVA_DAILY_URL",
    "https://kawai2342006.github.io/LokiRS/daily.html",
)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"


def enrich_index_sparklines(payload: dict):
    """Auto-populate 21-day Yahoo Finance sparkline & 5D% for Hero KPI tiles if absent."""
    target = payload.get("report_date")
    if not target:
        return
    ny = timezone(timedelta(hours=-5))
    for idx in payload.get("indices", []):
        if idx.get("sparkline") and len(idx["sparkline"]) >= 5:
            continue
        sym = idx.get("symbol")
        if not sym:
            continue
        try:
            url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.request.quote(sym)}?interval=1d&range=3mo"
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=15) as r:
                data = json.loads(r.read().decode("utf-8"))
            res = data["chart"]["result"][0]
            ts = res.get("timestamp") or []
            closes = res["indicators"]["quote"][0]["close"]
            pts = []
            for t, c in zip(ts, closes):
                if c is None or (isinstance(c, float) and math.isnan(c)):
                    continue
                d = datetime.fromtimestamp(t, tz=ny).strftime("%Y-%m-%d")
                if d <= target:
                    pts.append((d, round(float(c), 2)))
            tail = pts[-21:]
            vals = [v for _, v in tail]
            if len(vals) >= 2:
                idx["sparkline"] = vals
                idx["spark_dates"] = [d for d, _ in tail]
            if len(vals) >= 6 and vals[-6] != 0 and idx.get("pct_5d") is None:
                idx["pct_5d"] = round((vals[-1] / vals[-6] - 1.0) * 100.0, 2)
        except Exception:
            continue


def hkt_now_str():
    return datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M HKT")


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def update_index(report: dict):
    manifest = load_json(INDEX_PATH) if INDEX_PATH.exists() else {"latest": "", "reports": []}
    date = report["report_date"]
    spx_pct = None
    for idx in report.get("indices", []):
        if "S&P" in str(idx.get("name", "")) or idx.get("symbol") == "^GSPC":
            spx_pct = idx.get("pct")
            break
    entry = {
        "date": date,
        "date_hk": report.get("report_date_hk", date),
        "issue_no": report.get("issue_no", ""),
        "headline": report.get("headline", ""),
        "spx_pct": spx_pct,
        "has_rrg": bool(report.get("rrg", {}).get("status") == "ready"),
    }
    others = [r for r in manifest.get("reports", []) if r.get("date") != date]
    reports = sorted([entry] + others, key=lambda x: x["date"], reverse=True)
    manifest["reports"] = reports
    manifest["latest"] = reports[0]["date"] if reports else date
    save_json(INDEX_PATH, manifest)
    return manifest


def git_push(commit_msg: str):
    def run(cmd):
        res = subprocess.run(cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"{' '.join(cmd)} failed:\n{res.stderr or res.stdout}")
        return res.stdout.strip()

    # Rebase cleanly against LokiRS scheduled snapshot commits
    subprocess.run(["git", "pull", "--rebase", "--autostash", "origin", "main"],
                   cwd=str(REPO_ROOT), capture_output=True, text=True)
    run(["git", "add", "tva/data/"])
    status = run(["git", "status", "--porcelain", "tva/data/"])
    if not status:
        print("GIT: no changes to commit")
        return
    run(["git", "commit", "-m", commit_msg])
    for attempt in range(1, 4):
        res = subprocess.run(["git", "push", "origin", "main"], cwd=str(REPO_ROOT), capture_output=True, text=True)
        if res.returncode == 0:
            print(f"GIT_PUSH: OK ({commit_msg})")
            return
        if attempt == 3:
            raise RuntimeError(f"git push failed after 3 attempts:\n{res.stderr or res.stdout}")
        subprocess.run(["git", "pull", "--rebase", "--autostash", "origin", "main"],
                       cwd=str(REPO_ROOT), capture_output=True, text=True)


def cmd_job_a(args):
    payload = load_json(Path(args.json_path))
    date = payload.get("report_date")
    if not date:
        raise SystemExit("ERROR: missing report_date in Job A JSON")

    target = DATA_DIR / f"{date}.json"
    if target.exists() and not payload.get("rrg"):
        existing = load_json(target)
        if existing.get("rrg", {}).get("status") == "ready":
            payload["rrg"] = existing["rrg"]

    payload.setdefault("schema_version", "1.0")
    payload.setdefault("rrg", {"status": "pending"})
    enrich_index_sparklines(payload)
    payload["updated_at_hkt"] = hkt_now_str()

    save_json(target, payload)
    update_index(payload)
    print(f"SAVED: {target}")
    if args.push:
        git_push(f"report(job-a): {date} TVA daily market report")
    print(f"URL: {DEFAULT_DAILY_URL}?date={date}")


def cmd_job_c(args):
    rrg = load_json(Path(args.json_path))
    date = args.date or rrg.get("as_of")
    if not date:
        raise SystemExit("ERROR: missing as_of date in RRG JSON")

    if args.mobius_note:
        rrg["mobius_note"] = args.mobius_note.strip()
    rrg["status"] = "ready"

    target = DATA_DIR / f"{date}.json"
    if target.exists():
        report = load_json(target)
    else:
        report = {
            "schema_version": "1.0",
            "report_date": date,
            "report_date_hk": date,
            "headline": f"{date} RRG 相對強弱輪動快報",
            "summary_one_liner": rrg.get("mobius_note") or rrg.get("headline", ""),
            "indices": [],
            "news": [],
        }

    report["rrg"] = rrg
    report["updated_at_hkt"] = hkt_now_str()
    save_json(target, report)
    update_index(report)
    print(f"MERGED_RRG: {target}")
    if args.push:
        git_push(f"report(job-c): merge {date} RRG rotation data")
    print(f"URL: {DEFAULT_DAILY_URL}?date={date}#sec-rrg")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    pa = sub.add_parser("job_a", help="Publish Job A daily report JSON")
    pa.add_argument("json_path")
    pa.add_argument("--push", action="store_true")
    pa.set_defaults(func=cmd_job_a)

    pc = sub.add_parser("job_c", help="Merge Job C RRG JSON into report")
    pc.add_argument("json_path")
    pc.add_argument("--date", help="Override target report date (YYYY-MM-DD)")
    pc.add_argument("--mobius-note", default="")
    pc.add_argument("--push", action="store_true")
    pc.set_defaults(func=cmd_job_c)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
