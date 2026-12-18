"""Backfill sina 7x24 live feed history into data/cn-news-history.jsonl.

Probed 2026-12-18: page param depth far exceeds page_info.totalPage; ps=100 walks
~103 pages down to a hard floor (~10.3k items, ~4.4 days), pages past the floor
repeat the same tail. Rapid consecutive requests can 504 -> 1.2s interval + retry.
"""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "cn-news-history.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def get(url: str, timeout: int = 25, retry: int = 2) -> str:
    last = None
    for i in range(retry + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001 - retry any transport error
            last = e
            if i == retry:
                raise
            time.sleep(1.5)
    raise last


def main(pages: int = 103) -> int:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    seen: set[str] = set()
    total = 0
    floor_sig = None
    with OUT.open("w", encoding="utf-8") as f:
        for page in range(1, pages + 1):
            url = f"https://zhibo.sina.com.cn/api/zhibo/feed?page={page}&page_size=100&zhibo_id=152&tag_id=0"
            try:
                d = json.loads(get(url))
            except Exception as e:  # noqa: BLE001 - log and continue
                print(f"page {page}: {type(e).__name__} {e}", file=sys.stderr)
                time.sleep(2.0)
                continue
            items = d["result"]["data"]["feed"]["list"]
            if not items:
                break
            sig = (items[0]["id"], items[-1]["id"])
            if sig == floor_sig:
                break  # clamp reached, repeating tail
            floor_sig = sig
            for it in items:
                text = re.sub(r"\s+", " ", it.get("rich_text") or "").strip()
                if not text or it["id"] in seen:
                    continue
                seen.add(it["id"])
                rec = {
                    "id": it["id"],
                    "time": it.get("create_time", ""),
                    "text": text,
                    "tags": [t.get("name", "") for t in (it.get("tag") or []) if t.get("name")],
                }
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                total += 1
            if page % 10 == 0:
                print(f"page {page}: cumulative {total}")
            time.sleep(1.2)
    print(f"wrote {OUT} items={total}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(int(sys.argv[1]) if len(sys.argv) > 1 else 103))
