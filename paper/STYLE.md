# Writing guide for the survey sections

Paper: **"Diffusion Transformers for 3D and 4D: A Representation-Centric Survey of Spatial Generation and Reconstruction"**.
Main file `survey/paper/main.tex`; your section goes in `survey/paper/sections/<file>.tex` (no preamble, starts with
`\section{...}`). Citation keys = catalog page ids (`\cite{trellis}`, `\cite{wan,cogvideox}`); all keys are in `refs.bib`.

## The survey's argument (every section must serve it)
One backbone — a transformer denoiser trained with diffusion / flow matching in a learned latent space — moved from images
to multi-view, to native 3D latents, to Gaussians, to 4D, and into reconstruction. The survey organises methods by
**where diffusion happens (the representation it denoises)** and **where 3D/4D consistency is enforced** (the
`consistency_locus` field), and places every method on a **generation <-> reconstruction axis** (from noise-only to dense
observations; `method_kind` + `setup.inference_mode`). It backs claims with checked numbers from 316 evidence records,
and audits reproducibility (paper vs code). Other surveys organise by task or output representation; ours explains
*why* designs differ (token budget, inherited priors, consistency mechanism) and *what is verifiable*.

## Evidence (mandatory)
- Your facts come from `survey/records/<id>.json` (each value has a verbatim quote), plus `site/papers/<id>.json` /
  `work/<id>/doc.md` for explanations. Read the records for every paper you discuss. Do not use outside knowledge for
  numbers or claims about a paper; if a record says "not specified", say the paper does not report it or omit it.
- Every number you write must appear in the record (or page) of a paper cited in the same paragraph, or in
  `survey/out/tables.md`. Values flagged `"assumed": true` must be written as such ("the released code uses ...",
  "according to the released configuration") — never as a paper claim.
- Headline results: name the benchmark, metric and setting, and only compare numbers measured under the same protocol
  (say so when protocols differ — that is itself a finding).
- Run `python3 -I survey/paper/scripts/check_section.py survey/paper/sections/<file>.tex` until it prints PASS
  (it checks cite keys, ASCII-only, and that numbers trace to cited records/tables). Arithmetic you do yourself goes on a
  line ending with `%NUM-OK: <arithmetic>`.

## Shape of a method section
1. Opening paragraph: the problem this family solves and the design question it answers, in plain words.
2. Subsections by *design choice* (not by paper): for each, explain the mechanism in plain words (what is denoised,
   what tokens, how conditioning enters, where consistency comes from), why it was chosen over the simpler alternative,
   and the representative methods with their key numbers. Name tensors/shapes only when they explain a trade-off.
3. One comparison table per section (booktabs; `table*` if wide; <= 12 rows; columns such as: method, denoiser,
   generated space, tokens/sample, consistency locus, base model, data, key result). Use `\resizebox{\textwidth}{!}{...}`
   for wide tables. Cite every row.
4. A short "Takeaways" paragraph (`\paragraph{Takeaways.}`): 3-5 evidence-backed observations, including what is unresolved.
Cover the most important papers of your scope in depth and **cite every paper of your scope at least once** (a sentence
or a table row is enough for minor ones). Group, compare and contrast — never a paper-by-paper list.

## Style
Academic, precise, plain English; short sentences; no hype ("revolutionary", "remarkable", "unprecedented"); no
second person. British or American spelling consistently (use American). Use `\emph{}` sparingly. Math in `$...$`.
ASCII only: `$\times$`, `$\to$`, `$\sim$`, `--`, ` ``quotes'' `, `\"u`, `\'e`, `$^3$`. Escape `%`, `&`, `_`, `#`.
Use `\citet{}` when the paper is the sentence subject, `\citep{}` (or `\cite{}`) otherwise.
Refer to figures/tables of the survey with `\cref`-free plain `Fig.~\ref{...}` / `Table~\ref{...}`.
Labels: `sec:<file-stem>`, `tab:<file-stem>-<n>`. Available figures (in `figures/`, already referenced in main sections
by the coordinator): f1_backbone_by_year, f2_consistency_locus, f3_inherited_priors, f4_audit_categories,
f5_benchmarks, f6_gen_recon_axis, f7_taxonomy — you may reference them as Fig.~\ref{fig:f2} etc.

## Length
Target per section given in your task (pages at ~650 words/page excluding tables). Depth over breadth for the key
papers; one sentence each for minor ones.
