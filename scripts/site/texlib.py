"""Minimal LaTeX -> HTML conversion for the survey's abstract, contributions, captions and headings."""
import os
import html
import re

PAPER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "paper")

SECTION_FILES = [
    "01_intro", "02_scope_method", "03_foundations", "04_framework", "05_transfer", "06_native3d",
    "07_gaussians", "08_4d", "09_genrecon", "10_pose_slam", "11_evaluation", "12_crosscutting",
    "13_audit", "14_open_problems", "15_conclusion", "A_appendix",
]

# figure label -> (number, webp file)
FIGURES = [
    ("fig:f7", "overview", "tikz"), ("fig:m-foundations", "foundations", "tikz"),
    ("fig:f1", "f1_backbone_by_year", "chart"), ("fig:f2", "f2_consistency_locus", "chart"),
    ("fig:f6", "f6_gen_recon_axis", "chart"), ("fig:m-consistency", "consistency", "tikz"),
    ("fig:m-native3d", "native3d", "tikz"), ("fig:m-recon4d", "recon4d", "tikz"),
    ("fig:m-poseeval", "poseeval", "tikz"), ("fig:f5", "f5_benchmarks", "chart"),
    ("fig:f3", "f3_inherited_priors", "chart"), ("fig:f4", "f4_audit_categories", "chart"),
]
FIG_NUM = {lab: i + 1 for i, (lab, _, _) in enumerate(FIGURES)}


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def strip_comments(s):
    return re.sub(r"(?<!\\)%.*", "", s)


def bib_authors():
    out = {}
    for fn in ("refs.bib", "related.bib"):
        txt = read(f"{PAPER}/{fn}")
        for m in re.finditer(r"@\w+\{([^,]+),(.*?)\n\}", txt, re.S):
            key, body = m.group(1).strip(), m.group(2)
            a = re.search(r"author\s*=\s*\{(.*?)\},?\s*\n", body, re.S)
            if not a:
                continue
            names = [n.strip() for n in re.split(r"\s+and\s+", a.group(1).replace("\n", " "))]
            last = [n.split(",")[0].strip("{} ") if "," in n else n.split()[-1].strip("{} ") for n in names]
            if len(last) == 1:
                out[key] = last[0]
            elif len(last) == 2:
                out[key] = f"{last[0]} and {last[1]}"
            else:
                out[key] = f"{last[0]} et al."
    return out


def section_labels():
    """label -> number string ('5', '5.1'), plus ordered tree of sections."""
    labels, tree = {}, []
    sec = 0
    for name in SECTION_FILES:
        txt = strip_comments(read(f"{PAPER}/sections/{name}.tex"))
        sub = 0
        for m in re.finditer(r"\\(section|subsection)\*?\{((?:[^{}]|\{[^{}]*\})*)\}(\\label\{([^}]*)\})?", txt):
            kind, title, lab = m.group(1), m.group(2), m.group(4)
            if kind == "section":
                if name == "A_appendix":
                    num = "A" if not any(t["num"] == "A" for t in tree) else "B"
                else:
                    sec += 1
                    num = str(sec)
                sub = 0
                tree.append({"num": num, "title": title, "file": name, "subs": []})
            else:
                sub += 1
                num = f"{tree[-1]['num']}.{sub}"
                tree[-1]["subs"].append({"num": num, "title": title})
            if lab:
                labels[lab] = num
    return labels, tree


BIB = None
LABELS = None


def _match_brace(s, i):
    """s[i] == '{' ; return index of matching '}'."""
    depth = 0
    for j in range(i, len(s)):
        if s[j] == "{":
            depth += 1
        elif s[j] == "}":
            depth -= 1
            if depth == 0:
                return j
    return len(s) - 1


def _replace_cmd(s, cmd, fn):
    out, i = [], 0
    pat = "\\" + cmd + "{"
    while True:
        k = s.find(pat, i)
        if k < 0:
            out.append(s[i:])
            break
        out.append(s[i:k])
        b = k + len(pat) - 1
        e = _match_brace(s, b)
        out.append(fn(s[b + 1:e]))
        i = e + 1
    return "".join(out)


def tex2html(s, math=True):
    global BIB, LABELS
    if BIB is None:
        BIB = bib_authors()
        LABELS, _ = section_labels()
    s = strip_comments(s).strip()
    # protect math
    maths = []

    def keep_math(m):
        maths.append(m.group(1))
        return f"\x00{len(maths) - 1}\x00"

    s = re.sub(r"(?<!\\)\$(.+?)(?<!\\)\$", keep_math, s, flags=re.S)
    s = re.sub(r"\s*~?\\cite[pt]?\*?(\[[^\]]*\])?\{[^}]*\}", lambda m: m.group(0) if m.group(0).lstrip().startswith("\\citet") else "", s)
    s = re.sub(r"\\citet\{([^}]*)\}", lambda m: ", ".join(BIB.get(k.strip(), k) for k in m.group(1).split(",")), s)
    s = re.sub(r"\\ref\{([^}]*)\}", lambda m: str(FIG_NUM.get(m.group(1), LABELS.get(m.group(1), "?"))), s)
    s = s.replace("\\survey", "DiT3D4D")
    s = html.escape(s, quote=False)
    s = _replace_cmd(s, "textbf", lambda x: f"<strong>{x}</strong>")
    s = _replace_cmd(s, "emph", lambda x: f"<em>{x}</em>")
    s = _replace_cmd(s, "textit", lambda x: f"<em>{x}</em>")
    s = _replace_cmd(s, "texttt", lambda x: f"<code>{x}</code>")
    s = _replace_cmd(s, "textsc", lambda x: x)
    s = _replace_cmd(s, "url", lambda x: f'<a href="{x}">{x}</a>')
    reps = [("``", "\u201c"), ("''", "\u201d"), ("---", "\u2014"), ("--", "\u2013"), ("{,}", ","), ("\\,", "\u2009"),
            ("~", "\u00a0"), ('\\"u', "\u00fc"), ('\\"o', "\u00f6"), ("\\%", "%"), ("\\&", "&amp;"), ("\\ ", " "),
            ("\\times", "\u00d7")]
    for a, b in reps:
        s = s.replace(a, b)
    s = re.sub(r"`([^']*)'", "\u2018\\1\u2019", s)
    s = re.sub(r"\\item\s*", "", s)
    s = re.sub(r"[ \t]*\n[ \t]*", " ", s)
    s = re.sub(r" {2,}", " ", s)
    s = re.sub(r" ([,.;:)])", r"\1", s)

    def put_math(m):
        tex = maths[int(m.group(1))]
        if not math:
            return html.escape(tex)
        return f'<span class="math">\\({html.escape(tex, quote=False)}\\)</span>'

    s = re.sub(r"\x00(\d+)\x00", put_math, s)
    return s.strip()


def plain(s):
    return re.sub(r"<[^>]+>", "", s)
