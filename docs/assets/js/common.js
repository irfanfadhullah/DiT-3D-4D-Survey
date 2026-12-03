/* Shared: theme toggle (remembered in localStorage), mobile menu. */
(function () {
  "use strict";
  var KEY = "dit3d4d-theme";
  var root = document.documentElement;

  function current() { return root.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  function apply(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem(KEY, t); } catch (e) { /* storage blocked */ }
    document.querySelectorAll(".theme-toggle").forEach(function (b) {
      b.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
      b.setAttribute("aria-pressed", t === "light" ? "true" : "false");
    });
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  }

  document.addEventListener("DOMContentLoaded", function () {
    apply(current());
    document.querySelectorAll(".theme-toggle").forEach(function (b) {
      b.addEventListener("click", function () { apply(current() === "dark" ? "light" : "dark"); });
    });
    var menu = document.querySelector(".menu-btn");
    var nav = document.querySelector(".nav");
    if (menu && nav) {
      menu.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        menu.setAttribute("aria-expanded", open ? "true" : "false");
      });
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); }
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) {
          nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); menu.focus();
        }
      });
    }
  });
})();
