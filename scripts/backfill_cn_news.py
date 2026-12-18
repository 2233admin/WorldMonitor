"""Sina CN news history store: backfill + incremental collect into data/cn-news-history.jsonl.

Two routes, both no-key:
- zhibo 7x24 feed (zhibo_id=152): ps=100 walks ~103 pages to a hard floor
  (~10.3k items, ~4.4 days), pages past the floor repeat the same tail.
- roll finance feed (pageid=153&lid=2509): page 1..~53 to its floor (~12-15
  window, ~2.5 days today, grows as the feed ages).

Modes:
  python backfill_cn_news.py            # full backfill: rewrite file from zhibo (103 pages)
  python backfill_cn_news.py --inc      # incremental: append new items from zhibo p1 + roll p1..10
                                        # (no duplicates; run daily via schedule)
"""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "cn-news-history.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
ZHIBO_URL = "https://zhibo.sina.com.cn/api/zhibo/feed?page={p}&page_size=100&zhibo_id=152&tag_id=0"
ROLL_URL = "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2509&num=50&page={p}"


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


def zhibo_items(page: int) -> list[dict]:
    d = json.loads(get(ZHIBO_URL.format(p=page)))
    items = d["result"]["data"]["feed"]["list"]
    out = []
    for it in items:
        text = re.sub(r"\s+", " ", it.get("rich_text") or "").strip()
        if text:
            out.append({
                "id": it["id"],
                "time": it.get("create_time", ""),
                "text": text,
                "tags": [t.get("name", "") for t in (it.get("tag") or []) if t.get("name")],
            })
    return out


def roll_items(page: int) -> list[dict]:
    d = json.loads(get(ROLL_URL.format(p=page)))
    rows = (d.get("result") or {}).get("data") or []
    out = []
    for it in rows:
        title = re.sub(r"\s+", " ", it.get("title") or "").strip()
        intro = re.sub(r"\s+", " ", it.get("intro") or "").strip()
        text = f"{title} {intro}".strip()
        if not text:
            continue
        ts = it.get("ctime")
        out.append({
            "id": f"roll-{it.get('docid') or it.get('oid') or title}",
            "time": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(int(ts))) if ts else "",
            "text": text,
            "tags": ["滚新闻"],
        })
    return out


def load_seen() -> tuple[set[str], list[dict]]:
    rows = []
    if OUT.exists():
        for l in OUT.read_text(encoding="utf-8").splitlines():
            if l.strip():
                rows.append(json.loads(l))
    return {r["id"] for r in rows}, rows


def write_all(rows: list[dict]) -> int:
    rows.sort(key=lambda r: r["time"], reverse=True)
    with OUT.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return len(rows)


def full_backfill(pages: int = 103) -> int:
    seen, rows = load_seen()  # full rewrite keeps existing store (incl. roll rows) and dedups the zhibo walk against it
    floor_sig = None
    for page in range(1, pages + 1):
        try:
            items = zhibo_items(page)
        except Exception as e:  # noqa: BLE001 - log and continue
            print(f"page {page}: {type(e).__name__} {e}", file=sys.stderr)
            time.sleep(2.0)
            continue
        if not items:
            break
        sig = (items[0]["id"], items[-1]["id"])
        if sig == floor_sig:
            break  # clamp reached, repeating tail
        floor_sig = sig
        rows.extend(r for r in items if r["id"] not in seen)
        time.sleep(1.2)
    n = write_all(rows)
    print(f"wrote {OUT} items={n}")
    return 0


def incremental() -> int:
    seen, rows = load_seen()
    added = 0
    # newest zhibo pages until a page yields nothing new
    for page in range(1, 6):
        try:
            items = zhibo_items(page)
        except Exception as e:  # noqa: BLE001
            print(f"zhibo p{page}: {type(e).__name__} {e}", file=sys.stderr)
            time.sleep(2.0)
            continue
        fresh = [r for r in items if r["id"] not in seen]
        seen.update(r["id"] for r in fresh)
        rows.extend(fresh)
        added += len(fresh)
        if not fresh:
            break
        time.sleep(1.0)
    # roll: deep pages carry independent history, pull a fixed window
    for page in range(1, 11):
        try:
            items = roll_items(page)
        except Exception as e:  # noqa: BLE001
            print(f"roll p{page}: {type(e).__name__} {e}", file=sys.stderr)
            time.sleep(2.0)
            continue
        fresh = [r for r in items if r["id"] not in seen]
        seen.update(r["id"] for r in fresh)
        rows.extend(fresh)
        added += len(fresh)
        if not items:
            break
        time.sleep(0.6)
    n = write_all(rows)
    print(f"incremental: added={added} total={n}")
    return 0


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if "--inc" in sys.argv:
        raise SystemExit(incremental())
    raise SystemExit(full_backfill(int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 103))
