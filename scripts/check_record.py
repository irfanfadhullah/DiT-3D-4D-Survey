"""Check survey/records/<id>.json against the schema rules and the paper text.

Usage: python3 -I survey/check_record.py <id> [<id> ...]     (prints PASS/FAIL per record)
Every "quote" must appear verbatim in the paper text, the page summary (work/<id>/doc.md), or a cited code
file, after normalisation (lowercase, letters and digits only), so broken PDF spacing does not matter.
"""
import json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_WORK = {'mvdream', 'cat3d', 'stable-virtual-camera', 'viewcrafter', 'nvs-solver', 'worldscore', 'l3de'}
ENUM = {
    'method_kind': {'generative', 'tokenizer / autoencoder', 'generative prior + reconstruction', 'regression / feed-forward', 'optimisation / SLAM',
                    'dataset or benchmark', 'analysis or training method'},
    'denoiser_type': {'DiT', 'MM-DiT', 'other transformer', 'U-Net', 'U-Net + transformer', 'none', 'not specified'},
    'objective': {'epsilon/v diffusion', 'x0 / data-prediction diffusion', 'flow matching / rectified flow', 'EDM', 'score distillation only',
                  'discrete / masked diffusion', 'autoregressive', 'regression (no generative model)', 'other', 'none', 'not specified'},
    'consistency_locus': {'native 3D/4D latent', 'native 3D/4D representation (no latent)', 'multi-view or 3D attention', 'camera conditioning',
                          '3D cache or geometry warping', 'feed-forward 3D decoder', 'test-time optimisation or distillation',
                          'explicit 3D/4D representation optimised', 'rendered 3D features as conditioning', 'consistency loss during training', 'frame memory or retrieval (no geometry)', 'not applicable'},
    'prior_role': {'denoiser initialisation', 'frozen denoiser', 'VAE / tokenizer', 'condition encoder', 'frozen feature extractor',
                   'teacher / distillation source', 'data generator', 'reconstruction model', 'other'},
    'amb_category': {'paper vs code', 'paper silent, code fills', 'paper silent, nowhere', 'paper internal inconsistency',
                     'nominal vs counted size', 'release differs from paper', 'convention or interpretation', 'other'},
}
SRC = re.compile(r'^(paper|page|code|derived|tracker)\b')


def norm(s):
    # strip accents/diacritics (PDFs often split 'ü' into 'u' + '¨'), then keep letters and digits only
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c)).replace('\u00a8', '')
    return re.sub(r'[^a-z0-9]', '', s.lower())


def load_text(i):
    texts = []
    for base in ('work', 'examples'):
        if i in SKIP_WORK:
            break
        srcdir = f'{ROOT}/{base}/{i}/src'
        files = [f'{ROOT}/{base}/{i}/doc.md']
        if os.path.isdir(srcdir):  # paper.txt plus supplements / other versions, in any subfolder except the code repo
            for dp, dns, fs in os.walk(srcdir):
                dns[:] = [d for d in dns if d != 'repo' and not d.startswith('.')]
                files += [os.path.join(dp, f) for f in sorted(fs) if f.endswith('.txt')]
        for p in files:
            if os.path.isfile(p):
                texts.append(open(p, encoding='utf-8', errors='replace').read())
    p = f'{ROOT}/survey/text/{i}.txt'  # reading-order extraction (pdftotext -raw): table rows stay on one line
    if os.path.exists(p):
        texts.append(open(p, encoding='utf-8', errors='replace').read())
    p = f'{ROOT}/site/papers/{i}.json'
    if os.path.exists(p):
        texts.append(open(p, encoding='utf-8').read().encode().decode('unicode_escape', errors='ignore'))
        texts.append(open(p, encoding='utf-8').read())
    return norm('\n'.join(texts))


def code_text(i, src):
    m = re.search(r'code\W+([\w./-]+\.(py|yaml|yml|json|sh|cfg|toml|md))', src)
    if not m or i in SKIP_WORK:
        return ''
    for base in ('work', 'examples'):
        repo = f'{ROOT}/{base}/{i}/src/repo'
        for cand in (f'{repo}/{m.group(1)}',):
            if os.path.exists(cand):
                return norm(open(cand, encoding='utf-8', errors='replace').read())
        if os.path.isdir(repo):  # basename search
            name = os.path.basename(m.group(1))
            for dp, _, fs in os.walk(repo):
                if name in fs:
                    return norm(open(os.path.join(dp, name), encoding='utf-8', errors='replace').read())
    return ''


def walk_evidence(o, path=''):
    if isinstance(o, dict):
        if 'value' in o and ('src' in o or 'quote' in o or 'how' in o):
            yield path, o
        for k, v in o.items():
            yield from walk_evidence(v, f'{path}.{k}')
    elif isinstance(o, list):
        for k, v in enumerate(o):
            yield from walk_evidence(v, f'{path}[{k}]')


def check(i):
    p = f'{ROOT}/survey/records/{i}.json'
    if not os.path.exists(p):
        return [f'missing {p}']
    try:
        r = json.load(open(p, encoding='utf-8'))
    except Exception as e:
        return [f'bad JSON: {e}']
    errs = []
    for k in ('id', 'scope', 'method_kind', 'generators', 'representation', 'setup', 'consistency_locus', 'conditioning',
              'inherited_priors', 'training', 'evaluation', 'ambiguities', 'survey_notes'):
        if k not in r:
            errs.append(f'missing key {k}')
    if errs:
        return errs
    if r['id'] != i:
        errs.append('id mismatch')
    if r['method_kind'] not in ENUM['method_kind']:
        errs.append(f'method_kind not in enum: {r["method_kind"]!r}')
    gens = r['generators']
    if not isinstance(gens, list):
        errs.append('generators must be a list'); gens = []
    if r['method_kind'] in ('generative', 'generative prior + reconstruction') and not gens:
        errs.append('generative method needs at least one generators entry')
    for g in gens:
        for k in ('denoiser_type', 'objective'):
            v = (g.get(k) or {}).get('value')
            if v not in ENUM[k]:
                errs.append(f'generators[{g.get("stage")}].{k} not in enum: {v!r}')
    prim = [c for c in r['consistency_locus'] if c.get('primary')]
    if r['consistency_locus'] and len(prim) != 1:
        errs.append('exactly one consistency_locus entry needs "primary": true')
    for c in r['consistency_locus']:
        if c.get('value') not in ENUM['consistency_locus']:
            errs.append(f'consistency_locus not in enum: {c.get("value")!r}')
    for c in r['inherited_priors']:
        if c.get('role') not in ENUM['prior_role']:
            errs.append(f'inherited_priors role not in enum: {c.get("role")!r}')
    for c in r['ambiguities']:
        if c.get('category') not in ENUM['amb_category']:
            errs.append(f'ambiguity {c.get("n")} category not in enum: {c.get("category")!r}')
    exp = sum(1 for l in open(f'{ROOT}/survey/out/ambiguities.jsonl', encoding='utf-8') if json.loads(l)['id'] == i)
    if len(r['ambiguities']) != exp:
        errs.append(f'ambiguities: {len(r["ambiguities"])} entries, doc.md §6.3 has {exp}')
    text = load_text(i)
    n_q = 0
    for path, e in walk_evidence(r):
        v = e.get('value')
        if v in (None, 'not specified', 'not applicable', [], ''):
            continue
        src = str(e.get('src', ''))
        if not SRC.match(src):
            errs.append(f'{path}: src must start with paper/page/code/derived/tracker, got {src!r}')
            continue
        if src.startswith('derived'):
            if not e.get('how'):
                errs.append(f'{path}: derived value needs "how"')
            continue
        q = e.get('quote', '')
        if not q:
            errs.append(f'{path}: no quote')
            continue
        nq = norm(q)
        if len(nq) < 15:
            errs.append(f'{path}: quote too short (< 15 letters/digits)')
            continue
        nums = [n for n in re.findall(r'\d+(?:[.,]\d+)*', str(v)) if len(n.replace(',', '').replace('.', '')) >= 2]
        if nums and not any(norm(n) in nq for n in nums):
            errs.append(f'{path}: quote contains none of the value numbers {nums[:4]}')
        n_q += 1
        hay = text + (code_text(i, src) if src.startswith('code') else '')
        if nq not in hay:
            errs.append(f'{path}: quote not found: {q[:80]!r}')
    if n_q < 5 and r.get('scope') != 'no source text':
        errs.append(f'only {n_q} checked quotes (min 5)')
    return errs


if __name__ == '__main__':
    bad = 0
    for i in sys.argv[1:]:
        e = check(i)
        print(f'{i}: ' + ('PASS' if not e else f'FAIL ({len(e)})'))
        for x in e[:25]:
            print('   ', x)
        bad += bool(e)
    sys.exit(1 if bad else 0)
