"""Generate the repository README (paper list by survey section) from docs/data/papers.json.
Run: python3 -I survey/paper/scripts/make_readme.py survey/repo"""
import collections, json, os, sys

repo = sys.argv[1]
d = json.load(open(os.path.join(repo, 'docs', 'data', 'papers.json'), encoding='utf-8'))
P = d['papers']
SITE = 'https://irfanfadhullah.github.io/DiT-3D-4D-Survey/'
REPO = 'https://github.com/irfanfadhullah/DiT-3D-4D-Survey'


def links(p):
    out = [f"[summary]({SITE}explainer/paper.html#{p['id']})"]
    L = p.get('links') or {}
    if L.get('arxiv'): out.append(f"[paper]({L['arxiv']})")
    elif L.get('pdf'): out.append(f"[paper]({L['pdf']})")
    if L.get('code'): out.append(f"[code]({L['code']})")
    out.append(f"[card]({SITE}map/#{p['id']})")
    return ' · '.join(out)


def label(p):
    n, t = p['name'], p['title']
    return f"**{esc(t)}**" if t.lower().startswith(n.lower()) or n.lower() == t.lower() else f"**{esc(n)}**: {esc(t)}"


def esc(s):
    return str(s or '').replace('|', '\\|').replace('\n', ' ')


lines = [
    '# Diffusion Transformers for 3D and 4D',
    '### A Representation-Centric Survey of Spatial Generation and Reconstruction',
    '',
    f'[**alphaXiv**](https://www.alphaxiv.org/abs/2612.diffusion-transformers-3d-4d-survey) · [**Paper (PDF)**](paper/survey.pdf) · [**Project page**]({SITE}) · [**Interactive map**]({SITE}map/) · '
    f'[**Paper summaries**]({SITE}explainer/) · [**Evidence records**](data/) · [**Citation**](#citation)',
    '',
    f'![Overview of the survey](docs/assets/figures/overview.webp)',
    '',
    'Diffusion transformers trained with diffusion or flow-matching objectives in a learned latent space now underlie image '
    'and video generation, multi-view synthesis, native 3D asset generation, Gaussian splatting, 4D content, world models and '
    'reconstruction from sparse observations. This survey organizes 203 core 3D/4D papers (plus 113 background papers) by '
    '**what the denoiser operates on** and **where 3D or 4D consistency is enforced**, and places every method on a single '
    '**generation–reconstruction axis**. Every number in the survey traces to one of 9,197 values in per-paper evidence '
    'records, each tied to a verbatim quote from the paper, its supplement or its official code, and a reproducibility audit '
    'catalogs 4,156 open questions found while reconciling papers with their code.',
    '',
    '## Key findings',
    '- Transformer denoisers in core 3D/4D generative papers: **38% (2024) → 68% (2025) → 83% (2026)**.',
    '- Native 3D generators enforce consistency through the latent itself (43 of 49 papers); 2D-to-3D transfer splits between '
    '3D caches (16), camera conditioning (13) and multi-view attention (12).',
    '- Generative reconstruction is the family least touched by transformers: 21 U-Net vs 2 DiT generators among its 29 papers.',
    '- Audit: 1,028 paper-vs-code disagreements, 510 inconsistencies within papers, and 12 papers whose released code builds on '
    'a different base model from the one the paper describes.',
    '',
    '## Contents',
    '- [Paper list by section](#paper-list)',
    '- [Evidence records and data](#evidence-records)',
    '- [Build the paper](#build-the-paper)',
    '- [Citation](#citation)',
    '',
    '## Paper list',
    f'Core 3D/4D papers by survey section. *Denoiser* is the main generative stage; *consistency* is the primary place where '
    f'3D/4D consistency is enforced. **summary** opens our stage-by-stage summary of the paper\'s architecture, **paper** the '
    f'original paper, and **card** the paper\'s evidence card on the [interactive map]({SITE}map/).',
    '',
]
by = collections.defaultdict(list)
for p in P:
    if p['scope'] == 'core':
        by[(p['secnum'] or 99, p['section'])].append(p)
for (num, name), ps in sorted(by.items()):
    lines += [f'### {num}. {name} ({len(ps)})', '', '| Paper | Venue | Denoiser | Consistency mechanism | Links |', '|---|---|---|---|---|']
    for p in sorted(ps, key=lambda x: (-(x['year'] or 0), x['name'].lower())):
        lines.append(f"| {label(p)} | {esc(p['venue'])} | {esc(p['denoiser'])} | {esc(p['locus'])} | {links(p)} |")
    lines.append('')
bg = [p for p in P if p['scope'] != 'core']
lines += [f'<details><summary><b>Background papers ({len(bg)})</b> — image, video, audio and cross-domain diffusion transformers</summary>', '',
          '| Paper | Venue | Section | Links |', '|---|---|---|---|']
for p in sorted(bg, key=lambda x: (x['section'], -(x['year'] or 0), x['name'].lower())):
    lines.append(f"| {label(p)} | {esc(p['venue'])} | {esc(p['section'])} | {links(p)} |")
lines += ['', '</details>', '',
          '## Evidence records',
          'The [`data/`](data/) folder holds one JSON record per paper ([`data/records/`](data/records/)) with a fixed schema: '
          'generative stages, representation, setup, consistency mechanism, conditioning, inherited priors, training data and '
          'compute, evaluation protocols with headline results, stated limitation, and categorized open questions. Every filled '
          'value carries its source and a verbatim quote (or the arithmetic it was derived from); values that rest only on code '
          'are flagged `assumed`. See [`data/README.md`](data/README.md).',
          '',
          '## Build the paper',
          'The LaTeX source is in [`paper/`](paper/) (pdfLaTeX + BibTeX; standard packages only; TikZ figures in '
          '`paper/figures/tikz/`). Compile with `latexmk -pdf main.tex`, `tectonic -X compile main.tex`, or upload the folder to '
          'Overleaf.',
          '',
          '## How this survey was built',
          'The evidence records and the text were prepared with the help of language-model agents and checked against the quoted '
          'sources by automatic checkers (every quote must occur in the source and contain the value it supports); see Sec. 2 of '
          'the paper. Corrections are welcome: please open an issue or a pull request.',
          '',
          '## License',
          'The survey text, figures, website and data (`paper/`, `docs/`, `data/`) are licensed under '
          '[CC BY 4.0](LICENSE-CC-BY-4.0.md): you may share and adapt them with credit to this survey. The code in `scripts/` '
          'and the website code are under the [MIT License](LICENSE). Quoted excerpts and the cited papers remain the work of '
          'their authors.',
          '',
          '## Citation',
          '```bibtex',
          '@misc{2612.diffusion-transformers-3d-4d-survey,',
          '      title={Diffusion Transformers for 3D and 4D: A Representation-Centric Survey of Spatial Generation and Reconstruction},',
          '      author={Muhamad Irfan Fadhullah},',
          '      year={2026},',
          '      publisher={alphaXiv},',
          '      url={https://www.alphaxiv.org/abs/2612.diffusion-transformers-3d-4d-survey},',
          '}',
          '```',
          '']
open(os.path.join(repo, 'README.md'), 'w', encoding='utf-8').write('\n'.join(lines))
print('README lines:', len(lines))
