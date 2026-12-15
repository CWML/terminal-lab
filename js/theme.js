// Light and dark mode. Loaded in <head> so the page draws in the right
// colors straight away. Follows the reader's system setting until they use
// the switch in the header; after that their choice is remembered.
(function () {
  "use strict";
  var KEY = "terminal-lab-theme";
  var root = document.documentElement;
  var system = window.matchMedia("(prefers-color-scheme: dark)");

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-btn");
    if (btn) btn.setAttribute("aria-pressed", String(theme === "dark"));
  }
  function current() {
    var choice = saved();
    return choice === "light" || choice === "dark" ? choice : system.matches ? "dark" : "light";
  }

  apply(current());
  system.addEventListener("change", function () { if (!saved()) apply(current()); });

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("theme-btn");
    apply(current());
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, next); } catch (e) { /* private mode: still switches */ }
      apply(next);
    });
  });
})();
