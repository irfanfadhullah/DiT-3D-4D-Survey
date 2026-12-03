# Evidence records

One JSON file per paper in `records/` (316 files: 203 core 3D/4D papers, 113 background papers), plus derived tables.

## Record schema (abridged)
- `scope` (core 3D/4D | background), `one_line`, `method_kind`
- `generators[]`: per generative stage — `denoiser_type`, `objective`, `size_params`, `generated_space`, `tokens_per_sample`, `sampling_steps`
- `representation`: `output_3d_form`, `latent_shape`, `compression_ratio`, `tokenizer_or_vae`
- `setup`: `inference_mode`, `camera_parametrisation`, `n_input_views`, `n_output_views_or_frames`, `resolution`, `output_frame`, `temporal_output`, `supervision`
- `consistency_locus[]` (one `primary`), `conditioning[]`, `inherited_priors[]` (`model`, `role`)
- `training` (`data[]`, `compute`, `steps_batch`), `inference.time`, `evaluation[]` (protocol + `headlines[]`)
- `ambiguities[]`: open questions found while reconciling the paper with its code (`category`, `label`, `affects`)
- `survey_notes` (`taxonomy_section`, `key_limitation`, `reuse_note`), `qa_notes[]` (logged corrections)

Every filled value is `{"value", "src", "quote"}` (a verbatim quote from the paper, its supplement, the explanation page
or a code file that contains the value) or `{"value", "src": "derived", "how"}`. `"assumed": true` marks values supported
only by code or by an explicit assumption. `"not specified"` means the sources do not give the value.

## Other files
- `corpus.csv` — one row per paper (section, year, tags, counted vs reported sizes)
- `ambiguities.jsonl` — full text of the 4,156 open-question items; `amb_changes.jsonl` — the 331 category corrections
- `tables.md`, `tables/*.csv` — the derived tables (T0–T8) cited in the paper

Quotes are short excerpts used for verification; the papers remain the authoritative sources.
