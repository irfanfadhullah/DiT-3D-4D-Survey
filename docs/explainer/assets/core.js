/* paper-explainer core: expression evaluator, symbol resolution, Markdown → HTML (with provenance
   badges, math and symbol chips) and JSON → Markdown export. Works in the browser (window.PE)
   and in Node (module.exports) so the site and scripts/export.py produce identical Markdown. */
(function (root) {
  "use strict";

  // ------------------------------------------------------------------ expressions
  const FUNCS = { floor: Math.floor, ceil: Math.ceil, round: Math.round, sqrt: Math.sqrt, min: Math.min, max: Math.max, log2: Math.log2, abs: Math.abs };

  function tokenize(src) {
    const toks = [], re = /\s*(?:(\d+(?:\.\d+)?(?:e[-+]?\d+)?)|('[^']*')|([A-Za-z_][A-Za-z0-9_]*)|(\*\*|[-+*/^(),]))/gy;
    let m, pos = 0;
    re.lastIndex = 0;
    while (pos < src.length) {
      re.lastIndex = pos;
      m = re.exec(src);
      if (!m || m.index !== pos) { if (/^\s*$/.test(src.slice(pos))) break; throw new Error(`bad token at "${src.slice(pos)}"`); }
      pos = re.lastIndex;
      if (m[1]) toks.push({ t: "num", v: parseFloat(m[1]) });
      else if (m[2]) toks.push({ t: "opaque", v: m[2].slice(1, -1) });
      else if (m[3]) toks.push({ t: "id", v: m[3] });
      else toks.push({ t: "op", v: m[4] === "**" ? "^" : m[4] });
    }
    return toks;
  }

  // Pratt parser -> AST
  function parse(src) {
    const toks = tokenize(String(src));
    let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    const BP = { "+": 10, "-": 10, "*": 20, "/": 20, "^": 30 };
    function nud(t) {
      if (!t) throw new Error("unexpected end");
      if (t.t === "num") return { k: "num", v: t.v };
      if (t.t === "opaque") return { k: "opaque", v: t.v };
      if (t.t === "id") {
        if (peek() && peek().v === "(" && FUNCS[t.v]) {
          next(); const args = [];
          if (peek().v !== ")") { do { args.push(expr(0)); } while (peek() && peek().v === "," && next()); }
          if (!peek() || next().v !== ")") throw new Error("missing )");
          return { k: "call", f: t.v, args };
        }
        return { k: "id", v: t.v };
      }
      if (t.v === "(") { const e = expr(0); if (!peek() || next().v !== ")") throw new Error("missing )"); return e; }
      if (t.v === "-") return { k: "neg", e: expr(25) };
      if (t.v === "+") return expr(25);
      throw new Error(`unexpected ${t.v}`);
    }
    function expr(rbp) {
      let left = nud(next());
      while (peek() && peek().t === "op" && BP[peek().v] > rbp) {
        const op = next().v;
        left = { k: "bin", op, a: left, b: expr(op === "^" ? BP[op] - 1 : BP[op]) };
      }
      return left;
    }
    const ast = expr(0);
    if (i < toks.length) throw new Error(`trailing input in "${src}"`);
    return ast;
  }

  function idsOf(ast, out = new Set()) {
    if (!ast) return out;
    if (ast.k === "id") out.add(ast.v);
    else if (ast.k === "bin") { idsOf(ast.a, out); idsOf(ast.b, out); }
    else if (ast.k === "neg") idsOf(ast.e, out);
    else if (ast.k === "call") ast.args.forEach((a) => idsOf(a, out));
    return out;
  }

  // returns number or null (null = symbolic / unknown)
  function evalAst(ast, env) {
    switch (ast.k) {
      case "num": return ast.v;
      case "opaque": return null;
      case "id": return env[ast.v] === undefined ? null : env[ast.v];
      case "neg": { const v = evalAst(ast.e, env); return v === null ? null : -v; }
      case "call": { const a = ast.args.map((x) => evalAst(x, env)); return a.some((x) => x === null) ? null : FUNCS[ast.f](...a); }
      case "bin": {
        const a = evalAst(ast.a, env), b = evalAst(ast.b, env);
        if (a === null || b === null) return null;
        return ast.op === "+" ? a + b : ast.op === "-" ? a - b : ast.op === "*" ? a * b : ast.op === "/" ? a / b : Math.pow(a, b);
      }
    }
    return null;
  }

  const astCache = new Map();
  function evalExpr(src, env) {
    let ast = astCache.get(src);
    if (!ast) { ast = parse(src); astCache.set(src, ast); }
    return evalAst(ast, env);
  }

  // expression -> readable symbolic string (strip quotes, ^ kept)
  function prettyExpr(src) { return String(src).replace(/'([^']*)'/g, "$1").replace(/\s+/g, " ").replace(/\*/g, "·"); }

  // Resolve all symbols for a config + overrides -> {env, info}
  function resolveSymbols(paper, configId, overrides) {
    const cfg = (paper.configs || []).find((c) => c.id === configId) || (paper.configs || [])[0] || { values: {} };
    const env = {}, info = {};
    const syms = paper.symbols || [];
    for (const s of syms) {
      if (s.kind === "config") {
        const cv = cfg.values && cfg.values[s.id];
        if (cv && cv.value !== undefined) env[s.id] = cv.value;
      } else if (s.kind === "input" || s.kind === "const") {
        const cv = cfg.values && cfg.values[s.id];
        if (cv && cv.value !== undefined) env[s.id] = cv.value;
        else if (s.value !== undefined) env[s.id] = s.value;
      }
      if (s.kind === "input" && overrides && overrides[s.id] !== undefined && overrides[s.id] !== "") env[s.id] = Number(overrides[s.id]);
    }
    // derived: iterate to fixed point
    for (let pass = 0; pass < syms.length + 1; pass++) {
      let changed = false;
      for (const s of syms) {
        if (s.kind !== "derived" || !s.expr) continue;
        let v = null;
        try { v = evalExpr(s.expr, env); } catch (e) { v = null; }
        if (v !== null && env[s.id] !== v) { env[s.id] = v; changed = true; }
      }
      if (!changed) break;
    }
    for (const s of syms) {
      const isPaperValue = !(s.kind === "input" && overrides && overrides[s.id] !== undefined && overrides[s.id] !== "" && Number(overrides[s.id]) !== s.value);
      info[s.id] = { value: env[s.id] === undefined ? null : env[s.id], paperValue: isPaperValue };
    }
    return { env, info, config: cfg };
  }

  function fmtNum(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return null;
    if (!Number.isFinite(v)) return "∞";
    if (Number.isInteger(v)) return Math.abs(v) >= 10000 ? v.toLocaleString("en-US") : String(v);
    const r = Math.abs(v) >= 100 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(3) : v.toPrecision(3);
    return String(parseFloat(r));
  }
  function fmtBig(v) {
    if (v === null || v === undefined) return "?";
    const a = Math.abs(v);
    if (a >= 1e12) return (v / 1e12).toFixed(2) + " T";
    if (a >= 1e9) return (v / 1e9).toFixed(2) + " B";
    if (a >= 1e6) return (v / 1e6).toFixed(2) + " M";
    if (a >= 1e3) return (v / 1e3).toFixed(1) + " K";
    return String(Math.round(v));
  }

  // shape array -> {sym: "(B, N_t, D)", val: "(2, 3072, 1024)", nums:[...]}
  function shapeStr(shape, env) {
    if (!shape) return null;
    const sym = [], val = [], nums = [];
    for (const e of shape) {
      sym.push(prettyExpr(e));
      let v = null;
      try { v = evalExpr(e, env); } catch (err) { v = null; }
      nums.push(v);
      val.push(v === null ? prettyExpr(e) : fmtNum(v));
    }
    return { sym: `(${sym.join(", ")})`, val: `(${val.join(", ")})`, nums };
  }

  // ------------------------------------------------------------------ provenance tags
  const TAG_RE = /\[(Stated|Derived|Assumed)\b([^\]]*)\]|\bNot specified\b/g;
  function provClass(label) { return { stated: "stated", derived: "derived", assumed: "assumed", unspecified: "unspec" }[label] || "unspec"; }

  // ------------------------------------------------------------------ Markdown → HTML
  const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function renderMath(tex, display) {
    if (root.katex) {
      try { return root.katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore", output: root.PE_MATHML ? "mathml" : "htmlAndMathml" }); } catch (e) { /* fall through */ }
    }
    return display ? `<pre class="math-src">${escHtml(tex)}</pre>` : `<code class="math-src">${escHtml(tex)}</code>`;
  }

  function inline(md, opts = {}) {
    if (md === undefined || md === null) return "";
    const stash = [];
    const keep = (html) => { stash.push(html); return `\u0000${stash.length - 1}\u0000`; };
    let s = String(md);
    s = s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${escHtml(c)}</code>`));
    s = s.replace(/\$\$([^$]+)\$\$/g, (_, t) => keep(renderMath(t, true)));
    s = s.replace(/\$([^$\n]+?)\$/g, (m, t) => (/[\\^_{}=]/.test(t) ? keep(renderMath(t, false)) : m));
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => keep(`<a href="${escHtml(u)}" target="_blank" rel="noopener">${escHtml(t)}</a>`));
    s = s.replace(TAG_RE, (m, lab, rest) => {
      const label = lab ? lab.toLowerCase() : "unspecified";
      const detail = rest ? rest.replace(/^[\s,:]+/, "").trim() : "";
      const text = lab ? lab : "Not specified";
      return keep(`<span class="prov prov-${provClass(label)}" data-prov="${label}"${detail ? ` data-tip="${escHtml(detail)}"` : ""} tabindex="0">${escHtml(text)}${detail ? `<span class="prov-detail">${escHtml(detail)}</span>` : ""}</span>`);
    });
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s)<]+[^\s)<.,;:])/g, (_, p, u) => p + keep(`<a href="${escHtml(u)}" target="_blank" rel="noopener">${escHtml(u)}</a>`));
    s = s.replace(/\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}/g, (_, id) => keep(`<span class="sym-chip" data-sym="${id}">${escHtml(id)}</span>`));
    s = escHtml(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[+i]);
    return s;
  }

  function md2html(md, opts = {}) {
    if (!md) return "";
    const lines = String(md).replace(/\r/g, "").split("\n");
    let i = 0, out = [];
    while (i < lines.length) {
      const ln = lines[i];
      if (!ln.trim()) { i++; continue; }
      let m;
      if ((m = ln.match(/^```(\w*)\s*$/))) {
        const lang = m[1]; const buf = []; i++;
        while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
        i++;
        if (lang === "latex" || lang === "math" || lang === "tex") out.push(`<div class="eq">${renderMath(buf.join("\n"), true)}</div>`);
        else out.push(codeBlock(buf.join("\n"), lang));
        continue;
      }
      if ((m = ln.match(/^(#{1,6})\s+(.*)$/))) { const l = Math.min(6, m[1].length + (opts.headingShift || 0)); out.push(`<h${l}>${inline(m[2])}</h${l}>`); i++; continue; }
      if (/^\s*\$\$/.test(ln)) {
        const buf = [ln.replace(/^\s*\$\$/, "")]; i++;
        if (!/\$\$\s*$/.test(ln.trim().slice(2))) { while (i < lines.length && !/\$\$\s*$/.test(lines[i])) buf.push(lines[i++]); if (i < lines.length) buf.push(lines[i++].replace(/\$\$\s*$/, "")); }
        else buf[0] = buf[0].replace(/\$\$\s*$/, "");
        out.push(`<div class="eq">${renderMath(buf.join("\n"), true)}</div>`); continue;
      }
      if (/^\s*\|/.test(ln)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        out.push(tableHtml(rows.filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r)).map((r) => r.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim()))));
        continue;
      }
      if (/^\s*([-*+]|\d+\.)\s+/.test(ln)) {
        const ordered = /^\s*\d+\./.test(ln); const items = [];
        while (i < lines.length && lines[i].trim() && (/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) || /^\s{2,}/.test(lines[i]))) {
          const mm = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
          if (mm && !/^\s{2,}/.test(lines[i])) items.push(mm[2]); else items[items.length - 1] += "\n" + lines[i].trim();
          i++;
        }
        const tag = ordered ? "ol" : "ul";
        const n0 = ordered ? parseInt(ln.trim(), 10) : 1;  // keep the source's first number ("6. Illustration." stays 6)
        out.push(`<${tag}${n0 > 1 ? ` start="${n0}"` : ""}>${items.map((t) => {
          const cb = t.match(/^\[([ xX])\]\s+(.*)$/s);
          return cb ? `<li class="task"><input type="checkbox" disabled ${cb[1] !== " " ? "checked" : ""}> ${inline(cb[2])}</li>` : `<li>${inline(t)}</li>`;
        }).join("")}</${tag}>`);
        continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|\s*\||\s*([-*+]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join("\n"))}</p>`);
    }
    return out.join("\n");
  }

  function tableHtml(rows) {
    if (!rows.length) return "";
    const [h, ...b] = rows;
    return `<div class="tbl-wrap"><table><thead><tr>${h.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------------------ tiny Python highlighter
  const PY_KW = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
  function highlight(code, lang) {
    if (lang && !/^(py|python)$/.test(lang)) return escHtml(code);
    const re = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(@[\w.]+)|\b(\d+(?:\.\d+)?(?:e[-+]?\d+)?)\b|\b([A-Za-z_]\w*)\b/g;
    let out = "", last = 0, m, prevDef = false;
    while ((m = re.exec(code))) {
      out += escHtml(code.slice(last, m.index)); last = re.lastIndex;
      if (m[1]) out += `<span class="tk-c">${escHtml(m[1])}</span>`;
      else if (m[2]) out += `<span class="tk-s">${escHtml(m[2])}</span>`;
      else if (m[3]) out += `<span class="tk-d">${escHtml(m[3])}</span>`;
      else if (m[4]) out += `<span class="tk-n">${m[4]}</span>`;
      else if (m[5]) {
        const w = m[5];
        if (PY_KW.has(w)) { out += `<span class="tk-k">${w}</span>`; prevDef = w === "def" || w === "class"; continue; }
        if (prevDef) { out += `<span class="tk-f">${w}</span>`; prevDef = false; continue; }
        out += /^(self|torch|nn|F|super)$/.test(w) ? `<span class="tk-b">${w}</span>` : w;
      }
      prevDef = prevDef && !!m[5];
    }
    return out + escHtml(code.slice(last));
  }
  function codeBlock(code, lang) {
    return `<div class="code"><button class="copy-btn" type="button" data-copy>Copy</button><pre><code class="lang-${escHtml(lang || "text")}">${highlight(code, lang)}</code></pre></div>`;
  }

  // ------------------------------------------------------------------ JSON → Markdown (export)
  // opts.figures: "inline" (SVG as data URI), "files" (figures/<id>.svg), "none"
  // opts.math: "dollars" ($$…$$, default; pandoc/GitHub/Obsidian) or "fences" (```latex, the Docs style)
  function toMarkdown(p, opts = {}) {
    const o = Object.assign({ figures: "inline", math: "dollars", config: p.default_config, overrides: {} }, opts);
    const { env } = resolveSymbols(p, o.config, o.overrides);
    const L = [];
    const push = (...xs) => xs.forEach((x) => { if (x !== undefined && x !== null && x !== "") L.push(x, ""); });
    const eq = (e) => {
      const r = [];
      if (e.intro) r.push(e.intro, "");
      r.push(o.math === "fences" ? "```latex\n" + e.latex + "\n```" : "$$\n" + e.latex + (e.eq_ref && !/\\text\{\(?Eq/.test(e.latex) ? `\\qquad\\text{(${e.eq_ref})}` : "") + "\n$$");
      if (e.where) r.push("", e.where);
      return r.join("\n");
    };
    const figs = Object.fromEntries((p.figures || []).map((f) => [f.id, f]));
    const fig = (id) => {
      const f = figs[id]; if (!f) return "";
      const cap = f.caption || (f.number ? `Figure ${f.number}. ${f.title || ""}` : f.title || "");
      if (o.figures === "marker") return `@@FIG:${f.id}@@\n\n${cap}`;
      if (f.kind === "mermaid" && f.mermaid) return "```mermaid\n" + f.mermaid + "\n```\n\n" + cap;
      if (f.kind === "svg" && f.svg && o.figures !== "none") {
        const src = o.figures === "files" ? `figures/${f.id}.svg` : "data:image/svg+xml;base64," + b64(f.svg);
        return `![${(f.title || cap).replace(/[\[\]]/g, "")}](${src})\n\n${cap}`;
      }
      if (f.kind === "graph" && o.figures === "files") return `![${f.title || ""}](figures/${f.id}.svg)\n\n${cap}`;
      return cap;
    };
    const shp = (s) => { const r = shapeStr(s, env); return r ? (r.sym === r.val ? "`" + r.sym + "`" : "`" + r.sym + " = " + r.val + "`") : ""; };
    const m = p.meta;
    push("# " + m.title);
    push(m.byline);
    if (m.links) push(Object.entries(m.links).map(([k, v]) => `[${k}](${v})`).join(" · "));
    push("## 1. Overview", m.summary_plain ? m.summary_plain + "\n\n" + m.summary : m.summary);
    (m.takeaways || []).length && push(m.takeaways.map((t) => "- " + t).join("\n"));
    for (const b of m.overview || []) push(b.heading ? "### " + b.heading : "", b.md);
    if (p.overview_figure) push(fig(p.overview_figure));
    push("## 2. Notation");
    if (p.config_note) push(p.config_note);
    push("### 2.1 Dimension symbols");
    const symRows = (p.symbols || []).map((s) => {
      const v = env[s.id];
      const val = s.display || (v !== undefined && v !== null ? fmtNum(v) : "Not specified");
      const prov = s.prov_text || provText(s.prov, s.kind === "derived" ? s.expr : null);
      return `| ${s.latex.includes("\\") ? "$" + s.latex + "$" : s.id} | ${s.name} | ${val} | ${prov} |`;
    });
    push(["| Symbol | Meaning | Value | Provenance |", "| --- | --- | --- | --- |", ...symRows].join("\n"));
    if ((p.configs || []).length > 1) {
      const ids = Object.keys(Object.assign({}, ...p.configs.map((c) => c.values)));
      push("### 2.2 Configurations", ["| Symbol | " + p.configs.map((c) => c.name).join(" | ") + " |", "| --- |" + p.configs.map(() => " --- |").join(""),
        ...ids.map((id) => `| ${id} | ` + p.configs.map((c) => (c.values[id] ? fmtNum(c.values[id].value) : "")).join(" | ") + " |")].join("\n"));
    }
    if ((p.hyperparams || []).length) {
      const g = p.hyperparams.some((h) => h.group);
      push("### 2.2 Hyperparameters", [(g ? "| Group " : "") + "| Parameter | Value | Provenance |", (g ? "| --- " : "") + "| --- | --- | --- |",
        ...p.hyperparams.map((h) => (g ? `| ${h.group || ""} ` : "") + `| ${h.name} | ${h.value} | ${h.prov_text || provText(h.prov)} |`)].join("\n"));
    }
    for (const b of p.notation_extra || []) push(b.heading ? "### " + b.heading : "", b.md);
    push("## 3. Stage-by-stage walkthrough", p.stages_intro);
    for (const s of p.stages) {
      push(`### ${s.number ? s.number + " " : ""}${s.title}`);
      const inS = s.input && s.input.shape ? shp(s.input.shape) : "", outS = s.output && s.output.shape ? shp(s.output.shape) : "";
      push(s.purpose && "1. Module name and purpose. " + s.purpose);
      push((s.input && (s.input.md || inS)) && "2. Input. " + (s.input.md || inS));
      push(s.operations && "3. Operations. " + s.operations);
      for (const e of s.equations || []) push(eq(e));
      push((s.output && (s.output.md || outS)) && "4. Output. " + (s.output.md || outS));
      push(s.connections && "5. Connections. " + s.connections);
      push(s.plain && "What happens here, in plain words. " + s.plain); push(s.plain_add && "(Added from the paper.) " + s.plain_add);
      push(s.why && "Why it is designed this way. " + s.why); push(s.why_add && "(Added from the paper.) " + s.why_add);
      push(s.example && "Worked example. " + s.example);
      if ((s.pitfalls || []).length) push("Implementation pitfalls.", s.pitfalls.map((x) => (/^- /.test(x) ? x : "- " + x)).join("\n"));
      for (const fid of s.figures || []) push(fig(fid));
      for (const b of s.extra || []) push(b.heading ? "#### " + b.heading : "", b.md);
      if (s.code) push("```python\n" + s.code + "\n```");
      for (const c of s.extra_code || []) push((c.title ? c.title + "\n\n" : "") + "```" + (c.lang || "python") + "\n" + c.code + "\n```");
    }
    const it = p.interactions || {};
    push("## 4. Component interactions", it.intro);
    if ((it.roles || []).length) push("### 4.1 Roles of the components", it.roles.map((r) => `- ${r.component}: ${r.text}`).join("\n"));
    for (const f of it.flows || []) {
      push("### " + f.title, f.intro);
      push(f.steps.map((st, k) => `${k + 1}. ${st.md}` + (st.equations || []).map((e) => "\n\n" + eq(e)).join("")).join("\n\n"));
      push(f.outro);
    }
    for (const fid of it.figures || []) push(fig(fid));
    if ((p.params || []).length) {
      const vals = p.params.map((x) => paramValue(x, env));
      const tot = vals.reduce((a, v, k) => a + (p.params[k].in_total === false ? 0 : v || 0), 0);
      push("### Parameters per module", p.params_note, ["| Module | Parameters | Share | How computed |", "| --- | --- | --- | --- |",
        ...p.params.map((x, k) => `| ${x.name} | ${vals[k] === null ? "?" : vals[k].toLocaleString("en-US")} | ${vals[k] ? ((100 * vals[k]) / tot).toFixed(2) + "%" : ""} | ${x.how || (x.expr ? "`" + x.expr + "`" : "")} |`),
        `| Total | ${tot.toLocaleString("en-US")} | 100% | |`].join("\n"));
    }
    for (const t of p.tables || []) push(t.title ? "### " + t.title : "", ["| " + t.columns.join(" | ") + " |", "|" + t.columns.map(() => " --- |").join(""), ...t.rows.map((r) => "| " + r.join(" | ") + " |")].join("\n"), t.caption);
    for (const b of it.extra || []) push(b.heading ? "### " + b.heading : "", b.md);
    push("## 5. Summary table");
    const sm = p.summary || {};
    push(sm.intro);
    const rows = (sm.rows && sm.rows.length) ? sm.rows : p.stages.map((s) => ({ number: s.number, module: s.title, input: s.input && s.input.shape ? shp(s.input.shape) : "", ops: (s.steps || []).map((x) => x.label).join(", "), output: s.output && s.output.shape ? shp(s.output.shape) : "", prov: s.prov ? provText(s.prov) : "" }));
    push(["| # | Layer/Module | Input shape | Key operations | Output shape | Provenance |", "| --- | --- | --- | --- | --- | --- |", ...rows.map((r) => `| ${r.number || ""} | ${r.module} | ${r.input || ""} | ${r.ops || ""} | ${r.output || ""} | ${r.prov || ""} |`)].join("\n"));
    const im = p.impl || {};
    push("## 6. Implementation notes", im.intro);
    if (im.full_code) push("### 6.1 Full model skeleton", "```python\n" + im.full_code + "\n```");
    if ((im.notes || []).length) push("### 6.2 Initialization, normalization and positional encoding", im.notes.map((x) => "- " + x).join("\n"));
    if ((im.ambiguities || []).length) push("### 6.3 Ambiguities and open questions", im.ambiguities.map((a, k) => `${k + 1}. ${a.md}`).join("\n"));
    if ((im.checklist || []).length) push("### 6.4 Verification checklist", im.checklist.map((x) => "- [ ] " + x).join("\n"));
    for (const b of im.extra || []) push(b.heading ? "### " + b.heading : "", b.md);
    for (const b of p.extra_sections || []) push(b.heading ? "## " + b.heading : "", b.md);
    if (m.bibtex) push("## Citation", "```bibtex\n" + m.bibtex + "\n```");
    return L.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }

  function provText(prov, expr) {
    if (!prov) return expr ? `[Derived] ${prettyExpr(expr)}` : "";
    const lab = { stated: "Stated", derived: "Derived", assumed: "Assumed", unspecified: "Not specified" }[prov.label];
    if (prov.label === "unspecified") return "Not specified";
    const det = prov.cite || prov.formula || (expr ? prettyExpr(expr) : "") || prov.reason || "";
    return `[${lab}${det ? ", " + det : ""}]`;
  }

  function paramValue(x, env) {
    if (x.expr) { try { const v = evalExpr(x.expr, env); if (v !== null) return v; } catch (e) { /* ignore */ } }
    return x.value === undefined ? null : x.value;
  }

  function b64(s) {
    if (typeof Buffer !== "undefined") return Buffer.from(s, "utf8").toString("base64");
    return btoa(unescape(encodeURIComponent(s)));
  }

  const PE = { parse, idsOf, evalExpr, prettyExpr, resolveSymbols, shapeStr, fmtNum, fmtBig, inline, md2html, tableHtml, escHtml, highlight, codeBlock, toMarkdown, provText, paramValue, TAG_RE, renderMath };
  if (typeof module !== "undefined" && module.exports) module.exports = PE;
  else root.PE = PE;
})(typeof window !== "undefined" ? window : globalThis);
