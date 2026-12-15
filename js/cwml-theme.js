/* CWML web style, js/cwml-theme.js from github.com/CWML/cwml-web-style (branch add-dark-mode @ 48e0c2d). Copied unchanged. */
/*
 * CWML web style: optional dark mode switch.
 *
 * Load it in <head>, not deferred, so the page draws in the right colors:
 *   <script src="js/cwml-theme.js"></script>
 * It sets data-theme="light" or "dark" on <html>, following the reader's
 * system setting until they press a [data-cwml-theme-toggle] button. After
 * that it remembers their choice in this browser (localStorage "cwml-theme",
 * shared by all CWML sites on the same host). It un-hides the buttons it
 * wires up, so they stay hidden if the script doesn't load.
 */
(function () {
  "use strict";
  var KEY = "cwml-theme";
  var root = document.documentElement;
  var system = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function stored() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : null;
    } catch (e) { return null; }
  }
  function preferred() { return stored() || (system && system.matches ? "dark" : "light"); }
  function buttons() { return document.querySelectorAll("[data-cwml-theme-toggle]"); }
  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    Array.prototype.forEach.call(buttons(), function (b) {
      b.setAttribute("aria-label", label);
      b.title = label;
    });
  }

  apply(preferred());
  if (system && system.addEventListener) {
    system.addEventListener("change", function () { if (!stored()) apply(preferred()); });
  }

  function wire() {
    Array.prototype.forEach.call(buttons(), function (b) {
      b.hidden = false;
      b.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try { localStorage.setItem(KEY, next); } catch (e) { /* private browsing: still switches */ }
        apply(next);
      });
    });
    apply(root.getAttribute("data-theme"));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
