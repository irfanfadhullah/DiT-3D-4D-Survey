"""Appendix: catalog table of the 203 core 3D/4D papers + list of background papers, generated from survey/records.
Run: python3 -I survey/paper/scripts/make_appendix.py  -> survey/paper/sections/A_appendix.tex"""
import json, os, re, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.chdir(ROOT)
R = {f[:-5]: json.load(open(f'survey/records/{f}', encoding='utf-8')) for f in os.listdir('survey/records') if f.endswith('.json')}
v = lambda x: x.get('value') if isinstance(x, dict) else x
SEC = ['Foundations', '2D-to-3D transfer', 'Native 3D latents', 'Gaussian-splatting generation', '4D',
       'Generative reconstruction', 'Pose, localisation and SLAM', 'Datasets and benchmarks']
SHORTSEC = {'Foundations': 'Found.', '2D-to-3D transfer': '2D$\\to$3D', 'Native 3D latents': 'Native 3D',
            'Gaussian-splatting generation': 'Gaussians', '4D': '4D', 'Generative reconstruction': 'Gen. recon.',
            'Pose, localisation and SLAM': 'Pose/SLAM', 'Datasets and benchmarks': 'Data'}
LOC = {'native 3D/4D latent': 'native latent', 'native 3D/4D representation (no latent)': 'native repr.',
       'multi-view or 3D attention': 'MV attention', 'camera conditioning': 'camera cond.', '3D cache or geometry warping': '3D cache/warp',
       'rendered 3D features as conditioning': 'rendered 3D feat.', 'frame memory or retrieval (no geometry)': 'frame memory',
       'feed-forward 3D decoder': 'FF 3D decoder', 'consistency loss during training': 'consist. loss',
       'test-time optimisation or distillation': 'test-time opt.', 'explicit 3D/4D representation optimised': 'explicit 3D fit',
       'not applicable': '--'}
KIND = {'generative': 'gen.', 'tokenizer / autoencoder': 'tokenizer', 'generative prior + reconstruction': 'prior+recon.',
        'regression / feed-forward': 'regression', 'optimisation / SLAM': 'opt./SLAM', 'dataset or benchmark': 'dataset',
        'analysis or training method': 'method'}


def ascii_tex(s):
    s = unicodedata.normalize('NFKD', str(s))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = s.replace('—', '--').replace('–', '--').replace('×', 'x').replace('→', '->')
    s = s.encode('ascii', 'ignore').decode()
    return re.sub(r'([&%#_$])', r'\\\1', s)


def sec(r):
    return r['survey_notes']['taxonomy_section'].split(' (')[0].split(' or ')[0].strip()


def short_name(i):
    m = json.load(open(f'site/papers/{i}.json', encoding='utf-8'))['meta']
    n = m.get('short_name') or re.split(r' — | \(|:', m.get('title', i))[0]
    return ascii_tex(n)[:28], m.get('year', '')


def denoiser(r):
    g = [x for x in r.get('generators') or [] if v(x.get('denoiser_type')) not in (None, 'none')]
    if not g:
        return '--'
    d = v(g[0]['denoiser_type'])
    return {'U-Net + transformer': 'U-Net+T', 'other transformer': 'transf.', 'not specified': 'n/s'}.get(d, d)


def code(i):
    m = json.load(open(f'site/papers/{i}.json', encoding='utf-8'))['meta']
    return 'yes' if (m.get('links') or {}).get('code') else 'no'


rows = []
for i, r in R.items():
    if not r['scope'].startswith('core'):
        continue
    s = sec(r)
    name, yr = short_name(i)
    loc = next((LOC.get(v(c), ascii_tex(v(c))) for c in r['consistency_locus'] if c.get('primary')), '--')
    mode = str(v((r.get('setup') or {}).get('inference_mode')) or '')
    mode = 'online' if mode.startswith('online') else 'FF+opt.' if mode.startswith('feed') and ('per-scene' in mode or 'optimis' in mode or 'per-frame' in mode) \
        else 'per-scene opt.' if mode.startswith('per-scene') else 'FF' if mode.startswith('feed') else '--'
    rows.append((SEC.index(s) if s in SEC else 99, str(yr), name, i, SHORTSEC.get(s, s), KIND.get(r['method_kind'], '--'), denoiser(r), loc, mode, code(i)))
rows.sort()
out = [r'\section{Catalog of the core 3D/4D papers}\label{sec:appendix}',
       r'Each row summarizes one evidence record (Sec.~\ref{sec:02_scope_method}). Denoiser: main generative stage '
       r'(``transf.'' = non-DiT transformer, ``U-Net+T'' = hybrid). Locus: primary place where 3D/4D consistency is enforced. '
       r'Mode: FF = feed-forward, FF+opt. = feed-forward followed by per-scene optimization. Code: official code linked.',
       r'{\footnotesize', r'\begin{longtable}{@{}l l l l l l l l@{}}', r'\toprule',
       r'Paper & Year & Section & Kind & Denoiser & Locus & Mode & Code \\', r'\midrule', r'\endhead']
for _, yr, name, i, s, k, d, loc, mode, c in rows:
    out.append(f'{name}~\\cite{{{i}}} & {yr} & {s} & {k} & {d} & {loc} & {mode} & {c} \\\\')
out += [r'\bottomrule', r'\end{longtable}', r'}', '']
bg = sorted(i for i, r in R.items() if not r['scope'].startswith('core'))
out += [r'\section{Background papers}', f'The {len(bg)} background papers (image, video, audio and cross-domain diffusion transformers) '
        r'used in Sec.~\ref{sec:03_foundations} and Sec.~\ref{sec:12_crosscutting}: \cite{' + ','.join(bg) + '}.', '']
open('survey/paper/sections/A_appendix.tex', 'w', encoding='utf-8').write('\n'.join(out))
print(len(rows), 'core rows,', len(bg), 'background')
