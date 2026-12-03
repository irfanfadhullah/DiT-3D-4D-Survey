"""Automated QA scan over survey/records/*.json -> survey/out/qa_flags.jsonl (+ summary on stdout).

Flags (heuristics; every flag needs a human/agent look, none is auto-fixed):
  cut_quote        quote ends with '-' or looks cut mid-word
  short_quote      quote has < 25 letters/digits (weak evidence)
  weak_limitation  key_limitation present but contains no limitation/weakness wording
  assumed_missing  quote or value says "assum…" / src is code, but the value lacks "assumed": true
  size_mismatch    record size_params has no number in common with the page parameter totals / reported sizes
  generator_odd    a generators entry whose denoiser_type is "none" or objective "regression (no generative model)"
  record_missing   corpus id with no record
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
LIMIT_WORDS = re.compile(r'limit|fail|cannot|can not|unable|struggl|future work|not (yet )?(able|support|address|explor)|'
                         r'only|restrict|constrain|drawback|weak|challeng|degrad|artifact|expensive|slow|costly|lack|'
                         r'remain|leave|left|difficult|error|inconsisten|bias|insufficient|requir|depend|not |no |low|narrow|worse|poor|fewer|less|small|'
                         r'memory|limited|cost|time|domain|generali|hallucin|blur|miss', re.I)


def nums(s):
    return {n.replace(',', '') for n in re.findall(r'\d+(?:[.,]\d+)*', str(s)) if len(n.replace(',', '').replace('.', '')) >= 2}


def walk(o, path=''):
    if isinstance(o, dict):
        if 'value' in o:
            yield path, o
        for k, v in o.items():
            yield from walk(v, f'{path}.{k}')
    elif isinstance(o, list):
        for k, v in enumerate(o):
            yield from walk(v, f'{path}[{k}]')


corpus = {r['id']: r for r in csv.DictReader(open('survey/out/corpus.csv', encoding='utf-8'))}
flags = []


def flag(i, kind, path, detail):
    flags.append({'id': i, 'flag': kind, 'path': path, 'detail': detail[:300]})


for i, row in corpus.items():
    p = f'survey/records/{i}.json'
    if not os.path.exists(p):
        flag(i, 'record_missing', '', ''); continue
    r = json.load(open(p, encoding='utf-8'))
    for path, e in walk(r):
        q = str(e.get('quote', '') or '')
        v = e.get('value')
        if q:
            nq = re.sub(r'[^A-Za-z0-9]', '', q)
            if q.rstrip().endswith('-') or re.search(r'[a-z]{1,3}$', q.strip()) and len(q.strip().split()[-1]) <= 3 and not q.strip()[-1].isdigit():
                if q.rstrip().endswith('-'):
                    flag(i, 'cut_quote', path, q)
            if len(nq) < 25:
                flag(i, 'short_quote', path, q)
        src = str(e.get('src', ''))
        if (re.search(r'assum', q + ' ' + str(v), re.I) or src.startswith('code')) and not e.get('assumed') \
                and v not in ('not specified', 'not applicable'):
            flag(i, 'assumed_missing', path, f'{src} | {str(v)[:120]}')
    kl = ((r.get('survey_notes') or {}).get('key_limitation') or {})
    if kl.get('value') not in (None, 'not specified', 'not applicable') and not LIMIT_WORDS.search(str(kl.get('value')) + ' ' + str(kl.get('quote', ''))):
        flag(i, 'weak_limitation', 'survey_notes.key_limitation', str(kl.get('value')))
    # page sizes: default-config sum and reported sizes, parsed as floats (corpus uses 6.75e+08 style)
    vals = []
    for t in re.findall(r'[\d.]+e[+-]?\d+|\d+(?:\.\d+)?', str(row.get('params_default_config_sum', '')) + ' ' + str(row.get('reported_params', ''))):
        try: vals.append(float(t))
        except ValueError: pass
    page_nums, alt = set(), set()
    for x in vals:
        if x > 1e6:
            page_nums.add(f'{x:.0f}')
            alt |= {f'{x/1e6:.0f}', f'{x/1e6:.1f}', f'{x/1e6:.2f}', f'{x/1e9:.1f}', f'{x/1e9:.2f}', f'{x/1e9:.0f}'}
    for g in r.get('generators') or []:
        sp = (g.get('size_params') or {}).get('value')
        if sp not in (None, 'not specified', 'not applicable') and page_nums and not (nums(sp) & (page_nums | alt)):
            flag(i, 'size_mismatch', f'generators[{g.get("stage")}].size_params', f'record {sp} | page {sorted(page_nums)[:4]}')
        if (g.get('denoiser_type') or {}).get('value') == 'none' or (g.get('objective') or {}).get('value') == 'regression (no generative model)':
            flag(i, 'generator_odd', f'generators[{g.get("stage")}]', str((g.get('denoiser_type') or {}).get('value')))

os.makedirs('survey/out', exist_ok=True)
with open('survey/out/qa_flags.jsonl', 'w', encoding='utf-8') as f:
    for x in flags:
        f.write(json.dumps(x, ensure_ascii=False) + '\n')
from collections import Counter
c = Counter(x['flag'] for x in flags)
print(len(flags), 'flags over', len({x['id'] for x in flags}), 'records'); print(dict(c))
if '-v' in sys.argv:
    for x in flags[:60]:
        print(x)
