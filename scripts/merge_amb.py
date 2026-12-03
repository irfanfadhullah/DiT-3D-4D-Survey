"""Merge re-checked ambiguity categories (survey/tmp/amb/bK.out.jsonl) into survey/records/<id>.json.

Usage: python3 -I survey/merge_amb.py 0 1 2 ...
Validates each batch first (same line count, same (id, n) order as bK.jsonl, category in the enum); a batch that fails
validation is skipped entirely. Writes a per-batch change log to survey/out/amb_changes.jsonl (appends).
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, 'survey')
from check_record import ENUM  # noqa: E402

CATS = ENUM['amb_category']
AFFECTS = {'architecture', 'training', 'inference', 'evaluation', 'size', 'other'}


def load(p):
    return [json.loads(l) for l in open(p, encoding='utf-8') if l.strip()]


for k in sys.argv[1:]:
    inp, out = load(f'survey/tmp/amb/b{k}.jsonl'), load(f'survey/tmp/amb/b{k}.out.jsonl')
    errs = []
    if len(inp) != len(out):
        errs.append(f'line count {len(inp)} vs {len(out)}')
    for a, b in zip(inp, out):
        if (a['id'], a['n']) != (b.get('id'), b.get('n')):
            errs.append(f'order mismatch at {a["id"]} n={a["n"]} vs {b.get("id")} n={b.get("n")}'); break
        if b.get('category') not in CATS:
            errs.append(f'{b.get("id")} n={b.get("n")}: bad category {b.get("category")!r}')
    if errs:
        print(f'batch {k}: SKIPPED', errs[:5]); continue
    by_id = {}
    for b in out:
        by_id.setdefault(b['id'], {})[b['n']] = b
    changed = 0
    with open('survey/out/amb_changes.jsonl', 'a', encoding='utf-8') as log:
        for i, items in by_id.items():
            p = f'survey/records/{i}.json'
            r = json.load(open(p, encoding='utf-8'))
            for e in r['ambiguities']:
                b = items.get(e['n'])
                if not b:
                    continue
                if b['category'] != e['category']:
                    log.write(json.dumps({'batch': k, 'id': i, 'n': e['n'], 'old': e['category'], 'new': b['category'],
                                          'reason': b.get('reason', '')}, ensure_ascii=False) + '\n')
                    changed += 1
                e['category'] = b['category']
                if b.get('label'):
                    e['label'] = b['label']
                if b.get('affects') in AFFECTS:
                    e['affects'] = b['affects']
                e['rechecked'] = True
            json.dump(r, open(p, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    print(f'batch {k}: merged {len(out)} items, {changed} category changes, {len(by_id)} records')
