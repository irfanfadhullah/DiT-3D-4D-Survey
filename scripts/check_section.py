"""Check a LaTeX section draft against the evidence records.

Usage: python3 -I survey/paper/scripts/check_section.py survey/paper/sections/<name>.tex [...]
Checks:
  1. every \\cite{...} key exists in refs.bib;
  2. no non-ASCII characters (pdflatex safety; use LaTeX macros: $\\times$, $\\to$, \\"u, --, ``...'');
  3. numbers: in every paragraph, each number with >= 2 significant digits (excluding years 2015-2027, section/figure/table refs
     and equation labels) must appear in the JSON records of the papers cited in that paragraph, in survey/out/tables.md, or in
     survey/out/corpus.csv. Unmatched numbers are listed; the author must fix them or justify them in a %NUM-OK: comment
     on the same line (e.g. arithmetic shown in the text).
Exit code 1 if any check fails.
"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
BIB = open(f'{ROOT}/survey/paper/refs.bib', encoding='utf-8').read() + open(f'{ROOT}/survey/paper/related.bib', encoding='utf-8').read()
KEYS = set(re.findall(r'^@\w+\{([^,]+),', BIB, re.M))
GLOBAL = open(f'{ROOT}/survey/out/tables.md', encoding='utf-8').read() + open(f'{ROOT}/survey/out/corpus.csv', encoding='utf-8').read()
REC = {}


def rec_text(k):
    if k not in REC:
        p = f'{ROOT}/survey/records/{k}.json'
        REC[k] = open(p, encoding='utf-8').read() if os.path.exists(p) else ''
        sp = f'{ROOT}/site/papers/{k}.json'  # page summary numbers are also acceptable evidence
        if os.path.exists(sp):
            REC[k] += open(sp, encoding='utf-8').read()
    return REC[k]


def numvariants(n):
    raw = n.replace('{,}', ',')
    plain = raw.replace(',', '')
    out = {raw, plain}
    if re.fullmatch(r'\d{4,}', plain):
        out.add(f'{int(plain):,}')
    return out


def check(path):
    tex = open(path, encoding='utf-8').read()
    errs = []
    for ln, line in enumerate(tex.splitlines(), 1):
        bad = [c for c in line if ord(c) > 127]
        if bad and not line.lstrip().startswith('%'):
            errs.append(f'L{ln}: non-ASCII {"".join(sorted(set(bad)))!r}')
    for k in re.findall(r'\\cite[pt]?\*?(?:\[[^\]]*\])?\{([^}]*)\}', tex):
        for kk in k.split(','):
            if kk.strip() and kk.strip() not in KEYS:
                errs.append(f'unknown cite key {kk.strip()!r}')
    unmatched = 0
    paras = re.split(r'\n\s*\n', tex)
    for para in paras:
        cited = {kk.strip() for k in re.findall(r'\\cite[pt]?\*?(?:\[[^\]]*\])?\{([^}]*)\}', para) for kk in k.split(',')}
        hay = GLOBAL + ''.join(rec_text(c) for c in cited)
        for line in para.splitlines():
            if line.lstrip().startswith('%') or '%NUM-OK' in line:
                continue
            body = re.sub(r'\\(ref|label|cite[pt]?|includegraphics|autoref|eqref|begin|end|url|href|input)\*?(\[[^\]]*\])?\{[^}]*\}', ' ', line)
            body = re.sub(r'\\(vspace|hspace|setlength|resizebox|scalebox)\{[^}]*\}', ' ', body)
            body = re.sub(r'\[[\d.]+(pt|cm|mm|in|em|ex)\]|[\d.]+\\(linewidth|textwidth|columnwidth)', ' ', body)
            for n in re.findall(r'(?<![\w.])\d+(?:\{,\}\d{3}|,\d{3})*(?:\.\d+)?', body):
                plain = n.replace('{,}', '').replace(',', '')
                digits = plain.replace('.', '').lstrip('0')
                if len(digits) < 2 or (re.fullmatch(r'20[12]\d|201[5-9]', plain)):
                    continue
                if not any(var in hay for var in numvariants(n)):
                    unmatched += 1
                    errs.append(f'number {n} not found in cited records/tables: ...{line.strip()[:110]}')
    return errs


if __name__ == '__main__':
    bad = 0
    for p in sys.argv[1:]:
        e = check(p)
        print(f'{os.path.basename(p)}: ' + ('PASS' if not e else f'FAIL ({len(e)})'))
        for x in e[:40]:
            print('   ', x)
        bad += bool(e)
    sys.exit(1 if bad else 0)
