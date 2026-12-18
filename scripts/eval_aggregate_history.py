"""Replay eval for aggregate_sources over committed aggregated.json snapshots.

Cases: every git commit touching public/data/aggregated.json (production transcripts).
Grader: a section passes iff present in `sections` and non-empty (list/tuple len>0,
or dict with any non-empty value). Train = all but the last snapshot; test = last snapshot.
Run: python scripts/eval_aggregate_history.py
"""
import json
import subprocess
from collections import defaultdict

REPO = r'F:/projects/worldmonitor'


def snapshots():
    out = subprocess.run(
        ['git', '-C', REPO, 'log', '--follow', '--format=%H %ct', '--', 'public/data/aggregated.json'],
        capture_output=True, text=True, check=True).stdout.strip().splitlines()
    snaps = []
    for line in reversed(out):  # chronological
        sha = line.split()[0]
        body = subprocess.run(
            ['git', '-C', REPO, 'show', f'{sha}:public/data/aggregated.json'],
            capture_output=True, text=True).stdout
        try:
            snaps.append((sha[:8], json.loads(body)))
        except json.JSONDecodeError:
            continue
    return snaps


def nonempty(v):
    if isinstance(v, (list, tuple)):
        return len(v) > 0
    if isinstance(v, dict):
        return any(nonempty(x) for x in v.values())
    return v is not None


def main():
    snaps = snapshots()
    print(f'snapshots: {len(snaps)}')
    first_seen = {}
    stats = defaultdict(lambda: [0, 0])  # section -> [passes, total since first_seen]
    err_counts = defaultdict(int)
    for sha, doc in snaps:
        sections = doc.get('sections') or {}
        for name in (doc.get('errors') or {}):
            err_counts[name] += 1
        for name, val in sections.items():
            if name not in first_seen:
                first_seen[name] = sha
            stats[name][1] += 1
            if nonempty(val):
                stats[name][0] += 1
    # sections that vanished entirely from later snapshots also count as fails since first seen
    all_names = set(first_seen)
    for sha, doc in snaps:
        sections = doc.get('sections') or {}
        for name in all_names:
            if first_seen[name] != sha and snaps.index((sha, doc)) > snaps.index(next(s for s in snaps if s[0] == first_seen[name])):
                pass  # handled below via per-snapshot pass
    print('\nsection pass rates since first appearance (present+nonempty / snapshots):')
    # recompute totals as snapshots since first appearance for fairness
    idx = {sha: i for i, (sha, _) in enumerate(snaps)}
    for name in sorted(all_names):
        start = idx[first_seen[name]]
        total = len(snaps) - start
        passes = sum(1 for _, doc in snaps[start:] if nonempty((doc.get('sections') or {}).get(name)))
        print(f'{name:16s} {passes}/{total} = {passes/total:.2f}  errors_in={err_counts.get(name,0)}')
    last_sha, last = snaps[-1]
    lsec = last.get('sections') or {}
    print(f'\nheld-out last snapshot {last_sha}: sections={len(lsec)} '
          f'nonempty={sum(1 for v in lsec.values() if nonempty(v))} errors={last.get("errors") or {}}')


if __name__ == '__main__':
    main()
