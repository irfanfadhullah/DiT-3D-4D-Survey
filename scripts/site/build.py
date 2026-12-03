"""Generate docs/index.html, docs/map/index.html and docs/404.html from the paper sources."""
import os
import html
import json
import re
import texlib as T

DOCS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs")
SCR = os.path.dirname(os.path.abspath(__file__))
PDF = "assets/paper/dit-3d4d-survey.pdf"
GH = "https://github.com/irfanfadhullah/DiT-3D-4D-Survey"
TITLE = "Diffusion Transformers for 3D and 4D: A Representation-Centric Survey of Spatial Generation and Reconstruction"
DESC = ("A representation-centric survey of diffusion transformers for 3D and 4D generation and reconstruction, "
        "built on evidence records for 316 papers, with an interactive map of the 203 core papers.")
BIBTEX = """@misc{2612.diffusion-transformers-3d-4d-survey,
      title={Diffusion Transformers for 3D and 4D: A Representation-Centric Survey of Spatial Generation and Reconstruction},
      author={Muhamad Irfan Fadhullah},
      year={2026},
      publisher={alphaXiv},
      url={https://www.alphaxiv.org/abs/2612.diffusion-transformers-3d-4d-survey},
}"""

ICON = {
    "pdf": '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    "doc": '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/></svg>',
    "map": '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 20V4M4 20h16"/><circle cx="9" cy="14" r="1.6"/><circle cx="13" cy="9" r="1.6"/><rect x="15.5" y="12.5" width="3" height="3"/><path d="M8 7.5l1.5 1.5L8 10.5 6.5 9z"/></svg>',
    "gh": '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"/></svg>',
    "quote": '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 7l-4 5 4 5M16 7l4 5-4 5"/></svg>',
    "copy": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    "sun": '<svg class="i-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    "moon": '<svg class="i-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    "menu": '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    "chev": '<svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    "close": '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    "left": '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    "right": '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
}
LOGO = ('<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="0.5" y="0.5" width="25" height="25" rx="6" '
        'fill="none" stroke="var(--line)"/><path d="M6 20V6M6 20h14" stroke="var(--muted)" stroke-width="1.4" fill="none"/>'
        '<path d="M9 20v1.6M13 20v1.6M17 20v1.6M4.4 9H6M4.4 13H6M4.4 17H6" stroke="var(--faint)" stroke-width="1"/>'
        '<circle cx="10.5" cy="15" r="2" fill="#f2a600"/><circle cx="16" cy="9.5" r="2" fill="#00b894"/></svg>')

THEME_BOOT = ('<script>(function(){var t="dark";try{var s=localStorage.getItem("dit3d4d-theme");'
              'if(s==="light"||s==="dark")t=s;}catch(e){}document.documentElement.setAttribute("data-theme",t);})();</script>')
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400'
         '&family=IBM+Plex+Serif:wght@400;600&display=swap" rel="stylesheet">')


def head(prefix, title, desc, extra=""):
    return f"""<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="color-scheme" content="dark light">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'%3E%3Crect width='26' height='26' rx='6' fill='%230d1017'/%3E%3Cpath d='M6 20V6M6 20h14' stroke='%239aa3b2' stroke-width='1.6' fill='none'/%3E%3Ccircle cx='10.5' cy='15' r='2.4' fill='%23f2a600'/%3E%3Ccircle cx='16' cy='9.5' r='2.4' fill='%2300b894'/%3E%3C/svg%3E">
{THEME_BOOT}
{FONTS}
<link rel="stylesheet" href="{prefix}assets/css/site.css">
{extra}
</head>"""


def topbar(prefix, active):
    cur = lambda k: ' aria-current="page"' if k == active else ""
    return f"""<a class="skip-link" href="#main">Skip to content</a>
<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="{prefix or './'}" aria-label="DiT for 3D and 4D, project home">{LOGO}<span>DiT for 3D &amp; 4D</span></a>
    <button class="icon-btn menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-nav">{ICON['menu']}</button>
    <nav class="nav" id="site-nav" aria-label="Site">
      <a href="{prefix}map/"{cur('map')}>Map</a>
      <a href="{prefix}explainer/index.html">Summaries</a>
      <a href="{prefix}{PDF}">Paper (PDF)</a>
      <a href="{GH}">GitHub</a>
      <a href="{prefix or './'}#bibtex">BibTeX</a>
    </nav>
    <button class="icon-btn theme-toggle" type="button" aria-label="Switch to light theme">{ICON['moon']}{ICON['sun']}</button>
  </div>
</header>"""


def footer(prefix):
    return f"""<footer class="footer">
  <div class="wrap">
    <span>&copy; 2026 Muhamad Irfan Fadhullah &middot; <a href="mailto:irfanfadhullah@gmail.com">irfanfadhullah@gmail.com</a></span>
    <span><a href="{prefix or './'}">Project page</a> &middot; <a href="{prefix}map/">Interactive map</a> &middot; <a href="{prefix}{PDF}">Paper (PDF)</a> &middot; <a href="{GH}">GitHub</a> &middot; <a href="{prefix}data/papers.json">papers.json</a></span>
  </div>
</footer>"""


# ---------------------------------------------------------------- content from the paper
def sentences(h):
    # split HTML text into sentences at ". " followed by uppercase (keeps math intact enough for the abstract)
    parts = re.split(r"(?<=[.])\s+(?=[A-Z])", h)
    return parts


def abstract():
    s = T.read(f"{T.PAPER}/sections/00_abstract.tex")
    s = re.sub(r"\\(begin|end)\{abstract\}", "", s)
    h = T.tex2html(s)
    sent = sentences(h)
    return " ".join(sent[:3]), " ".join(sent[3:])


def contributions():
    s = T.strip_comments(T.read(f"{T.PAPER}/sections/01_intro.tex"))
    body = s.split("\\begin{enumerate}")[1].split("\\end{enumerate}")[0]
    items = [x.strip() for x in body.split("\\item") if x.strip()]
    out = []
    for it in items:
        h = T.tex2html(it)
        m = re.match(r"<strong>(.*?)</strong>\s*(.*)", h, re.S)
        out.append((m.group(1).rstrip("."), m.group(2)))
    return out


def toc_pages():
    txt = open(f"{SCR}/main.txt", encoding="utf-8").read().split("Contents", 1)[1].split("\n1 Introduction", 2)
    lines = open(f"{SCR}/main.txt", encoding="utf-8").read().splitlines()
    start = next(i for i, l in enumerate(lines) if l.strip() == "Contents")
    pages = {}
    i = start + 1
    while i < start + 120 and i < len(lines):
        l = lines[i]
        m = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?|[AB])\s+(.*?)\s*(\d+)\s*$", l)
        m2 = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?|[AB])\s+\S", l)
        if m:
            pages.setdefault(m.group(1), int(m.group(3)))
        elif m2 and i + 1 < len(lines):
            m3 = re.search(r"(\d+)\s*$", lines[i + 1])
            if m3:
                pages.setdefault(m2.group(1), int(m3.group(1)))
        i += 1
    return pages


def captions():
    """list of dicts: num, key, kind, title, cap_html (full), first (bold title + first sentence)"""
    main = T.strip_comments(T.read(f"{T.PAPER}/main.tex"))
    chart_caps = {}
    for m in re.finditer(r"\\includegraphics\[[^\]]*\]\{figures/(f\d_[a-z_]+)\.pdf\}\s*\\caption\{(.*?)\}\s*\\label", main, re.S):
        chart_caps[m.group(1)] = m.group(2)
    out = []
    for i, (lab, key, kind) in enumerate(T.FIGURES):
        if kind == "tikz":
            raw = T.read(f"{T.PAPER}/figures/tikz/fig_{key}_caption.tex")
            h = T.tex2html(raw)
            title = T.plain(re.match(r"<strong>(.*?)</strong>", h).group(1)).rstrip(".")
        else:
            raw = chart_caps[key]
            h = T.tex2html(raw)
            first = T.plain(re.split(r"(?<=[.;])\s", h)[0]).rstrip(".;")
            title = first.split(" (")[0]
        out.append({"num": i + 1, "key": key, "kind": kind, "title": title, "cap": h})
    return out


FIG_SECTIONS = {  # section number -> figure numbers shown as preview (first is the thumbnail)
    "1": [1], "3": [2], "4": [6, 3, 4, 5], "6": [7], "7": [7], "8": [8], "9": [8, 5], "10": [9],
    "11": [10, 9], "12": [11], "13": [12],
}
SEC_FOR_FILTER = {"3", "5", "6", "7", "8", "9", "10", "11"}


def heading(t):
    t = t.replace("$\\times$", "\u00d7")
    return T.tex2html(t, math=False)


def build_index():
    papers = json.load(open(f"{DOCS}/data/papers.json"))["papers"]
    core_by_sec = {}
    for p in papers:
        if p["scope"] == "core" and p["secnum"]:
            core_by_sec[str(p["secnum"])] = core_by_sec.get(str(p["secnum"]), 0) + 1
    a_short, a_rest = abstract()
    contribs = contributions()
    caps = captions()
    pages = toc_pages()
    _, tree = T.section_labels()

    # ---- hero caption: bold title + first sentence of Fig. 1
    c1 = caps[0]["cap"]
    hero_first = re.split(r"(?<=\.)\s+(?=[A-Z])", c1)
    hero_cap = hero_first[0]

    stats = [
        ("316", "papers with evidence records", ""),
        ("203", "core 3D/4D papers", ""),
        ("9,197", "quoted values, each tied to a verbatim quote", ""),
        ("4,156", "audited open questions between paper and code", ""),
        ('38%<span class="arr">→</span>68%<span class="arr">→</span>83%', "transformer share of core generative papers, 2024 → 2025 → 2026", "wide"),
        ("12", "releases built on a different base model than the paper describes", ""),
    ]
    stats_html = "\n".join(
        f'<div class="stat {cls}"><div class="num">{n}</div><div class="lbl">{l}</div></div>' for n, l, cls in stats)

    def contrib(i, t, b):
        joined = f"<strong>{t}</strong> {b}" if b[:1].islower() else f"<strong>{t}.</strong> {b}"
        return f'<li><span class="n">{i + 1:02d}</span><p>{joined}</p></li>'
    contrib_html = "\n".join(contrib(i, t, b) for i, (t, b) in enumerate(contribs))

    def card(c):
        return (f'<button class="fig-card" type="button" data-open-fig="{c["num"] - 1}" aria-label="Open Figure {c["num"]}: {html.escape(c["title"])}">'
                f'<span class="thumb"><img src="assets/figures/{c["key"]}.webp" alt="" loading="lazy" decoding="async"></span>'
                f'<span class="meta"><span class="figlabel">Fig. {c["num"]}</span><span class="title">{html.escape(c["title"])}</span></span></button>')

    method = [c for c in caps if c["kind"] == "tikz"]
    charts = [c for c in caps if c["kind"] == "chart"]
    templates = "\n".join(
        f'<template class="figdata" data-src="assets/figures/{c["key"]}.webp" data-label="Figure {c["num"]}" '
        f'data-alt="Figure {c["num"]}: {html.escape(c["title"])}">{c["cap"]}</template>' for c in caps)

    # ---- contents tree
    def toc_item(s):
        num = s["num"]
        pg = pages.get(num)
        pg_html = f'<a class="pg" href="{PDF}#page={pg}" aria-label="Section {num}, page {pg} in the PDF">p.{pg}</a>' if pg else ""
        badge = ""
        if num in SEC_FOR_FILTER and num in core_by_sec:
            badge = f'<a class="badge" href="map/?sec={num}" aria-label="{core_by_sec[num]} core papers of Section {num} on the map">{core_by_sec[num]} papers</a>'
        prev = ""
        figs = FIG_SECTIONS.get(num)
        figtag = ""
        if figs:
            f0 = caps[figs[0] - 1]
            others = ", ".join(str(x) for x in figs)
            prev = f' data-prev-src="assets/figures/{f0["key"]}.webp" data-prev-cap="Fig. {f0["num"]}: {html.escape(f0["title"])}"'
            figtag = f'<span class="figdot" title="Figures in this section">Fig. {others}</span>'
        title = heading(s["title"])
        right = f'<span class="right">{badge}{pg_html}</span>'
        if s["subs"]:
            subs = "\n".join(
                f'<li><span class="snum">{x["num"]}</span><span>{heading(x["title"])}</span>'
                + (f'<a class="pg" href="{PDF}#page={pages[x["num"]]}" aria-label="Subsection {x["num"]}, page {pages[x["num"]]}">p.{pages[x["num"]]}</a>' if x["num"] in pages else "<span></span>")
                + "</li>" for x in s["subs"])
            return (f'<details class="toc-item"{prev}><summary><span class="num">{num}</span>'
                    f'<span class="t"><span class="chev" aria-hidden="true">▸</span>{title}{figtag}</span>{right}</summary><ol>{subs}</ol></details>')
        return (f'<div class="toc-item"{prev} tabindex="{0 if figs else -1}"><div class="row"><span class="num">{num}</span>'
                f'<span class="t"><span class="chev" aria-hidden="true"></span>{title}{figtag}</span>{right}</div></div>')

    half = 8
    toc_html = ('<div class="toc-col">' + "\n".join(toc_item(s) for s in tree[:half]) + '</div><div class="toc-col">'
                + "\n".join(toc_item(s) for s in tree[half:]) + "</div>")

    page = head("", "DiT for 3D & 4D: " + TITLE, DESC,
                '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">\n'
                '<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js" crossorigin="anonymous"></script>\n'
                '<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" crossorigin="anonymous"></script>')
    page += f"""
<body>
{topbar("", "home")}
<main id="main">
<section class="hero" aria-labelledby="title">
  <div class="wrap hero-inner">
    <div class="hero-top">
    <div>
    <p class="kicker">Survey &middot; 2026 &middot; 316 evidence records</p>
    <h1 id="title">Diffusion Transformers for 3D and 4D<span class="sub">A Representation-Centric Survey of Spatial Generation and Reconstruction</span></h1>
    <div class="authors">
      <span class="name">Muhamad Irfan Fadhullah</span>
      <span class="aff">Independent Researcher &middot; Seoul, South Korea</span>
      <a href="mailto:irfanfadhullah@gmail.com">irfanfadhullah@gmail.com</a>
    </div>
    </div>
    <aside class="hero-key card" aria-labelledby="key-h">
      <h2 id="key-h">How the survey reads the field</h2>
      <dl>
        <dt>rows</dt><dd><em>what the denoiser operates on</em></dd>
        <dt>axis</dt><dd>a single <em>generation&ndash;reconstruction axis</em> from sampling from noise to fitting dense observations</dd>
        <dt>color</dt><dd><span class="dots" aria-hidden="true"><i style="background:var(--c1)"></i><i style="background:var(--c7)"></i><i style="background:var(--c2)"></i><i style="background:var(--c3)"></i></span> <em>where 3D or 4D consistency is enforced</em></dd>
      </dl>
      <a href="map/">See all 203 core papers on the map &rarr;</a>
    </aside>
    </div>
    <div class="btn-row">
      <a class="btn primary" href="{PDF}">{ICON['pdf']}Read the paper (PDF)</a>
      <a class="btn" href="https://www.alphaxiv.org/abs/2612.diffusion-transformers-3d-4d-survey"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>Read on alphaXiv</a>
      <a class="btn teal" href="map/">{ICON['map']}Explore the map</a>
      <a class="btn" href="explainer/index.html">{ICON['doc']}Paper summaries</a>
      <a class="btn" href="{GH}">{ICON['gh']}GitHub</a>
      <a class="btn" href="#bibtex">{ICON['quote']}BibTeX</a>
    </div>
    <figure class="hero-fig">
      <button class="paper-card" type="button" data-open-fig="0" aria-label="Open Figure 1 with its full caption">
        <img src="assets/figures/overview.webp" width="1493" height="821" alt="Figure 1: overview of the survey. Method families are placed by what their denoiser operates on (rows: image and video latents, native 3D latents, explicit primitives, cameras, rays and pointmaps) and by position on the generation–reconstruction axis from noise only to dense views.">
      </button>
      <figcaption class="needs-math"><span class="figlabel">Figure 1</span>{hero_cap} <button class="linkbtn" type="button" data-open-fig="0">Full caption</button></figcaption>
    </figure>
    <div class="stats" role="list" aria-label="Key numbers">
{stats_html}
    </div>
  </div>
</section>

<section class="section" id="abstract" aria-labelledby="h-abstract">
  <div class="wrap narrow">
    <div class="sec-head"><span class="coord">01</span><h2 id="h-abstract">Abstract</h2><span class="rule"></span></div>
    <div class="abstract">
      <p>{a_short}</p>
      <details>
        <summary>{ICON['chev']}<span class="lbl-more">Read the full abstract</span><span class="lbl-less">Show less</span></summary>
        <p class="rest">{a_rest}</p>
      </details>
    </div>
  </div>
</section>

<section class="section" id="contributions" aria-labelledby="h-contrib">
  <div class="wrap">
    <div class="sec-head"><span class="coord">02</span><h2 id="h-contrib">Contributions</h2><span class="rule"></span></div>
    <ol class="contribs">
{contrib_html}
    </ol>
  </div>
</section>

<section class="section" id="figures" aria-labelledby="h-figs">
  <div class="wrap">
    <div class="sec-head"><span class="coord">03</span><h2 id="h-figs">Figures</h2><span class="rule"></span></div>
    <p class="lead">Six method figures and six charts computed from the evidence records. Select a figure to see it with its full caption.</p>
    <div class="gallery-group"><h3>Method figures</h3><div class="gallery">
{"".join(card(c) for c in method)}
    </div></div>
    <div class="gallery-group"><h3>Data charts</h3><div class="gallery">
{"".join(card(c) for c in charts)}
    </div></div>
  </div>
</section>

<section class="section" id="contents" aria-labelledby="h-toc">
  <div class="wrap">
    <div class="sec-head"><span class="coord">04</span><h2 id="h-toc">Contents</h2><span class="rule"></span></div>
    <p class="lead">Sections and subsections of the paper. Page numbers open the PDF at that page; paper counts open the map filtered to that section; sections with figures show a preview on hover or focus.</p>
    <div class="toc">
{toc_html}
    </div>
  </div>
</section>

<section class="section" id="method" aria-labelledby="h-method">
  <div class="wrap">
    <div class="sec-head"><span class="coord">05</span><h2 id="h-method">How this survey was built</h2><span class="rule"></span></div>
    <div class="steps">
      <div class="step card"><span class="k">STEP 1</span><h3>Evidence records</h3>
        <p>For every paper, a structured record with a fixed schema: denoiser, objective, size, generated space, tokens per sample, consistency mechanism, inherited priors, data, compute, results and stated limitation. Each value carries its source and a verbatim quote from the paper, its supplement or its official code, or the arithmetic it was derived from.</p>
        <p class="big">9,197 <small>quoted values in 316 records</small></p></div>
      <div class="step card"><span class="k">STEP 2</span><h3>Automatic checks</h3>
        <p>A checker rejects a record unless every quote occurs in the paper text, its supplement, the explanation or the cited code file, and unless each quote contains the numbers of the value it supports. Values that rest only on code or on an explicit assumption are flagged so that they are never reported as paper claims.</p>
        <p class="big">308 <small>values flagged as code-only or assumed</small></p></div>
      <div class="step card"><span class="k">STEP 3</span><h3>Re-reading the audit</h3>
        <p>Every disagreement between paper and code, and every gap the sources leave open, was recorded as an open question. All 4,156 open-question items were re-read to fix their categories, which changed 331 of them. Every correction is logged in the record.</p>
        <p class="big">4,156 <small>open-question items re-read</small></p></div>
    </div>
    <p class="also">Each of the 316 papers also has a detailed, stage-by-stage summary of its architecture (<a href="explainer/index.html">Paper summaries</a>).</p>
    <p class="note">The records and the text were prepared with the help of language-model agents and checked against the quoted sources; see Sec. 2 of the paper.</p>
  </div>
</section>

<section class="section" id="bibtex" aria-labelledby="h-bib">
  <div class="wrap">
    <div class="sec-head"><span class="coord">06</span><h2 id="h-bib">BibTeX</h2><span class="rule"></span></div>
    <div class="bib card">
      <button class="btn copy" id="bib-copy" type="button" aria-label="Copy BibTeX to clipboard">{ICON['copy']}<span>Copy</span></button>
      <pre id="bib-text">{html.escape(BIBTEX)}</pre>
    </div>
  </div>
</section>

<section class="section" id="news" aria-labelledby="h-news">
  <div class="wrap">
    <div class="sec-head"><span class="coord">07</span><h2 id="h-news">News</h2><span class="rule"></span></div>
    <ul class="news">
      <li><time datetime="2026-12">Dec 2026</time><span>Survey published on <a href="https://www.alphaxiv.org/abs/2612.diffusion-transformers-3d-4d-survey">alphaXiv</a>.</span></li>
      <li><time datetime="2026-12">Dec 2026</time><span>Survey, interactive map and evidence records released.</span></li>
    </ul>
  </div>
</section>
</main>

{footer("")}

<div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Figure viewer" aria-hidden="true">
  <div class="lb-bar">
    <span class="lb-title"></span>
    <button class="icon-btn lb-prev" type="button" aria-label="Previous figure">{ICON['left']}</button>
    <button class="icon-btn lb-next" type="button" aria-label="Next figure">{ICON['right']}</button>
    <button class="icon-btn lb-close" type="button" aria-label="Close figure viewer">{ICON['close']}</button>
  </div>
  <div class="lb-body">
    <div class="lb-img"><img src="" alt=""></div>
    <div class="lb-cap" tabindex="0" aria-live="polite"></div>
  </div>
</div>
<div class="toc-preview" id="toc-preview" aria-hidden="true"><div class="pimg"><img src="" alt=""></div><div class="pcap"></div></div>
{templates}
<script src="assets/js/common.js"></script>
<script src="assets/js/home.js"></script>
</body>
</html>
"""
    open(f"{DOCS}/index.html", "w", encoding="utf-8").write(page)


def build_map():
    body = open(f"{SCR}/build/map_body.html", encoding="utf-8").read()
    page = head("../", "Interactive map · DiT for 3D & 4D", "Interactive map of the 203 core papers of the survey: the generation–reconstruction axis, a timeline and token budgets, with per-paper design cards and verbatim evidence.")
    page += "\n<body class=\"map-page\">\n" + topbar("../", "map") + "\n" + body.replace("{{ICON_QUOTE}}", ICON["quote"]).replace("{{ICON_CLOSE}}", ICON["close"]) + "\n" + footer("../") + """
<script src="https://cdn.jsdelivr.net/npm/d3@7.8.5/dist/d3.min.js" crossorigin="anonymous"></script>
<script src="../assets/js/common.js"></script>
<script src="../assets/js/map.js"></script>
</body>
</html>
"""
    open(f"{DOCS}/map/index.html", "w", encoding="utf-8").write(page)


def build_404():
    # GitHub Pages serves 404.html at any depth, so relative links are resolved against a <base> computed
    # from the URL: the first path segment on a *.github.io project site, otherwise the server root.
    base_js = ('<script>(function(){var m=location.pathname.match(/^\\/[^\\/]+\\//);'
               'var b=(/github\\.io$/.test(location.hostname)&&m)?m[0]:"/";'
               'document.write(\'<base href="\'+b+\'">\');})();</script>')
    page = head("", "Not found · DiT for 3D & 4D", DESC)
    page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + base_js, 1)
    page += f"""
<body>
{topbar("", "")}
<main id="main" class="wrap nf">
  <div>
    <h1>404</h1>
    <p>This coordinate is outside the map.</p>
    <p><a class="btn" href="./">Project page</a> <a class="btn" href="map/">Interactive map</a></p>
  </div>
</main>
<script src="assets/js/common.js"></script>
</body>
</html>
"""
    open(f"{DOCS}/404.html", "w", encoding="utf-8").write(page)


if __name__ == "__main__":
    build_index()
    build_map()
    build_404()
    open(f"{DOCS}/.nojekyll", "w").close()
    print("ok")
