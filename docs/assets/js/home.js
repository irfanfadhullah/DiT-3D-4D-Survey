/* Project page: figure lightbox, contents previews, BibTeX copy, math rendering. */
(function () {
  "use strict";

  function renderMath(el) {
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(el, {
          delimiters: [{ left: "\\(", right: "\\)", display: false }],
          throwOnError: false
        });
      } catch (e) { /* leave TeX source visible */ }
    }
  }

  /* ---------- lightbox ---------- */
  var figs = [];
  var lb, lbImg, lbCap, lbTitle, lbClose, lbPrev, lbNext, lastFocus, cur = 0;

  function openLb(i, opener) {
    cur = (i + figs.length) % figs.length;
    var f = figs[cur];
    lbImg.src = f.src;
    lbImg.alt = f.alt;
    lbTitle.textContent = f.label + "  ·  " + (cur + 1) + " / " + figs.length;
    lbCap.innerHTML = "";
    var lab = document.createElement("span");
    lab.className = "figlabel";
    lab.textContent = f.label;
    lbCap.appendChild(lab);
    var body = document.createElement("div");
    body.innerHTML = f.cap;
    lbCap.appendChild(body);
    lbCap.scrollTop = 0;
    renderMath(lbCap);
    if (!lb.classList.contains("open")) {
      lastFocus = opener || document.activeElement;
      lb.classList.add("open");
      lb.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      lbClose.focus();
    }
  }
  function closeLb() {
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function initLightbox() {
    lb = document.getElementById("lightbox");
    if (!lb) return;
    lbImg = lb.querySelector(".lb-img img");
    lbCap = lb.querySelector(".lb-cap");
    lbTitle = lb.querySelector(".lb-title");
    lbClose = lb.querySelector(".lb-close");
    lbPrev = lb.querySelector(".lb-prev");
    lbNext = lb.querySelector(".lb-next");
    document.querySelectorAll("template.figdata").forEach(function (t) {
      figs.push({ src: t.dataset.src, alt: t.dataset.alt, label: t.dataset.label, cap: t.innerHTML });
    });
    document.querySelectorAll("[data-open-fig]").forEach(function (b) {
      b.addEventListener("click", function () { openLb(parseInt(b.dataset.openFig, 10), b); });
    });
    lbClose.addEventListener("click", closeLb);
    lbPrev.addEventListener("click", function () { openLb(cur - 1); });
    lbNext.addEventListener("click", function () { openLb(cur + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-body")) closeLb(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") { e.preventDefault(); closeLb(); }
      else if (e.key === "ArrowRight") openLb(cur + 1);
      else if (e.key === "ArrowLeft") openLb(cur - 1);
      else if (e.key === "Tab") {
        var f = Array.prototype.slice.call(lb.querySelectorAll("button, a[href], [tabindex='0']"));
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- contents previews ---------- */
  function initPreviews() {
    var tip = document.getElementById("toc-preview");
    if (!tip) return;
    var img = tip.querySelector("img"), cap = tip.querySelector(".pcap");
    var canHover = window.matchMedia("(hover: hover)").matches;
    function show(el) {
      img.src = el.dataset.prevSrc;
      img.alt = "";
      cap.textContent = el.dataset.prevCap;
      var r = el.getBoundingClientRect();
      var w = 300, h = 250;
      var x = Math.min(window.innerWidth - w - 12, r.right - w);
      x = Math.max(12, x);
      var y = r.bottom + 6;
      if (y + h > window.innerHeight) y = Math.max(12, r.top - h - 6);
      tip.style.left = x + "px";
      tip.style.top = y + "px";
      tip.classList.add("show");
    }
    function hide() { tip.classList.remove("show"); }
    document.querySelectorAll("[data-prev-src]").forEach(function (el) {
      if (canHover) {
        el.addEventListener("mouseenter", function () { show(el); });
        el.addEventListener("mouseleave", hide);
      }
      var focusable = el.querySelector("summary") || el;
      focusable.addEventListener("focus", function () { show(el); });
      focusable.addEventListener("blur", hide);
    });
    window.addEventListener("scroll", hide, { passive: true });
  }

  /* ---------- BibTeX copy ---------- */
  function initCopy() {
    var btn = document.getElementById("bib-copy");
    if (!btn) return;
    var label = btn.querySelector("span");
    btn.addEventListener("click", function () {
      var text = document.getElementById("bib-text").textContent;
      function done(ok) {
        label.textContent = ok ? "Copied" : "Press Ctrl+C";
        setTimeout(function () { label.textContent = "Copy"; }, 1800);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        done(ok);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initLightbox();
    initPreviews();
    initCopy();
  });
  window.addEventListener("load", function () {
    document.querySelectorAll(".needs-math").forEach(renderMath);
  });
})();
