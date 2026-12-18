"""Clean the backfilled sina 7x24 news into a structured corpus (no price labels).

Input:  data/cn-news-history.jsonl (raw backfill)
Output: data/clean-corpus.jsonl, one row per unique news item:
  {"id", "time", "title", "body", "tags", "category", "entities", "norm"}

Cleaning steps:
- normalize: strip zero-width chars, collapse whitespace, fullwidth -> halfwidth
  for ASCII/digits, unify dashes.
- title/body split: sina puts a bracket headline 【...】 in front of the body —
  extract it as title, remainder as body.
- near-duplicate removal: same normalized title, or same (first 40 chars of body
  + same minute) -> keep the first occurrence. Reports dedup counts.
- category: from official sina tags (公司/市场/国际/宏观/焦点/其他); multi-tag
  kept verbatim in tags, primary = first tag.
- entities: rule-based — bracketed title, percents, money amounts, company names
  via suffix pattern, policy lexicon, index lexicon.

No network access; runs offline on the backfill file.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HIST = ROOT / "data" / "cn-news-history.jsonl"
OUT = ROOT / "data" / "clean-corpus.jsonl"

POLICY_WORDS = [
    "央行", "降准", "降息", "加息", "LPR", "逆回购", "国务院", "发改委", "财政部",
    "证监会", "工信部", "关税", "制裁", "出口管制", "油价", "美联储", "GDP", "CPI",
    "PMI", "社融", "M2", "两会", "十五五", "财政政策", "货币政策", "房地产",
]
INDEX_WORDS = ["上证指数", "沪深300", "恒生指数", "创业板", "科创50", "纳斯达克", "标普500", "道琼斯"]
CATEGORIES = ["公司", "市场", "国际", "宏观", "焦点", "其他"]

ZW = re.compile(r"[\u200b\u200c\u200d\ufeff]")


def normalize(text: str) -> str:
    text = ZW.sub("", text)
    text = unicodedata.normalize("NFKC", text)  # fullwidth->halfwidth for ascii/digits, keep CJK
    text = text.replace("－", "-").replace("–", "-").replace("—", "-")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def extract_entities(text: str, title: str) -> dict:
    return {
        "title": title,
        "pcts": re.findall(r"(-?\d+(?:\.\d+)?)%", text)[:6],
        "money": ["".join(m) for m in re.findall(r"([\d.]+)(?:亿|万)?(元|美元|港元)", text)][:4],
        "companies": list(dict.fromkeys(re.findall(r"([\u4e00-\u9fa5A-Za-z]{2,10})(?:股份|集团|控股|科技|证券|银行|能源|汽车)", text)))[:6],
        "policy": [w for w in POLICY_WORDS if w in text],
        "indices": [w for w in INDEX_WORDS if w in text],
    }


def main() -> int:
    rows = [json.loads(l) for l in HIST.read_text(encoding="utf-8").splitlines() if l.strip()]
    # TDX title-only history: same clean schema, createdAt day precision, infoType as tag
    tdx_rows = []
    for line in (ROOT / "data" / "tdx-jhzx-history.jsonl").read_text(encoding="utf-8").splitlines() if (ROOT / "data" / "tdx-jhzx-history.jsonl").exists() else []:
        t = json.loads(line)
        tdx_rows.append({
            "id": t["id"],
            "time": t.get("createdAt", ""),
            "text": t.get("title", ""),
            "tags": [t.get("infoType") or "其他"],
        })
    # tgb-scraper already-verified TDX index (72k rows, 2025-01..2026-12): same schema
    import glob
    for idx in glob.glob(str(ROOT.parent / "tgb-scraper" / "data" / "news-roll" / "tdx-jhzx" / "*" / "index.jsonl")):
        for line in Path(idx).read_text(encoding="utf-8").splitlines():
            t = json.loads(line)
            tdx_rows.append({
                "id": "tdx-jhzx-" + str(t.get("upstream_id", t.get("source_id", ""))),
                "time": t.get("edition_date", ""),
                "text": t.get("title", ""),
                "tags": [t.get("info_type") or "其他"],
            })
    # dedup by id (fetched rows overlap tgb index upstream_ids)
    rows.extend({r["id"]: r for r in reversed(tdx_rows)}.values())
    print(f"input rows: {len(rows)} (tdx: {len(tdx_rows)})")

    seen_titles: set[str] = set()
    seen_body_min: set[str] = set()
    n_dup_title = n_dup_body = 0
    n_written = 0
    cat_counts = dict.fromkeys(CATEGORIES, 0)

    with OUT.open("w", encoding="utf-8") as f:
        for r in rows:
            text = normalize(r.get("text") or "")
            if not text:
                continue
            m = re.match(r"【([^】]{2,60})】\s*", text)
            title = m.group(1).strip() if m else ""
            body = text[m.end():] if m else text
            if not body:
                body = title  # bracket-only one-liners

            tkey = title or body[:40]
            if tkey in seen_titles:
                n_dup_title += 1
                continue
            bkey = f"{body[:40]}|{r.get('time', '')[:16]}"
            if bkey in seen_body_min:
                n_dup_body += 1
                continue
            seen_titles.add(tkey)
            seen_body_min.add(bkey)

            tags = [t for t in r.get("tags", []) if t]
            primary = tags[0] if tags else "其他"
            if primary not in cat_counts:
                primary = "其他"
            cat_counts[primary] += 1

            rec = {
                "id": r["id"],
                "time": r["time"],
                "title": title,
                "body": body,
                "tags": tags or ["其他"],
                "category": primary,
                "entities": extract_entities(f"{title} {body}", title),
                "norm": {"len": len(text), "hadTitle": bool(m)},
            }
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            n_written += 1

    print(f"wrote {OUT} rows={n_written}")
    print(f"dedup: dup_title={n_dup_title} dup_body_minute={n_dup_body}")
    print(f"categories: {cat_counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
