# Paper source
`main.tex` with one file per section in `sections/`, bibliography `refs.bib` (key = paper id) and `related.bib`,
data charts in `figures/*.pdf`, TikZ method figures in `figures/tikz/` (each `fig_*.tex` compiles standalone with
`style.tex`; captions in `fig_*_caption.tex`). Build: `latexmk -pdf main.tex` or `tectonic -X compile main.tex`, or upload the
folder to Overleaf (pdfLaTeX). Writing and evidence rules: `STYLE.md`. Compiled version: `survey.pdf`.
