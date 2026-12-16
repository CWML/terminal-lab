// Level-up celebration: a little Harvey Cushing robot (head mirror, bow tie,
// white coat) hops and cheers over the mission panel, with confetti, so the
// terminal's "What you learned" stays readable. There's no veil.
//
// It's decoration only. The terminal already announces "Level N
// complete" to screen readers, so the overlay is aria-hidden, never takes
// focus and lets clicks through. Any key or click dismisses it, and it
// leaves on its own after a few seconds, so players can keep typing.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});

  var CHEERS = [
    "Splendid work!",
    "Steady hands!",
    "Textbook!",
    "Clean as a scalpel!",
    "On to the next case!",
    "A fine diagnosis!",
    "Precise work!",
  ];
  var COLORS = ["#00a0ab", "#a2d7db", "#00356b", "#f0b46a", "#286dc0", "#6fd3b2"];

  // Drawn on a 160 x 196 grid. Arms, head and shadow are separate groups so
  // the CSS can move them.
  var ROBOT =
    '<svg class="hc-bot" viewBox="0 0 160 196" aria-hidden="true" focusable="false">' +
      '<defs><radialGradient id="hc-mirror" cx="40%" cy="35%" r="70%">' +
        '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b7c4c7"/>' +
      "</radialGradient></defs>" +
      '<ellipse class="hc-shadow" cx="80" cy="186" rx="34" ry="5"/>' +
      '<g class="hc-body">' +
        // legs and feet
        '<rect x="58" y="148" width="12" height="20" fill="#9aa3a6"/>' +
        '<rect x="90" y="148" width="12" height="20" fill="#9aa3a6"/>' +
        '<rect x="51" y="165" width="24" height="10" rx="5" fill="#2c3a40"/>' +
        '<rect x="85" y="165" width="24" height="10" rx="5" fill="#2c3a40"/>' +
        // arms, raised
        '<g class="hc-arm hc-arm-l">' +
          '<path d="M48 102 L24 66" stroke="#00636a" stroke-width="13" stroke-linecap="round"/>' +
          '<path d="M48 102 L24 66" stroke="#fbfdfd" stroke-width="7" stroke-linecap="round"/>' +
          '<circle cx="22" cy="62" r="7.5" fill="#e4ebec" stroke="#00636a" stroke-width="3"/>' +
        "</g>" +
        '<g class="hc-arm hc-arm-r">' +
          '<path d="M112 102 L136 66" stroke="#00636a" stroke-width="13" stroke-linecap="round"/>' +
          '<path d="M112 102 L136 66" stroke="#fbfdfd" stroke-width="7" stroke-linecap="round"/>' +
          '<circle cx="138" cy="62" r="7.5" fill="#e4ebec" stroke="#00636a" stroke-width="3"/>' +
        "</g>" +
        // white coat, lapels, buttons
        '<path d="M53 92 H107 Q115 92 115.5 100 L118 144 Q118 151 111 151 H49 Q42 151 42 144 L44.5 100 Q45 92 53 92 Z" fill="#fbfdfd" stroke="#00636a" stroke-width="3"/>' +
        '<path d="M68 93 L80 114 L92 93" fill="none" stroke="#9aa3a6" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<circle cx="80" cy="124" r="2.2" fill="#9aa3a6"/><circle cx="80" cy="137" r="2.2" fill="#9aa3a6"/>' +
        // brain badge on the pocket
        '<circle cx="99" cy="126" r="9" fill="#effafb" stroke="#007c85" stroke-width="2"/>' +
        '<path d="M93.5 124.5 q2 -4.5 5.5 -1.5 q3.5 -3 5.5 1.5 M93.5 127.5 q2.8 3 5.5 0 q2.8 3 5.5 0" fill="none" stroke="#007c85" stroke-width="1.6" stroke-linecap="round"/>' +
        // bow tie
        '<path d="M80 97 L67 90.5 L67 103.5 Z M80 97 L93 90.5 L93 103.5 Z" fill="#00356b"/>' +
        '<circle cx="80" cy="97" r="3.4" fill="#286dc0"/>' +
        // neck
        '<rect x="73" y="84" width="14" height="7" fill="#9aa3a6"/>' +
        // head
        '<g class="hc-head">' +
          '<line x1="80" y1="22" x2="80" y2="10" stroke="#5d686d" stroke-width="3"/>' +
          '<circle class="hc-bulb" cx="80" cy="8" r="5"/>' +
          '<rect x="34" y="46" width="7" height="18" rx="2.5" fill="#9aa3a6"/>' +
          '<rect x="119" y="46" width="7" height="18" rx="2.5" fill="#9aa3a6"/>' +
          '<rect x="40" y="22" width="80" height="62" rx="16" fill="#e4ebec" stroke="#00636a" stroke-width="3"/>' +
          // neatly parted dark hair
          '<path d="M41.5 46 C41 30 53 23.5 80 23.5 C107 23.5 119 30 118.5 46 C111 37.5 98 34 86 34.5 L74 41 C64 35 51 37.5 41.5 46 Z" fill="#2c3a40"/>' +
          // face screen with happy eyes and a smile
          '<rect x="50" y="52" width="60" height="26" rx="8" fill="#14181a"/>' +
          '<path d="M59 68 q6 -8 12 0 M89 68 q6 -8 12 0" fill="none" stroke="#7fd0d6" stroke-width="3" stroke-linecap="round"/>' +
          '<path d="M72 72 q8 5 16 0" fill="none" stroke="#7fd0d6" stroke-width="2.5" stroke-linecap="round"/>' +
          // surgeon's head mirror on a headband
          '<path d="M42 47 Q80 37 118 47" fill="none" stroke="#5d686d" stroke-width="3.5"/>' +
          '<circle cx="80" cy="40" r="11" fill="url(#hc-mirror)" stroke="#5d686d" stroke-width="2.5"/>' +
          '<circle cx="80" cy="40" r="2.4" fill="#2c3a40"/>' +
          '<path class="hc-glint" d="M73.5 36 q2 -4 6 -4.6" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>' +
        "</g>" +
      "</g>" +
    "</svg>";

  var current = null;

  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function burst(host, count, delay) {
    for (var i = 0; i < count; i++) {
      var p = make("span", "hc-confetti" + (i % 3 ? "" : " round"));
      var s = p.style;
      s.setProperty("--x", rand(-300, 300).toFixed(0) + "px");
      s.setProperty("--y", rand(-260, -90).toFixed(0) + "px");
      s.setProperty("--fall", rand(160, 320).toFixed(0) + "px");
      s.setProperty("--rot", rand(-540, 540).toFixed(0) + "deg");
      s.setProperty("--dur", rand(1200, 1900).toFixed(0) + "ms");
      s.setProperty("--delay", (delay + rand(0, 140)).toFixed(0) + "ms");
      s.background = COLORS[i % COLORS.length];
      host.appendChild(p);
    }
  }

  function dismiss() {
    var c = current;
    if (!c) return;
    current = null;
    clearTimeout(c.timer);
    document.removeEventListener("keydown", dismiss, true);
    document.removeEventListener("pointerdown", dismiss, true);
    c.el.classList.add("is-leaving");
    setTimeout(function () { c.el.remove(); }, 200);
  }

  // opts: { level, total, title, finished }
  TL.celebrate = function (opts) {
    if (typeof document === "undefined") return;
    if (current) { clearTimeout(current.timer); current.el.remove(); current = null; }

    var el = make("div", "hc-overlay" + (opts.finished ? " is-finale" : ""));
    el.setAttribute("aria-hidden", "true");
    // Stand over the mission panel, where the new task appears, and keep the terminal clear.
    // In one column (phones) there's no room beside the terminal, so cheer small from the top corner.
    var panel = document.querySelector(".mission"), term = document.querySelector(".terminal");
    var r = panel && panel.getBoundingClientRect(), t = term && term.getBoundingClientRect();
    if (r && t && t.left >= r.right) {
      var x = Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130);
      el.style.setProperty("--hc-x", x.toFixed(0) + "px");
    } else {
      el.classList.add("is-corner");
    }

    var stage = make("div", "hc-stage");
    var confetti = make("div", "hc-burst");
    var figure = make("div", "hc-figure");
    figure.innerHTML = ROBOT; // fixed markup, no player text
    var bubble = make("p", "hc-bubble",
      opts.finished ? "Splendid work, colleague!" : CHEERS[Math.floor(Math.random() * CHEERS.length)]);
    figure.appendChild(bubble);

    stage.appendChild(confetti);
    stage.appendChild(figure);
    el.appendChild(stage);
    document.body.appendChild(el);

    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) {
      burst(confetti, opts.finished ? 70 : 42, 120);
      if (opts.finished) burst(confetti, 50, 900);
    }

    current = { el: el, timer: setTimeout(dismiss, opts.finished ? 5200 : 2800) };
    // Added after the Enter that passed the level has been handled, so only the next key or click dismisses.
    setTimeout(function () {
      if (!current || current.el !== el) return;
      document.addEventListener("keydown", dismiss, true);
      document.addEventListener("pointerdown", dismiss, true);
    }, 0);
  };

  document.addEventListener("visibilitychange", function () { if (document.hidden) dismiss(); });
})();
