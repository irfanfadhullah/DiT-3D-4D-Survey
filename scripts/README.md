# Scripts
The pipeline that produced the records, tables, figures and paper data. They were run inside the author's working tree,
which also held the papers' texts and pinned code (not redistributed here), so paths such as `work/<id>/` and `site/papers/`
refer to that tree. They are included to document exactly how every table, figure and check was produced.
- `build_corpus.py`, `check_record.py`, `qa_scan.py`, `merge_amb.py`, `brief_extract.md` — evidence records and their checks
- `build_tables.py` — derived tables T0–T8
- `make_figures.py`, `make_appendix.py`, `make_bib.py`, `check_section.py`, `lint_tex.py` — paper figures, appendix, bibliography, checks
- `make_site_data.py`, `make_readme.py` — website data and this repository's README
