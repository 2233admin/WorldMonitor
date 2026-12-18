"""Fixed train/val split for the clean corpus.

Writes data/split.json: {"train": [ids], "val": [ids], "seed": 42, "created": "..."}
90/10 split, deterministic seed, ids stable across corpus rebuilds (items are
identified by id, not row index).
"""
import json
import random
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / "data" / "clean-corpus.jsonl"
OUT = ROOT / "data" / "split.json"
SEED = 42
VAL_FRAC = 0.10


def main() -> int:
    ids = [json.loads(l)["id"] for l in CORPUS.read_text(encoding="utf-8").splitlines() if l.strip()]
    rnd = random.Random(SEED)
    rnd.shuffle(ids)
    n_val = round(len(ids) * VAL_FRAC)
    payload = {
        "seed": SEED,
        "valFrac": VAL_FRAC,
        "created": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "train": sorted((str(i) for i in ids[n_val:])),
        "val": sorted((str(i) for i in ids[:n_val])),
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print(f"split: train={len(payload['train'])} val={len(payload['val'])} seed={SEED}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
