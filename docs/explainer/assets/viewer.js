/* paper-explainer viewer: renders papers/<id>.json into an interactive page. */
(function () {
  "use strict";
  const PE = window.PE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = PE.escHtml;
  const md = (s) => PE.md2html(s || "");
  const il = (s) => PE.inline(s || "");
  const NS = "http://www.w3.org/2000/svg";
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TYPE_COLOR = { attention: "attention", mlp: "mlp", conv: "mlp", upsample: "mlp", norm: "norm", embed: "embed", io: "embed", preprocess: "embed", repr: "repr", render: "render", sample: "render", diffusion: "render", loss: "loss", vae: "vae", head: "head", add: "other", concat: "other", pool: "other", other: "other" };
  const col = (t) => `var(--c-${TYPE_COLOR[t] || "other"})`;

  const S = { paper: null, config: null, overrides: {}, env: {}, info: {}, labelMode: "concrete", updaters: [], stageById: {}, nodeById: {}, mainGraph: null };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("pe:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("pe:" + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };

  // ------------------------------------------------------------------ boot
  async function boot() {
    applyTheme(store.get("theme", null));
    const hash = decodeURIComponent((location.hash || "").slice(1));
    const q = new URLSearchParams(location.search);
    const [hid, hsec] = hash.split("--");
    const id = q.get("id") || hid || (window.__PAPER_ID__ || "");
    let paper = window.__PAPER__ || null;
    if (!paper) {
      if (!id) { $("#app").innerHTML = `<div class="loading">No paper selected. <a href="index.html">Open the index</a>.</div>`; return; }
      try {
        const r = await fetch(`papers/${encodeURIComponent(id)}.json`, { cache: "no-cache" });
        if (!r.ok) throw new Error(r.status + " " + r.statusText);
        paper = await r.json();
      } catch (e) {
        $("#app").innerHTML = `<div class="loading">Could not load <code>papers/${esc(id)}.json</code> (${esc(e.message)}). <a href="index.html">Back to index</a></div>`;
        return;
      }
    }
    S.paper = paper;
    S.config = paper.default_config || (paper.configs[0] && paper.configs[0].id);
    S.overrides = store.get(`ov:${paper.id}`, {});
    document.title = `${paper.meta.short_name || paper.meta.title} — architecture explainer`;
    paper.stages.forEach((s) => (S.stageById[s.id] = s));
    (paper.graph.nodes || []).forEach((n) => (S.nodeById[n.id] = n));
    recompute();
    render();
    if (hsec) setTimeout(() => goto(hsec), 60);
    window.addEventListener("hashchange", () => {
      const [h2, s2] = decodeURIComponent(location.hash.slice(1)).split("--");
      if (h2 && h2 !== paper.id && !window.__PAPER__) location.reload(); else if (s2) goto(s2);
    });
  }

  function recompute() {
    const r = PE.resolveSymbols(S.paper, S.config, S.overrides);
    S.env = r.env; S.info = r.info;
  }
  function refresh() { recompute(); S.updaters.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
  function onUpdate(f) { S.updaters.push(f); f(); }

  // ------------------------------------------------------------------ helpers
  function shapeHtml(shape) {
    if (!shape) return "";
    const parts = shape.map((e) => {
      let v = null; try { v = PE.evalExpr(e, S.env); } catch (err) { v = null; }
      const syms = [...PE.idsOf(safeParse(e))].join(" ");
      const sym = PE.prettyExpr(e);
      const show = S.labelMode === "symbolic" || v === null ? sym : PE.fmtNum(v);
      return `<span class="dim${v === null ? " sym" : ""}" data-syms="${esc(syms)}" data-tip="${esc(v === null ? sym + " (symbolic)" : sym + " = " + PE.fmtNum(v))}">${esc(show)}</span>`;
    });
    return `<span class="shape" data-shape="${esc(JSON.stringify(shape))}">(${parts.join(", ")})</span>`;
  }
  function safeParse(e) { try { return PE.parse(e); } catch (err) { return null; } }
  function shapeText(shape) {
    if (!shape) return "";
    const r = PE.shapeStr(shape, S.env);
    return S.labelMode === "symbolic" ? r.sym : r.val;
  }
  function liveShapes(root = document) {
    $$(".shape[data-shape]", root).forEach((el) => { el.outerHTML = shapeHtml(JSON.parse(el.dataset.shape)); });
  }
  function provBadge(prov, extra) {
    if (!prov) return "";
    const lab = prov.label;
    const name = { stated: "Stated", derived: "Derived", assumed: "Assumed", unspecified: "Not specified" }[lab];
    const det = [prov.cite, prov.formula, prov.reason, extra].filter(Boolean).join(" · ") + (prov.alternatives ? " · alternatives: " + prov.alternatives.join("; ") : "");
    return `<span class="prov prov-${lab === "unspecified" ? "unspec" : lab}" data-prov="${lab}" ${det ? `data-tip="${esc(det)}"` : ""} tabindex="0">${name}${det ? `<span class="prov-detail">${esc(det)}</span>` : ""}</span>`;
  }
  function figById(id) { return (S.paper.figures || []).find((f) => f.id === id); }
  function stageLabel(s) { return `${s.number ? s.number + " " : ""}${s.title}`; }
  function goto(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.classList.contains("stage")) el.classList.remove("closed");
    el.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  }
  function toast(msg, ms = 2600) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), ms);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast("Copied to clipboard"); return true; }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      ta.remove(); toast(ok ? "Copied to clipboard" : "Copy blocked here: select the text and copy manually"); return ok;
    }
  }
  const SANDBOXED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  function download(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (SANDBOXED) toast("If nothing downloaded, this preview blocks downloads: open the page directly or use Copy.", 5200);
  }

  // tooltip
  const tip = () => $("#tip");
  function showTip(html, ev) {
    const t = tip(); t.innerHTML = html; t.classList.add("on");
    const x = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 10), y = ev.clientY + 16 + t.offsetHeight > innerHeight ? ev.clientY - t.offsetHeight - 12 : ev.clientY + 16;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { tip().classList.remove("on"); }
  function bindTips(root) {
    root.addEventListener("mousemove", (ev) => {
      const el = ev.target.closest("[data-tip]");
      if (el && root.contains(el)) showTip(esc(el.dataset.tip), ev); else if (!ev.target.closest(".g-node,[data-claude-anchor],.st-item,rect.cell,.bar,.pt")) hideTip();
    });
    root.addEventListener("mouseleave", hideTip);
    root.addEventListener("focusin", (ev) => {
      const el = ev.target.closest("[data-tip]"); if (!el) return;
      const r = el.getBoundingClientRect(); showTip(esc(el.dataset.tip), { clientX: r.left, clientY: r.bottom });
    });
    root.addEventListener("focusout", hideTip);
  }

  // ------------------------------------------------------------------ render
  function render() {
    const p = S.paper, m = p.meta;
    const app = $("#app");
    app.innerHTML = `
      <header class="hdr">
        <button class="btn sm noprint" id="menuBtn" aria-label="Contents" style="display:none">☰</button>
        <a class="brand" href="../index.html">DiT for 3D &amp; 4D</a><span class="crumb">/ <a href="index.html">summaries</a></span>
        <span class="crumb">/ ${m.catalog_no ? "#" + esc(m.catalog_no) + " " : ""}${esc(m.short_name || m.title)}</span>
        <span class="sp"></span>
        <div class="seg" role="group" aria-label="Shape labels"><button data-lm="concrete" class="${S.labelMode === "concrete" ? "on" : ""}">Values</button><button data-lm="symbolic" class="${S.labelMode === "symbolic" ? "on" : ""}">Symbols</button></div>
        <div class="menu" id="pfMenu"><button class="btn" aria-haspopup="true">Provenance ▾</button><div class="menu-pop" id="pfPop"></div></div>
        <div class="menu" id="exMenu"><button class="btn" aria-haspopup="true">Export ▾</button><div class="menu-pop">
          <button data-ex="md"><span>⬇</span><span>Markdown (.md)<small>Same structure as the Doc; figures embedded</small></span></button>
          <button data-ex="docx"><span>⬇</span><span>Word (.docx)<small>Headings, tables, code, figures</small></span></button>
          <button data-ex="pdf"><span>🖨</span><span>PDF (print)<small>All cards expanded; choose "Save as PDF"</small></span></button>
          <button data-ex="json"><span>⬇</span><span>Data (.json)<small>The source this page is drawn from</small></span></button>
          <hr><button data-ex="copymd"><span>⧉</span><span>Copy Markdown<small>Paste into Claude to recreate a Claude Doc</small></span></button>
          <button data-ex="showmd"><span>👁</span><span>View Markdown</span></button>
        </div></div>
        <button class="btn sm" id="themeBtn" aria-label="Toggle dark mode">☾</button>
        <div class="progress" id="prog"></div>
      </header>
      <div class="layout">
        <aside class="side" id="side">${sidebarHtml()}</aside>
        <main id="main">${heroHtml()}${overviewHtml()}${notationHtml()}${stagesHtml()}${interactionsHtml()}${summaryHtml()}${implHtml()}${footHtml()}</main>
      </div>
      <div class="tip" id="tip" role="tooltip"></div><div class="toast" id="toast" role="status"></div>
      <div class="modal-bg" id="modal"><div class="modal"><header><h3 id="mTitle"></h3><button class="btn sm" id="mCopy">Copy</button><button class="btn sm" id="mClose">Close</button></header><div class="mb" id="mBody"></div></div></div>`;
    mountAll();
  }

  function sidebarHtml() {
    const p = S.paper;
    const inputs = (p.symbols || []).filter((s) => s.kind === "input");
    const cfgs = p.configs || [];
    return `
      <h4>Contents</h4>
      <nav class="toc" id="toc">
        <a href="#overview" data-go="overview">1 Overview</a>
        <a href="#notation" data-go="notation">2 Notation</a>
        <a href="#walkthrough" data-go="walkthrough">3 Walkthrough</a>
        ${p.stages.map((s) => `<a class="sub" href="#${s.id}" data-go="${s.id}">${esc(s.number || "")} ${esc(s.title)}</a>`).join("")}
        <a href="#interactions" data-go="interactions">4 Interactions</a>
        <a href="#summary" data-go="summary">5 Summary table</a>
        <a href="#implementation" data-go="implementation">6 Implementation</a>
      </nav>
      ${cfgs.length > 1 ? `<h4>Configuration</h4><select id="cfgSel" class="btn" style="width:100%">${cfgs.map((c) => `<option value="${c.id}" ${c.id === S.config ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : `<h4>Configuration</h4><div class="note">${esc(cfgs[0] ? cfgs[0].name : "")}</div>`}
      ${inputs.length ? `<h4>Live dimensions</h4><div id="ctls">${inputs.map(ctlHtml).join("")}</div><button class="btn sm" id="resetCtl" style="margin-top:6px">Reset to paper values</button>
      <p class="note">Every shape, derived value, chart and parameter count on the page recomputes from these.</p>` : ""}`;
  }
  function ctlHtml(s) {
    const v = S.overrides[s.id] !== undefined ? S.overrides[s.id] : s.value;
    const has = v !== undefined && v !== null;
    const min = s.min !== undefined ? s.min : 1, max = s.max !== undefined ? s.max : Math.max(16, (s.value || 8) * 4), step = s.step || 1;
    return `<div class="ctl" data-sym="${s.id}"><label for="in-${s.id}" title="${esc(s.name)}">${esc(s.id)}</label>
      <input type="number" id="in-${s.id}" data-in="${s.id}" value="${has ? v : ""}" placeholder="—" step="${step}">
      ${has ? `<input type="range" data-rg="${s.id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${esc(s.name)}">` : `<span class="warn" style="color:var(--ink-3)">Not specified: set a value to see concrete shapes</span>`}
      <span class="warn" data-warn="${s.id}"></span></div>`;
  }

  function heroHtml() {
    const m = S.paper.meta, L = m.links || {};
    const tags = Object.entries(m.tags || {}).flatMap(([k, arr]) => arr.map((t) => `<span class="chip" title="${esc(k)}">${esc(t)}</span>`));
    const links = [["arxiv", "Paper"], ["pdf", "PDF"], ["code", "Code"], ["project", "Project page"], ["doc", "Source Doc"]].filter(([k]) => L[k])
      .map(([k, n], i) => `<a class="pill${i ? " ghost" : ""}" href="${esc(L[k])}" target="_blank" rel="noopener">${n} ↗</a>`).join("");
    return `<div class="col hero">
      <div class="chips">${m.catalog_no ? `<span class="chip k">#${esc(m.catalog_no)}</span>` : ""}${m.focus ? `<span class="chip focus">${esc(m.focus)}</span>` : ""}${m.year ? `<span class="chip">${m.year}</span>` : ""}${tags.join("")}</div>
      <h1>${esc(m.title.replace(/^#\d+\s+/, ""))}</h1>
      ${m.byline ? `<p class="byline">${il(m.byline)}</p>` : ""}
      <div class="pills">${links}</div>
      ${m.summary_plain ? `<div class="lead prose">${md(m.summary_plain)}</div><div class="prose doc-summary">${md(m.summary)}</div>` : `<div class="lead prose">${md(m.summary)}</div>`}
      ${(m.takeaways || []).length ? `<ul class="takeaways">${m.takeaways.map((t) => `<li>${il(t)}</li>`).join("")}</ul>` : ""}
      <div class="provstats" id="provstats"></div>
    </div>`;
  }

  function overviewHtml() {
    const m = S.paper.meta;
    const blocks = (m.overview || []).map((b) => (b.heading ? `<h3>${il(b.heading)}</h3>` : "") + md(b.md)).join("");
    const f1 = S.paper.overview_figure && figById(S.paper.overview_figure);
    return `<section class="sec first" id="overview"><div class="col"><h2 class="sec-h"><span class="num">1</span>Overview</h2></div>
      <div class="wide"><figure class="fig" id="fig-main">
        <div class="fig-box">
          <div class="fig-tools">
            <div class="seg fig-tabs" role="tablist"><button class="on" data-tab="live">Interactive architecture</button>${f1 ? `<button data-tab="doc">Figure ${esc(f1.number || "1")} (from the Doc)</button>` : ""}</div>
            <span class="sp"></span>
            <span class="live-only seg" role="group" aria-label="Phase"><button class="on" data-ph="all">All</button><button data-ph="train">Training</button><button data-ph="infer">Inference</button></span>
            <span class="live-only"><button class="btn sm" id="trPlay">▶ Trace the data</button> <button class="btn sm" id="trStep">Step ›</button> <button class="btn sm" id="trReset">↺ Replay</button></span>
          </div>
          <div class="fig-body scroll" id="mainGraphBox"></div>
          ${f1 ? `<div class="fig-body svgfig" id="docFig1" hidden></div>` : ""}
          <div class="trace-info live-only" id="traceInfo"><span class="muted">Hover a module for its shapes and purpose; click it to jump to its walkthrough card; or press <b>Trace the data</b>.</span></div>
          ${legendHtml()}
        </div>
        <figcaption><b>Figure 1.</b> ${f1 && f1.caption ? il(capNorm(f1.caption).replace(/^(?:\*\*)?Figure\s+[\d.]+\.(?:\*\*)?\s*/, "")) : "End-to-end architecture with live tensor shapes."} <span class="muted">The interactive view is drawn from the data; shapes follow the live dimensions in the sidebar.</span></figcaption>
      </figure></div>
      <div class="col prose">${blocks}</div></section>`;
  }
  function legendHtml() {
    const used = new Set((S.paper.graph.nodes || []).map((n) => TYPE_COLOR[n.type] || "other"));
    const names = { attention: "attention", mlp: "MLP / conv / linear", norm: "normalization", embed: "input / embedding", repr: "3D representation", render: "rendering / sampling", loss: "loss", vae: "VAE", head: "head", other: "other op" };
    return `<div class="legend">${[...used].map((k) => `<span><i style="border-color:var(--c-${k});background:color-mix(in srgb,var(--c-${k}) 14%,transparent)"></i>${names[k]}</span>`).join("")}
      <span><s></s>main path</span><span><s class="d"></s>residual / skip</span><span><s class="x"></s>cross-attention</span><span><s class="g"></s>gradient (training)</span></div>`;
  }

  function notationHtml() {
    const p = S.paper;
    const hyper = p.hyperparams || [];
    const hasGroup = hyper.some((h) => h.group);
    return `<section class="sec" id="notation"><div class="col"><h2 class="sec-h"><span class="num">2</span>Notation</h2>
      ${p.config_note ? `<div class="prose">${md(p.config_note)}</div>` : ""}
      <h3>2.1 Dimension symbols</h3>
      <p class="muted small">Hover a row to highlight every shape on the page that uses the symbol. Values update with the sidebar controls.</p>
      <div class="tbl-wrap"><table id="symTable"><thead><tr><th>Symbol</th><th>Meaning</th><th>Value</th><th>Live</th><th>Provenance</th></tr></thead><tbody>
      ${(p.symbols || []).map((s) => `<tr class="sym-row" data-sym="${s.id}"><td>${PE.renderMath(s.latex, false)} <span class="muted mono" style="font-size:11px">${esc(s.id)}</span></td>
        <td>${il(s.name)}</td><td>${il(s.display || "")}</td><td class="val" data-live="${s.id}"></td>
        <td>${s.prov_text ? il(s.prov_text) : provBadge(s.prov || (s.kind === "derived" ? { label: "derived" } : null), s.kind === "derived" ? PE.prettyExpr(s.expr) : "")}</td></tr>`).join("")}
      </tbody></table></div>
      ${(p.configs || []).length > 1 ? configsTableHtml() : ""}
      ${hyper.length ? `<h3>2.2 Hyperparameter configuration</h3><div class="tbl-wrap"><table><thead><tr>${hasGroup ? "<th>Group</th>" : ""}<th>Parameter</th><th>Value</th><th>Provenance</th></tr></thead><tbody>
        ${hyper.map((h) => `<tr>${hasGroup ? `<td>${il(h.group || "")}</td>` : ""}<td>${il(h.name)}</td><td>${il(h.value)}</td><td>${h.prov_text ? il(h.prov_text) : provBadge(h.prov)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${(p.notation_extra || []).map((b) => (b.heading ? `<h3>${il(b.heading)}</h3>` : "") + `<div class="prose">${md(b.md)}</div>`).join("")}
      </div></section>`;
  }
  function configsTableHtml() {
    const p = S.paper; const ids = [...new Set(p.configs.flatMap((c) => Object.keys(c.values)))];
    return `<h3>Configurations</h3><div class="tbl-wrap"><table><thead><tr><th>Symbol</th>${p.configs.map((c) => `<th>${esc(c.name)}</th>`).join("")}</tr></thead><tbody>
      ${ids.map((id) => `<tr><td class="mono">${esc(id)}</td>${p.configs.map((c) => { const v = c.values[id]; return `<td>${v ? `${v.value === undefined ? "—" : PE.fmtNum(v.value)} ${provBadge(v.prov)}` : ""}</td>`; }).join("")}</tr>`).join("")}
      ${p.configs.some((c) => c.reported_params) ? `<tr><td><b>Reported params</b></td>${p.configs.map((c) => `<td>${c.reported_params ? esc(c.reported_params.display || PE.fmtBig(c.reported_params.value)) + " " + provBadge(c.reported_params.prov) : ""}</td>`).join("")}</tr>` : ""}
      </tbody></table></div>`;
  }

  function stagesHtml() {
    const p = S.paper;
    return `<section class="sec" id="walkthrough"><div class="col"><h2 class="sec-h"><span class="num">3</span>Stage-by-stage walkthrough</h2>
      ${p.stages_intro ? `<div class="prose">${md(p.stages_intro)}</div>` : ""}
      <div class="tbl-tools noprint"><button class="btn sm" id="expandAll">Expand all</button><button class="btn sm" id="collapseAll">Collapse all</button></div>
      ${p.stages.map((s, i) => stageHtml(s, i)).join("")}</div></section>`;
  }
  function stageHtml(s, i) {
    const p = S.paper;
    const prev = p.stages[i - 1], next = p.stages[i + 1];
    const inExtra = (s.input && s.input.extra) || [], outExtra = (s.output && s.output.extra) || [];
    const strip = (s.input && s.input.shape) || (s.output && s.output.shape) ? `<div class="shape-strip">
        <span class="lbl">in</span>${s.input && s.input.shape ? shapeHtml(s.input.shape) : "<span class='muted'>—</span>"}
        ${inExtra.map((x) => `<span class="lbl">+ ${esc(x.name)}</span>${shapeHtml(x.shape)}`).join("")}
        <span class="arr">→</span><span class="lbl">out</span>${s.output && s.output.shape ? shapeHtml(s.output.shape) : ""}
        ${outExtra.map((x) => `<span class="lbl">+ ${esc(x.name)}</span>${shapeHtml(x.shape)}`).join("")}
      </div>` : "";
    const eqs = (s.equations || []).map((e) => `<div class="eq-block">${e.intro ? `<div class="prose">${md(e.intro)}</div>` : ""}${e.eq_ref ? `<span class="eq-ref">${esc(e.eq_ref)}</span>` : ""}<div class="eq">${PE.renderMath(e.latex, true)}</div>${e.where ? `<div class="where prose">${md(e.where)}</div>` : ""}</div>`).join("");
    const linkChips = (arr, dir) => (arr || []).filter((x) => S.stageById[x]).map((x) => `<a href="#${x}" data-go="${x}">${dir} ${esc(stageLabel(S.stageById[x]))}</a>`).join("");
    const figs = (s.figures || []).map((fid) => figureHtml(figById(fid))).join("");
    return `<article class="stage" id="${s.id}">
      <header data-toggle="${s.id}"><span class="no">${esc(s.number || String(i + 1))}</span><h3>${esc(s.title)}</h3>
        ${s.repeat ? `<span class="rep-tag" data-tip="repeated ${esc(PE.prettyExpr(s.repeat))} times">× <span data-expr="${esc(s.repeat)}"></span></span>` : ""}
        ${s.phase && s.phase !== "both" ? `<span class="phase-tag phase-${s.phase}">${s.phase === "train" ? "training" : "inference"}</span>` : ""}
        ${provBadge(s.prov)}<span class="tw">▾</span></header>
      <div class="body">
        ${strip}
        ${s.purpose ? field("Module name & purpose", md(s.purpose)) : ""}
        ${s.input && s.input.md ? field("Input", md(s.input.md)) : ""}
        ${s.operations ? field("Operations", md(s.operations)) : ""}
        ${eqs}
        ${s.output && s.output.md ? field("Output", md(s.output.md)) : ""}
        ${s.connections || s.links ? field("Connections", md(s.connections) + `<div class="conn">${linkChips(s.links && s.links.from, "←")}${linkChips(s.links && s.links.to, "→")}</div>`) : ""}
        ${(s.steps || []).length ? `<div class="stepper" data-stage="${s.id}"></div>` : ""}
        ${s.attention ? `<div class="attn" data-stage="${s.id}"></div>` : ""}
        ${s.plain || s.plain_add ? `<details class="more" open><summary>What happens here, in plain words</summary><div class="dbody prose">${s.plain ? md(s.plain) : ""}${s.plain_add ? `<div class="added"><span class="added-label">Added from the paper</span>${md(s.plain_add)}</div>` : ""}</div></details>` : ""}
        ${s.why || s.why_add ? `<details class="more"${s.why_add ? " open" : ""}><summary>Why it is designed this way</summary><div class="dbody prose">${s.why ? md(s.why) : ""}${s.why_add ? `<div class="added"><span class="added-label">Added from the paper</span>${md(s.why_add)}</div>` : ""}</div></details>` : ""}
        ${s.example ? `<details class="more"><summary>Worked example</summary><div class="dbody prose">${md(s.example)}</div></details>` : ""}
        ${(s.pitfalls || []).length ? `<div class="pitfalls"><h5>Implementation pitfalls</h5><ul>${s.pitfalls.flatMap((x) => /^- /.test(x) && /\n- /.test(x) ? x.split(/\n(?=- )/).map((y) => y.replace(/^- /, "")) : [x]).map((x) => `<li>${il(x)}</li>`).join("")}</ul></div>` : ""}
        ${figs}
        ${(s.extra || []).map((b) => (b.heading ? `<h4>${il(b.heading)}</h4>` : "") + `<div class="prose">${md(b.md)}</div>`).join("")}
        ${s.code ? `<div class="field"><div class="fl">PyTorch sketch</div>${PE.codeBlock(s.code, "python")}</div>` : ""}
        ${(s.extra_code || []).map((c) => (c.title ? `<div class="fl">${esc(c.title)}</div>` : "") + PE.codeBlock(c.code, c.lang || "python")).join("")}
        <div class="stage-nav">${prev ? `<a href="#${prev.id}" data-go="${prev.id}">← ${esc(stageLabel(prev))}</a>` : "<span></span>"}${next ? `<a href="#${next.id}" data-go="${next.id}">${esc(stageLabel(next))} →</a>` : "<span></span>"}</div>
      </div></article>`;
  }
  const field = (label, html) => `<div class="field"><div class="fl">${label}</div><div class="prose">${html}</div></div>`;

  // "*Figure 3. Title.* text" / "*Figure 3.1 — Title.* text" (italic captions) -> "Figure 3. *Title.* text"
  function capNorm(c) {
    return String(c).replace(/^\*\*(Figure\s+[\d.]*\d)\.\s*([^*]+?)\*\*\s*/, "**$1.** **$2** ")  // "**Figure 6. Title.** text" (v14)
      .replace(/^\*(Figure\s+[\d.]*\d)\s*[.:·—–]\s*([^*]+)\*/, "$1. *$2*")
      .replace(/^(\*\*)?Figure\s+([\d.]*\d)\s*[:·—–](\*\*)?\s*/, "$1Figure $2.$3 ");  // "Figure 1:" / "Figure 1 —" -> "Figure 1."
  }
  function figureHtml(f) {
    if (!f) return "";
    const cap = f.caption ? il(capNorm(f.caption).replace(/^(?:\*\*)?Figure\s+([\d.]+)\.(?:\*\*)?\s*/, "<b>Figure $1.</b> ")).replace(/&lt;b&gt;Figure ([\d.]+)\.&lt;\/b&gt;/, "<b>Figure $1.</b>") : (f.number ? `<b>Figure ${esc(f.number)}.</b> ` : "") + esc(f.title || "");
    const body = f.kind === "svg" && f.svg ? `<div class="fig-body svgfig" data-fig="${f.id}"></div>` : (f.graph ? `<div class="fig-body scroll" data-graphfig="${f.id}"></div>` : `<div class="fig-body"><p class="muted" style="padding:12px">${esc(f.title || "Figure source missing")}</p></div>`);
    return `<figure class="fig" id="${f.id}"><div class="fig-box">${body}</div><figcaption>${cap}${f.paper_ref && !/cf\. paper/i.test(f.caption || "") ? ` <span class="muted">(${esc(f.paper_ref)})</span>` : ""}</figcaption></figure>`;
  }

  function interactionsHtml() {
    const it = S.paper.interactions || {};
    const hasTrack = S.paper.stages.some((s) => s.track);
    return `<section class="sec" id="interactions"><div class="col"><h2 class="sec-h"><span class="num">4</span>Component interactions</h2>
      ${it.intro ? `<div class="prose">${md(it.intro)}</div>` : ""}
      ${(it.roles || []).length ? `<h3>Roles of the components</h3><div class="roles">${it.roles.map((r) => `<div class="role"><b>${il(r.component)}</b>${il(r.text)}</div>`).join("")}</div>` : ""}
      ${(it.flows || []).length ? `<div class="flows">${it.flows.map((f) => `<div class="flow"><h3>${il(f.title)}</h3>${f.intro ? `<div class="prose">${md(f.intro)}</div>` : ""}
        <ol>${f.steps.map((st) => `<li><div class="prose">${md(st.md)}</div>${(st.equations || []).map((e) => `<div class="eq-block">${e.eq_ref ? `<span class="eq-ref">${esc(e.eq_ref)}</span>` : ""}<div class="eq">${PE.renderMath(e.latex, true)}</div>${e.where ? `<div class="where prose">${md(e.where)}</div>` : ""}</div>`).join("")}</li>`).join("")}</ol>
        ${f.outro ? `<div class="prose">${md(f.outro)}</div>` : ""}</div>`).join("")}</div>` : ""}
      </div>
      <div class="wide">${(it.figures || []).map((fid) => figureHtml(figById(fid))).join("")}</div>
      <div class="col">
      ${hasTrack ? `<h3>How sequence length and width change across stages</h3><figure class="fig"><div class="fig-box"><div class="fig-body" id="trackChart"></div></div><figcaption><b>Chart 1.</b> Elements per sample (tokens, texels, points or rays, blue) and feature width (green) at each stage's output, log scale. Recomputed from the live dimensions.</figcaption></figure>` : ""}
      ${(S.paper.params || []).length ? `<h3>Where the parameters sit</h3>${S.paper.params_note ? `<div class="prose">${md(S.paper.params_note)}</div>` : ""}<figure class="fig"><div class="fig-box"><div class="fig-body" id="paramChart"></div></div><figcaption><b>Chart 2.</b> Parameters per module, evaluated from each module's formula with the live dimensions; hover a bar for the arithmetic. <span id="paramCheck"></span></figcaption></figure>
        <div class="tbl-wrap"><table id="paramTable"></table></div>` : ""}
      ${(S.paper.tables || []).map((t) => `${t.title ? `<h3>${il(t.title)}</h3>` : ""}${PE.tableHtml([t.columns, ...t.rows])}${t.caption ? `<div class="prose small">${md(t.caption)}</div>` : ""}`).join("")}
      ${(it.extra || []).map((b) => (b.heading ? `<h3>${il(b.heading)}</h3>` : "") + `<div class="prose">${md(b.md)}</div>`).join("")}
      </div></section>`;
  }

  function summaryHtml() {
    const sm = S.paper.summary || {};
    const rows = sm.rows && sm.rows.length ? sm.rows : S.paper.stages.map((s) => ({ number: s.number, stage: s.id, module: s.title, ops: (s.steps || []).map((x) => x.label).join(", ") }));
    return `<section class="sec" id="summary"><div class="col"><h2 class="sec-h"><span class="num">5</span>Summary table</h2>
      ${sm.intro ? `<div class="prose">${md(sm.intro)}</div>` : ""}
      <div class="tbl-tools noprint"><input type="search" id="sumSearch" placeholder="Filter rows…" aria-label="Filter summary rows"><label class="small"><input type="checkbox" id="sumLive"> live shapes</label></div>
      <div class="tbl-wrap"><table id="sumTable"><thead><tr><th class="sortable" data-k="number">#</th><th class="sortable" data-k="module">Layer / Module</th><th>Input shape</th><th>Key operations</th><th>Output shape</th><th>Provenance</th></tr></thead>
      <tbody>${rows.map((r) => { const st = r.stage && S.stageById[r.stage]; return `<tr class="${st ? "clickable" : ""}" data-stage="${r.stage || ""}" data-number="${esc(r.number || "")}" data-module="${esc(r.module)}">
        <td class="mono">${esc(r.number || "")}</td><td><b>${il(r.module)}</b></td>
        <td data-doc="${esc(r.input || "")}" data-live="${st && st.input && st.input.shape ? esc(JSON.stringify(st.input.shape)) : ""}">${il(r.input || "")}</td>
        <td>${il(r.ops || "")}</td>
        <td data-doc="${esc(r.output || "")}" data-live="${st && st.output && st.output.shape ? esc(JSON.stringify(st.output.shape)) : ""}">${il(r.output || "")}</td>
        <td>${il(r.prov || "")}</td></tr>`; }).join("")}</tbody></table></div></div></section>`;
  }

  function implHtml() {
    const im = S.paper.impl || {}, p = S.paper;
    const done = store.get(`chk:${p.id}`, {});
    return `<section class="sec" id="implementation"><div class="col"><h2 class="sec-h"><span class="num">6</span>Implementation notes</h2>
      ${im.intro ? `<div class="prose">${md(im.intro)}</div>` : ""}
      ${im.full_code ? `<h3>6.1 Full model skeleton</h3><details class="more" open><summary>model.py <span class="muted small" style="font-weight:400">(${im.full_code.split("\n").length} lines)</span></summary><div class="dbody"><div class="tbl-tools noprint" style="margin:0 0 6px"><button class="btn sm" id="dlPy">Download .py</button></div>${PE.codeBlock(im.full_code, "python")}</div></details>` : ""}
      ${(im.notes || []).length ? `<h3>6.2 Initialization, normalization and positional encoding</h3><ul class="prose">${im.notes.map((n) => `<li>${/\n\|\s*:?-{3,}/.test(n) ? md(n) : il(n)}</li>`).join("")}</ul>` : ""}
      ${(im.ambiguities || []).length ? `<h3>6.3 Ambiguities and open questions</h3><div class="amb">${im.ambiguities.map((a, k) => `<details><summary>${k + 1}. ${il(a.title)}</summary><div class="prose">${md(a.md)}</div></details>`).join("")}</div>` : ""}
      ${(im.checklist || []).length ? `<h3>6.4 Verification checklist</h3><p class="muted small noprint">Tick items as you verify your implementation (kept in this browser only).</p><ul class="checklist">${im.checklist.map((c, k) => `<li class="${done[k] ? "done" : ""}"><input type="checkbox" data-chk="${k}" ${done[k] ? "checked" : ""} aria-label="done"><div>${il(c)}</div></li>`).join("")}</ul>` : ""}
      ${(im.extra || []).map((b) => (b.heading ? `<h3>${il(b.heading)}</h3>` : "") + `<div class="prose">${md(b.md)}</div>`).join("")}
      ${(p.extra_sections || []).map((b) => (b.heading ? `<h3>${il(b.heading)}</h3>` : "") + `<div class="prose">${md(b.md)}</div>`).join("")}
      ${p.meta.bibtex ? `<h3>Citation</h3>${PE.codeBlock(p.meta.bibtex, "bibtex")}` : ""}
      </div></section>`;
  }
  function footHtml() {
    const src = S.paper.source || {};
    return `<div class="col foot">${src.kind === "doc" ? `Converted from ${src.doc_url ? `<a href="${esc(src.doc_url)}" target="_blank" rel="noopener">the source Doc</a>` : "a Claude Doc"}${src.doc_rev ? ` (rev ${src.doc_rev})` : ""}${src.converted_at ? ` on ${esc(src.converted_at)}` : ""}.` : "Extracted from the paper."}
      Provenance labels follow the source: <span class="prov prov-stated">Stated</span> in the paper, <span class="prov prov-derived">Derived</span> by arithmetic, <span class="prov prov-assumed">Assumed</span> inference, <span class="prov prov-unspec">Not specified</span>.
      ${(src.notes || []).length ? `<details style="margin-top:8px"><summary>Conversion notes</summary><ul>${src.notes.map((n) => `<li>${il(n)}</li>`).join("")}</ul></details>` : ""}
      <p><a href="#" data-go="overview">Back to top ↑</a> · <a href="index.html">All papers</a></p></div>`;
  }

  // ------------------------------------------------------------------ mount interactive parts
  function mountAll() {
    const app = $("#app");
    bindTips(app);
    // header controls
    $$("[data-lm]").forEach((b) => b.addEventListener("click", () => {
      S.labelMode = b.dataset.lm; $$("[data-lm]").forEach((x) => x.classList.toggle("on", x === b)); refresh();
    }));
    $("#themeBtn").addEventListener("click", () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; applyTheme(t); store.set("theme", t); });
    $$(".menu > .btn").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const m = b.parentElement; const was = m.classList.contains("open"); $$(".menu").forEach((x) => x.classList.remove("open")); if (!was) m.classList.add("open"); }));
    document.addEventListener("click", (e) => { if (!e.target.closest(".menu-pop")) $$(".menu").forEach((x) => x.classList.remove("open")); });
    $$("[data-ex]").forEach((b) => b.addEventListener("click", () => { $$(".menu").forEach((x) => x.classList.remove("open")); doExport(b.dataset.ex); }));
    $("#mClose").addEventListener("click", () => $("#modal").classList.remove("on"));
    $("#mCopy").addEventListener("click", () => copyText($("#mBody textarea") ? $("#mBody textarea").value : $("#mBody").innerText));
    // navigation
    app.addEventListener("click", (e) => {
      const g = e.target.closest("[data-go]");
      if (g) { e.preventDefault(); goto(g.dataset.go); return; }
      const t = e.target.closest("[data-toggle]");
      if (t && !e.target.closest(".prov,a")) { const st = document.getElementById(t.dataset.toggle); st.classList.toggle("closed"); }
      const cp = e.target.closest("[data-copy]");
      if (cp) copyText(cp.parentElement.querySelector("pre").innerText);
    });
    $("#expandAll").addEventListener("click", () => $$(".stage").forEach((s) => s.classList.remove("closed")));
    $("#collapseAll").addEventListener("click", () => $$(".stage").forEach((s) => s.classList.add("closed")));
    const mb = $("#menuBtn");
    const mq = matchMedia("(max-width: 1100px)");
    const setMb = () => (mb.style.display = mq.matches ? "" : "none"); setMb(); mq.addEventListener("change", setMb);
    mb.addEventListener("click", () => $("#side").classList.toggle("mobile-open"));
    $("#side").addEventListener("click", (e) => { if (e.target.closest("[data-go]")) $("#side").classList.remove("mobile-open"); });

    mountControls();
    mountProvenance();
    mountSymbolHover();
    mountScrollSpy();
    if ((S.paper.graph.nodes || []).length) S.mainGraph = new GraphView($("#mainGraphBox"), S.paper.graph, { live: true, main: true });
    else {
      $("#mainGraphBox").innerHTML = `<p class="muted" style="padding:16px">No interactive graph in this file yet (run the completion step). ${S.paper.overview_figure ? "The Doc's Figure 1 is in the next tab." : ""}</p>`;
      const t = $('[data-tab="doc"]'); if (t) setTimeout(() => t.click(), 0);
    }
    mountFigTabs();
    $$("[data-graphfig]").forEach((el) => new GraphView(el, figById(el.dataset.graphfig).graph, { live: false }));
    $$(".svgfig[data-fig]").forEach((el) => mountSvgFig(el, figById(el.dataset.fig)));
    $$(".stepper").forEach((el) => mountStepper(el, S.stageById[el.dataset.stage]));
    $$(".attn").forEach((el) => mountAttention(el, S.stageById[el.dataset.stage]));
    mountCharts();
    mountSummary();
    mountChecklist();
    onUpdate(() => {
      liveShapes();
      $$("[data-live]").forEach((td) => { if (td.tagName === "TD" && td.closest("#symTable")) { const v = S.env[td.dataset.live]; td.textContent = v === undefined || v === null ? "—" : PE.fmtNum(v); } });
      $$("[data-expr]").forEach((el) => { let v = null; try { v = PE.evalExpr(el.dataset.expr, S.env); } catch (e) { v = null; } el.textContent = v === null ? PE.prettyExpr(el.dataset.expr) : PE.fmtNum(v); });
    });
    const dl = $("#dlPy"); if (dl) dl.addEventListener("click", () => download(`${S.paper.id}_model.py`, new Blob([S.paper.impl.full_code], { type: "text/x-python" })));
    window.addEventListener("beforeprint", () => { $$("details").forEach((d) => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }); $$(".stage").forEach((s) => s.classList.remove("closed")); });
    window.addEventListener("afterprint", () => $$("details").forEach((d) => { d.open = d.dataset.wasOpen === "1"; }));
  }

  function applyTheme(t) {
    if (!t) t = matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
  }

  function mountControls() {
    const box = $("#ctls"); if (!box) return;
    const sync = (id, v) => {
      if (v === "" || v === null || Number.isNaN(Number(v))) delete S.overrides[id]; else S.overrides[id] = Number(v);
      const s = S.paper.symbols.find((x) => x.id === id);
      $$(`[data-in="${id}"]`).forEach((e) => (e.value = v)); $$(`[data-rg="${id}"]`).forEach((e) => (e.value = v));
      const w = $(`[data-warn="${id}"]`);
      if (w) w.textContent = s && s.value !== undefined && S.overrides[id] !== undefined && S.overrides[id] !== s.value ? `Paper/Doc value is ${PE.fmtNum(s.value)}: this is a what-if.` : "";
      store.set(`ov:${S.paper.id}`, S.overrides);
      refresh();
    };
    box.addEventListener("input", (e) => { const id = e.target.dataset.in || e.target.dataset.rg; if (id) sync(id, e.target.value); });
    $("#resetCtl").addEventListener("click", () => { S.overrides = {}; store.set(`ov:${S.paper.id}`, {}); S.paper.symbols.filter((s) => s.kind === "input").forEach((s) => sync(s.id, s.value === undefined ? "" : s.value)); });
    Object.keys(S.overrides).forEach((id) => { const s = S.paper.symbols.find((x) => x.id === id); const w = $(`[data-warn="${id}"]`); if (s && w && s.value !== undefined && S.overrides[id] !== s.value) w.textContent = `Paper/Doc value is ${PE.fmtNum(s.value)}: this is a what-if.`; });
    const sel = $("#cfgSel"); if (sel) sel.addEventListener("change", () => { S.config = sel.value; refresh(); });
  }

  function mountProvenance() {
    const count = { stated: 0, derived: 0, assumed: 0, unspecified: 0 };
    $$("#main .prov").forEach((b) => { if (b.closest(".foot")) return; count[b.dataset.prov] = (count[b.dataset.prov] || 0) + 1; });
    const names = { stated: "Stated", derived: "Derived", assumed: "Assumed", unspecified: "Not specified" };
    $("#provstats").innerHTML = `Provenance in this page: ${Object.keys(count).map((k) => `<span class="prov prov-${k === "unspecified" ? "unspec" : k}">${names[k]} ${count[k]}</span>`).join(" ")}`;
    const pop = $("#pfPop");
    let cur = "all", idx = -1;
    pop.innerHTML = `<button data-pf="all"><span>●</span><span>Show all labels</span></button>
      ${Object.keys(count).map((k) => `<button data-pf="${k}"><span class="prov prov-${k === "unspecified" ? "unspec" : k}">${names[k]}</span><span>${count[k]} occurrences<small>Dim the others; step through with “Next”</small></span></button>`).join("")}
      <hr><button data-pf="next"><span>›</span><span>Next occurrence</span></button>
      <button data-pf="details"><span>ⓘ</span><span>Toggle citation text inline</span></button>`;
    pop.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pf]"); if (!b) return;
      const v = b.dataset.pf;
      if (v === "details") { document.body.classList.toggle("prov-full"); return; }
      if (v === "next") {
        const list = $$(`#main .prov${cur === "all" ? "" : `[data-prov="${cur}"]`}`).filter((x) => !x.closest(".foot,.provstats"));
        if (!list.length) return;
        idx = (idx + 1) % list.length; const el = list[idx];
        const st = el.closest(".stage"); if (st) st.classList.remove("closed");
        const d = el.closest("details"); if (d) d.open = true;
        el.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
        toast(`${idx + 1} / ${list.length}`); return;
      }
      cur = v; idx = -1;
      if (v === "all") delete document.body.dataset.pf; else document.body.dataset.pf = v;
      $(".menu#pfMenu > .btn").textContent = v === "all" ? "Provenance ▾" : `${names[v]} ▾`;
    });
  }

  function mountSymbolHover() {
    const hl = (id, on) => {
      $$(".dim").forEach((d) => d.classList.toggle("hl", on && (" " + d.dataset.syms + " ").includes(" " + id + " ")));
      $$(`.sym-chip[data-sym="${id}"], tr.sym-row[data-sym="${id}"]`).forEach((x) => x.classList.toggle("hl", on));
    };
    $("#main").addEventListener("mouseover", (e) => { const r = e.target.closest("tr.sym-row,.sym-chip,.ctl"); if (r) hl(r.dataset.sym, true); });
    $("#main").addEventListener("mouseout", (e) => { const r = e.target.closest("tr.sym-row,.sym-chip,.ctl"); if (r) hl(r.dataset.sym, false); });
    $("#side").addEventListener("mouseover", (e) => { const r = e.target.closest(".ctl"); if (r) hl(r.dataset.sym, true); });
    $("#side").addEventListener("mouseout", (e) => { const r = e.target.closest(".ctl"); if (r) hl(r.dataset.sym, false); });
  }

  function mountScrollSpy() {
    const links = $$("#toc a"); const map = new Map(links.map((a) => [a.dataset.go, a]));
    const targets = links.map((a) => document.getElementById(a.dataset.go)).filter(Boolean);
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => { if (en.isIntersecting) { links.forEach((a) => a.classList.remove("active")); const a = map.get(en.target.id); if (a) { a.classList.add("active"); if (a.scrollIntoViewIfNeeded) a.scrollIntoViewIfNeeded(false); } } });
    }, { rootMargin: "-20% 0px -70% 0px" });
    targets.forEach((t) => io.observe(t));
    const prog = $("#prog");
    addEventListener("scroll", () => { const h = document.documentElement; prog.style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + "%"; }, { passive: true });
  }

  function mountFigTabs() {
    const box = $("#fig-main"); if (!box) return;
    const f1 = S.paper.overview_figure && figById(S.paper.overview_figure);
    const doc = $("#docFig1");
    if (doc && f1) mountSvgFig(doc, f1);
    $$("[data-tab]", box).forEach((b) => b.addEventListener("click", () => {
      $$("[data-tab]", box).forEach((x) => x.classList.toggle("on", x === b));
      const live = b.dataset.tab === "live";
      $("#mainGraphBox").hidden = !live; if (doc) doc.hidden = live;
      $$(".live-only", box).forEach((x) => (x.style.display = live ? "" : "none"));
    }));
    $$("[data-ph]", box).forEach((b) => b.addEventListener("click", () => {
      $$("[data-ph]", box).forEach((x) => x.classList.toggle("on", x === b));
      if (S.mainGraph) S.mainGraph.setPhase(b.dataset.ph);
    }));
    $("#trPlay").addEventListener("click", () => S.mainGraph && S.mainGraph.togglePlay());
    $("#trStep").addEventListener("click", () => S.mainGraph && S.mainGraph.step());
    $("#trReset").addEventListener("click", () => S.mainGraph && S.mainGraph.replay());
  }

  // ------------------------------------------------------------------ SVG figures from the Doc
  function mountSvgFig(el, f) {
    el.innerHTML = f.svg;
    const svg = el.querySelector("svg"); if (!svg) return;
    svg.removeAttribute("width"); svg.removeAttribute("height");
    const anchors = f.anchors || {};
    $$("[data-claude-anchor]", svg).forEach((g) => {
      const st = S.stageById[anchors[g.getAttribute("data-claude-anchor")]];
      if (!st) return;
      g.classList.add("anc"); g.setAttribute("tabindex", "0");
      g.addEventListener("mouseenter", (ev) => { el.classList.add("focus"); g.classList.add("hot"); showTip(`<b>${esc(stageLabel(st))}</b><br>${st.input && st.input.shape ? `in <code>${esc(shapeText(st.input.shape))}</code> ` : ""}${st.output && st.output.shape ? `→ out <code>${esc(shapeText(st.output.shape))}</code>` : ""}<br><span class="t-sub">Click to open the walkthrough card</span>`, ev); });
      g.addEventListener("mousemove", (ev) => showTip(tip().innerHTML, ev));
      g.addEventListener("mouseleave", () => { el.classList.remove("focus"); g.classList.remove("hot"); hideTip(); });
      g.addEventListener("click", () => goto(st.id));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter") goto(st.id); });
    });
  }

  // ------------------------------------------------------------------ graph view
  class GraphView {
    constructor(box, graph, opts) {
      this.box = box; this.g = graph; this.o = opts || {};
      this.dir = graph.direction || "TB"; this.phase = "all"; this.traceIdx = -1; this.timer = null;
      this.layout(); this.draw(); this.bind();
      if (this.o.live) onUpdate(() => this.updateLabels());
    }
    nodeSize(n) {
      // corner badges (TRAIN/INFER on the left, stage number on the right) sit on the title line: reserve room so they never cover it
      const st = n.stage && S.stageById[n.stage];
      const side = Math.max(n.phase && n.phase !== "both" ? 44 : 0, st && st.number ? 6 + 6.2 * String(st.number).length : 0);
      const w = Math.max(132, Math.min(380, Math.max(n.label.length * 7.3 + 2 * side, (n.sublabel || "").length * 6.1) + 28));
      return { w, h: n.sublabel ? 50 : 38 };
    }
    layout() {
      const nodes = this.g.nodes, edges = this.g.edges || [];
      const byId = {}; nodes.forEach((n, i) => (byId[n.id] = Object.assign({ i }, n, this.nodeSize(n))));
      const side = (e) => ["residual", "skip", "grad"].includes(e.kind);
      // DFS for back edges among layering edges
      const out = {}; nodes.forEach((n) => (out[n.id] = []));
      edges.forEach((e, k) => { if (!side(e) && byId[e.from] && byId[e.to]) out[e.from].push({ to: e.to, k }); });
      const state = {}, back = new Set(), order = [];
      const visit = (u) => { state[u] = 1; for (const { to, k } of out[u]) { if (state[to] === 1) back.add(k); else if (!state[to]) visit(to); } state[u] = 2; order.push(u); };
      nodes.forEach((n) => { if (!state[n.id]) visit(n.id); });
      order.reverse();
      const layer = {}; nodes.forEach((n) => (layer[n.id] = 0));
      for (const u of order) for (const { to, k } of out[u]) if (!back.has(k)) layer[to] = Math.max(layer[to], layer[u] + 1);
      // pull sources down next to their first consumer (e.g. "3D points" next to the query)
      for (const n of nodes) {
        const ins = edges.filter((e) => e.to === n.id && !side(e)).length;
        const outs = out[n.id].filter((x) => !back.has(x.k));
        if (!ins && outs.length) layer[n.id] = Math.max(layer[n.id], Math.min(...outs.map((x) => layer[x.to])) - 1);
      }
      const L = Math.max(0, ...Object.values(layer));
      const layers = Array.from({ length: L + 1 }, () => []);
      nodes.forEach((n) => layers[layer[n.id]].push(byId[n.id]));
      const TB = this.dir === "TB";
      const prim = (n) => (TB ? n.h : n.w), sec = (n) => (TB ? n.w : n.h);
      const GAP_P = TB ? 64 : 80, GAP_S = TB ? 34 : 26;
      // primary positions
      let pos = 30; const lp = [];
      layers.forEach((ln) => { const mx = Math.max(...ln.map(prim), 0); lp.push(pos + mx / 2); pos += mx + GAP_P; });
      // secondary: barycentre sweeps
      const preds = {}; nodes.forEach((n) => (preds[n.id] = []));
      edges.forEach((e, k) => { if (!side(e) && !back.has(k) && !["cross", "attention"].includes(e.kind) && byId[e.from] && byId[e.to]) preds[e.to].push(e.from); });
      // a node fed only by cross edges still needs a position hint
      edges.forEach((e, k) => { if (["cross", "attention"].includes(e.kind) && byId[e.to] && !preds[e.to].length) preds[e.to].push(e.from); });
      const sc = {};
      layers.forEach((ln, li) => {
        ln.forEach((n, k) => { const ps = preds[n.id].filter((x) => sc[x] !== undefined); n._d = ps.length ? ps.reduce((a, x) => a + sc[x], 0) / ps.length : (li === 0 ? k * (sec(n) + GAP_S) : NaN); });
        const known = ln.filter((n) => !Number.isNaN(n._d));
        const base = known.length ? Math.max(...known.map((n) => n._d)) + 1 : 0;
        ln.forEach((n, k) => { if (Number.isNaN(n._d)) n._d = base + k * (sec(n) + GAP_S); });
        ln.sort((a, b) => a._d - b._d || a.i - b.i);
        // resolve overlaps around desired positions
        for (let k = 0; k < ln.length; k++) {
          const n = ln[k]; let c = n._d;
          if (k) { const pnode = ln[k - 1]; const min = sc[pnode.id] + sec(pnode) / 2 + GAP_S + sec(n) / 2; if (c < min) c = min; }
          sc[n.id] = c;
        }
        // re-centre the layer on its desired mean
        const want = ln.reduce((a, n) => a + n._d, 0) / ln.length, got = ln.reduce((a, n) => a + sc[n.id], 0) / ln.length;
        ln.forEach((n) => (sc[n.id] += want - got));
      });
      // normalise secondary to start at margin
      const minS = Math.min(...nodes.map((n) => sc[n.id] - sec(byId[n.id]) / 2));
      nodes.forEach((n) => (sc[n.id] += 40 - minS));
      nodes.forEach((n) => { const b = byId[n.id]; b.x = TB ? sc[n.id] : lp[layer[n.id]]; b.y = TB ? lp[layer[n.id]] : sc[n.id]; b.layer = layer[n.id]; });
      // main graphs: keep non-members out of group boxes: the layering ignores groups, so a node that is not in a group can land inside
      // its box (e.g. a positional encoding computed once, next to the first block op). Move such a node sideways — with the
      // rest of its layer on that side — to just outside the box, on a side where its layer has no group member.
      const snap = nodes.map((n) => [byId[n.id].x, byId[n.id].y]), ext = (k, dim) => Math.max(...nodes.map((n) => byId[n.id][k] + byId[n.id][dim] / 2)) - Math.min(...nodes.map((n) => byId[n.id][k] - byId[n.id][dim] / 2));
      const ext0 = TB ? ext("x", "w") : ext("y", "h");
      for (let pass = 0; this.o.main && pass < 4; pass++) { // main graphs only: in Doc figures, nested/interleaved subgraphs made it worse
        let moved = false;
        for (const gr of this.g.groups || []) {
          const mem = new Set(gr.nodes.filter((id) => byId[id])); if (!mem.size) continue;
          const ms = [...mem].map((id) => byId[id]), M = 24;
          const x0 = Math.min(...ms.map((n) => n.x - n.w / 2)) - 16, x1 = Math.max(...ms.map((n) => n.x + n.w / 2)) + 16;
          const y0 = Math.min(...ms.map((n) => n.y - n.h / 2)) - 14, y1 = Math.max(...ms.map((n) => n.y + n.h / 2)) + 28;
          for (const ln of layers) for (const n of ln) {
            if (mem.has(n.id) || !(TB ? n.y > y0 + M && n.y < y1 - M : n.x > x0 + M && n.x < x1 - M)) continue;
            { const a = TB ? n.x - n.w / 2 : n.y - n.h / 2, b = TB ? n.x + n.w / 2 : n.y + n.h / 2, lo0 = TB ? x0 : y0, hi0 = TB ? x1 : y1;
              if (!(Math.min(b, hi0) - Math.max(a, lo0) > 2)) continue; } // node box overlaps the group box (by more than 2px), not only its centre
            const s = TB ? "x" : "y", half = (TB ? n.w : n.h) / 2, lo = TB ? x0 : y0, hi = TB ? x1 : y1;
            const same = ln.filter((m) => mem.has(m.id));
            const okR = same.every((m) => m[s] < n[s]), okL = same.every((m) => m[s] > n[s]);
            const dR = hi + 12 + half - n[s], dL = lo - 12 - half - n[s];
            const d = okR && (!okL || dR <= -dL) ? dR : okL ? dL : 0;
            if (!d) continue;
            const pivot = n[s];
            ln.forEach((m) => { if (d > 0 ? m[s] >= pivot : m[s] <= pivot) m[s] += d; });
            moved = true;
          }
        }
        if (!moved) break;
      }
      // interleaved groups can push each other apart pass after pass; if the graph grew a lot, keep the plain layout
      if ((TB ? ext("x", "w") : ext("y", "h")) > ext0 * 1.5 + 300) nodes.forEach((n, i) => { byId[n.id].x = snap[i][0]; byId[n.id].y = snap[i][1]; });
      { // re-normalise after any leftward move
        const k = TB ? "x" : "y", dim = TB ? "w" : "h";
        const mn = Math.min(...nodes.map((n) => byId[n.id][k] - byId[n.id][dim] / 2));
        if (mn < 40) nodes.forEach((n) => (byId[n.id][k] += 40 - mn));
      }
      this.N = byId; this.back = back; this.layers = layers;
      const xs = nodes.map((n) => byId[n.id].x + byId[n.id].w / 2), ys = nodes.map((n) => byId[n.id].y + byId[n.id].h / 2);
      this.W = Math.max(...xs) + (TB ? 150 : 40); this.H = Math.max(...ys) + (TB ? 40 : 90);
      this.order = nodes.map((n) => byId[n.id]).sort((a, b) => a.layer - b.layer || (TB ? a.x - b.x : a.y - b.y));
    }
    edgePath(e, k) {
      const a = this.N[e.from], b = this.N[e.to]; if (!a || !b) return null;
      const TB = this.dir === "TB";
      const isSide = ["residual", "skip", "grad"].includes(e.kind) || this.back.has(k) || (TB ? b.y <= a.y : b.x <= a.x);
      if (!isSide) {
        if (TB) {
          const x1 = a.x, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y - b.h / 2, my = (y1 + y2) / 2;
          return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2 - 2}`, lx: (x1 + x2) / 2 + (Math.abs(x1 - x2) < 4 ? 8 : 0), ly: my, anchor: Math.abs(x1 - x2) < 4 ? "start" : "middle" };
        }
        const x1 = a.x + a.w / 2, y1 = a.y, x2 = b.x - b.w / 2, y2 = b.y, mx = (x1 + x2) / 2;
        return { d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 2},${y2}`, lx: mx, ly: (y1 + y2) / 2 - 6, anchor: "middle" };
      }
      this._lane = (this._lane || 0) + 1;
      if (TB) {
        const lo = Math.min(a.layer, b.layer), hi = Math.max(a.layer, b.layer);
        const upward = b.layer <= a.layer;
        const span = upward ? Object.values(this.N) : Object.values(this.N).filter((n) => n.layer >= lo && n.layer <= hi);
        const grpR = (this.g.groups || []).flatMap((gr) => gr.nodes.map((id) => this.N[id]).filter((n) => n && n.layer >= lo && n.layer <= hi).map((n) => n.x + n.w / 2 + 16));
        const xr = Math.max(...span.map((n) => n.x + n.w / 2), ...grpR) + 22 + 16 * (this._lane % 4) + (upward ? 30 : 0);
        const x1 = a.x + a.w / 2, y1 = a.y, x2 = b.x + b.w / 2, y2 = b.y;
        if (upward) {
          const yt = b.y - b.h / 2 - 14 - 6 * (this._lane % 3);
          return { d: `M${x1},${y1} H${xr} V${yt} H${b.x} V${b.y - b.h / 2 - 3}`, lx: xr + 6, ly: (y1 + yt) / 2, anchor: "start" };
        }
        return { d: `M${x1},${y1} C${xr},${y1} ${xr},${y1} ${xr},${(y1 + y2) / 2} C${xr},${y2} ${xr},${y2} ${x2 + 3},${y2}`, lx: xr + 6, ly: (y1 + y2) / 2, anchor: "start" };
      }
      const lo = Math.min(a.layer, b.layer), hi = Math.max(a.layer, b.layer);
      const span = Object.values(this.N).filter((n) => n.layer >= lo && n.layer <= hi);
      const yb = Math.max(...span.map((n) => n.y + n.h / 2)) + 18 + 14 * (this._lane % 4);
      const x1 = a.x, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
      return { d: `M${x1},${y1} C${x1},${yb} ${x1},${yb} ${(x1 + x2) / 2},${yb} C${x2},${yb} ${x2},${yb} ${x2},${y2 + 3}`, lx: (x1 + x2) / 2, ly: yb + 13, anchor: "middle" };
    }
    edgeLabel(e) {
      const parts = [];
      if (e.shape) { const r = PE.shapeStr(e.shape, this.o.live ? S.env : {}); parts.push(this.o.live && S.labelMode !== "symbolic" ? r.val : r.sym); }
      return { shape: parts[0] || "", label: e.label || "" };
    }
    draw() {
      const TB = this.dir === "TB";
      this._lane = 0;
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${this.W} ${this.H}`); svg.classList.add("graph");
      svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Architecture graph");
      if (this.o.live || this.W <= 900) { svg.style.width = "100%"; svg.style.minWidth = Math.min(this.W, 720) + "px"; svg.style.maxWidth = this.W * 1.25 + "px"; }
      else { svg.style.width = this.W * 0.82 + "px"; svg.style.maxWidth = "none"; }
      const defs = `<defs>${["ink-3", "c-cross", "c-grad"].map((c) => `<marker id="ar-${c}-${this.uid()}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--${c})"/></marker>`).join("")}</defs>`;
      let html = defs;
      // groups
      for (const gr of this.g.groups || []) {
        const ns = gr.nodes.map((id) => this.N[id]).filter(Boolean); if (!ns.length) continue;
        const x0 = Math.min(...ns.map((n) => n.x - n.w / 2)) - 16, x1 = Math.max(...ns.map((n) => n.x + n.w / 2)) + 16;
        const y0 = Math.min(...ns.map((n) => n.y - n.h / 2)) - 14, y1 = Math.max(...ns.map((n) => n.y + n.h / 2)) + 28;
        // the layout does not keep group members together: in a Doc figure (mermaid subgraph), skip a box that would
        // overlap a non-member's box (by more than 8px both ways) rather than draw a misleading one; main graphs are hand-curated
        const ov = (n) => Math.min(n.x + n.w / 2, x1) - Math.max(n.x - n.w / 2, x0) > 8 && Math.min(n.y + n.h / 2, y1) - Math.max(n.y - n.h / 2, y0) > 8;
        if (!this.o.main && Object.values(this.N).some((n) => !ns.includes(n) && ov(n))) continue;
        html += `<g class="g-group" data-nodes="${esc(gr.nodes.join(","))}"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/><text x="${x0 + 10}" y="${y1 - 8}">${esc(gr.label)}${gr.repeat ? ` × <tspan data-gexpr="${esc(gr.repeat)}"></tspan>` : ""}</text></g>`;
      }
      // edges
      (this.g.edges || []).forEach((e, k) => {
        const p = this.edgePath(e, k); if (!p) return;
        const kind = e.kind || "main";
        const mk = kind === "cross" || kind === "attention" ? "c-cross" : kind === "grad" ? "c-grad" : "ink-3";
        html += `<g class="g-edge ${kind} ph-${e.phase || "both"}" data-k="${k}" data-from="${e.from}" data-to="${e.to}"><path d="${p.d}" marker-end="url(#ar-${mk}-${this._uid})"/>
          <text x="${p.lx}" y="${p.ly}" text-anchor="${p.anchor}" dy="0.32em" data-lbl="${k}"></text></g>`;
      });
      // nodes
      for (const n of Object.values(this.N)) {
        const c = col(n.type);
        const st = n.stage && S.stageById[n.stage];
        html += `<g class="g-node ph-${n.phase || "both"}" data-id="${n.id}" tabindex="0" role="button" aria-label="${esc(n.label)}">
          <rect class="box" x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" fill="color-mix(in srgb, ${c} 12%, var(--panel))" stroke="${c}"/>
          <text class="lbl" x="${n.x}" y="${n.y + (n.sublabel ? -5 : 4)}" text-anchor="middle">${esc(n.label)}</text>
          ${n.sublabel ? `<text class="sub" x="${n.x}" y="${n.y + 13}" text-anchor="middle">${esc(n.sublabel)}</text>` : ""}
          ${st && st.number ? `<text class="phase" x="${n.x + n.w / 2 - 6}" y="${n.y - n.h / 2 + 11}" text-anchor="end" fill="${c}">${esc(st.number)}</text>` : ""}
          ${n.phase && n.phase !== "both" ? `<text class="phase" x="${n.x - n.w / 2 + 6}" y="${n.y - n.h / 2 + 11}" fill="var(--c-${n.phase === "train" ? "render" : "repr"})">${n.phase === "train" ? "TRAIN" : "INFER"}</text>` : ""}
        </g>`;
      }
      svg.innerHTML = html;
      this.box.innerHTML = "";
      this.box.style.position = "relative";
      this.box.appendChild(svg);
      const z = document.createElement("div"); z.className = "zoom-ctl noprint";
      z.innerHTML = `<button aria-label="Zoom in" data-z="1.25">+</button><button aria-label="Zoom out" data-z="0.8">−</button><button aria-label="Fit" data-z="0">⤢</button>`;
      this.box.appendChild(z);
      this.svg = svg; this.scale = 1;
      z.addEventListener("click", (ev) => { const b = ev.target.closest("[data-z]"); if (!b) return; const f = +b.dataset.z; this.scale = f ? Math.max(.5, Math.min(3, this.scale * f)) : 1; svg.style.width = 100 * this.scale + "%"; svg.style.maxWidth = f ? "none" : this.W * 1.25 + "px"; });
      this.updateLabels();
    }
    uid() { if (!this._uid) this._uid = Math.random().toString(36).slice(2, 7); return this._uid; }
    updateLabels() {
      if (!this.svg) return;
      (this.g.edges || []).forEach((e, k) => {
        const t = this.svg.querySelector(`[data-lbl="${k}"]`); if (!t) return;
        const { shape, label } = this.edgeLabel(e);
        t.innerHTML = shape && label ? `${esc(shape)}<tspan class="el" dx="6">${esc(label)}</tspan>` : shape ? esc(shape) : `<tspan class="el">${esc(label)}</tspan>`;
      });
      $$("[data-gexpr]", this.svg).forEach((el) => { let v = null; try { v = PE.evalExpr(el.dataset.gexpr, S.env); } catch (e) { v = null; } el.textContent = v === null ? PE.prettyExpr(el.dataset.gexpr) : PE.fmtNum(v); });
      if (this.traceIdx >= 0) this.showTrace();
    }
    nodeInfo(n) {
      const ins = (this.g.edges || []).filter((e) => e.to === n.id), outs = (this.g.edges || []).filter((e) => e.from === n.id);
      const fmt = (e) => { const { shape, label } = this.edgeLabel(e); return `${esc(this.N[e.from === n.id ? e.to : e.from].label)}: ${shape ? `<code>${esc(shape)}</code>` : ""} ${label ? `<i>${esc(label)}</i>` : ""}`; };
      const st = n.stage && S.stageById[n.stage];
      return `<b>${esc(n.label)}</b>${st ? ` <span class="t-sub">· ${esc(stageLabel(st))}</span>` : ""}
        ${ins.length ? `<br>in ← ${ins.map(fmt).join("; ")}` : ""}${outs.length ? `<br>out → ${outs.map(fmt).join("; ")}` : ""}
        ${n.desc ? `<br>${il(n.desc)}` : st && st.purpose ? `<br><span class="t-sub">${esc(st.purpose.replace(/\[[^\]]*\]/g, "").replace(/\*\*\s*\*\*/g, "").replace(/\*\*/g, "").slice(0, 180))}…</span>` : ""}`;
    }
    focus(id, on) {
      if (!on) { this.svg.classList.remove("focus"); $$(".hot", this.svg).forEach((x) => x.classList.remove("hot")); return; }
      this.svg.classList.add("focus");
      $$(`.g-node[data-id="${id}"]`, this.svg).forEach((x) => x.classList.add("hot"));
      $$(`.g-edge[data-from="${id}"], .g-edge[data-to="${id}"]`, this.svg).forEach((x) => { x.classList.add("hot"); $$(`.g-node[data-id="${x.dataset.from}"], .g-node[data-id="${x.dataset.to}"]`, this.svg).forEach((y) => y.classList.add("hot")); });
    }
    highlightStage(sid, on) {
      if (!this.svg) return;
      if (!on) return this.focus(null, false);
      this.svg.classList.add("focus");
      Object.values(this.N).filter((n) => n.stage === sid).forEach((n) => $$(`.g-node[data-id="${n.id}"]`, this.svg).forEach((x) => x.classList.add("hot")));
    }
    bind() {
      this.svg.addEventListener("mouseover", (ev) => { const g = ev.target.closest(".g-node"); if (!g) return; this.focus(g.dataset.id, true); showTip(this.nodeInfo(this.N[g.dataset.id]), ev); });
      this.svg.addEventListener("mousemove", (ev) => { if (ev.target.closest(".g-node")) showTip(tip().innerHTML, ev); });
      this.svg.addEventListener("mouseout", (ev) => { const g = ev.target.closest(".g-node"); if (!g) return; this.focus(null, false); hideTip(); if (this.traceIdx >= 0) this.showTrace(); });
      this.svg.addEventListener("click", (ev) => { const g = ev.target.closest(".g-node"); if (!g) return; const n = this.N[g.dataset.id]; if (n.stage && S.stageById[n.stage]) goto(n.stage); });
      this.svg.addEventListener("keydown", (ev) => { const g = ev.target.closest(".g-node"); if (g && ev.key === "Enter") { const n = this.N[g.dataset.id]; if (n.stage) goto(n.stage); } });
      // drag to pan when zoomed
      let drag = null;
      this.box.addEventListener("pointerdown", (e) => { if (e.target.closest(".g-node,.zoom-ctl")) return; drag = { x: e.clientX, y: e.clientY, l: this.box.scrollLeft, t: this.box.scrollTop }; });
      addEventListener("pointermove", (e) => { if (!drag) return; this.box.scrollLeft = drag.l - (e.clientX - drag.x); this.box.scrollTop = drag.t - (e.clientY - drag.y); });
      addEventListener("pointerup", () => (drag = null));
    }
    setPhase(ph) { this.phase = ph; this.svg.classList.remove("phase-train", "phase-infer"); if (ph !== "all") this.svg.classList.add("phase-" + ph); }
    traceOrder() { return this.order.filter((n) => this.phase === "all" || !n.phase || n.phase === "both" || n.phase === this.phase); }
    showTrace() {
      const seq = this.traceOrder(); const n = seq[this.traceIdx]; if (!n) return;
      $$(".cur", this.svg).forEach((x) => x.classList.remove("cur"));
      this.svg.classList.add("focus"); $$(".hot", this.svg).forEach((x) => x.classList.remove("hot"));
      seq.slice(0, this.traceIdx + 1).forEach((m) => $$(`.g-node[data-id="${m.id}"]`, this.svg).forEach((x) => x.classList.add("hot")));
      $$(".g-edge", this.svg).forEach((x) => { const i1 = seq.findIndex((m) => m.id === x.dataset.from), i2 = seq.findIndex((m) => m.id === x.dataset.to); if (i1 >= 0 && i2 >= 0 && i1 <= this.traceIdx && i2 <= this.traceIdx) x.classList.add("hot"); });
      const el = $(`.g-node[data-id="${n.id}"]`, this.svg); el.classList.add("cur");
      const info = $("#traceInfo"); if (info && this.o.main) info.innerHTML = `<span class="muted">Step ${this.traceIdx + 1}/${seq.length}</span> · ${this.nodeInfo(n)}`;
      const r = el.getBoundingClientRect(), br = this.box.getBoundingClientRect();
      if (r.top < br.top || r.bottom > br.bottom) this.box.scrollTop += r.top - br.top - br.height / 2;
    }
    step() { const seq = this.traceOrder(); this.traceIdx = (this.traceIdx + 1) % seq.length; this.showTrace(); if (this.traceIdx === seq.length - 1) this.stop(); }
    replay() { this.stop(); this.traceIdx = -1; this.svg.classList.remove("focus"); $$(".hot,.cur", this.svg).forEach((x) => x.classList.remove("hot", "cur")); this.togglePlay(); }
    stop() { clearInterval(this.timer); this.timer = null; const b = $("#trPlay"); if (b && this.o.main) b.textContent = "▶ Trace the data"; }
    togglePlay() {
      if (this.timer) return this.stop();
      const b = $("#trPlay"); if (b && this.o.main) b.textContent = "❚❚ Pause";
      if (this.traceIdx >= this.traceOrder().length - 1) this.traceIdx = -1;
      this.step(); this.timer = setInterval(() => this.step(), REDUCED ? 2200 : 1300);
    }
  }

  // ------------------------------------------------------------------ stepper
  function mountStepper(el, s) {
    const steps = s.steps; let cur = 0, timer = null;
    el.innerHTML = `<div class="st-head"><b>Shape flow</b><span class="muted">${steps.length} sub-steps</span><input type="range" min="0" max="${steps.length - 1}" value="0" aria-label="Sub-step"><button class="btn sm" data-a="prev">‹</button><button class="btn sm" data-a="play">▶</button><button class="btn sm" data-a="next">›</button></div><div class="st-row"></div><div class="st-detail"></div>`;
    const row = $(".st-row", el), det = $(".st-detail", el), rng = $("input", el);
    const block = (shape, type) => {
      const nums = shape.map((e) => { let v = null; try { v = PE.evalExpr(e, S.env); } catch (er) { v = null; } return v === null ? 8 : v; });
      const lg = (v) => Math.log2(Math.max(1, v));
      const last = nums[nums.length - 1] || 1, prev = nums.length > 1 ? nums[nums.length - 2] : 1;
      const rest = nums.slice(0, -2).reduce((a, b) => a * b, 1);
      const w = 14 + 7 * lg(last), h = 10 + 5.5 * lg(prev), depth = Math.min(4, Math.max(0, Math.round(lg(rest) / 2)));
      const c = col(type || "other"); const W = w + depth * 6 + 4, H = h + depth * 6 + 4;
      let g = ""; for (let d = depth; d >= 0; d--) g += `<rect x="${2 + d * 6}" y="${2 + (depth - d) * 6}" width="${w}" height="${h}" rx="3" fill="color-mix(in srgb, ${c} ${d ? 8 : 22}%, var(--panel))" stroke="${c}" stroke-width="1.2"/>`;
      return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
    };
    const draw = () => {
      row.innerHTML = steps.map((st, k) => `${k ? `<span class="st-arrow">→</span>` : ""}<div class="st-item ${k === cur ? "on" : k < cur ? "past" : ""}" data-k="${k}">${block(st.shape, st.type)}<div class="lb">${esc(st.label)}</div><div class="sh">${esc(shapeText(st.shape))}</div></div>`).join("");
      const st = steps[cur]; const r = PE.shapeStr(st.shape, S.env);
      det.innerHTML = `<b>${cur + 1}. ${esc(st.label)}</b> ${st.op ? `<span class="muted">· ${esc(st.op)}</span>` : ""}<br>${shapeHtml(st.shape)} <span class="muted small">symbolic ${esc(r.sym)}${r.nums.every((x) => x !== null) ? ` · ${PE.fmtBig(r.nums.reduce((a, b) => a * b, 1))} elements` : ""}</span>`;
      rng.value = cur;
      const on = $(".st-item.on", row); if (on) { const rr = on.getBoundingClientRect(), br = row.getBoundingClientRect(); if (rr.left < br.left || rr.right > br.right) row.scrollLeft += rr.left - br.left - br.width / 3; }
    };
    const go = (k) => { cur = Math.max(0, Math.min(steps.length - 1, k)); draw(); };
    rng.addEventListener("input", () => go(+rng.value));
    row.addEventListener("click", (e) => { const it = e.target.closest(".st-item"); if (it) go(+it.dataset.k); });
    el.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]"); if (!a) return;
      if (a.dataset.a === "prev") go(cur - 1);
      if (a.dataset.a === "next") go(cur + 1);
      if (a.dataset.a === "play") {
        if (timer) { clearInterval(timer); timer = null; a.textContent = "▶"; return; }
        if (cur >= steps.length - 1) go(0);
        a.textContent = "❚❚"; timer = setInterval(() => { if (cur >= steps.length - 1) { clearInterval(timer); timer = null; a.textContent = "▶"; return; } go(cur + 1); }, REDUCED ? 1800 : 1000);
      }
    });
    onUpdate(draw);
  }

  // ------------------------------------------------------------------ attention toy
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function mountAttention(el, s) {
    const A = s.attention; const n = A.toy_tokens || 8;
    let head = 0, masked = !!A.masked;
    const draw = () => {
      const H = (() => { try { return PE.evalExpr(A.heads || "1", S.env); } catch (e) { return null; } })() || 1;
      const nq = A.queries ? (() => { try { return PE.evalExpr(A.queries, S.env); } catch (e) { return null; } })() : null;
      const nk = A.keys ? (() => { try { return PE.evalExpr(A.keys, S.env); } catch (e) { return null; } })() : null;
      const B = S.env.B;
      const rnd = mulberry(1000 + head * 97 + s.id.length * 13);
      const M = [];
      for (let i = 0; i < n; i++) {
        const row = []; for (let j = 0; j < n; j++) row.push((rnd() - 0.5) * 3 + (Math.abs(i - j) <= 1 ? 1.2 * ((head % 3) === 0 ? 1 : 0.2) : 0) + (j === 0 && head % 2 ? 1.4 : 0));
        let mx = -Infinity; row.forEach((v, j) => { if (masked && j > i) row[j] = -Infinity; mx = Math.max(mx, row[j]); });
        const ex = row.map((v) => Math.exp(v - mx)); const sm = ex.reduce((a, b) => a + b, 0); M.push(ex.map((v) => v / sm));
      }
      const c = 26, pad = 30, size = pad + n * c + 4;
      const labels = Array.from({ length: n }, (_, i) => (i === 0 ? "t0" : "t" + i));
      let g = "";
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g += `<rect class="cell" x="${pad + j * c}" y="${pad + i * c}" width="${c}" height="${c}" fill="color-mix(in srgb, var(--c-attention) ${Math.round(M[i][j] * 100)}%, var(--panel))" data-i="${i}" data-j="${j}" data-v="${M[i][j].toFixed(3)}"/>`;
      labels.forEach((l, k) => { g += `<text x="${pad + k * c + c / 2}" y="${pad - 6}" text-anchor="middle">${l}</text><text x="${pad - 5}" y="${pad + k * c + c / 2 + 3}" text-anchor="end">${l}</text>`; });
      const bytes = B && nq && nk ? B * H * nq * nk * 4 : null;
      el.innerHTML = `<div><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Toy attention matrix">${g}<rect id="hlr" fill="none" stroke="var(--ink)" stroke-width="1.5" visibility="hidden"/><rect id="hlc" fill="none" stroke="var(--ink)" stroke-width="1.5" visibility="hidden"/></svg></div>
        <div class="info"><div class="disc">Illustrative, random values, not from the paper</div>
          <div class="ctrl">Head <select aria-label="Head">${Array.from({ length: Math.min(H, 32) }, (_, k) => `<option value="${k}" ${k === head ? "selected" : ""}>${k + 1}</option>`).join("")}</select> of ${PE.fmtNum(H)}
          <label><input type="checkbox" ${masked ? "checked" : ""} data-mask> causal mask</label></div>
          Real score tensor for this stage: <span class="shape">(${["B", A.heads || "h", A.queries || "N", A.keys || "N"].map((e) => { let v = null; try { v = PE.evalExpr(e, S.env); } catch (er) { v = null; } return S.labelMode === "symbolic" || v === null ? PE.prettyExpr(e) : PE.fmtNum(v); }).join(", ")})</span>
          ${bytes ? `<br><span class="muted">If materialized in fp32: ${PE.fmtBig(bytes).replace(/ B$/, " G")}B (B·h·N<sub>q</sub>·N<sub>k</sub>·4) [Derived]</span>` : ""}
          <br><span class="muted small">Each row is one query token's softmax over ${n} toy keys (rows sum to 1). Hover a cell; the toy uses ${n} tokens instead of ${nq ? PE.fmtNum(nq) : "N"}.</span>
          ${A.note ? `<div class="prose small">${md(A.note)}</div>` : ""}</div>`;
      $("select", el).addEventListener("change", (e) => { head = +e.target.value; draw(); });
      const mk = $("[data-mask]", el); if (mk) mk.addEventListener("change", (e) => { masked = e.target.checked; draw(); });
      const svg = $("svg", el), hr = $("#hlr", el), hc = $("#hlc", el);
      svg.addEventListener("mousemove", (ev) => {
        const r = ev.target.closest("rect.cell"); if (!r) { hr.setAttribute("visibility", "hidden"); hc.setAttribute("visibility", "hidden"); hideTip(); return; }
        const i = +r.dataset.i, j = +r.dataset.j;
        hr.setAttribute("x", pad); hr.setAttribute("y", pad + i * c); hr.setAttribute("width", n * c); hr.setAttribute("height", c); hr.setAttribute("visibility", "visible");
        hc.setAttribute("x", pad + j * c); hc.setAttribute("y", pad); hc.setAttribute("width", c); hc.setAttribute("height", n * c); hc.setAttribute("visibility", "visible");
        showTip(`query ${labels[i]} → key ${labels[j]}: <b>${r.dataset.v}</b>`, ev);
      });
      svg.addEventListener("mouseleave", () => { hr.setAttribute("visibility", "hidden"); hc.setAttribute("visibility", "hidden"); hideTip(); });
    };
    onUpdate(draw);
  }

  // ------------------------------------------------------------------ charts
  function mountCharts() {
    const tc = $("#trackChart");
    if (tc) onUpdate(() => {
      const st = S.paper.stages.filter((s) => s.track);
      const ev = (e) => { try { return PE.evalExpr(e, S.env); } catch (er) { return null; } };
      const pts = st.map((s) => ({ s, len: ev(s.track.length), wid: ev(s.track.width) }));
      const W = 760, H = 300, l = 60, r = 40, t = 16, b = 60;
      const vals = pts.flatMap((p) => [p.len, p.wid]).filter((v) => v && v > 0);
      const lo = Math.floor(Math.log10(Math.min(...vals, 1))), hi = Math.ceil(Math.log10(Math.max(...vals, 10)));
      const x = (i) => l + 14 + (pts.length === 1 ? (W - l - r) / 2 : (i * (W - l - r - 14)) / (pts.length - 1));
      const y = (v) => t + (H - t - b) * (1 - (Math.log10(v) - lo) / (hi - lo || 1));
      let g = `<g class="grid">${Array.from({ length: hi - lo + 1 }, (_, k) => `<line x1="${l}" x2="${W - r}" y1="${y(10 ** (lo + k))}" y2="${y(10 ** (lo + k))}"/><text x="${l - 6}" y="${y(10 ** (lo + k)) + 4}" text-anchor="end">${(10 ** (lo + k)).toLocaleString("en-US", { notation: "compact" })}</text>`).join("")}</g>`;
      ["len", "wid"].forEach((k) => {
        const ok = pts.map((p, i) => [p[k], i]).filter(([v]) => v && v > 0);
        g += `<path class="s-${k}" style="fill:none" stroke-width="2" d="${ok.map(([v, i], j) => `${j ? "L" : "M"}${x(i)},${y(v)}`).join("")}"/>`;
        g += ok.map(([v, i]) => `<circle class="s-${k} pt" cx="${x(i)}" cy="${y(v)}" r="4.5" data-tip="${esc(stageLabel(pts[i].s))}: ${k === "len" ? (pts[i].s.track.length_label || "elements") + " " : "width "}${PE.fmtNum(v)} = ${esc(PE.prettyExpr(k === "len" ? pts[i].s.track.length : pts[i].s.track.width))}" tabindex="0"/>`).join("");
      });
      g += pts.map((p, i) => `<text x="${x(i)}" y="${H - b + 16}" text-anchor="middle" style="cursor:pointer" data-go="${p.s.id}">${esc(p.s.number || i + 1)}</text><text x="${x(i)}" y="${H - b + 30}" text-anchor="middle" style="font-size:9.5px">${esc(p.s.track.length_label || "")}</text>`).join("");
      g += `<g transform="translate(${l},${H - 14})"><circle class="s-len" r="4" cx="0" cy="-4"/><text x="8" y="0">elements per sample (tokens / texels / points / rays)</text><circle class="s-wid" r="4" cx="330" cy="-4"/><text x="338" y="0">feature width</text></g>`;
      tc.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Sequence length and width per stage">${g}</svg>`;
    });
    const pc = $("#paramChart");
    if (pc) onUpdate(() => {
      const ps = S.paper.params.map((x) => ({ x, v: PE.paramValue(x, S.env) }));
      const inT = ps.filter((p) => p.x.in_total !== false);
      const tot = inT.reduce((a, p) => a + (p.v || 0), 0);
      const sorted = [...ps].sort((a, b) => (b.v || 0) - (a.v || 0));
      const W = 760, rowH = 28, l = 250, H = sorted.length * rowH + 20, mx = Math.max(...sorted.map((p) => p.v || 0), 1);
      const g = sorted.map((p, i) => {
        const w = Math.max(2, ((W - l - 120) * (p.v || 0)) / mx);
        return `<text x="${l - 8}" y="${14 + i * rowH + 12}" text-anchor="end">${esc(p.x.name.length > 40 ? p.x.name.slice(0, 38) + "…" : p.x.name)}</text>
          <rect class="bar" x="${l}" y="${14 + i * rowH}" width="${w}" height="${rowH - 9}" rx="3" data-tip="${esc(p.x.name)}: ${p.v === null ? "?" : p.v.toLocaleString("en-US")}${p.x.expr ? " = " + esc(PE.prettyExpr(p.x.expr)) : ""}${p.x.how ? " · " + esc(p.x.how) : ""}"/>
          <text class="bar-lbl" x="${l + w + 6}" y="${14 + i * rowH + 12}">${PE.fmtBig(p.v)} · ${tot && p.v ? ((100 * p.v) / tot).toFixed(p.v / tot < 0.01 ? 2 : 1) : "0"}%</text>`;
      }).join("");
      pc.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Parameters per module">${g}</svg>`;
      const mism = ps.filter((p) => p.x.expr && p.x.value !== undefined && p.v !== null && Math.abs(p.v - p.x.value) > 0.005 * p.x.value);
      const live = Object.keys(S.overrides).length > 0;
      const chk = $("#paramCheck");
      const defId = S.paper.default_config || (S.paper.configs[0] && S.paper.configs[0].id);
      const cfg = (S.paper.configs || []).find((c) => c.id === S.config);
      const defCfg = (S.paper.configs || []).find((c) => c.id === defId);
      const rp = cfg && cfg.reported_params;
      const rpOk = rp && rp.value ? Math.abs(tot - rp.value) <= (rp.tolerance ?? 0.02) * rp.value : null;
      const rpHtml = rp && rp.value ? (rpOk ? ` <span class="check-ok">✓ Total is within ${Math.round(100 * (rp.tolerance ?? 0.02))}% of the reported ${esc(PE.fmtBig(rp.value))} for this configuration.</span>` : ` <span class="check-bad">✗ Total differs from the reported ${esc(PE.fmtBig(rp.value))} for this configuration by more than ${Math.round(100 * (rp.tolerance ?? 0.02))}%.</span>`) : "";
      // the Doc's per-module counts describe the default configuration; for another one, compare only the total
      const otherCfg = S.config && defId && S.config !== defId && mism.length && !live;
      // modules whose formula needs a size the source never gives evaluate to null: say so instead of counting them as 0
      const unres = inT.filter((p) => p.v === null || p.v === undefined).length;
      const totTxt = unres === inT.length ? `Total not computable: all ${unres} module formula(s) depend on sizes the source does not give. ` : `Total ${tot.toLocaleString("en-US")} (${PE.fmtBig(tot)})${unres ? `, excluding ${unres} module(s) whose sizes are not specified` : ""}. `;
      if (chk && otherCfg) { chk.innerHTML = `Total ${tot.toLocaleString("en-US")} (${PE.fmtBig(tot)}). <span class="muted">The Doc's per-module counts are for the ${esc(String(defCfg ? defCfg.name : defId).replace(/\s*configuration$/i, ""))} configuration, so ${mism.length} module(s) differ here by design.</span>` + rpHtml; }
      else if (chk) chk.innerHTML = totTxt + (ps.some((p) => p.x.expr && p.x.value !== undefined) ? (mism.length ? (live ? `<span class="muted">What-if dimensions: the formulas differ from the Doc's counts for ${mism.length} module(s).</span>` : `<span class="check-bad">✗ ${mism.length} formula(s) disagree with the Doc's counts.</span>`) : `<span class="check-ok">✓ Every formula reproduces the Doc's per-module count.</span>`) : "") + (live ? "" : rpHtml);
      const tbl = $("#paramTable");
      if (tbl) tbl.innerHTML = `<thead><tr><th>Module</th><th>Parameters (live)</th><th>Share</th><th>How computed</th></tr></thead><tbody>${ps.map((p) => `<tr data-nodes="${esc((p.x.nodes || []).join(" "))}"><td>${il(p.x.name)}</td><td class="val">${p.v === null ? "?" : p.v.toLocaleString("en-US")}</td><td class="val">${tot && p.v && p.x.in_total !== false ? ((100 * p.v) / tot).toFixed(2) + "%" : "—"}</td><td class="small">${il(p.x.how || "")}${p.x.expr ? `<div class="muted mono" style="font-size:11px">${esc(PE.prettyExpr(p.x.expr))}</div>` : ""}</td></tr>`).join("")}<tr><td><b>Total</b></td><td class="val"><b>${tot.toLocaleString("en-US")}</b></td><td class="val">100%</td><td></td></tr></tbody>`;
    });
  }

  // ------------------------------------------------------------------ summary table
  function mountSummary() {
    const tbl = $("#sumTable"); if (!tbl) return;
    const rows = $$("tbody tr", tbl);
    $("#sumSearch").addEventListener("input", (e) => { const q = e.target.value.toLowerCase(); rows.forEach((r) => (r.hidden = q && !r.innerText.toLowerCase().includes(q))); });
    const live = $("#sumLive");
    const apply = () => rows.forEach((r) => $$("td[data-doc]", r).forEach((td) => { const sh = td.dataset.live; td.innerHTML = live.checked && sh ? shapeHtml(JSON.parse(sh)) : il(td.dataset.doc); }));
    live.addEventListener("change", apply); onUpdate(() => live.checked && apply());
    tbl.addEventListener("click", (e) => { const r = e.target.closest("tr[data-stage]"); if (r && r.dataset.stage) goto(r.dataset.stage); });
    tbl.addEventListener("mouseover", (e) => { const r = e.target.closest("tr[data-stage]"); if (r && r.dataset.stage && S.mainGraph) S.mainGraph.highlightStage(r.dataset.stage, true); });
    tbl.addEventListener("mouseout", (e) => { const r = e.target.closest("tr[data-stage]"); if (r && S.mainGraph) S.mainGraph.highlightStage(null, false); });
    $$("th.sortable", tbl).forEach((th) => { let asc = true; th.addEventListener("click", () => {
      const k = th.dataset.k; const tb = $("tbody", tbl);
      rows.sort((a, b) => { const x = a.dataset[k] || "", y = b.dataset[k] || ""; const nx = x.split(".").map(Number), ny = y.split(".").map(Number); const c = k === "number" && !nx.some(isNaN) && !ny.some(isNaN) ? (nx[0] - ny[0]) || ((nx[1] || 0) - (ny[1] || 0)) : x.localeCompare(y); return asc ? c : -c; });
      asc = !asc; rows.forEach((r) => tb.appendChild(r));
    }); });
  }
  function mountChecklist() {
    $$("[data-chk]").forEach((c) => c.addEventListener("change", () => {
      const done = store.get(`chk:${S.paper.id}`, {}); done[c.dataset.chk] = c.checked; store.set(`chk:${S.paper.id}`, done);
      c.closest("li").classList.toggle("done", c.checked);
    }));
  }

  // ------------------------------------------------------------------ exports
  async function doExport(kind) {
    const p = S.paper;
    const opts = { config: S.config, overrides: S.overrides };
    if (kind === "md") return download(`${p.id}.md`, new Blob([PE.toMarkdown(p, Object.assign({ figures: "inline" }, opts))], { type: "text/markdown" }));
    if (kind === "copymd") return copyText(PE.toMarkdown(p, Object.assign({ figures: "none", math: "fences" }, opts)));
    if (kind === "showmd") {
      $("#mTitle").textContent = "Markdown export"; $("#mBody").innerHTML = `<textarea readonly></textarea>`;
      $("#mBody textarea").value = PE.toMarkdown(p, Object.assign({ figures: "none" }, opts)); $("#modal").classList.add("on"); return;
    }
    if (kind === "json") return download(`${p.id}.json`, new Blob([JSON.stringify(p, null, 1)], { type: "application/json" }));
    if (kind === "pdf") {
      try { window.print(); } catch (e) { /* blocked */ }
      if (SANDBOXED) toast("Printing is blocked in this preview. Open the page directly, then Export → PDF (or run scripts/export.py --pdf).", 6000);
      return;
    }
    if (kind === "docx") {
      if (!window.PEDocx) { toast("Word export module not loaded"); return; }
      toast("Building .docx…");
      try { const blob = await window.PEDocx.build(p, Object.assign({ env: S.env }, opts)); download(`${p.id}.docx`, blob); }
      catch (e) { console.error(e); toast("Word export failed: " + e.message, 5000); }
    }
  }

  window.PEViewer = { S, refresh };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
