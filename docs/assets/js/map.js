/* Interactive map of the survey: three views over the evidence records, shared filters,
   a sortable paper index and a detail drawer ("design card") with verbatim quotes. */
(function () {
  "use strict";

  var DATA_URL = "../data/papers.json";
  var SUMMARY = function (id) { return "../explainer/paper.html#" + encodeURIComponent(id); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- encodings ---------- */
  // Primary consistency mechanism -> color slot. Eight hues for the frequent mechanisms, neutrals for the rest.
  var MECHS = [
    { k: "native 3D/4D latent", label: "Native 3D/4D latent", c: "c1" },
    { k: "multi-view or 3D attention", label: "Multi-view or 3D attention", c: "c7" },
    { k: "3D cache or geometry warping", label: "3D cache or geometry warping", c: "c2" },
    { k: "explicit 3D/4D fit (per scene)", label: "Explicit 3D/4D fit (per scene)", c: "c8" },
    { k: "feed-forward 3D decoder", label: "Feed-forward 3D decoder", c: "c3" },
    { k: "camera conditioning", label: "Camera conditioning", c: "c5" },
    { k: "rendered 3D features as conditioning", label: "Rendered 3D features", c: "c4" },
    { k: "test-time optimization or distillation", label: "Test-time optimization", c: "c6" },
    { k: "other", label: "Other mechanisms", c: "other",
      members: ["native 3D/4D representation (no latent)", "frame memory or retrieval (no geometry)", "consistency loss during training"] },
    { k: "not applicable", label: "Not applicable", c: "na" }
  ];
  var MECH_BY = {};
  MECHS.forEach(function (m, i) { m.i = i; MECH_BY[m.k] = m; });
  function mechOf(p) { return MECH_BY[p.locus] ? p.locus : "other"; }

  var FAMS = [
    { k: "transformer", label: "Transformer", sym: "circle" },
    { k: "U-Net", label: "U-Net", sym: "square" },
    { k: "none", label: "None", sym: "diamond" }
  ];
  var SYM = { circle: d3.symbolCircle, square: d3.symbolSquare, diamond: d3.symbolDiamond };
  var SYM_SIZE = { circle: 120, square: 104, diamond: 112 };
  function symPath(fam, scale) {
    var f = FAMS.find(function (x) { return x.k === fam; }) || FAMS[0];
    return d3.symbol().type(SYM[f.sym]).size(SYM_SIZE[f.sym] * (scale || 1))();
  }

  var ROWS = [
    { k: "image/video latents", label: "Image & video latents", sub: "views, frames" },
    { k: "native 3D latents", label: "Native 3D latents", sub: "vector sets, sparse voxels, triplanes" },
    { k: "explicit primitives", label: "Explicit primitives", sub: "3D Gaussians" },
    { k: "cameras / pointmaps", label: "Cameras, rays, pointmaps", sub: "poses, ray bundles, point maps" }
  ];
  var ROW_EXTRA = { k: "other", label: "Datasets & benchmarks", sub: "" };

  var SECTIONS = []; // filled from meta
  var SEC_SHORT = {
    3: "Foundations", 5: "2D-to-3D transfer", 6: "Native 3D latents", 7: "Gaussian splats", 8: "4D",
    9: "Generative recon.", 10: "Pose, loc. & SLAM", 11: "Datasets & benchmarks"
  };

  /* ---------- state ---------- */
  var papers = [], byId = {}, years = [];
  var state = {
    view: "survey", q: "", y0: null, y1: null, secs: null, mechs: null, fams: null, bg: false,
    sort: { key: "year", dir: -1 }, tokGroup: "section"
  };
  var allSecs, allMechs, allFams;
  var openId = null, lastOpener = null, lastOpenerId = null, lastOpenerKind = null;

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fmtInt(n) { return d3.format(",")(Math.round(n)); }
  function fmtTok(n) {
    if (n >= 1e6) return d3.format(".3~s")(n).replace("M", "M");
    if (n >= 1e4) return d3.format(".3~s")(n).replace("k", "K");
    return fmtInt(n);
  }
  function secLabel(p) { return p.secnum ? p.secnum + " " + (SEC_SHORT[p.secnum] || p.section) : p.section; }
  function paperLink(p) {
    var L = p.links || {};
    if (L.arxiv) return { href: L.arxiv, label: "arXiv" };
    if (L.pdf) return { href: L.pdf, label: "PDF" };
    return null;
  }

  // Tokens per sample as plotted. The record's text is the source; when its first number counts frames or
  // views ("16 frames x 32 x 48 = 24576"), the stated total after "=" is used, and without a total the
  // record is not plotted.
  function tokenValue(p) {
    if (!p.tokens || !p.tokens.v || !p.tokens_n) return null;
    var v = String(p.tokens.v);
    if (/^\s*not specified/i.test(v)) return null;
    var m = v.match(/(\d[\d,]*(?:\.\d+)?)\s*([KkM](?![a-z]))?\s*([^\d]{0,20})/);
    if (!m) return p.tokens_n;
    var first = parseFloat(m[1].replace(/,/g, "")) * (m[2] ? (m[2] === "M" ? 1e6 : 1e3) : 1);
    var after = m[3] || "";
    var countLike = /^(?:frames\b|frames?\s|views?\b(?!\s*tokens)|latents\b|latent images\b|images\b|generated views\b|target frames\b)/i.test(after) ||
      /^[x×]/.test(after);
    if (countLike) {
      var eq = v.match(/=\s*(?:about\s*)?(\d[\d,]*(?:\.\d+)?)/);
      if (eq) return parseFloat(eq[1].replace(/,/g, ""));
      return null;
    }
    return first > 0 ? first : null;
  }

  /* ---------- filters ---------- */
  function passes(p, ignoreScope) {
    if (p.scope !== "core" && !state.bg && !ignoreScope) return false;
    if (state.q) {
      var hay = (p.name + " " + p.title + " " + p.authors).toLowerCase();
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
    }
    if (p.year < state.y0 || p.year > state.y1) return false;
    if (p.scope === "core") {
      if (!state.secs.has(p.secnum)) return false;
      if (!state.mechs.has(mechOf(p))) return false;
    }
    if (!state.fams.has(p.family)) return false;
    return true;
  }
  function filtersActive() {
    return state.q || state.y0 !== years[0] || state.y1 !== years[years.length - 1] ||
      state.secs.size !== allSecs.length || state.mechs.size !== allMechs.length || state.fams.size !== allFams.length;
  }

  /* chip groups: legend doubles as filter */
  function chipToggle(set, all, key) {
    if (set.size === all.length) { set.clear(); set.add(key); }
    else if (set.has(key)) { set.delete(key); if (set.size === 0) all.forEach(function (k) { set.add(k); }); }
    else set.add(key);
  }

  function buildControls() {
    // years
    var y0 = $("#f-y0"), y1 = $("#f-y1");
    years.forEach(function (y) {
      y0.appendChild(new Option(y, y));
      y1.appendChild(new Option(y, y));
    });
    y0.addEventListener("change", function () {
      state.y0 = +y0.value; if (state.y0 > state.y1) { state.y1 = state.y0; y1.value = state.y1; } update();
    });
    y1.addEventListener("change", function () {
      state.y1 = +y1.value; if (state.y1 < state.y0) { state.y0 = state.y1; y0.value = state.y0; } update();
    });

    // denoiser family
    var fwrap = $("#f-family");
    FAMS.forEach(function (f) {
      var b = el("button", "chip chip-fam");
      b.type = "button";
      b.dataset.k = f.k;
      b.setAttribute("aria-pressed", "true");
      b.innerHTML = '<svg width="12" height="12" viewBox="-7 -7 14 14" aria-hidden="true"><path d="' + symPath(f.k, 0.85) + '"/></svg>';
      b.appendChild(document.createTextNode(f.label));
      b.addEventListener("click", function () { chipToggle(state.fams, allFams, f.k); update(); });
      fwrap.appendChild(b);
    });

    // sections
    var swrap = $("#f-sections");
    SECTIONS.forEach(function (s) {
      var n = papers.filter(function (p) { return p.scope === "core" && p.secnum === s.num; }).length;
      var b = el("button", "chip");
      b.type = "button";
      b.dataset.k = s.num;
      b.setAttribute("aria-pressed", "true");
      b.innerHTML = '<span class="chip-num">' + s.num + "</span>";
      b.appendChild(document.createTextNode(SEC_SHORT[s.num] || s.name));
      var c = el("span", "chip-count", String(n));
      b.appendChild(c);
      b.title = "Sec. " + s.num + ": " + s.name;
      b.addEventListener("click", function () { chipToggle(state.secs, allSecs, s.num); update(); });
      swrap.appendChild(b);
    });

    // mechanisms (legend)
    var mwrap = $("#f-mechs");
    MECHS.forEach(function (m) {
      var n = papers.filter(function (p) { return p.scope === "core" && mechOf(p) === m.k; }).length;
      var b = el("button", "chip chip-mech");
      b.type = "button";
      b.dataset.k = m.k;
      b.setAttribute("aria-pressed", "true");
      b.innerHTML = '<span class="sw sw-' + m.c + '" aria-hidden="true"></span>';
      b.appendChild(document.createTextNode(m.label));
      b.appendChild(el("span", "chip-count", String(n)));
      if (m.members) b.title = m.members.join("; ");
      b.addEventListener("click", function () { chipToggle(state.mechs, allMechs, m.k); update(); });
      mwrap.appendChild(b);
    });

    var s = $("#f-search"), t;
    s.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { state.q = s.value.trim(); update(); }, 120);
    });
    $("#f-bg").addEventListener("change", function (e) { state.bg = e.target.checked; render(); });
    $("#f-reset").addEventListener("click", resetFilters);
    document.querySelectorAll("[data-reset]").forEach(function (b) { b.addEventListener("click", resetFilters); });

    // tabs
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".view-tabs [role=tab]"));
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { setView(tab.dataset.view, true); });
      tab.addEventListener("keydown", function (e) {
        var j = null;
        if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") j = 0;
        if (e.key === "End") j = tabs.length - 1;
        if (j != null) { e.preventDefault(); tabs[j].focus(); setView(tabs[j].dataset.view, true); }
      });
    });
    document.querySelectorAll("#tok-group button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.tokGroup = b.dataset.g;
        document.querySelectorAll("#tok-group button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        render();
      });
    });

    // table sorting
    document.querySelectorAll("#ptable th[data-sort] button").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.parentNode.dataset.sort;
        if (state.sort.key === key) state.sort.dir *= -1;
        else { state.sort.key = key; state.sort.dir = (key === "year" || key === "tokens") ? -1 : 1; }
        renderTable();
      });
    });
  }

  function resetFilters() {
    state.q = ""; $("#f-search").value = "";
    state.y0 = years[0]; state.y1 = years[years.length - 1];
    $("#f-y0").value = state.y0; $("#f-y1").value = state.y1;
    state.secs = new Set(allSecs); state.mechs = new Set(allMechs); state.fams = new Set(allFams);
    update();
  }

  function syncControls() {
    document.querySelectorAll("#f-sections .chip").forEach(function (b) {
      b.setAttribute("aria-pressed", state.secs.has(+b.dataset.k) ? "true" : "false");
    });
    document.querySelectorAll("#f-mechs .chip").forEach(function (b) {
      b.setAttribute("aria-pressed", state.mechs.has(b.dataset.k) ? "true" : "false");
    });
    document.querySelectorAll("#f-family .chip").forEach(function (b) {
      b.setAttribute("aria-pressed", state.fams.has(b.dataset.k) ? "true" : "false");
    });
    $("#f-reset").disabled = !filtersActive();
  }

  function setView(v, push) {
    state.view = v;
    document.querySelectorAll(".view-tabs [role=tab]").forEach(function (t) {
      var on = t.dataset.view === v;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    $("#chart-panel").setAttribute("aria-labelledby", "tab-" + v);
    if (push) {
      var u = new URL(location.href);
      if (v === "survey") u.searchParams.delete("view"); else u.searchParams.set("view", v);
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
    render();
  }

  /* ---------- chart ---------- */
  var svg, gRoot, layoutCache = {}, chartW = 0, current = [];

  function isCompact() { return $("#chart-scroll").clientWidth < 700; }
  var LBL = 0; // extra band height for labels drawn inside bands (compact mode)
  function chartWidth() {
    var box = $("#chart-scroll").clientWidth;
    return Math.max(box, isCompact() ? 600 : 860);
  }

  function beeswarm(nodes, opts) {
    // nodes have tx, ty, band [y0,y1]; returns with x,y
    nodes.forEach(function (n) { n.x = n.tx + (Math.random() - 0.5) * 2; n.y = n.ty + (Math.random() - 0.5) * 2; });
    var sim = d3.forceSimulation(nodes)
      .force("x", d3.forceX(function (d) { return d.tx; }).strength(opts.xs || 0.5))
      .force("y", d3.forceY(function (d) { return d.ty; }).strength(opts.ys || 0.06))
      .force("c", d3.forceCollide(opts.r + 1.6).iterations(3))
      .stop();
    for (var i = 0; i < 320; i++) {
      sim.tick();
      nodes.forEach(function (n) {
        if (n.y < n.band[0] + opts.r + 2) n.y = n.band[0] + opts.r + 2;
        if (n.y > n.band[1] - opts.r - 2) n.y = n.band[1] - opts.r - 2;
      });
    }
    return nodes;
  }

  // deterministic randomness so layouts are stable across reloads
  function seeded(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  function layoutSurvey(W) {
    var core = papers.filter(function (p) { return p.scope === "core" && p.obs != null; });
    var M = isCompact() ? { l: 8, r: 12, t: 40, b: 70 } : { l: 190, r: 28, t: 46, b: 70 };
    var x = d3.scaleLinear().domain([-0.28, 3.28]).range([M.l + 10, W - M.r - 10]);
    var counts = d3.rollup(core, function (v) { return v.length; }, function (p) { return p.row; });
    var y = M.t, bands = [];
    ROWS.forEach(function (r) {
      var n = counts.get(r.k) || 0;
      var h = Math.max(84, Math.round(Math.sqrt(n) * 16 + 20)) + LBL;
      bands.push({ row: r, y0: y, y1: y + h, n: n });
      y += h;
    });
    var H = y + M.b;
    var bandBy = {};
    bands.forEach(function (b) { bandBy[b.row.k] = b; });
    var rnd = seeded(7), oldRandom = Math.random;
    Math.random = rnd;
    var nodes = core.map(function (p) {
      var b = bandBy[p.row];
      return { p: p, tx: x(p.obs), ty: (b.y0 + LBL + b.y1) / 2, band: [b.y0 + LBL, b.y1] };
    });
    beeswarm(nodes, { r: 6, xs: 0.42, ys: 0.05 });
    Math.random = oldRandom;
    return { W: W, H: H, M: M, x: x, bands: bands, nodes: nodes };
  }

  function drawSurvey(L) {
    var g = gRoot;
    var M = L.M, x = L.x;
    // row bands
    var bands = g.append("g").attr("class", "bands");
    L.bands.forEach(function (b, i) {
      bands.append("rect").attr("class", i % 2 ? "band band-b" : "band band-a")
        .attr("x", M.l).attr("y", b.y0).attr("width", L.W - M.l - M.r).attr("height", b.y1 - b.y0);
      rowLabel(bands, M.l - 16, (b.y0 + b.y1) / 2, b.row.label, [b.n + " papers"].concat(splitSub(b.row.sub)), b, M);
    });
    // grid: observation regimes
    var ticks = [
      { v: 0, t: "noise only" }, { v: 1, t: "one image" }, { v: 1.65, t: "few views", span: [1.4, 1.9] }, { v: 3, t: "dense views" }
    ];
    var top = L.bands[0].y0, bot = L.bands[L.bands.length - 1].y1;
    var grid = g.append("g").attr("class", "grid");
    ticks.forEach(function (tk) {
      if (tk.span) {
        grid.append("rect").attr("class", "span-band").attr("x", x(tk.span[0]) - 8).attr("width", x(tk.span[1]) - x(tk.span[0]) + 16)
          .attr("y", top).attr("height", bot - top);
      } else {
        grid.append("line").attr("class", "vgrid").attr("x1", x(tk.v)).attr("x2", x(tk.v)).attr("y1", top).attr("y2", bot);
      }
    });
    grid.append("line").attr("class", "vgrid minor").attr("x1", x(2.6)).attr("x2", x(2.6)).attr("y1", top).attr("y2", bot);
    // x axis
    var ax = g.append("g").attr("class", "axis").attr("transform", "translate(0," + (bot + 10) + ")");
    ax.append("line").attr("class", "axis-line").attr("x1", M.l).attr("x2", L.W - M.r).attr("y1", 0).attr("y2", 0)
      .attr("marker-end", "url(#arrow)");
    ticks.forEach(function (tk) {
      if (tk.span) {
        ax.append("path").attr("class", "bracket").attr("d", "M" + x(tk.span[0]) + ",-5V0H" + x(tk.span[1]) + "V-5");
      }
      ax.append("line").attr("class", "tick").attr("x1", x(tk.v)).attr("x2", x(tk.v)).attr("y1", 0).attr("y2", 6);
      ax.append("text").attr("class", "tick-label").attr("x", x(tk.v)).attr("y", 22).attr("text-anchor", "middle").text(tk.t);
    });
    ax.append("text").attr("class", "tick-label minor").attr("x", x(2.6)).attr("y", 22).attr("text-anchor", "middle").text("many");
    ax.append("text").attr("class", "axis-title").attr("x", M.l).attr("y", 46)
      .text("Generation → reconstruction: how much of the scene the observations pin down (positions approximate)");
    // top header
    g.append("text").attr("class", "axis-title top").attr("x", M.l).attr("y", 24).text("What the denoiser operates on ↓");
    return ticks;
  }

  function layoutTimeline(W, includeBg) {
    var set = papers.filter(function (p) { return p.scope === "core" || includeBg; });
    var ys = d3.extent(set, function (p) { return p.year; });
    var EARLY = 2022; // years up to 2022 share one column: few papers, mostly lineage
    var yrs = [ys[0] + "\u2013" + EARLY].concat(d3.range(EARLY + 1, ys[1] + 1));
    var colOf = function (y) { return y <= EARLY ? 0 : y - EARLY; };
    var rows = SECTIONS.map(function (s) { return { k: s.num, label: s.num + "  " + (SEC_SHORT[s.num] || s.name), full: s.name }; });
    if (includeBg) rows.push({ k: "bg", label: "Background", full: "Background papers (image, video, audio, other)" });
    var M = isCompact() ? { l: 8, r: 8, t: 40, b: 40 } : { l: 190, r: 24, t: 40, b: 40 };
    var colW = (W - M.l - M.r) / yrs.length;
    var step = 15, pad = 10;
    var perRow = Math.max(1, Math.floor((colW - 2 * pad) / step));
    var cells = d3.group(set, function (p) { return p.scope === "core" ? p.secnum : "bg"; }, function (p) { return colOf(p.year); });
    var y = M.t, bandList = [], nodes = [];
    rows.forEach(function (r) {
      var byYear = cells.get(r.k) || new Map();
      var maxN = d3.max(Array.from(byYear.values()), function (v) { return v.length; }) || 0;
      var lines = Math.max(1, Math.ceil(maxN / perRow));
      var h = Math.max(46, lines * step + 2 * pad + 4) + LBL;
      var total = d3.sum(Array.from(byYear.values()), function (v) { return v.length; });
      bandList.push({ row: r, y0: y, y1: y + h, n: total });
      byYear.forEach(function (list, yr) {
        list.sort(function (a, b) { return (MECH_BY[mechOf(a)].i - MECH_BY[mechOf(b)].i) || (a.year - b.year) || a.name.localeCompare(b.name); });
        var cx0 = M.l + yr * colW;
        var used = Math.min(list.length, perRow);
        var x0 = cx0 + colW / 2 - ((used - 1) * step) / 2;
        var nl = Math.ceil(list.length / perRow);
        var yTop = y + LBL + (h - LBL) / 2 - ((nl - 1) * step) / 2;
        list.forEach(function (p, i) {
          var col = i % perRow, line = Math.floor(i / perRow);
          nodes.push({ p: p, x: x0 + col * step, y: yTop + line * step });
        });
      });
      y += h;
    });
    return { W: W, H: y + M.b, M: M, yrs: yrs, colW: colW, bands: bandList, nodes: nodes };
  }

  function drawTimeline(L) {
    var g = gRoot, M = L.M;
    var bands = g.append("g").attr("class", "bands");
    L.bands.forEach(function (b, i) {
      bands.append("rect").attr("class", i % 2 ? "band band-b" : "band band-a")
        .attr("x", M.l).attr("y", b.y0).attr("width", L.W - M.l - M.r).attr("height", b.y1 - b.y0);
      rowLabel(bands, M.l - 16, (b.y0 + b.y1) / 2, b.row.label, [b.n + " papers"], b, M);
    });
    var top = L.bands[0].y0, bot = L.bands[L.bands.length - 1].y1;
    var grid = g.append("g").attr("class", "grid");
    L.yrs.forEach(function (yr, i) {
      var x0 = M.l + i * L.colW;
      if (i > 0) grid.append("line").attr("class", "vgrid").attr("x1", x0).attr("x2", x0).attr("y1", top - 6).attr("y2", bot);
      g.append("text").attr("class", "tick-label year").attr("x", x0 + L.colW / 2).attr("y", top - 14).attr("text-anchor", "middle").text(yr);
    });
    g.append("text").attr("class", "axis-title").attr("x", M.l).attr("y", bot + 28)
      .text("Year of publication; within a cell, marks are grouped by consistency mechanism");
  }

  function layoutTokens(W, group) {
    var core = papers.filter(function (p) { return p.scope === "core"; });
    var pts = [];
    core.forEach(function (p) { var v = tokenValue(p); if (v) pts.push({ p: p, v: v }); });
    var rows;
    if (group === "row") {
      rows = ROWS.concat([ROW_EXTRA]).map(function (r) { return { k: r.k, label: r.label }; });
    } else {
      rows = SECTIONS.map(function (s) { return { k: s.num, label: s.num + "  " + (SEC_SHORT[s.num] || s.name) }; });
    }
    var keyOf = group === "row" ? function (p) { return p.row; } : function (p) { return p.secnum; };
    var counts = d3.rollup(pts, function (v) { return v.length; }, function (d) { return keyOf(d.p); });
    rows = rows.filter(function (r) { return counts.get(r.k); });
    var M = isCompact() ? { l: 8, r: 12, t: 30, b: 64 } : { l: 190, r: 28, t: 30, b: 64 };
    var ext = d3.extent(pts, function (d) { return d.v; });
    var x = d3.scaleLog().domain([Math.min(1, ext[0]) * 0.7, ext[1] * 1.6]).range([M.l + 12, W - M.r - 12]);
    var y = M.t, bands = [], bandBy = {};
    rows.forEach(function (r) {
      var n = counts.get(r.k);
      var h = Math.max(54, Math.round(Math.sqrt(n) * 13 + 22)) + LBL;
      var b = { row: r, y0: y, y1: y + h, n: n };
      bands.push(b); bandBy[r.k] = b;
      y += h;
    });
    var oldRandom = Math.random;
    Math.random = seeded(11);
    var nodes = pts.map(function (d) {
      var b = bandBy[keyOf(d.p)];
      return { p: d.p, tv: d.v, tx: x(d.v), ty: (b.y0 + LBL + b.y1) / 2, band: [b.y0 + LBL, b.y1] };
    });
    beeswarm(nodes, { r: 6, xs: 0.6, ys: 0.05 });
    Math.random = oldRandom;
    var omitted = core.filter(function (p) { return p.tokens && p.tokens.v && !tokenValue(p); }).length;
    return { W: W, H: y + M.b, M: M, x: x, bands: bands, nodes: nodes, n: pts.length, omitted: omitted };
  }

  function drawTokens(L) {
    var g = gRoot, M = L.M, x = L.x;
    var bands = g.append("g").attr("class", "bands");
    L.bands.forEach(function (b, i) {
      bands.append("rect").attr("class", i % 2 ? "band band-b" : "band band-a")
        .attr("x", M.l).attr("y", b.y0).attr("width", L.W - M.l - M.r).attr("height", b.y1 - b.y0);
      rowLabel(bands, M.l - 16, (b.y0 + b.y1) / 2, b.row.label, [b.n + " with a value"], b, M);
    });
    var top = L.bands[0].y0, bot = L.bands[L.bands.length - 1].y1;
    var grid = g.append("g").attr("class", "grid");
    var ax = g.append("g").attr("class", "axis").attr("transform", "translate(0," + (bot + 10) + ")");
    ax.append("line").attr("class", "axis-line").attr("x1", M.l).attr("x2", L.W - M.r).attr("y1", 0).attr("y2", 0);
    var dom = x.domain();
    for (var e = 0; Math.pow(10, e) <= dom[1]; e++) {
      var v = Math.pow(10, e);
      if (v < dom[0]) continue;
      grid.append("line").attr("class", "vgrid").attr("x1", x(v)).attr("x2", x(v)).attr("y1", top).attr("y2", bot);
      ax.append("line").attr("class", "tick").attr("x1", x(v)).attr("x2", x(v)).attr("y1", 0).attr("y2", 6);
      ax.append("text").attr("class", "tick-label mono").attr("x", x(v)).attr("y", 22).attr("text-anchor", "middle")
        .text(v >= 1e6 ? v / 1e6 + "M" : v >= 1e3 ? v / 1e3 + "K" : String(v));
      [2, 5].forEach(function (k) {
        var w = k * v;
        if (w > dom[0] && w < dom[1]) grid.append("line").attr("class", "vgrid minor").attr("x1", x(w)).attr("x2", x(w)).attr("y1", top).attr("y2", bot);
      });
    }
    ax.append("text").attr("class", "axis-title").attr("x", M.l).attr("y", 46)
      .text("Tokens (or latent positions) per sample of the main generative stage, log scale, as recorded");
  }

  function rowLabel(parent, x, yMid, title, lines, b, M) {
    if (LBL && b) {
      var gc = parent.append("g").attr("class", "row-label compact");
      var t = gc.append("text").attr("x", M.l + 8).attr("y", b.y0 + 16);
      t.append("tspan").attr("class", "rl-title").text(title);
      t.append("tspan").attr("class", "rl-sub").attr("dx", 8).text(lines[0] || "");
      return gc;
    }
    var all = [title].concat(lines);
    var lh = 15, y0 = yMid - ((all.length - 1) * lh) / 2;
    var g = parent.append("g").attr("class", "row-label");
    all.forEach(function (t, i) {
      g.append("text").attr("class", i ? "rl-sub" : "rl-title").attr("text-anchor", "end")
        .attr("x", x).attr("y", y0 + i * lh + (i ? 1 : 0)).attr("dy", "0.35em").text(t);
    });
    return g;
  }
  function splitSub(t) {
    if (!t || t.length <= 24) return t ? [t] : [];
    var parts = t.split(", ");
    var a = [], b = [];
    parts.forEach(function (x, i) { (i < Math.ceil(parts.length / 2) ? a : b).push(x); });
    return [a.join(", ") + ",", b.join(", ")];
  }

  function render() {
    LBL = isCompact() ? 24 : 0;
    var W = chartWidth();
    chartW = W;
    var ae = document.activeElement;
    var focusId = ae && ae.classList && ae.classList.contains("mark") ? d3.select(ae).datum().p.id : null;
    svg = d3.select("#chart");
    svg.selectAll("*").remove();
    var defs = svg.append("defs");
    defs.append("marker").attr("id", "arrow").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5)
      .attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto-start-reverse")
      .append("path").attr("d", "M0,0L10,5L0,10z").attr("class", "arrowhead");
    gRoot = svg.append("g");
    var L, note, title;
    var bgNote = state.bg ? " Background papers appear only in the Timeline and the index." : "";
    if (state.view === "survey") {
      L = layoutSurvey(W);
      drawSurvey(L);
      title = "Survey map";
      note = "x: position on the generation–reconstruction axis from the record (noise only, one image, few views, many or dense views); marks are spread to avoid overlap, so positions are approximate. y: what the denoiser operates on. The 7 dataset and benchmark papers have no axis position and are listed in the index." + bgNote;
    } else if (state.view === "timeline") {
      L = layoutTimeline(W, state.bg);
      drawTimeline(L);
      title = "Timeline";
      note = "Core papers by year of publication and survey section" + (state.bg ? ", with the background papers in their own row." : ". Turn on “Include background papers” to add the 113 background papers.");
    } else {
      L = layoutTokens(W, state.tokGroup);
      drawTokens(L);
      title = "Token budgets";
      note = L.n + " core papers with a recorded token count. Values are as recorded and mix transformer tokens with U-Net latent positions; where a record gives a product (frames × latent grid = total) the total is plotted, and " +
        L.omitted + " records that give no total or say “not specified” are not plotted. Hollow marks rest on an assumption." + bgNote;
    }
    $("#view-title").textContent = title;
    $("#view-note").textContent = note;
    $("#tok-group").hidden = state.view !== "tokens";
    $(".assumed-key").hidden = state.view !== "tokens";
    svg.attr("width", W).attr("height", L.H).attr("viewBox", "0 0 " + W + " " + L.H)
      .attr("aria-label", title + ": one mark per paper. Use arrow keys to move between marks and Enter to open a paper.");
    drawMarks(L.nodes);
    update(true);
    if (focusId) {
      var n = d3.selectAll("#chart path.mark").filter(function (d) { return d.p.id === focusId; }).node();
      if (n) { setRoving(n); n.focus({ preventScroll: true }); }
    }
  }

  function drawMarks(nodes) {
    // keyboard order: left to right, top to bottom
    nodes.sort(function (a, b) { return (a.x - b.x) || (a.y - b.y); });
    current = nodes;
    var marks = gRoot.append("g").attr("class", "marks").selectAll("path.mark").data(nodes, function (d) { return d.p.id; })
      .join("path")
      .attr("class", function (d) {
        var m = MECH_BY[mechOf(d.p)];
        var hollow = state.view === "tokens" && d.p.tokens && d.p.tokens.assumed;
        return "mark m-" + m.c + (hollow ? " hollow" : "") + (d.p.scope !== "core" ? " bgp" : "");
      })
      .attr("d", function (d) { return symPath(d.p.family); })
      .attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; })
      .attr("tabindex", -1)
      .attr("role", "button")
      .attr("aria-label", function (d) {
        var p = d.p;
        return p.name + ", " + p.year + (p.venue ? ", " + p.venue : "") + ". " + MECH_BY[mechOf(p)].label + ". " +
          (FAMS.find(function (f) { return f.k === p.family; }) || {}).label + " denoiser.";
      })
      .on("mouseenter", function (ev, d) { showTip(d, this); })
      .on("mouseleave", hideTip)
      .on("focus", function (ev, d) { showTip(d, this); })
      .on("blur", hideTip)
      .on("click", function (ev, d) { openDrawer(d.p.id, this); })
      .on("keydown", function (ev, d) { markKey(ev, d, this); });
    // hit areas are the marks themselves plus a transparent stroke (CSS) to enlarge the target
    return marks;
  }

  function visibleMarks() {
    return d3.selectAll("#chart path.mark").filter(function (d) { return passes(d.p); }).nodes();
  }
  function setRoving(node) {
    d3.selectAll("#chart path.mark").attr("tabindex", -1);
    if (node) node.setAttribute("tabindex", 0);
  }
  function markKey(ev, d, node) {
    var list = visibleMarks();
    var i = list.indexOf(node);
    var j = null;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(list.length - 1, i + 1);
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, i - 1);
    else if (ev.key === "Home") j = 0;
    else if (ev.key === "End") j = list.length - 1;
    else if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openDrawer(d.p.id, node); return; }
    if (j != null) {
      ev.preventDefault();
      setRoving(list[j]);
      list[j].focus();
      ensureVisible(list[j]);
    }
  }
  function ensureVisible(node) {
    var sc = $("#chart-scroll"), r = node.getBoundingClientRect(), s = sc.getBoundingClientRect();
    if (r.left < s.left + 20) sc.scrollLeft -= (s.left + 20 - r.left);
    else if (r.right > s.right - 20) sc.scrollLeft += (r.right - s.right + 20);
  }

  /* ---------- tooltip ---------- */
  var tip;
  function showTip(d, node) {
    var p = d.p;
    tip.innerHTML = "";
    var h = el("div", "tt-name", p.name);
    tip.appendChild(h);
    tip.appendChild(el("div", "tt-meta", [p.year, p.venue].filter(Boolean).join(" · ") + " · " + secLabel(p)));
    if (state.view === "tokens" && p.tokens) {
      var tk = el("div", "tt-tok");
      tk.appendChild(el("span", "mono", fmtInt(d.tv)));
      tk.appendChild(document.createTextNode(" — " + p.tokens.v + (p.tokens.assumed ? " (assumed)" : "")));
      tip.appendChild(tk);
    }
    if (p.one_line) tip.appendChild(el("div", "tt-line", p.one_line));
    var m = MECH_BY[mechOf(p)];
    var mech = el("div", "tt-mech");
    mech.innerHTML = '<span class="sw sw-' + m.c + '" aria-hidden="true"></span>';
    mech.appendChild(document.createTextNode(p.locus));
    tip.appendChild(mech);
    tip.appendChild(el("div", "tt-hint", "Click for details"));
    tip.hidden = false;
    var r = node.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = r.left + r.width / 2 + 14, y = r.top - 8;
    if (x + tw > window.innerWidth - 10) x = r.left - tw - 14;
    if (x < 10) x = 10;
    if (y + th > window.innerHeight - 10) y = window.innerHeight - th - 10;
    if (y < 64) y = Math.min(window.innerHeight - th - 10, r.bottom + 10);
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }

  /* ---------- update (filters) ---------- */
  function update(skipTable) {
    syncControls();
    var n = 0, total = 0;
    var marks = d3.selectAll("#chart path.mark");
    marks.classed("dim", function (d) { var ok = passes(d.p); if (ok) n++; total++; return !ok; })
      .classed("sel", function (d) { return d.p.id === openId; });
    var first = visibleMarks()[0] || null;
    setRoving(first);
    $("#count").textContent = n === total ? total + " papers shown" : n + " of " + total + " papers shown";
    var empty = n === 0;
    $("#empty").hidden = !empty;
    if (empty) {
      $("#empty-why").textContent = (state.view !== "timeline" && state.bg && !papers.some(function (p) { return p.scope === "core" && passes(p); }))
        ? "Only background papers match; they appear in the Timeline and in the index below."
        : "Try clearing the search or turning chips back on.";
    }
    renderTable();
  }

  /* ---------- table ---------- */
  var SORTERS = {
    name: function (p) { return p.name.toLowerCase(); },
    year: function (p) { return p.year; },
    section: function (p) { return p.secnum || 99; },
    kind: function (p) { return p.kind; },
    denoiser: function (p) { return p.denoiser; },
    mech: function (p) { return MECH_BY[mechOf(p)].i + (p.scope === "core" ? 0 : 20); },
    tokens: function (p) { return tokenValue(p); }
  };
  function renderTable() {
    var rows = papers.filter(function (p) { return passes(p); });
    var k = state.sort.key, dir = state.sort.dir, f = SORTERS[k];
    rows.sort(function (a, b) {
      var va = f(a), vb = f(b);
      if (va == null && vb == null) return a.name.localeCompare(b.name);
      if (va == null) return 1;
      if (vb == null) return -1;
      var c = va < vb ? -1 : va > vb ? 1 : 0;
      return c * dir || a.name.localeCompare(b.name);
    });
    document.querySelectorAll("#ptable th[data-sort]").forEach(function (th) {
      th.setAttribute("aria-sort", th.dataset.sort === k ? (dir > 0 ? "ascending" : "descending") : "none");
    });
    var all = papers.filter(function (p) { return p.scope === "core" || state.bg; }).length;
    $("#index-count").textContent = rows.length === all ? all + " papers" : rows.length + " of " + all + " papers";
    var tb = d3.select("#ptable tbody");
    var tr = tb.selectAll("tr").data(rows, function (p) { return p.id; }).join(function (enter) {
      var r = enter.append("tr").attr("tabindex", 0);
      r.each(function (p) { fillRow(this, p); });
      return r;
    });
    tr.order();
    tr.classed("sel", function (p) { return p.id === openId; });
    tr.on("click", function (ev, p) { if (ev.target.closest("a")) return; openDrawer(p.id, this); })
      .on("keydown", function (ev, p) {
        if (ev.target !== this) return;
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openDrawer(p.id, this); }
      });
  }
  function fillRow(tr, p) {
    tr.setAttribute("aria-label", p.name + ": open design card");
    var td = el("td", "c-name");
    td.appendChild(el("span", "pn", p.name));
    td.appendChild(el("span", "pt", p.title));
    tr.appendChild(td);
    tr.appendChild(el("td", "mono", String(p.year)));
    tr.appendChild(el("td", "c-sec", secLabel(p)));
    tr.appendChild(el("td", "c-kind", p.kind));
    var dn = el("td", "c-den");
    dn.innerHTML = '<svg width="11" height="11" viewBox="-7 -7 14 14" aria-hidden="true"><path d="' + symPath(p.family, 0.8) + '"/></svg>';
    dn.appendChild(document.createTextNode(p.denoiser));
    tr.appendChild(dn);
    var m = MECH_BY[mechOf(p)];
    var mc = el("td", "c-mech");
    if (p.scope === "core") {
      mc.innerHTML = '<span class="sw sw-' + m.c + '" aria-hidden="true"></span>';
      mc.appendChild(document.createTextNode(p.locus));
    } else mc.appendChild(el("span", "muted", "background"));
    tr.appendChild(mc);
    var tv = tokenValue(p);
    var tt = el("td", "num mono", tv ? fmtTok(tv) : "–");
    if (tv && p.tokens.assumed) tt.appendChild(el("span", "a-dot", "*"));
    if (p.tokens && p.tokens.v) tt.title = p.tokens.v;
    tr.appendChild(tt);
    var lk = el("td", "c-links");
    var s = el("a", "lk lk-sum", "Summary");
    s.href = SUMMARY(p.id);
    s.setAttribute("aria-label", "Read our summary of " + p.name);
    lk.appendChild(s);
    var pl = paperLink(p);
    if (pl) {
      var a = el("a", "lk", "Paper");
      a.href = pl.href; a.rel = "noopener"; a.title = pl.label;
      a.setAttribute("aria-label", "Read the original paper (" + pl.label + "): " + p.name);
      lk.appendChild(a);
    }
    if (p.links && p.links.code) {
      var c = el("a", "lk", "Code");
      c.href = p.links.code; c.rel = "noopener";
      c.setAttribute("aria-label", "Code for " + p.name);
      lk.appendChild(c);
    }
    tr.appendChild(lk);
  }

  /* ---------- drawer ---------- */
  var drawer, drBody;
  var quoteCounter = 0;

  function evidenceBlock(ev, opts) {
    // ev: {v, src, q, how, assumed}
    opts = opts || {};
    var wrap = el("div", "ev");
    var line = el("div", "ev-line");
    if (opts.prefix) {
      var pf = el("span", "ev-prefix", opts.prefix);
      line.appendChild(pf);
    }
    line.appendChild(el("span", "ev-v", ev.v));
    if (ev.assumed) {
      var b = el("span", "badge-assumed", "assumed");
      b.title = "Rests on code or an explicit assumption, not on a paper statement";
      line.appendChild(b);
    }
    if (ev.q || ev.how) {
      var id = "q" + (++quoteCounter);
      var btn = el("button", "qbtn");
      btn.type = "button";
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-controls", id);
      btn.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 17h3l2-4V7H5v6h3zM14 17h3l2-4V7h-6v6h3z"/></svg>';
      btn.appendChild(document.createTextNode(ev.q ? "quote" : "derivation"));
      line.appendChild(btn);
      var qb = el("blockquote", "ev-q");
      qb.id = id;
      qb.hidden = true;
      if (ev.q) qb.appendChild(el("p", "q-text", "“" + ev.q + "”"));
      else qb.appendChild(el("p", "q-how", ev.how));
      if (ev.src) qb.appendChild(el("p", "q-src", "Source: " + srcLabel(ev.src)));
      btn.addEventListener("click", function () {
        var open = qb.hidden;
        qb.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      wrap.appendChild(line);
      wrap.appendChild(qb);
    } else wrap.appendChild(line);
    return wrap;
  }
  function srcLabel(s) {
    if (s === "page") return "the paper's explanation page (stage-by-stage summary)";
    return s;
  }

  function dlRow(dl, label, content) {
    var dt = el("dt", null, label);
    var dd = el("dd");
    if (content == null) dd.appendChild(el("span", "muted", "not recorded"));
    else if (typeof content === "string") dd.appendChild(document.createTextNode(content));
    else dd.appendChild(content);
    dl.appendChild(dt); dl.appendChild(dd);
  }

  function openDrawer(id, opener) {
    var p = byId[id];
    if (!p) return;
    openId = id;
    if (opener) {
      lastOpener = opener;
      lastOpenerId = id;
      lastOpenerKind = opener.tagName && opener.tagName.toLowerCase() === "tr" ? "row" : "mark";
    }
    hideTip();
    drBody.innerHTML = "";
    drBody.scrollTop = 0;
    quoteCounter = 0;
    $("#dr-kicker").textContent = p.scope === "core" ? "Sec. " + p.secnum + " · " + p.section : p.section;

    var h = el("h2", "dr-name", p.name);
    h.id = "dr-name";
    drBody.appendChild(h);
    if (p.title && p.title !== p.name) drBody.appendChild(el("p", "dr-title", p.title));
    drBody.appendChild(el("p", "dr-meta", [p.authors, p.year, p.venue].filter(Boolean).join(" · ")));

    // primary actions
    var acts = el("div", "dr-actions");
    var a1 = el("a", "btn primary", "Read our summary");
    a1.href = SUMMARY(p.id);
    acts.appendChild(a1);
    var pl = paperLink(p);
    if (pl) {
      var a2 = el("a", "btn", "Read the original paper");
      a2.href = pl.href; a2.rel = "noopener";
      a2.appendChild(el("span", "btn-tag", pl.label));
      acts.appendChild(a2);
    }
    drBody.appendChild(acts);
    var small = el("p", "dr-links");
    var L = p.links || {};
    [["code", "Code"], ["project", "Project page"], ["pdf", "PDF"]].forEach(function (k) {
      if (!L[k[0]]) return;
      if (k[0] === "pdf" && pl && pl.label === "PDF") return;
      var a = el("a", null, k[1]); a.href = L[k[0]]; a.rel = "noopener";
      small.appendChild(a);
    });
    var deep = el("a", null, "Link to this card");
    deep.href = "#" + p.id;
    small.appendChild(deep);
    drBody.appendChild(small);

    if (p.one_line) drBody.appendChild(el("p", "dr-one", p.one_line));

    var tags = el("div", "dr-tags");
    [p.kind, p.mode !== "n/a" ? p.mode : null, p.row !== "background" && p.row !== "other" ? p.row : null].filter(Boolean).forEach(function (t) {
      tags.appendChild(el("span", "tag", t));
    });
    drBody.appendChild(tags);

    // design card
    var sec = el("section", "dr-card");
    sec.appendChild(el("h3", null, "Design card"));
    var dl = el("dl", "dl");
    var den = el("span");
    den.innerHTML = '<svg width="11" height="11" viewBox="-7 -7 14 14" aria-hidden="true" class="den-ico"><path d="' + symPath(p.family, 0.8) + '"/></svg>';
    den.appendChild(document.createTextNode(p.denoiser + " (" + p.family + ")"));
    dlRow(dl, "Denoiser", den);
    dlRow(dl, "Objective", p.objective || null);
    dlRow(dl, "Generated space", p.generated ? evidenceBlock(p.generated) : null);
    dlRow(dl, "Tokens / sample", p.tokens ? evidenceBlock(p.tokens) : null);
    dlRow(dl, "Output", p.output ? evidenceBlock(p.output) : null);
    dlRow(dl, "Size", p.size ? evidenceBlock(p.size) : null);
    var mech = el("div");
    var m = MECH_BY[mechOf(p)];
    var mline = el("div", "mech-line");
    mline.innerHTML = '<span class="sw sw-' + m.c + '" aria-hidden="true"></span>';
    mline.appendChild(document.createTextNode(p.locus));
    mech.appendChild(mline);
    if (p.locus2 && p.locus2.length) mech.appendChild(el("div", "muted small", "Secondary: " + p.locus2.join("; ")));
    dlRow(dl, "Consistency", mech);
    if (p.priors && p.priors.length) {
      var pr = el("div", "ev-list");
      p.priors.forEach(function (x) {
        pr.appendChild(evidenceBlock({ v: x.v, q: x.q, src: x.src }, { prefix: x.model + " → " + x.role }));
      });
      dlRow(dl, "Inherited priors", pr);
    } else dlRow(dl, "Inherited priors", null);
    if (p.data && p.data.length) {
      var dd = el("div", "ev-list");
      p.data.forEach(function (x) { dd.appendChild(evidenceBlock(x)); });
      dlRow(dl, "Training data", dd);
    } else dlRow(dl, "Training data", null);
    dlRow(dl, "Compute", p.compute ? evidenceBlock(p.compute) : null);
    if (p.results && p.results.length) {
      var rr = el("div", "ev-list");
      p.results.forEach(function (x) { rr.appendChild(evidenceBlock(x, { prefix: x.bench })); });
      dlRow(dl, "Headline results", rr);
    } else dlRow(dl, "Headline results", null);
    dlRow(dl, "Stated limitation", p.limitation ? evidenceBlock(p.limitation) : null);
    sec.appendChild(dl);
    drBody.appendChild(sec);

    // audit
    var au = el("section", "dr-audit");
    var ah = el("h3", null, "Audit");
    ah.appendChild(el("span", "muted small", " · " + (p.audit_n || 0) + " open questions"));
    au.appendChild(ah);
    if (p.audit_n) {
      au.appendChild(el("p", "muted small", "Questions raised while reconciling the paper with its code, by category. Select a category to list the items."));
      var entries = Object.keys(p.audit || {}).map(function (k) { return [k, p.audit[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
      var max = d3.max(entries, function (e) { return e[1]; });
      entries.forEach(function (e) {
        var items = (p.audit_items || []).filter(function (x) { return x.cat === e[0]; });
        var det = el("details", "abar");
        var sum = el("summary");
        sum.appendChild(el("span", "abar-l", e[0]));
        var track = el("span", "abar-t");
        var fill = el("span", "abar-f");
        fill.style.width = Math.max(4, (e[1] / max) * 100) + "%";
        track.appendChild(fill);
        sum.appendChild(track);
        sum.appendChild(el("span", "abar-n mono", String(e[1])));
        det.appendChild(sum);
        var ul = el("ul");
        items.forEach(function (x) {
          var li = el("li", null, x.label);
          if (x.affects) li.appendChild(el("span", "aff", x.affects));
          ul.appendChild(li);
        });
        det.appendChild(ul);
        au.appendChild(det);
      });
    } else au.appendChild(el("p", "muted small", "No open questions recorded."));
    drBody.appendChild(au);
    drBody.appendChild(el("p", "dr-foot", "Values as recorded in the evidence record. Quotes are verbatim from the source named; “assumed” marks values that rest on code or an explicit assumption."));

    drawer.hidden = false;
    $("#scrim").hidden = !isSheet();
    document.body.classList.add("drawer-open");
    requestAnimationFrame(function () { drawer.classList.add("open"); });
    drawer.focus({ preventScroll: true });
    if (location.hash !== "#" + id) history.replaceState(null, "", location.pathname + location.search + "#" + id);
    d3.selectAll("#chart path.mark").classed("sel", function (d) { return d.p.id === id; });
    d3.selectAll("#ptable tbody tr").classed("sel", function (q) { return q.id === id; });
  }
  function isSheet() { return window.matchMedia("(max-width: 760px)").matches; }
  function closeDrawer() {
    if (drawer.hidden) return;
    openId = null;
    drawer.classList.remove("open");
    $("#scrim").hidden = true;
    document.body.classList.remove("drawer-open");
    var done = function () { if (!openId) drawer.hidden = true; };
    if (reduceMotion) done(); else setTimeout(done, 220);
    history.replaceState(null, "", location.pathname + location.search);
    d3.selectAll("#chart path.mark").classed("sel", false);
    d3.selectAll("#ptable tbody tr").classed("sel", false);
    var target = lastOpener && document.contains(lastOpener) ? lastOpener : null;
    if (!target && lastOpenerId) {
      target = lastOpenerKind === "row"
        ? Array.prototype.find.call(document.querySelectorAll("#ptable tbody tr"), function (r) { return d3.select(r).datum().id === lastOpenerId; })
        : d3.selectAll("#chart path.mark").filter(function (d) { return d.p.id === lastOpenerId; }).node();
      if (target && lastOpenerKind !== "row") setRoving(target);
    }
    if (target) target.focus({ preventScroll: true });
  }

  /* ---------- init ---------- */
  function init(json) {
    papers = json.papers;
    papers.forEach(function (p) { byId[p.id] = p; });
    SECTIONS = json.meta.sections.slice().sort(function (a, b) { return a.num - b.num; });
    years = d3.range(d3.min(papers, function (p) { return p.year; }), d3.max(papers, function (p) { return p.year; }) + 1);
    allSecs = SECTIONS.map(function (s) { return s.num; });
    allMechs = MECHS.map(function (m) { return m.k; });
    allFams = FAMS.map(function (f) { return f.k; });
    state.y0 = years[0]; state.y1 = years[years.length - 1];
    state.secs = new Set(allSecs); state.mechs = new Set(allMechs); state.fams = new Set(allFams);

    var params = new URLSearchParams(location.search);
    if (params.get("sec")) {
      var ss = params.get("sec").split(",").map(Number).filter(function (n) { return allSecs.indexOf(n) >= 0; });
      if (ss.length) state.secs = new Set(ss);
    }
    if (params.get("q")) state.q = params.get("q");
    var v = params.get("view");
    if (v === "timeline" || v === "tokens") state.view = v;

    buildControls();
    $("#f-y0").value = state.y0; $("#f-y1").value = state.y1;
    if (state.q) $("#f-search").value = state.q;
    setView(state.view, false);

    var hid = decodeURIComponent(location.hash.slice(1));
    if (hid && byId[hid]) {
      if (byId[hid].scope !== "core") { state.bg = true; $("#f-bg").checked = true; render(); }
      openDrawer(hid, null);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    tip = $("#tooltip");
    drawer = $("#drawer");
    drBody = $("#dr-body");
    $("#dr-close").addEventListener("click", closeDrawer);
    $("#scrim").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (!tip.hidden) hideTip();
        if (!drawer.hidden) { e.preventDefault(); closeDrawer(); }
      }
    });
    window.addEventListener("hashchange", function () {
      var id = decodeURIComponent(location.hash.slice(1));
      if (id && byId[id]) openDrawer(id, null);
      else if (!id) closeDrawer();
    });
    window.addEventListener("scroll", hideTip, { passive: true });
    $("#chart-scroll").addEventListener("scroll", hideTip, { passive: true });
    var rt;
    function onResize() {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (papers.length && Math.abs(chartWidth() - chartW) > 4) render();
        $("#scrim").hidden = drawer.hidden || !isSheet();
      }, 120);
    }
    window.addEventListener("resize", onResize);
    if (window.ResizeObserver) new ResizeObserver(onResize).observe($("#chart-scroll"));

    if (!window.d3) {
      $("#count").textContent = "The chart library could not be loaded.";
      return;
    }
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(init).catch(function (err) {
      $("#count").textContent = "Could not load the paper data (" + err.message + ").";
    });
  });
})();
