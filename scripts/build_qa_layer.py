"""Build the OpenForesight-style question+answer layer on top of the clean corpus.

Input:  data/clean-corpus.jsonl + data/split.json (from build_clean_corpus.py)
Output: data/qa-layer.jsonl, one row per extractable QA pair:
  {"qa_id", "split", "question_title", "background", "resolution_criteria",
   "answer", "evidence", "article_maintext", "article_publish_date",
   "data_source", "resolution_date", "pattern"}

OpenForesight (Loughran & McDonald) organizes each unit as article +
resolvable question + verifiable answer. Here the "article" is one clean-corpus
news item; questions are template-extracted only when the text yields a
machine-checkable fact (percent change, money amount, policy actor, index
level, buyback/dividend event). Rows without a match are skipped and counted.
No network access, no price alignment.
"""
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / "data" / "clean-corpus.jsonl"
SPLIT = ROOT / "data" / "split.json"
OUT = ROOT / "data" / "qa-layer.jsonl"

PATTERN_DEFS = [
    # (pattern name, regex over full text, question template, answer builder)
    ("涨跌幅", re.compile(r"(?:下跌|上涨|跌|涨|下降|上升|收于?)\s*([\d.]+)%|([\d.]+)%"), None, None),
]

PCT = re.compile(r"(-?\d+(?:\.\d+)?)%")
MONEY = re.compile(r"([\d,.]+\s*(?:亿|万)?(?:元|美元|港元|人民币))")
BUYBACK = re.compile(r"回购([\d,.]+万?股)")
DIVIDEND = re.compile(r"派发|分红|派息|股息")
RATE = re.compile(r"(?:下调|上调|维持|降息|加息|降准)[^。；]{0,20}(?:利率|LPR|准备金率|逆回购)")
POLICY_ACTORS = ["央行", "中国人民银行", "美联储", "国务院", "发改委", "财政部", "证监会", "工信部", "商务部", "欧央行", "日本央行"]
POLICY = re.compile("(" + "|".join(POLICY_ACTORS) + ")")
DATA_RELEASE = re.compile(r"(?:公布|发布|数据显示|统计|\b(?:CPI|PPI|PMI|GDP)\b)")


def qa_pct(row, m):
    val = m.group(1)
    direction = "涨" if float(val) >= 0 else "跌"
    return {
        "question_title": f"文中提到的百分比为多少？",
        "answer": f"{val}%",
    }


def build_qa(row):
    text = f"{row['title']} {row['body']}"
    time = row.get("time") or ""
    date = time[:10] if len(time) >= 10 else ""
    base = {
        "article_maintext": row["body"],
        "article_publish_date": date,
        "data_source": "cn-sina-7x24 / tdx-jhzx（本地聚合清洗语料）",
        "resolution_date": date,
        "background": f"{date} {row['category']}类新闻，正文摘自快讯与公告流。",
        "resolution_criteria": "答案以 article_maintext 原文中的数值或实体为准；正文未出现则不可解析。",
    }
    out = []

    m = PCT.search(text)
    if m:
        val = float(m.group(1))
        q = "文本中出现的百分比数值是多少（含正负号）？"
        out.append({**base, "pattern": "涨跌幅", "question_title": q, "answer": f"{m.group(1)}%"})

    m = MONEY.search(text)
    if m:
        out.append({**base, "pattern": "金额", "question_title": "文本中出现的货币金额是多少？",
                    "answer": m.group(1).strip()})

    m = BUYBACK.search(text)
    if m:
        out.append({**base, "pattern": "回购", "question_title": "文中回购的股份数量是多少？",
                    "answer": m.group(1)})

    m = RATE.search(text)
    if m:
        seg = m.group(0)
        out.append({**base, "pattern": "利率动作", "question_title": "文中利率政策的动作方向是什么？",
                    "answer": seg[:30], "evidence": seg})

    m = POLICY.search(text)
    if m and DATA_RELEASE.search(text):
        out.append({**base, "pattern": "政策发布", "question_title": "哪一机构在文本中作为政策或数据发布主体出现？",
                    "answer": m.group(1)})
    elif m:
        out.append({**base, "pattern": "政策主体", "question_title": "文本中出现下列哪类政策主体？",
                    "answer": m.group(1)})

    m = DATA_RELEASE.search(text) and re.search(r"\b(CPI|PPI|PMI|GDP)\b", text)
    if m:
        out.append({**base, "pattern": "数据发布", "question_title": "文本中提到的经济数据指标是什么？",
                    "answer": m.group(1)})
    return out


def main():
    split = json.loads(SPLIT.read_text(encoding="utf-8"))
    train_ids, val_ids = set(map(str, split["train"])), set(map(str, split["val"]))

    per_pattern, per_split = Counter(), Counter()
    n_rows_with_qa, n_rows_skipped, n_total = 0, 0, 0
    with OUT.open("w", encoding="utf-8") as f, CORPUS.open(encoding="utf-8") as src:
        for line in src:
            row = json.loads(line)
            pairs = build_qa(row)
            if not pairs:
                n_rows_skipped += 1
                continue
            n_rows_with_qa += 1
            sid = str(row["id"])
            sp = "train" if sid in train_ids else ("val" if sid in val_ids else "unsplit")
            for p in pairs:
                n_total += 1
                per_pattern[p["pattern"]] += 1
                per_split[sp] += 1
                rec = {
                    "qa_id": f"qa-{row['id']}-{p['pattern']}",
                    "split": sp,
                    "question_title": p["question_title"],
                    "resolution_criteria": p["resolution_criteria"],
                    "answer": p["answer"],
                    "evidence": p.get("evidence", p["answer"]),
                    "article_maintext": p["article_maintext"],
                    "article_publish_date": p["article_publish_date"],
                    "data_source": p["data_source"],
                    "resolution_date": p["resolution_date"],
                    "pattern": p["pattern"],
                }
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    print(f"qa pairs: {n_total} from {n_rows_with_qa} rows; skipped {n_rows_skipped} rows without extractable fact")
    print(f"coverage: {n_rows_with_qa}/{n_rows_with_qa + n_rows_skipped}")
    print(f"per split: {dict(per_split)}")
    print(f"per pattern: {dict(per_pattern)}")


if __name__ == "__main__":
    raise SystemExit(main())
