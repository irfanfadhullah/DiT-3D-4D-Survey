"""Build the survey evidence corpus from the paper-explainer catalog (all tracker rows; Parts 10-11 = scope 'background').
Reads only template_prompt/paper_tracker.csv, site/papers/<id>.json and work/<id>/doc.md."""
import csv, json, os, re, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
rows = list(csv.DictReader(open('template_prompt/paper_tracker.csv', encoding='utf-8-sig')))
def scope(part): return 'background' if part.startswith(('Part 10', 'Part 11')) else 'core 3D/4D'
SKIP_WORK = {'mvdream','cat3d','stable-virtual-camera','viewcrafter','nvs-solver','worldscore','l3de'}

def denoiser(fam):
    if 'DiT' in fam: return 'DiT'
    if 'U-Net' in fam: return 'U-Net'
    if {'diffusion','latent diffusion','rectified flow','flow matching'} & set(fam):
        return 'diffusion (transformer, non-DiT tag)' if 'transformer' in fam else 'diffusion (other)'
    return 'non-diffusion'

def ambiguities(i):
    """Section 6.3 items as stored by the converter in site/papers/<id>.json impl.ambiguities (format-independent)."""
    d = json.load(open(f'site/papers/{i}.json', encoding='utf-8'))
    out = []
    for it in (d.get('impl') or {}).get('ambiguities') or []:
        t = it.get('md') or it.get('title') or '' if isinstance(it, dict) else str(it)
        out.append(re.sub(r'\s+', ' ', t).strip())
    if out or i in SKIP_WORK:
        return out
    # fallback: doc.md section headed "...Ambiguities..." written as a table, numbered list or bullets
    for pth in (f'work/{i}/doc.md', f'examples/{i}/doc.md'):
        if os.path.exists(pth):
            doc = open(pth, encoding='utf-8').read(); break
    else:
        return out
    m = re.search(r'^#{2,4} [\d.]*\s*Ambiguities[^\n]*\n(.*?)(?=^#{2,3} |\Z)', doc, re.M | re.S)
    if not m:
        return out
    sec = m.group(1)
    rows = []
    for l in sec.splitlines():  # first table only
        if l.startswith('|'):
            if not re.match(r'^\|[\s:|-]+\|?$', l): rows.append(l)
        elif rows:
            break
    if len(rows) > 1:
        return [re.sub(r'\s+', ' ', r.strip('| ')).strip() for r in rows[1:]]  # skip header row
    lab = r'(?:\d+\.|[-*]|\**A\d+\.)'
    items = re.findall(r'^' + lab + r'\s+(.*?)(?=^' + lab + r'\s|\Z)', sec, re.M | re.S)
    return [re.sub(r'\s+', ' ', t).strip() for t in items]

def kind(t):
    tl = t.lower()
    if re.search(r'paper vs\.? code|code vs\.? paper|paper says .* code|the code (uses|has|sets|adds|omits)', tl): return 'paper-vs-code'
    if 'nominal' in tl or re.search(r'\bcounted\b', tl): return 'nominal vs counted size'
    if re.search(r'not (stated|specified|given)|paper (is )?silent|does not (state|say|specify)', tl): return 'paper silent'
    if re.search(r'typo|inconsisten|contradict|mismatch', tl): return 'paper inconsistency'
    return 'other'

corpus, amb = [], []
for x in rows:
    i = x['Web page id']; d = json.load(open(f'site/papers/{i}.json', encoding='utf-8')); m = d['meta']; t = m['tags']
    tot = sum(p['value'] for p in d.get('params') or [] if p.get('in_total', True) and isinstance(p.get('value'), (int, float)))
    rp = [(c['id'], c['reported_params']['value']) for c in d.get('configs', []) if c.get('reported_params')]
    w = i if os.path.isdir(f'work/{i}') else None
    items = ambiguities(i)
    for k, it in enumerate(items, 1):
        amb.append({'id': i, 'part': x['Part'], 'n': k, 'kind_heuristic': kind(it), 'text': it})
    corpus.append({
        'id': i, 'row': x['#'], 'scope': scope(x['Part']), 'part': x['Part'], 'title': x['Title'], 'year': m.get('year'), 'venue': m.get('venue'),
        'denoiser': denoiser(t.get('family', [])), 'family': '; '.join(t.get('family', [])),
        'representation': '; '.join(t.get('representation', [])), 'modality': '; '.join(t.get('modality', [])),
        'task': '; '.join(t.get('task', [])),
        'has_paper_text': bool(w and os.path.exists(f'work/{i}/src/paper.txt')),
        'has_code_clone': bool(w and os.path.isdir(f'work/{i}/src/repo')),
        'code_link': (m.get('links') or {}).get('code', ''),
        'stages': len(d.get('stages', [])),
        'params_default_config_sum': tot or '',
        'reported_params': '; '.join(f'{a}={b:.4g}' for a, b in rp),
        'n_ambiguities': len(items),
    })
os.makedirs('survey/out', exist_ok=True)
with open('survey/out/corpus.csv', 'w', newline='', encoding='utf-8') as f:
    wr = csv.DictWriter(f, fieldnames=list(corpus[0])); wr.writeheader(); wr.writerows(corpus)
with open('survey/out/ambiguities.jsonl', 'w', encoding='utf-8') as f:
    for a in amb: f.write(json.dumps(a, ensure_ascii=False) + '\n')
print(len(corpus), 'papers;', len(amb), 'ambiguity items')
print(collections.Counter(a['kind_heuristic'] for a in amb))
print(collections.Counter(c['denoiser'] for c in corpus))
