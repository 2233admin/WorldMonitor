"""Fetch TDX JHZx news title indexes for a date window into worldmonitor data.

Usage: python fetch_tdx_history.py --end 2026-12-18 --start 2025-01-01 [--keys 2,3,4]
Walks editions day by day via tdx-cli news-zx jhzx_list (1s+ pacing), dedups by
upstream_id against both the out file and tgb-scraper's existing index.jsonl runs.
Rows: {id, source, title, text, createdAt, editionKey, infoType}
"""
import argparse
import json
import subprocess
import sys
import time
from datetime import date, timedelta
from pathlib import Path

TDX = r"F:/projects/tdxcli-rs/target/release/tdx-cli.exe"
OUT = Path("F:/projects/worldmonitor/data/tdx-jhzx-history.jsonl")
TGB_TDX = Path("F:/projects/tgb-scraper/data/news-roll/tdx-jhzx")
KEYS = ("2", "3", "4")
INFO_TYPE_NAMES = {201: "要闻", 202: "政策", 203: "市场", 206: "海外", 207: "公司"}


def tdx_items(edition: str, key: str) -> list[dict]:
    raw = subprocess.run(
        [TDX, "news-zx", "--query", "jhzx_list", "--key", key, "--date", edition, "--json"],
        capture_output=True, timeout=20, check=True).stdout
    doc = json.loads(raw)
    if not doc.get("ok"):
        raise ValueError(doc.get("error", {}).get("message", "not ok"))
    return doc["items"]


def load_seen() -> set[str]:
    seen: set[str] = set()
    for line in OUT.read_text(encoding="utf-8").splitlines() if OUT.exists() else []:
        seen.add(str(json.loads(line).get("id")))
    # reuse tgb-scraper verified indexes so we do not re-fetch what exists on disk
    for idx in TGB_TDX.glob("*/index.jsonl"):
        for line in idx.read_text(encoding="utf-8").splitlines():
            try:
                seen.add("tdx-jhzx-" + str(json.loads(line).get("upstream_id")))
            except Exception:
                continue
    return seen


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--end", required=True, help="YYYY-MM-DD (newest)")
    ap.add_argument("--start", required=True, help="YYYY-MM-DD (oldest)")
    ap.add_argument("--keys", default=",".join(KEYS))
    a = ap.parse_args()
    keys = tuple(k.strip() for k in a.keys.split(",") if k.strip())
    end = date.fromisoformat(a.end)
    start = date.fromisoformat(a.start)
    if end < start:
        raise SystemExit("--end must be >= --start")

    seen = load_seen()
    added = 0
    day = end
    with OUT.open("a", encoding="utf-8") as f:
        while day >= start:
            edition = day.strftime("%Y%m%d")
            for k in keys:
                try:
                    items = tdx_items(edition, k)
                except Exception as e:  # noqa: BLE001 - log, keep walking
                    print(f"{edition} key {k}: {type(e).__name__} {e}", file=sys.stderr)
                    time.sleep(2.0)
                    continue
                for it in items:
                    rid = "tdx-jhzx-" + str(it.get("rec_id"))
                    if rid in seen or not it.get("title"):
                        continue
                    seen.add(rid)
                    f.write(json.dumps({
                        "id": rid,
                        "source": f"tdx-jhzx-{k}",
                        "title": it["title"],
                        "text": it.get("content") or "",
                        "createdAt": f"{edition[:4]}-{edition[4:6]}-{edition[6:]}",
                        "editionKey": k,
                        "infoType": INFO_TYPE_NAMES.get(it.get("info_type"), str(it.get("info_type"))),
                    }, ensure_ascii=False) + "\n")
                    added += 1
                time.sleep(1.0)
            day -= timedelta(days=1)
            print(f"{edition}: +{added} total", file=sys.stderr)
    print(f"wrote {OUT} added={added}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
