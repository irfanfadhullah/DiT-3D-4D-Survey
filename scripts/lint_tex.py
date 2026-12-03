"""Structural LaTeX lint for the survey (no compiler available locally).
Checks per file: brace balance, unescaped $ balance per paragraph, \\begin/\\end nesting, & counts vs tabular column spec,
then across files: duplicate \\label, \\ref targets that do not exist, \\input files that do not exist.
Run: python3 -I survey/paper/scripts/lint_tex.py"""
import glob, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(ROOT)
files = ['main.tex'] + sorted(glob.glob('sections/*.tex'))
errs, labels, refs = [], {}, []


def strip_comments(t):
    return re.sub(r'(?<!\\)%.*', '', t)


def colspec_count(spec):
    spec = re.sub(r'@\{[^}]*\}|>\{[^}]*\}|<\{[^}]*\}', '', spec)
    spec = re.sub(r'[pmb]\{[^}]*\}', 'p', spec)
    spec = re.sub(r'\*\{(\d+)\}\{([^}]*)\}', lambda m: m.group(2) * int(m.group(1)), spec)
    return len(re.findall(r'[lcrpXS]', spec))


for f in files:
    raw = open(f, encoding='utf-8').read()
    t = strip_comments(raw)
    body = re.sub(r'\\[{}$%&#_]', '', t)
    if body.count('{') != body.count('}'):
        errs.append(f'{f}: braces {body.count("{")} open vs {body.count("}")} close')
    for k, para in enumerate(re.split(r'\n\s*\n', body)):
        if para.count('$') % 2:
            errs.append(f'{f}: odd number of $ in paragraph {k}: {para.strip()[:80]!r}')
    stack = []
    for m in re.finditer(r'\\(begin|end)\{([^}]+)\}', t):
        if m.group(1) == 'begin':
            stack.append((m.group(2), t[:m.start()].count('\n') + 1))
        else:
            if not stack or stack[-1][0] != m.group(2):
                errs.append(f'{f}: \\end{{{m.group(2)}}} at line {t[:m.start()].count(chr(10)) + 1} does not match {stack[-1] if stack else None}')
            else:
                stack.pop()
    if stack:
        errs.append(f'{f}: unclosed environments {stack}')
    for m in re.finditer(r'\\begin\{(tabular\*?|longtable)\}(\{[^}]*\})?\{((?:[^{}]|\{[^{}]*\})*)\}(.*?)\\end\{\1\}', t, re.S):
        n = colspec_count(m.group(3))
        for row in re.split(r'\\\\', m.group(4)):
            row = re.sub(r'\\(toprule|midrule|bottomrule|hline|endhead|endfoot|cmidrule(\([^)]*\))?\{[^}]*\})', '', row).strip()
            if not row or row.startswith('\\multicolumn') and row.count('&') == 0:
                continue
            amps = len(re.findall(r'(?<!\\)&', row))
            span = sum(int(x) - 1 for x in re.findall(r'\\multicolumn\{(\d+)\}', row))
            if amps + 1 + span != n and amps > 0:
                errs.append(f'{f}: table row has {amps + 1 + span} cells, spec has {n}: {row[:70]!r}')
    for m in re.finditer(r'\\label\{([^}]+)\}', t):
        if m.group(1) in labels:
            errs.append(f'duplicate label {m.group(1)} in {f} and {labels[m.group(1)]}')
        labels[m.group(1)] = f
    refs += [(r, f) for r in re.findall(r'\\(?:ref|autoref|eqref)\{([^}]+)\}', t)]
    for m in re.findall(r'\\input\{([^}]+)\}', t):
        if not os.path.exists(m + ('' if m.endswith('.tex') else '.tex')):
            errs.append(f'{f}: \\input{{{m}}} missing')
    for m in re.findall(r'\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}', t):
        if not os.path.exists(m):
            errs.append(f'{f}: figure {m} missing')
for r, f in refs:
    if r not in labels:
        errs.append(f'{f}: \\ref{{{r}}} has no \\label')
print('lint:', 'OK' if not errs else f'{len(errs)} problems')
for e in errs:
    print('  ', e)
sys.exit(1 if errs else 0)
