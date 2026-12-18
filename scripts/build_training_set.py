"""Build a training set from backfilled sina 7x24 news + Polymarket probability series.

Output: data/training-set.jsonl
  {"id", "time", "text", "tags", "entities": {...}, "matched": {"slug", "question"},
   "yesAt": price right after the news, "yesFwd1h", "yesFwd6h", "label"}
  label in {up, down, flat} = sign of yesFwd6h - yesAt (threshold 0.5pt).

Entity extraction is deliberately rule-based (regex + lexicon, no model): title in
brackets, percents, money amounts, index/company/policy keywords.
"""
import json
import re
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HIST = ROOT / "data" / "cn-news-history.jsonl"
OUT = ROOT / "data" / "training-set.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

POLICY_WORDS = [
    "央行", "降准", "降息", "加息", "LPR", "逆回购", "国务院", "发改委", "财政部",
    "证监会", "工信部", "关税", "制裁", "出口管制", "油价", "美联储", "GDP", "CPI",
    "PMI", "社融", "M2", "两会", "十五五", "财政政策", "货币政策", "房地产",
]
INDEX_WORDS = ["上证指数", "沪深300", "恒生指数", "创业板", "科创50", "纳斯达克", "标普500", "道琼斯"]


def get(url: str, timeout: int = 25, retry: int = 2) -> str:
    last = None
    for i in range(retry + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = e
            if i == retry:
                raise
            time.sleep(1.5)
    raise last


def extract_entities(text: str) -> dict:
    title = ""
    m = re.match(r"【([^】]{2,40})】", text)
    if m:
        title = m.group(1)
    return {
        "title": title,
        "pcts": re.findall(r"(\d+(?:\.\d+)?)%", text)[:6],
        "money": re.findall(r"([\d.]+)(亿|万|万亿元|亿美元|亿元|万元)", text)[:4],
        "companies": list(dict.fromkeys(re.findall(r"([\u4e00-\u9fa5A-Za-z]{2,10})(?:股份|集团|控股|科技|证券|银行|能源|汽车)", text)))[:6],
        "policy": [w for w in POLICY_WORDS if w in text],
        "indices": [w for w in INDEX_WORDS if w in text],
    }


def market_price_series(token_id: str, start: int, end: int) -> list[dict]:
    # v2 API caps a single call at 15 days; one 6-day window is enough for our 4.4-day history.
    url = f"https://data-api.polymarket.com/v2/prices-history?token_id={token_id}&start={start}&end={end}&bucket_seconds=600&limit=900"
    j = json.loads(get(url))
    return j.get("data", [])


def main() -> int:
    rows = [json.loads(l) for l in HIST.read_text(encoding="utf-8").splitlines() if l.strip()]
    print(f"news rows: {len(rows)}")

    # Align against high-volume active markets (probability series over the news window).
    markets = json.loads(get("https://gamma-api.polymarket.com/markets?closed=false&limit=25&order=volume24hr&ascending=false"))
    end = int(time.time())
    start = end - 6 * 86400
    series_by_token = {}
    meta_by_token = {}
    for m in markets:
        try:
            toks = json.loads(m["clobTokenIds"])
            s = market_price_series(toks[0], start, end)
            if s:
                series_by_token[toks[0]] = s
                meta_by_token[toks[0]] = m
        except Exception as e:  # noqa: BLE001
            print(f"series {m.get('slug')}: {type(e).__name__}", file=sys.stderr)
        time.sleep(0.4)
    print(f"markets with series: {len(series_by_token)}")

    n_written = 0
    n_matched = 0
    with OUT.open("w", encoding="utf-8") as f:
        for r in rows:
            ts = datetime.strptime(r["time"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc).timestamp() - 8 * 3600  # feed is Beijing time
            ents = extract_entities(r["text"])
            rec = {"id": r["id"], "time": r["time"], "text": r["text"], "tags": r.get("tags", []),
                   "entities": ents, "matched": None, "yesAt": None, "yesFwd1h": None, "yesFwd6h": None, "label": None}
            # heuristic market match: policy/keyword overlap on question text
            best, best_score = None, 0
            qwords = set(re.findall(r"[A-Za-z]{3,}", r["text"].lower()))
            for tok, m in meta_by_token.items():
                q = (m.get("question") or "").lower()
                score = sum(1 for w in qwords if w in q)
                if score > best_score:
                    best, best_score = tok, score
            if best:
                s = series_by_token[best]
                before = [p for p in s if p["timestamp"] <= ts]
                after1 = [p for p in s if ts <= p["timestamp"] <= ts + 3600]
                after6 = [p for p in s if ts <= p["timestamp"] <= ts + 6 * 3600]
                if before and after6:
                    m = meta_by_token[best]
                    yes0 = before[-1]["price"]
                    y1 = after1[-1]["price"] if after1 else None
                    y6 = after6[-1]["price"]
                    rec.update({
                        "matched": {"slug": m.get("slug"), "question": m.get("question")},
                        "yesAt": yes0, "yesFwd1h": y1, "yesFwd6h": y6,
                        "label": ("up" if y6 - yes0 > 0.005 else "down" if y6 - yes0 < -0.005 else "flat"),
                    })
                    n_matched += 1
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            n_written += 1
    print(f"wrote {OUT} rows={n_written} matched={n_matched}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
