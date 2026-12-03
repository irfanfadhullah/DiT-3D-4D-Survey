/* In-page Word (.docx) export. Builds a minimal OOXML package with JSZip from the same Markdown
   the .md export produces; figures are rasterised from the page's own SVGs. Equations are kept as
   LaTeX source (scripts/export.py --docx uses pandoc for native Word equations). */
(function () {
  "use strict";
  const PE = window.PE;
  const X = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const PROV_COLOR = { Stated: "15803D", Derived: "2563EB", Assumed: "B45309", "Not specified": "6B7280" };

  function runs(text, base = {}) {
    // inline: `code`, **bold**, [Prov ...] tags, links [t](u)
    const out = [];
    const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[(?:Stated|Derived|Assumed)\b[^\]]*\]|\bNot specified\b)|(\[[^\]]+\]\(https?:[^)]+\))|(\$[^$\n]+\$)/g;
    let last = 0, m;
    const push = (t, st) => { if (t) out.push(run(t, Object.assign({}, base, st))); };
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index), {});
      if (m[1]) push(m[1].slice(1, -1), { mono: true });
      else if (m[2]) push(m[2].slice(2, -2), { b: true });
      else if (m[3]) { const lab = (m[3].match(/Stated|Derived|Assumed|Not specified/) || ["Not specified"])[0]; push(m[3], { b: true, color: PROV_COLOR[lab], sz: 18 }); }
      else if (m[4]) { const mm = m[4].match(/^\[([^\]]+)\]\(([^)]+)\)$/); push(mm[1], { color: "2F5BEA", u: true }); }
      else if (m[5]) push(m[5].slice(1, -1), { mono: true, color: "4B5160" });
      last = re.lastIndex;
    }
    push(text.slice(last), {});
    return out.join("");
  }
  function run(t, s) {
    const pr = [s.b ? "<w:b/>" : "", s.i ? "<w:i/>" : "", s.u ? '<w:u w:val="single"/>' : "", s.color ? `<w:color w:val="${s.color}"/>` : "",
      s.mono ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>' : "", s.sz ? `<w:sz w:val="${s.sz}"/>` : (s.mono ? '<w:sz w:val="19"/>' : ""),
      s.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${s.shade}"/>` : ""].join("");
    return t.split("\n").map((line, k) => (k ? "<w:r><w:br/></w:r>" : "") + `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${X(line)}</w:t></w:r>`).join("");
  }
  const para = (inner, style, extra = "") => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>${inner}</w:p>`;

  function table(rows) {
    const cols = Math.max(...rows.map((r) => r.length));
    const tw = 9360, cw = Math.floor(tw / cols);
    const cell = (c, head) => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF0F3"/>' : ""}</w:tcPr>${para(runs(c, head ? { b: true, sz: 18 } : { sz: 18 }), "TableText")}</w:tc>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${tw}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="D9DCE2"/>`).join("")}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>
      <w:tblGrid>${Array.from({ length: cols }, () => `<w:gridCol w:w="${cw}"/>`).join("")}</w:tblGrid>
      ${rows.map((r, i) => `<w:tr>${i === 0 ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${Array.from({ length: cols }, (_, k) => cell(r[k] || "", i === 0)).join("")}</w:tr>`).join("")}</w:tbl>${para("", "")}`;
  }

  function image(rid, idx, wPx, hPx) {
    const maxW = 6.3 * 914400; let cx = wPx * 9525, cy = hPx * 9525;
    if (cx > maxW) { cy = Math.round(cy * maxW / cx); cx = maxW; }
    return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${idx}" name="Figure ${idx}"/>
      <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
      <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${idx}" name="fig${idx}.png"/><pic:cNvPicPr/></pic:nvPicPr>
      <pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>
      </a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }

  // ---- SVG → PNG with resolved CSS variables and inlined computed styles
  const PROPS = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "opacity", "font-size", "font-family", "font-weight", "font-style", "text-anchor", "dominant-baseline", "paint-order", "stroke-linejoin", "visibility"];
  function inlineStyles(src, dst) {
    const cs = getComputedStyle(src);
    if (dst.style) dst.setAttribute("style", PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
    for (let i = 0; i < src.children.length; i++) inlineStyles(src.children[i], dst.children[i]);
  }
  async function rasterize(svgEl) {
    const clone = svgEl.cloneNode(true);
    // light theme colours for print
    const root = document.documentElement, prev = root.dataset.theme; root.dataset.theme = "light";
    inlineStyles(svgEl, clone);
    root.dataset.theme = prev;
    const vb = (svgEl.getAttribute("viewBox") || "0 0 800 600").split(/\s+/).map(Number);
    const w = vb[2], h = vb[3];
    clone.setAttribute("width", w); clone.setAttribute("height", h); clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    let s = new XMLSerializer().serializeToString(clone);
    const cs = getComputedStyle(root);
    s = s.replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim() || "#888");
    s = s.replace(/color-mix\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "#eef0f3");
    const img = new Image();
    const url = URL.createObjectURL(new Blob([s], { type: "image/svg+xml" }));
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("figure rasterisation failed")); img.src = url; });
    const k = 2, c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    return { blob, w, h };
  }

  async function build(paper, opts) {
    if (!window.JSZip) throw new Error("JSZip not loaded");
    const mdText = PE.toMarkdown(paper, Object.assign({}, opts, { figures: "marker", math: "dollars" }));
    const figSvg = {};
    for (const f of paper.figures || []) {
      const host = document.querySelector(`[data-fig="${f.id}"] svg, [data-graphfig="${f.id}"] svg`) || (f.id === paper.overview_figure ? document.querySelector("#docFig1 svg") : null);
      if (host) figSvg[f.id] = host;
    }
    const media = []; let body = "";
    const lines = mdText.split("\n"); let i = 0, figN = 0;
    body += para(run(`Exported from the interactive explainer. Equations are LaTeX source; figures are rendered images.`, { i: true, color: "7A8091", sz: 18 }), "");
    while (i < lines.length) {
      const ln = lines[i];
      if (!ln.trim()) { i++; continue; }
      let m;
      if ((m = ln.match(/^@@FIG:([\w.-]+)@@$/))) {
        const svg = figSvg[m[1]];
        if (svg) { try { const r = await rasterize(svg); figN++; const rid = `rIdImg${figN}`; media.push({ rid, name: `image${figN}.png`, blob: r.blob }); body += image(rid, figN, r.w, r.h); } catch (e) { body += para(run(`[figure ${m[1]} could not be rendered]`, { i: true }), ""); } }
        i++; continue;
      }
      if ((m = ln.match(/^(#{1,4})\s+(.*)$/))) { body += para(runs(m[2]), "Heading" + m[1].length); i++; continue; }
      if (ln.startsWith("```")) {
        const lang = ln.slice(3).trim(); const buf = []; i++;
        while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]); i++;
        if (lang === "mermaid") continue;
        body += para(run(buf.join("\n"), { mono: true, sz: 17 }), "Code"); continue;
      }
      if (ln.startsWith("$$")) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].startsWith("$$")) buf.push(lines[i++]); i++;
        body += para(run(buf.join("\n"), { mono: true, color: "1B1D22", sz: 18 }), "Equation"); continue;
      }
      if (/^\s*\|/.test(ln)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) { const r = lines[i++]; if (!/^\s*\|[\s:|-]+\|\s*$/.test(r)) rows.push(r.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim())); }
        body += table(rows); continue;
      }
      if ((m = ln.match(/^\s*([-*]|\d+\.)\s+(.*)$/))) {
        const ord = /\d/.test(m[1]); let n = 0;
        while (i < lines.length && (m = lines[i].match(/^\s*([-*]|\d+\.)\s+(.*)$/))) {
          n++; let t = m[2]; i++;
          while (i < lines.length && lines[i].trim() && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) && !/^(#|```|\$\$|\s*\|)/.test(lines[i])) t += "\n" + lines[i++];
          t = t.replace(/^\[ \]\s*/, "☐ ");
          body += para(run(ord ? `${m[1]} ` : "• ", {}) + runs(t), "ListPara");
        }
        continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\$\$|\s*\||@@FIG:|\s*([-*]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++]);
      const txt = buf.join(" ");
      body += para(runs(txt), /^Figure\s+[\d.]+\./.test(txt) ? "Caption" : "");
    }
    const zip = new window.JSZip();
    zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
    zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
    zip.file("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${X(paper.meta.title)}</dc:title></cp:coreProperties>`);
    zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${media.map((m) => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join("")}</Relationships>`);
    media.forEach((m) => zip.file(`word/media/${m.name}`, m.blob));
    zip.file("word/styles.xml", STYLES);
    zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1200" w:right="1200" w:bottom="1200" w:left="1200" w:header="600" w:footer="600" w:gutter="0"/></w:sectPr></w:body></w:document>`);
    return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }

  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:color w:val="1B1D22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="100"/><w:pBdr><w:top w:val="single" w:sz="4" w:space="6" w:color="E4E6EB"/></w:pBdr><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="25"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="3"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F5F6F8"/><w:spacing w:after="160" w:line="240" w:lineRule="auto"/><w:ind w:left="120" w:right="120"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="17"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Equation"><w:name w:val="Equation"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="120"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:color w:val="4B5160"/><w:sz w:val="19"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="ListPara"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:hanging="240"/><w:spacing w:after="60"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
  </w:styles>`;

  window.PEDocx = { build };
})();
