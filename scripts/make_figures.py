"""Figures for the survey, computed from survey/records/*.json (vector PDF for LaTeX + PNG preview).
Palette: validated categorical slots 1-5 (dataviz reference palette, light mode); sequential = blue ramp.
Every bar carries a direct value label (contrast WARN relief); full numbers are also in the appendix tables.
Run: python3 -I survey/paper/scripts/make_figures.py
"""
import collections, json, os, re
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import FancyBboxPatch

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.chdir(ROOT)
OUT = 'survey/paper/figures'
os.makedirs(OUT, exist_ok=True)
C = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']
INK, INK2, GRID = '#1f1f1f', '#5c5c5c', '#e6e6e6'
BLUES = ['#ffffff', '#b6d5f8', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']
plt.rcParams.update({'font.family': 'serif', 'font.serif': ['cmr10'], 'mathtext.fontset': 'cm', 'axes.formatter.use_mathtext': True, 'axes.unicode_minus': False, 'font.size': 9, 'axes.edgecolor': INK2, 'axes.labelcolor': INK,
                     'xtick.color': INK2, 'ytick.color': INK2, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.linewidth': 0.6, 'pdf.fonttype': 42})
SEC = ['Foundations', '2D-to-3D transfer', 'Native 3D latents', 'Gaussian-splatting generation', '4D',
       'Generative reconstruction', 'Pose, localisation and SLAM', 'Datasets and benchmarks']
SHORT = {'Foundations': 'Foundations', '2D-to-3D transfer': '2D$\\to$3D transfer', 'Native 3D latents': 'Native 3D latents',
         'Gaussian-splatting generation': 'Gaussian splatting', '4D': '4D', 'Generative reconstruction': 'Gen. reconstruction',
         'Pose, localisation and SLAM': 'Pose / SLAM', 'Datasets and benchmarks': 'Datasets'}
R = {f[:-5]: json.load(open(f'survey/records/{f}', encoding='utf-8')) for f in os.listdir('survey/records') if f.endswith('.json')}
core = {i: r for i, r in R.items() if r['scope'].startswith('core')}
v = lambda x: x.get('value') if isinstance(x, dict) else x
sec = lambda r: (r.get('survey_notes') or {}).get('taxonomy_section', '').split(' (')[0].split(' or ')[0].strip()
gens = lambda r: [g for g in r.get('generators') or [] if v(g.get('denoiser_type')) not in (None, 'none')]


def year(i):
    try:
        return int(json.load(open(f'site/papers/{i}.json'))['meta'].get('year'))
    except Exception:
        return None


def save(fig, name):
    fig.savefig(f'{OUT}/{name}.pdf', bbox_inches='tight')
    fig.savefig(f'{OUT}/{name}.png', dpi=200, bbox_inches='tight')
    plt.close(fig)


def hbars(ax, labels, vals, color, fmt='{:d}'):
    y = range(len(labels))[::-1]
    ax.barh(list(y), vals, color=color, height=0.62, edgecolor='white', linewidth=1.0)
    for yy, val in zip(y, vals):
        ax.text(val + max(vals) * 0.012, yy, fmt.format(val), va='center', ha='left', fontsize=8, color=INK)
    ax.set_yticks(list(y)); ax.set_yticklabels(labels, color=INK)
    ax.xaxis.grid(True, color=GRID, linewidth=0.5); ax.set_axisbelow(True)
    ax.spines['left'].set_visible(False); ax.tick_params(axis='y', length=0)
    ax.set_xlim(0, max(vals) * 1.15)


# ---- F1 transformer vs U-Net denoisers by year (core generative papers)
by = collections.defaultdict(collections.Counter)
for i, r in core.items():
    y, g = year(i), gens(r)
    if y and g and y >= 2022:
        t = v(g[0]['denoiser_type'])
        by[y]['Transformer (DiT / MM-DiT / other)' if t in ('DiT', 'MM-DiT', 'other transformer') else 'U-Net (incl. U-Net + transformer)'] += 1
years = sorted(by)
fig, ax = plt.subplots(figsize=(3.4, 2.1))
w = 0.38
for k, (lab, col) in enumerate([('Transformer (DiT / MM-DiT / other)', C[0]), ('U-Net (incl. U-Net + transformer)', C[1])]):
    xs = [x + (k - 0.5) * w for x in range(len(years))]
    vals = [by[y][lab] for y in years]
    ax.bar(xs, vals, width=w - 0.04, color=col, label=lab, edgecolor='white', linewidth=1.0)
    for x, val in zip(xs, vals):
        ax.text(x, val + 1.2, str(val), ha='center', fontsize=8, color=INK)
ax.set_xticks(range(len(years))); ax.set_xticklabels([f'{y}\n({100 * by[y]["Transformer (DiT / MM-DiT / other)"] / sum(by[y].values()):.0f}% T)' for y in years])
ax.set_ylabel('core generative papers'); ax.yaxis.grid(True, color=GRID, linewidth=0.5); ax.set_axisbelow(True)
ax.set_ylim(0, 82)
ax.legend(frameon=False, fontsize=8, loc='lower left', bbox_to_anchor=(0, 1.0), ncol=1)
save(fig, 'f1_backbone_by_year')

# ---- F2 consistency locus heatmap
LOC_ORDER = ['native 3D/4D latent', 'native 3D/4D representation (no latent)', 'multi-view or 3D attention', 'camera conditioning',
             '3D cache or geometry warping', 'rendered 3D features as conditioning', 'frame memory or retrieval (no geometry)',
             'feed-forward 3D decoder', 'consistency loss during training', 'test-time optimisation or distillation',
             'explicit 3D/4D representation optimised']
LOC_SHORT = ['native 3D latent', 'native 3D repr. (no latent)', 'multi-view / 3D attention', 'camera conditioning',
             '3D cache / warping', 'rendered 3D features', 'frame memory (no geometry)', 'feed-forward 3D decoder',
             'consistency loss (training)', 'test-time opt. / distillation', 'explicit 3D fit']
secs = [s for s in SEC if s not in ('Foundations', 'Datasets and benchmarks')]
M = [[sum(1 for r in core.values() if sec(r) == s for c in r['consistency_locus'] if c.get('primary') and v(c) == l) for l in LOC_ORDER] for s in secs]
cmap = LinearSegmentedColormap.from_list('b', BLUES)
fig, ax = plt.subplots(figsize=(6.9, 2.9))
mx = max(max(row) for row in M)
import numpy as np
MM = np.array(M, dtype=float); MM[MM == 0] = np.nan
cm2 = LinearSegmentedColormap.from_list('b2', BLUES[1:]); cm2.set_bad('#f5f5f5')
ax.imshow(MM, cmap=cm2, vmin=1, vmax=mx, aspect='auto')
for a, row in enumerate(M):
    for b, val in enumerate(row):
        if val:
            ax.text(b, a, str(val), ha='center', va='center', fontsize=8.5, color='white' if val > mx * 0.45 else INK)
ax.set_yticks(range(len(secs))); ax.set_yticklabels([f'{SHORT[s]} ({sum(M[k])})' for k, s in enumerate(secs)], color=INK)
ax.set_xticks(range(len(LOC_SHORT))); ax.set_xticklabels(LOC_SHORT, rotation=35, ha='right', color=INK)
ax.tick_params(length=0)
for sp in ax.spines.values():
    sp.set_visible(False)
ax.set_xticks([x - 0.5 for x in range(1, len(LOC_SHORT))], minor=True); ax.set_yticks([y - 0.5 for y in range(1, len(secs))], minor=True)
ax.grid(which='minor', color='white', linewidth=2); ax.tick_params(which='minor', length=0)
save(fig, 'f2_consistency_locus')

# ---- F3 inherited priors (core), top families
NORM = [('stable video diffusion', 'Stable Video Diffusion'), ('svd', 'Stable Video Diffusion'), ('cogvideox', 'CogVideoX'), ('wan', 'Wan'),
        ('hunyuanvideo', 'HunyuanVideo'), ('cosmos', 'Cosmos'), ('dinov2', 'DINO / DINOv2'), ('dino', 'DINO / DINOv2'), ('clip', 'CLIP'),
        ('t5', 'T5 / umT5'), ('stable diffusion', 'Stable Diffusion'), ('sdxl', 'Stable Diffusion'), ('sd-', 'Stable Diffusion'),
        ('sd ', 'Stable Diffusion'), ('flux', 'FLUX'), ('trellis', 'TRELLIS'), ('vggt', 'VGGT'), ('dust3r', 'DUSt3R / MASt3R'),
        ('mast3r', 'DUSt3R / MASt3R'), ('zero123', 'Zero-1-to-3 / Zero123++'), ('zero-1-to-3', 'Zero-1-to-3 / Zero123++'),
        ('dynamicrafter', 'DynamiCrafter'), ('mvdream', 'MVDream / ImageDream'), ('imagedream', 'MVDream / ImageDream')]


def norm(m):
    m = m.lower()
    for k, n in NORM:
        if k in m:
            return n
    return None


fam = collections.Counter()
for r in core.values():
    fam.update({n for n in (norm(p.get('model', '')) for p in r.get('inherited_priors', [])) if n})
top = fam.most_common(14)
fig, ax = plt.subplots(figsize=(3.4, 2.9))
hbars(ax, [t for t, _ in top], [n for _, n in top], C[0])
ax.set_xlabel('core papers reusing the model (any role)')
save(fig, 'f3_inherited_priors')

# ---- F4 reproducibility audit categories (all 316 papers)
cat = collections.Counter(a['category'] for r in R.values() for a in r['ambiguities'])
order = ['paper vs code', 'paper silent, nowhere', 'paper silent, code fills', 'paper internal inconsistency',
         'convention or interpretation', 'other', 'nominal vs counted size', 'release differs from paper']
fig, ax = plt.subplots(figsize=(3.4, 2.3))
hbars(ax, order, [cat[o] for o in order], C[0])
ax.set_xlabel(f'open-question items (n = {sum(cat.values())})')
save(fig, 'f4_audit_categories')

# ---- F5 benchmarks (core), keyword-matched
BENCH = [('RealEstate10K', r'realestate|re10k'), ('Objaverse(-XL)', r'objaverse'), ('GSO', r'\bgso\b|google scanned'), ('DL3DV', r'dl3dv'),
         ('Mip-NeRF 360', r'mip-?nerf ?360|mipnerf360'), ('VBench', r'vbench'), ('Tanks and Temples', r'tanks'),
         ('ScanNet(++)', r'scannet'), ('NYUv2', r'nyu'), ('ShapeNet', r'shapenet'), ('CO3D', r'\bco3d'), ('KITTI(-360)', r'kitti'),
         ('LLFF', r'\bllff'), ('DTU', r'\bdtu\b'), ('nuScenes', r'nuscenes'), ('OmniObject3D', r'omniobject'), ('TUM RGB-D', r'\btum\b'),
         ('Toys4k', r'toys4k')]
bc = collections.Counter()
for r in core.values():
    txt = ' '.join(e.get('benchmark', '') + ' ' + str(e.get('value', '')) for e in r.get('evaluation', [])).lower()
    bc.update({n for n, rx in BENCH if re.search(rx, txt)})
top = bc.most_common(15)
fig, ax = plt.subplots(figsize=(3.4, 2.9))
hbars(ax, [t for t, _ in top], [n for _, n in top], C[2])
ax.set_xlabel('core papers reporting on the benchmark')
save(fig, 'f5_benchmarks')

# ---- F6 generation <-> reconstruction axis: method kind x inference mode (stacked)
def bucket(m):
    m = str(m).lower()
    if m.startswith('online'): return 'online / incremental'
    if m.startswith('feed') and ('per-scene' in m or 'per-frame' in m or 'optimis' in m): return 'feed-forward + per-scene opt.'
    if m.startswith('per-scene'): return 'per-scene optimization'
    if m.startswith('feed'): return 'feed-forward'
    return None


MODES = ['feed-forward', 'feed-forward + per-scene opt.', 'per-scene optimization', 'online / incremental']
KINDS = [('generative', 'Generative'), ('tokenizer / autoencoder', 'Tokenizer / VAE'),
         ('generative prior + reconstruction', 'Generative prior\n+ reconstruction'), ('regression / feed-forward', 'Regression\n(feed-forward)'),
         ('optimisation / SLAM', 'Optimization / SLAM')]
cnt = {k: collections.Counter(bucket(v((r.get('setup') or {}).get('inference_mode'))) for r in core.values() if r['method_kind'] == k) for k, _ in KINDS}
fig, ax = plt.subplots(figsize=(6.9, 2.3))
ax.set_xlim(0, 150)
ys = list(range(len(KINDS)))[::-1]
for (k, lab), y in zip(KINDS, ys):
    left = 0
    for mi, mode in enumerate(MODES):
        val = cnt[k][mode]
        if val:
            ax.barh(y, val, left=left, color=C[mi], height=0.6, edgecolor='white', linewidth=1.5, label=mode if y == ys[2] or True else None)
            if val >= 3:
                ax.text(left + val / 2, y, str(val), ha='center', va='center', fontsize=8, color='white' if mi == 0 else INK)
            left += val
    ax.text(left + 1.5, y, f"{sum(cnt[k][m] for m in MODES)} = " + ' + '.join(str(cnt[k][m]) for m in MODES), va='center', fontsize=8, color=INK2)
ax.set_yticks(ys); ax.set_yticklabels([lab for _, lab in KINDS], color=INK); ax.tick_params(axis='y', length=0)
ax.spines['left'].set_visible(False); ax.xaxis.grid(True, color=GRID, linewidth=0.5); ax.set_axisbelow(True)
h, l = ax.get_legend_handles_labels(); seen = {}
for hh, ll in zip(h, l): seen.setdefault(ll, hh)
ax.legend([seen[m] for m in MODES if m in seen], [m for m in MODES if m in seen], frameon=False, ncol=4, fontsize=8, loc='lower center', bbox_to_anchor=(0.5, 1.0))
ax.set_xlabel('core papers  (breakdown at right: feed-forward + FF & per-scene opt. + per-scene opt. + online)')
save(fig, 'f6_gen_recon_axis')

# ---- F7 taxonomy overview (boxes)
n = collections.Counter(sec(r) for r in core.values())
EX = {'Foundations': 'DiT, SiT, flow matching,\nREPA, video DiTs',
      '2D-to-3D transfer': 'multi-view DiTs, camera\ncontrol, video priors,\nworld models',
      'Native 3D latents': 'vecsets, sparse voxels,\ntriplanes, part latents',
      'Gaussian-splatting generation': 'splatter images,\nstructured / voxel-\nanchored Gaussians',
      '4D': 'views $\\times$ frames grids,\n4D latents, occupancy\nworld models',
      'Generative reconstruction': 'diffusion priors for\nsparse views, repair,\ndepth / normal priors',
      'Pose, localisation and SLAM': 'pose / ray diffusion,\ngenerative priors\nfor mapping',
      'Datasets and benchmarks': 'Objaverse-XL, GSO,\nCO3D, RE10K, DL3DV,\nWorldScore'}
fig, ax = plt.subplots(figsize=(7.2, 2.6)); ax.set_xlim(0, 4); ax.set_ylim(0, 2.25); ax.axis('off')
pos = {'Foundations': (0, 1), '2D-to-3D transfer': (1, 1), 'Native 3D latents': (2, 1), 'Gaussian-splatting generation': (3, 1),
       '4D': (0, 0), 'Generative reconstruction': (1, 0), 'Pose, localisation and SLAM': (2, 0), 'Datasets and benchmarks': (3, 0)}
col = {'Foundations': C[4], '2D-to-3D transfer': C[0], 'Native 3D latents': C[0], 'Gaussian-splatting generation': C[0],
       '4D': C[0], 'Generative reconstruction': C[2], 'Pose, localisation and SLAM': C[2], 'Datasets and benchmarks': C[3]}
for s, (x, y) in pos.items():
    ax.add_patch(FancyBboxPatch((x + 0.04, y * 1.1 + 0.08), 0.92, 0.95, boxstyle='round,pad=0.0,rounding_size=0.05',
                                facecolor='white', edgecolor=col[s], linewidth=1.6))
    ax.add_patch(FancyBboxPatch((x + 0.04, y * 1.1 + 0.78), 0.92, 0.25, boxstyle='round,pad=0.0,rounding_size=0.05',
                                facecolor=col[s], edgecolor=col[s], linewidth=1.6))
    ax.text(x + 0.5, y * 1.1 + 0.905, f'{SHORT[s].replace("Gen. reconstruction", "Gen. recon.")} ({n[s]})', ha='center', va='center', fontsize=7.2, color='white' if col[s] in (C[0], C[2]) else INK, weight='bold')
    ax.text(x + 0.5, y * 1.1 + 0.42, EX[s], ha='center', va='center', fontsize=6.6, color=INK, linespacing=1.35)
save(fig, 'f7_taxonomy')
print('figures:', sorted(f for f in os.listdir(OUT) if f.endswith('.pdf')))
