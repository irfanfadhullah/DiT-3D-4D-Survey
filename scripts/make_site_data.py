"""Build the project website's data file from the evidence records.
Output: <repo>/docs/data/papers.json (argv[1] = repo staging dir). Only public, paper-derived fields are exported:
no private links (the explainer artifacts are private), no paper texts. Each value keeps its source and verbatim quote,
so the site can show the evidence behind every field.
Run: python3 -I survey/paper/scripts/make_site_data.py survey/repo"""
import collections, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.chdir(ROOT)
OUT = os.path.join(sys.argv[1], 'docs', 'data')
os.makedirs(OUT, exist_ok=True)
v = lambda x: x.get('value') if isinstance(x, dict) else x

# titles / authors / venue from refs.bib (clean titles)
bib = open('survey/paper/refs.bib', encoding='utf-8').read()
BIB = {}
for m in re.finditer(r'@\w+\{([^,]+),(.*?)\n\}', bib, re.S):
    k, body = m.group(1), m.group(2)
    def fld(name):
        mm = re.search(r'\b' + name + r'\s*=\s*\{(.*?)\},?\s*\n', body, re.S)
        return re.sub(r'[{}]', '', mm.group(1)).replace('\\&', '&').replace('\\$', '$').replace('\\"u', 'ü').replace('\\_', '_').strip() if mm else ''
    BIB[k] = {'title': re.sub(r'\s+', ' ', fld('title')), 'author': re.sub(r'\s+', ' ', fld('author'))}

SEC_NUM = {'Foundations': 3, '2D-to-3D transfer': 5, 'Native 3D latents': 6, 'Gaussian-splatting generation': 7, '4D': 8,
           'Generative reconstruction': 9, 'Pose, localisation and SLAM': 10, 'Datasets and benchmarks': 11}
SEC_NAME = {'Pose, localisation and SLAM': 'Pose, localization and SLAM'}
LOCUS = {'test-time optimisation or distillation': 'test-time optimization or distillation',
         'explicit 3D/4D representation optimised': 'explicit 3D/4D fit (per scene)'}
KIND = {'optimisation / SLAM': 'optimization / SLAM'}
ROW = {  # what the denoiser operates on (map rows)
    'image/video latents': 0, 'native 3D latents': 1, 'explicit primitives': 2, 'cameras / pointmaps': 3, 'other': 4}


def row_of(r, sec):
    if sec in ('Native 3D latents',):
        return 'native 3D latents'
    if sec == 'Gaussian-splatting generation':
        return 'explicit primitives'
    if sec == 'Pose, localisation and SLAM':
        return 'cameras / pointmaps'
    if sec == 'Datasets and benchmarks':
        return 'other'
    if sec == '4D':
        loc = next((v(c) for c in r['consistency_locus'] if c.get('primary')), '')
        return 'native 3D latents' if 'native' in loc else 'image/video latents'
    return 'image/video latents'


def mode_of(r):
    m = str(v((r.get('setup') or {}).get('inference_mode')) or '').lower()
    if m.startswith('online'):
        return 'online'
    if m.startswith('feed') and ('per-scene' in m or 'optimis' in m or 'per-frame' in m):
        return 'feed-forward + per-scene opt.'
    if m.startswith('per-scene'):
        return 'per-scene optimization'
    if m.startswith('feed'):
        return 'feed-forward'
    return 'n/a'


def obs_of(r):
    """Position on the generation-reconstruction axis (0 = noise only ... 3 = dense views), from inputs and kind."""
    kind = r['method_kind']
    n = str(v((r.get('setup') or {}).get('n_input_views')) or '').lower()
    nums = [int(x) for x in re.findall(r'\d+', n.split(';')[0])[:1]] if n else []
    if kind in ('optimisation / SLAM',):
        return 3.0
    if kind == 'dataset or benchmark':
        return None
    if 'not applicable' in n or n in ('', 'not specified') or re.search(r'\bnone\b|text only|unconditional|noise', n):
        base = 0.0
    elif nums and max(nums) >= 16:
        base = 2.6
    elif nums and max(nums) >= 2:
        base = 1.9
    else:
        base = 1.0
    if kind == 'generative prior + reconstruction':
        base = max(base, 1.6)
    if kind == 'regression / feed-forward':
        base = max(base, 1.4)
    return base


def first_num_tokens(s):
    """Token count from recorded text: prefer the total after the last '=', else the first number not followed by a
    count word (frames, views, ...)."""
    s = str(s or '')
    if 'not specified' in s.lower():
        return None
    def num(m):
        try:
            x = float(m.group(1).replace(',', ''))
        except ValueError:
            return None
        u = (m.group(2) or '')
        return x * (1e3 if u.lower() == 'k' else 1e6 if u == 'M' else 1)
    totals = [num(m) for m in re.finditer(r'=\s*([\d][\d,]*(?:\.\d+)?)\s*([KkM])?\b', s)]
    first = None
    for m in re.finditer(r'([\d][\d,]*(?:\.\d+)?)\s*([KkM])?\b\s*(\w+)?', s):
        if (m.group(3) or '').lower() in ('frames', 'frame', 'views', 'view', 'latents', 'x', 'channels', 'ch'):
            continue
        first = num(m)
        break
    cands = [x for x in totals + [first] if x]
    return max(cands) if cands else None


def ev(x):
    if not isinstance(x, dict) or v(x) in (None, '', 'not specified', 'not applicable'):
        return None
    out = {'v': str(v(x))}
    if x.get('src'): out['src'] = x['src']
    if x.get('quote'): out['q'] = x['quote']
    if x.get('how'): out['how'] = x['how']
    if x.get('assumed'): out['assumed'] = True
    return out


papers = []
for f in sorted(os.listdir('survey/records')):
    if not f.endswith('.json'):
        continue
    i = f[:-5]
    r = json.load(open(f'survey/records/{f}', encoding='utf-8'))
    m = json.load(open(f'site/papers/{i}.json', encoding='utf-8'))['meta']
    sec = r['survey_notes']['taxonomy_section'].split(' (')[0].split(' or ')[0].strip()
    core = r['scope'].startswith('core')
    links = {k: u for k, u in (m.get('links') or {}).items() if k in ('arxiv', 'pdf', 'code', 'project') and u and 'claude.ai' not in u}
    gens = [g for g in r.get('generators') or [] if v(g.get('denoiser_type')) not in (None, 'none')]
    den = v(gens[0]['denoiser_type']) if gens else 'no generator'
    fam = 'transformer' if den in ('DiT', 'MM-DiT', 'other transformer') else 'U-Net' if 'U-Net' in str(den) else 'none'
    prim = next((v(c) for c in r['consistency_locus'] if c.get('primary')), 'not applicable')
    secs = [LOCUS.get(v(c), v(c)) for c in r['consistency_locus'] if not c.get('primary') and v(c) != 'not applicable']
    amb = collections.Counter(a['category'] for a in r.get('ambiguities', []))
    heads = []
    for e in r.get('evaluation', [])[:4]:
        for h in (e.get('headlines') or [])[:2]:
            hh = ev(h)
            if hh:
                hh['bench'] = e.get('benchmark', '')
                heads.append(hh)
    tok = ev(gens[0].get('tokens_per_sample')) if gens else ev((r.get('setup') or {}).get('tokens_per_view'))
    title = BIB.get(i, {}).get('title') or re.split(r' — ', m.get('title', i))[0]
    au = BIB.get(i, {}).get('author', '')
    au_short = (au.split(' and ')[0].split(',')[0] + (' et al.' if ' and ' in au else '')) if au else ', '.join(m.get('authors') or [])
    papers.append({
        'id': i, 'name': m.get('short_name') or re.split(r' — | \(|:', m.get('title', i))[0], 'title': title, 'authors': au_short,
        'year': m.get('year'), 'venue': m.get('venue', ''), 'links': links,
        'scope': 'core' if core else 'background', 'section': SEC_NAME.get(sec, sec), 'secnum': SEC_NUM.get(sec),
        'row': row_of(r, sec) if core else 'background', 'kind': KIND.get(r['method_kind'], r['method_kind']),
        'mode': mode_of(r), 'obs': obs_of(r) if core else None,
        'denoiser': den, 'family': fam, 'objective': v(gens[0]['objective']) if gens else None,
        'locus': LOCUS.get(prim, prim), 'locus2': secs,
        'one_line': r.get('one_line', ''),
        'tokens': tok, 'tokens_n': first_num_tokens(tok['v']) if tok else None,
        'generated': ev(gens[0].get('generated_space')) if gens else None,
        'output': ev((r.get('representation') or {}).get('output_3d_form')),
        'size': ev(gens[0].get('size_params')) if gens else None,
        'priors': [{'model': p.get('model', ''), 'role': p.get('role', ''), 'v': v(p) or '', 'q': p.get('quote', ''), 'src': p.get('src', '')} for p in r.get('inherited_priors', [])][:8],
        'data': [ev(d) for d in (r.get('training') or {}).get('data', [])[:3] if ev(d)],
        'compute': ev((r.get('training') or {}).get('compute')),
        'results': heads[:5],
        'limitation': ev(r['survey_notes'].get('key_limitation')),
        'audit': dict(amb), 'audit_n': sum(amb.values()),
        'audit_items': [{'cat': a['category'], 'label': a.get('label', ''), 'affects': a.get('affects', '')} for a in r.get('ambiguities', [])],
    })
papers.sort(key=lambda p: (p['scope'] != 'core', p['secnum'] or 99, -(p['year'] or 0), p['name']))
meta = {'n_papers': len(papers), 'n_core': sum(p['scope'] == 'core' for p in papers),
        'n_quotes': None, 'built': '2026-12-03',
        'sections': [{'num': n, 'name': SEC_NAME.get(s, s)} for s, n in sorted(SEC_NUM.items(), key=lambda x: x[1])]}
json.dump({'meta': meta, 'papers': papers}, open(os.path.join(OUT, 'papers.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(papers), 'papers ->', os.path.join(OUT, 'papers.json'), os.path.getsize(os.path.join(OUT, 'papers.json')) // 1024, 'KB')
print(collections.Counter(p['row'] for p in papers), collections.Counter(p['obs'] for p in papers if p['scope'] == 'core'))
