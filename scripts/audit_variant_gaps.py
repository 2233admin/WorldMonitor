"""Audit six variants for panels that have no local data feed in vite dev.

Parses src/config/panels.ts statically: per-variant enabled panel lists minus
the panels fed by local static snapshots (public/data/*.json via the aggregate
and weather exporters, plus tgb-hot). Output is the unfed list per variant.
Re-run after adding a feed: add the panel id to FED_PANELS below.

Positive control: finance must contain 'aggregated-sources' as enabled; if the
parser finds nothing there, the parser is broken, not the data. Fail loud.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PANELS_TS = ROOT / "src" / "config" / "panels.ts"

# Panels rendered from local static snapshots in vite dev (no /api backend).
FED_PANELS = {"aggregated-sources", "local-weather", "tgb-hot"}

VARIANTS = ["FULL", "TECH", "FINANCE", "COMMODITY", "ENERGY", "HAPPY"]


def parse_block(text, const_name):
    m = re.search(rf"const {const_name}_PANELS[^=]*=\s*\{{", text)
    if not m:
        raise SystemExit(f"parse fail: {const_name}_PANELS not found")
    start = m.end()
    # Block ends at the next top-level "const " after start.
    nxt = re.search(r"(?m)^const ", text[start:])
    block = text[start:start + nxt.start()] if nxt else text[start:]
    entries = []
    key_re = re.compile(r"(?m)^[ \t]*(?:'([^']+)'|([A-Za-z0-9_-]+)):\s*\{")
    matches = list(key_re.finditer(block))
    for i, km in enumerate(matches):
        key = km.group(1) or km.group(2)
        seg = block[km.start(): matches[i + 1].start() if i + 1 < len(matches) else len(block)]
        en = re.search(r"enabled:\s*(true|false)", seg)
        nm = re.search(r"name:\s*'([^']*)'", seg)
        entries.append({
            "key": key,
            "enabled": en.group(1) == "true" if en else True,
            "name": nm.group(1) if nm else "",
        })
    return entries


def main():
    text = PANELS_TS.read_text(encoding="utf-8")
    result = {}
    for v in VARIANTS:
        entries = parse_block(text, v)
        enabled = [e for e in entries if e["enabled"]]
        unfed = [e for e in enabled if e["key"] not in FED_PANELS]
        result[v] = (len(entries), len(enabled), unfed)
    # Positive control (Falsify the Negative): known fed panel must be found.
    fin_enabled = [e["key"] for e in parse_block(text, "FINANCE") if e["enabled"]]
    if "aggregated-sources" not in fin_enabled:
        raise SystemExit("positive control failed: aggregated-sources not parsed as enabled in FINANCE")
    for v in VARIANTS:
        total, enabled_n, unfed = result[v]
        print(f"== {v}: {total} defined, {enabled_n} enabled, {len(unfed)} unfed (native /api panels, blank in local dev)")
        for e in unfed:
            print(f"  - {e['key']}  ({e['name']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
