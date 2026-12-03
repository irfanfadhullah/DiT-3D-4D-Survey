"""Build survey/paper/refs.bib with one entry per catalog paper, keyed by its page id.
Sources: site/papers/<id>.json meta.bibtex (re-keyed) or, when absent, arXiv abstract-page citation_* meta tags
(downloaded HTML given as argv[1] directory, files abs_<arxivid>.html) plus the page's venue/year."""
import csv, html, json, os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.chdir(ROOT)
absdir = sys.argv[1]
rows = list(csv.DictReader(open('survey/out/corpus.csv', encoding='utf-8')))
CONF = re.compile(r'CVPR|ICCV|ECCV|NeurIPS|NIPS|ICLR|ICML|SIGGRAPH|AAAI|3DV|WACV|IROS|ICRA|CoRL|RSS|BMVC|ACM MM|TOG|TPAMI|TMLR|IJCV|Interspeech|ICASSP|ACL|EMNLP')


def esc(s):
    s = re.sub(r'(?<!\\)([&%#])', r'\\\1', s)
    s = re.sub(r'(?<![\\$])_(?![^$]*\$)', r'\\_', s)  # escape _ outside math
    return s.replace('\n', ' ').strip()


out = []
for r in rows:
    i = r['id']
    m = json.load(open(f'site/papers/{i}.json', encoding='utf-8'))['meta']
    b = m.get('bibtex')
    if b:
        b = re.sub(r'^@(\w+)\s*\{\s*[^,]+,', lambda mm: '@' + mm.group(1) + '{' + i + ',', b.strip(), count=1)
        out.append(b); continue
    a = re.search(r'(\d{4}\.\d{4,5})', json.dumps(m.get('links') or {}))
    venue = str(m.get('venue') or '')
    year = str(m.get('year') or '')
    title = re.split(r' — | \(', m.get('title', ''))[0]
    authors = []
    if a and os.path.exists(f'{absdir}/abs_{a.group(1)}.html'):
        h = open(f'{absdir}/abs_{a.group(1)}.html', encoding='utf-8', errors='replace').read()
        authors = [html.unescape(x) for x in re.findall(r'<meta name="citation_author" content="([^"]*)"', h)]
        t = re.search(r'<meta name="citation_title" content="([^"]*)"', h)
        if t: title = html.unescape(t.group(1))
    if not authors:
        authors = [x for x in (m.get('authors') or [])]
    au = ' and '.join(esc(x) for x in authors) or 'Anonymous'
    if CONF.search(venue):
        kind, place = 'inproceedings', f'  booktitle = {{{esc(re.sub(r" ?(19|20)[0-9][0-9]$", "", venue))}}},\n'
    else:
        kind, place = 'article', f'  journal = {{arXiv preprint arXiv:{a.group(1)}}},\n' if a else f'  journal = {{{esc(venue) or "Preprint"}}},\n'
    url = f'  url = {{https://arxiv.org/abs/{a.group(1)}}},\n' if a else ''
    out.append(f'@{kind}{{{i},\n  title = {{{{{esc(title)}}}}},\n  author = {{{au}}},\n{place}  year = {{{year}}},\n{url}}}')
open('survey/paper/refs.bib', 'w', encoding='utf-8').write('\n\n'.join(out) + '\n')
keys = re.findall(r'^@\w+\{([^,]+),', '\n'.join(out), re.M)
print(len(out), 'entries;', len(set(keys)), 'unique keys; missing:', sorted({r['id'] for r in rows} - set(keys)))
