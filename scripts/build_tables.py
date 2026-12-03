"""Build the survey's evidence tables from survey/records/*.json -> survey/out/tables/*.csv + tables.md.

Read-only over records. Every table states its denominator. Values flagged "assumed" are counted but marked.
Run: python3 -I survey/build_tables.py
"""
import collections, csv, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT = 'survey/out/tables'
os.makedirs(OUT, exist_ok=True)
corpus = {r['id']: r for r in csv.DictReader(open('survey/out/corpus.csv', encoding='utf-8'))}
R = {}
for f in sorted(os.listdir('survey/records')):
    if f.endswith('.json'):
        R[f[:-5]] = json.load(open(f'survey/records/{f}', encoding='utf-8'))
md = ['# Survey evidence tables', '', f'Built from {len(R)} records (survey/records). Scope "core 3D/4D" = tracker Parts 0-9; '
      '"background" = Parts 10-11. Counts are papers unless stated.', '']
SEC_ORDER = ['Foundations', '2D-to-3D transfer', 'Native 3D latents', 'Gaussian-splatting generation', '4D',
             'Generative reconstruction', 'Pose, localisation and SLAM', 'Datasets and benchmarks']


def v(x):
    return (x or {}).get('value') if isinstance(x, dict) else x


def sec(r):
    s = (r.get('survey_notes') or {}).get('taxonomy_section', '')
    return s.split(' (')[0].split(' or ')[0].strip()


def year(i):
    try:
        return int(json.load(open(f'site/papers/{i}.json'))['meta'].get('year'))
    except Exception:
        return None


def write(name, header, rows, title, note=''):
    with open(f'{OUT}/{name}.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(header); w.writerows(rows)
    md.extend([f'## {title}', ''] + ([note, ''] if note else []))
    md.append('| ' + ' | '.join(map(str, header)) + ' |')
    md.append('|' + '---|' * len(header))
    for r in rows:
        md.append('| ' + ' | '.join(str(c) for c in r) + ' |')
    md.append('')


core = {i: r for i, r in R.items() if r.get('scope', '').startswith('core')}

# T0 corpus and evidence statistics
def _walk(o):
    if isinstance(o, dict):
        if 'value' in o:
            yield o
        for x in o.values():
            yield from _walk(x)
    elif isinstance(o, list):
        for x in o:
            yield from _walk(x)
st = collections.Counter()
for r in R.values():
    for e in _walk(r):
        val = e.get('value')
        if val == 'not specified':
            st['values not specified'] += 1; continue
        if val in ('not applicable', None, '', []):
            continue
        src = str(e.get('src', ''))
        if e.get('quote'):
            st['quoted values'] += 1
            st['quoted from paper text' if src.startswith('paper') else 'quoted from page summary' if src.startswith('page') else 'quoted from code' if src.startswith('code') else 'quoted other'] += 1
        if src.startswith('derived'):
            st['derived values (arithmetic shown)'] += 1
        if e.get('assumed'):
            st['values flagged assumed'] += 1
crow = list(csv.DictReader(open('survey/out/corpus.csv', encoding='utf-8')))
st['papers (records)'] = len(R); st['core 3D/4D papers'] = len(core); st['background papers'] = len(R) - len(core)
st['papers with paper text'] = sum(1 for x in crow if os.path.exists(f"survey/text/{x['id']}.txt") or os.path.exists(f"work/{x['id']}/src/paper.txt"))
st['papers with pinned code clone'] = sum(x['has_code_clone'] == 'True' for x in crow)
st['open-question items'] = sum(len(r.get('ambiguities', [])) for r in R.values())
st['open-question items re-categorised after full reading'] = sum(1 for l in open('survey/out/amb_changes.jsonl', encoding='utf-8')) if os.path.exists('survey/out/amb_changes.jsonl') else 0
for k, n in collections.Counter(r.get('method_kind') for r in core.values()).most_common():
    st[f'core method kind: {k}'] = n
for y, n in sorted(collections.Counter(str(year(i)) for i in core).items()):
    st[f'core papers published {y}'] = n
write('t0_corpus', ['statistic', 'value'], [[k, n] for k, n in st.items()], 'T0. Corpus and evidence statistics')
gens = lambda r: [g for g in (r.get('generators') or []) if v(g.get('denoiser_type')) not in (None, 'none')]

# T1 denoiser family of the main generator, by section and by year (core)
fam = lambda r: (v(gens(r)[0].get('denoiser_type')) if gens(r) else 'no generator')
FAMS = ['DiT', 'MM-DiT', 'other transformer', 'U-Net + transformer', 'U-Net', 'not specified', 'no generator']
rows = []
for s in SEC_ORDER:
    c = collections.Counter(fam(r) for r in core.values() if sec(r) == s)
    if c:
        rows.append([s, sum(c.values())] + [c.get(f, 0) for f in FAMS])
write('t1_denoiser_by_section', ['section', 'papers'] + FAMS, rows, 'T1. Denoiser of the main generator, by survey section (core)',
      'First generators entry per paper; "no generator" = regression/SLAM/dataset papers.')
rows = []
by_year = collections.defaultdict(collections.Counter)
for i, r in core.items():
    y = year(i)
    if y and gens(r):
        t = fam(r); by_year[y]['transformer' if t in ('DiT', 'MM-DiT', 'other transformer') else ('U-Net' if 'U-Net' in t else t)] += 1
for y in sorted(by_year):
    c = by_year[y]; n = sum(c.values())
    rows.append([y, n, c['transformer'], c['U-Net'], f"{100 * c['transformer'] / n:.0f}%"])
write('t1b_transformer_share_by_year', ['year', 'generative papers', 'transformer denoiser', 'U-Net (incl. hybrid)', 'transformer share'], rows,
      'T1b. Transformer vs U-Net denoisers by publication year (core generative papers)')

# T2 consistency locus (primary) by section
LOCI = collections.Counter(v(c) for r in core.values() for c in r.get('consistency_locus', []) if c.get('primary'))
L = [l for l, _ in LOCI.most_common()]
rows = []
for s in SEC_ORDER:
    c = collections.Counter(v(x) for r in core.values() if sec(r) == s for x in r.get('consistency_locus', []) if x.get('primary'))
    if c:
        rows.append([s, sum(c.values())] + [c.get(l, 0) for l in L])
tot = collections.Counter(v(x) for r in core.values() for x in r.get('consistency_locus', []) if x.get('primary'))
sec2 = collections.Counter(v(x) for r in core.values() for x in r.get('consistency_locus', []) if not x.get('primary'))
rows.append(['all core papers (primary)', sum(tot.values())] + [tot.get(l, 0) for l in L])
rows.append(['all core papers (secondary mentions)', sum(sec2.values())] + [sec2.get(l, 0) for l in L])
write('t2_locus_by_section', ['section', 'papers'] + L, rows, 'T2. Where 3D/4D consistency is enforced (primary locus), by section (core)')

# T3 inherited priors: model families x role (core), normalised names
NORM = [('stable video diffusion', 'Stable Video Diffusion'), ('svd', 'Stable Video Diffusion'), ('cogvideox', 'CogVideoX'),
        ('wan', 'Wan'), ('hunyuanvideo', 'HunyuanVideo'), ('cosmos', 'Cosmos'), ('dinov2', 'DINOv2'), ('dino', 'DINO/DINOv2'),
        ('clip', 'CLIP'), ('t5', 'T5/umT5'), ('stable diffusion', 'Stable Diffusion'), ('sd-', 'Stable Diffusion'), ('sd ', 'Stable Diffusion'),
        ('sdxl', 'Stable Diffusion'), ('flux', 'FLUX'), ('trellis', 'TRELLIS'), ('vggt', 'VGGT'), ('dust3r', 'DUSt3R/MASt3R'),
        ('mast3r', 'DUSt3R/MASt3R'), ('zero123', 'Zero-1-to-3 / Zero123++'), ('zero-1-to-3', 'Zero-1-to-3 / Zero123++'),
        ('mvdream', 'MVDream/ImageDream'), ('imagedream', 'MVDream/ImageDream'), ('dynamicrafter', 'DynamiCrafter'),
        ('qwen', 'Qwen(-VL)'), ('gpt', 'GPT-4/4V/4o'), ('marigold', 'Marigold'), ('depth anything', 'Depth Anything'),
        ('hunyuan3d', 'Hunyuan3D'), ('triposg', 'TripoSG'), ('3dshape2vecset', '3DShape2VecSet'), ('seva', 'Stable Virtual Camera'),
        ('stable virtual camera', 'Stable Virtual Camera'), ('gen3c', 'GEN3C'), ('pixart', 'PixArt'), ('lgm', 'LGM')]


def norm_model(m):
    m = m.lower()
    for k, n in NORM:
        if k in m:
            return n
    return None


pri = collections.defaultdict(collections.Counter)
for i, r in core.items():
    seen = set()
    for p in r.get('inherited_priors', []):
        n = norm_model(p.get('model', ''))
        if n and (n, p.get('role')) not in seen:
            pri[n][p.get('role')] += 1; seen.add((n, p.get('role')))
ROLES = sorted({ro for c in pri.values() for ro in c})
rows = sorted(([n, sum(c.values())] + [c.get(ro, 0) for ro in ROLES] for n, c in pri.items()), key=lambda x: -x[1])
write('t3_inherited_priors', ['model family', 'uses'] + ROLES, rows[:30], 'T3. Pretrained models inherited by core 3D/4D papers, by role',
      'A paper counts once per (model family, role). Name normalisation is keyword-based; spot-check before citing.')

# T4 tokens per sample (core generators + regression models with a value)
rows = []
for i, r in core.items():
    for g in (r.get('generators') or []):
        t = g.get('tokens_per_sample') or {}
        val = v(t)
        if val not in (None, 'not specified', 'not applicable'):
            m = re.search(r'\d[\d,.]*\s*[KkM]?', str(val))
            rows.append([sec(r), i, g.get('stage', '')[:60], str(val)[:90], 'assumed' if t.get('assumed') else t.get('src', '')[:20]])
rows.sort(key=lambda x: (SEC_ORDER.index(x[0]) if x[0] in SEC_ORDER else 99, x[1]))
write('t4_tokens_per_sample', ['section', 'paper', 'generator stage', 'tokens per sample', 'source'], rows,
      'T4. Token budget per sample of each generative stage (core)', 'Free-text values as recorded; derived values show their arithmetic in the record.')

# T5 reproducibility audit: ambiguity categories, overall and by section (all 316)
cat_all = collections.Counter(a['category'] for r in R.values() for a in r.get('ambiguities', []))
CATS = [c for c, _ in cat_all.most_common()]
rows = [['all papers', len(R), sum(cat_all.values())] + [cat_all[c] for c in CATS]]
for s in SEC_ORDER + ['Background']:
    rs = [r for r in R.values() if (sec(r) == s if s != 'Background' else sec(r).startswith('Background'))]
    c = collections.Counter(a['category'] for r in rs for a in r.get('ambiguities', []))
    if rs:
        rows.append([s, len(rs), sum(c.values())] + [c.get(k, 0) for k in CATS])
write('t5_reproducibility_audit', ['group', 'papers', 'items'] + CATS, rows, 'T5. Reproducibility audit: open-question items by category',
      'Items = numbered §6.3 "Ambiguities and open questions" of each explainer page, re-categorised from full text.')
pv = sorted(((sum(a['category'] == 'paper vs code' for a in r['ambiguities']), i) for i, r in R.items()), reverse=True)[:15]
write('t5b_most_paper_vs_code', ['paper', 'paper-vs-code items'], [[i, n] for n, i in pv], 'T5b. Papers with the most paper-vs-code items')

# T6 evaluation benchmarks used by core papers (keyword-matched over benchmark name + protocol text)
BENCH = [('GSO / Google Scanned Objects', r'\bgso\b|google scanned'), ('Objaverse(-XL)', r'objaverse'), ('OmniObject3D', r'omniobject'),
         ('Toys4k', r'toys4k'), ('ShapeNet', r'shapenet'), ('CO3D', r'\bco3d'), ('RealEstate10K', r'realestate|re10k'),
         ('DL3DV', r'dl3dv'), ('Mip-NeRF 360', r'mip-?nerf ?360|mipnerf360'), ('LLFF', r'\bllff'), ('DTU', r'\bdtu\b'),
         ('Tanks and Temples', r'tanks'), ('ScanNet / ScanNet++', r'scannet'), ('Replica', r'replica'), ('KITTI(-360)', r'kitti'),
         ('nuScenes', r'nuscenes'), ('Waymo', r'waymo'), ('Occ3D', r'occ3d'), ('VBench', r'vbench'), ('WorldScore', r'worldscore'),
         ('Consistent4D', r'consistent4d'), ('NVIDIA dynamic scenes', r'nvidia dynamic|dycheck|nvidia'), ('TUM RGB-D', r'\btum\b'),
         ('7-Scenes', r'7-?scenes'), ('ETH3D', r'eth3d'), ('NYUv2', r'nyu'), ('Sintel', r'sintel'), ('ImageNet', r'imagenet'),
         ('user study', r'user study|preference')]
bench = collections.Counter(); bsec = collections.defaultdict(collections.Counter)
for r in core.values():
    txt = ' '.join((e.get('benchmark', '') + ' ' + str(e.get('value', ''))) for e in r.get('evaluation', [])).lower()
    for name, rx in BENCH:
        if re.search(rx, txt):
            bench[name] += 1; bsec[name][sec(r)] += 1
write('t6_benchmarks', ['benchmark', 'core papers', 'main sections'],
      [[b, n, '; '.join(f'{s} {k}' for s, k in bsec[b].most_common(3))] for b, n in bench.most_common()],
      'T6. Benchmarks used by core 3D/4D papers (keyword-matched over benchmark names and protocols)',
      'A paper counts once per benchmark. Keyword matching; check the record before citing a specific paper.')

# T7 generation <-> reconstruction axis: method_kind x inference_mode (core)
mk = collections.defaultdict(collections.Counter)
for r in core.values():
    m = str(v((r.get('setup') or {}).get('inference_mode'))).lower()
    b = ('online / incremental' if m.startswith('online') else 'feed-forward + per-scene optimisation' if ('per-scene' in m or 'per-frame' in m or 'optimis' in m) and m.startswith('feed') else
         'per-scene optimisation' if m.startswith('per-scene') else 'feed-forward' if m.startswith('feed') else 'not applicable / not specified')
    mk[r.get('method_kind')][b] += 1
MODES = ['feed-forward', 'feed-forward + per-scene optimisation', 'per-scene optimisation', 'online / incremental', 'not applicable / not specified']
write('t7_kind_by_inference_mode', ['method kind', 'papers'] + MODES,
      [[k, sum(c.values())] + [c.get(m, 0) for m in MODES] for k, c in sorted(mk.items(), key=lambda x: -sum(x[1].values()))],
      'T7. Method kind by inference mode (core): the generation-reconstruction axis')

# T8 nominal vs counted sizes (from corpus: reported vs counted on page)
rows = []
for i, row in corpus.items():
    rp = row.get('reported_params', '')
    for part in rp.split(';'):
        if '=' in part:
            cfg, val = part.split('=', 1)
            try:
                rep = float(val)
            except ValueError:
                continue
            rows.append([i, cfg.strip(), f'{rep:.4g}'])
write('t8_reported_sizes', ['paper', 'config', 'reported size'], rows,
      'T8. Paper-reported sizes checked on the pages (compare with page counts; the ✗ cases are nominal names)',
      'The page json holds the counted totals and the ✓/✗ check; join on paper id.')

open('survey/out/tables.md', 'w', encoding='utf-8').write('\n'.join(md))
print('wrote', len(os.listdir(OUT)), 'tables to', OUT, 'and survey/out/tables.md')
