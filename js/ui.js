// The page: connects the terminal box and the mission panel to the engine,
// and saves progress in this browser's localStorage.
(function () {
  "use strict";
  var TL = globalThis.TL;
  var KEY = "terminal-lab-v1";
  var $ = function (id) { return document.getElementById(id); };
  var log = $("log"), input = $("cmd"), scroller = $("term-scroll");
  // One column (phones, narrow windows): the task sits above the terminal.
  var narrow = window.matchMedia("(max-width: 921.98px)");

  function loadSave() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(engine.snapshot())); } catch (e) { /* private mode: play without saving */ } }

  var engine = new TL.Engine(loadSave());

  // Text with `backticks` becomes text with <code> spans. Built from text nodes, never innerHTML.
  function rich(el, text) {
    text.split("`").forEach(function (part, i) {
      if (!part) return;
      if (i % 2) { var c = document.createElement("code"); c.textContent = part; el.appendChild(c); }
      else el.appendChild(document.createTextNode(part));
    });
    return el;
  }
  function paragraphs(el, text) {
    el.textContent = "";
    text.split("\n\n").forEach(function (p) { el.appendChild(rich(document.createElement("p"), p)); });
  }
  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // Plain output, with a line-break chance after each comma so CSV rows wrap between columns.
  function plain(el, text) {
    var parts = text.split(",");
    parts.forEach(function (part, i) {
      var last = i === parts.length - 1;
      el.appendChild(document.createTextNode(last ? part : part + ","));
      if (!last) el.appendChild(document.createElement("wbr"));
    });
  }
  function print(text, kind) {
    var line = make("div", "line " + kind);
    if (kind === "out" || kind === "err") plain(line, text); else rich(line, text);
    log.appendChild(line);
  }
  function echo(cmd) {
    var line = make("div", "line cmd");
    line.appendChild(make("span", "prompt", engine.shell.prompt() + " "));
    line.appendChild(document.createTextNode(cmd));
    log.appendChild(line);
  }
  function scrollDown() { scroller.scrollTop = scroller.scrollHeight; }

  // Put the cursor in the terminal. In one column that would scroll past the
  // task (and open a phone's keyboard), so start at the level title instead.
  function focusStart() {
    if (narrow.matches) { window.scrollTo(0, 0); $("level-title").focus({ preventScroll: true }); }
    else input.focus();
  }

  function render() {
    var lvl = engine.current(), n = engine.state.level, total = engine.levels.length;
    $("prompt").textContent = engine.shell.prompt();
    if (!lvl) {
      $("level-count").textContent = "All " + total + " levels done";
      $("level-title").textContent = "You did it!";
      paragraphs($("story"), TL.FINALE);
      $("task-box").hidden = true;
      $("hint-area").hidden = true;
    } else {
      $("level-count").textContent = "Level " + (n + 1) + " of " + total;
      $("level-title").textContent = lvl.title;
      paragraphs($("story"), lvl.story);
      $("task-box").hidden = false;
      $("hint-area").hidden = false;
      paragraphs($("task"), lvl.task);
      $("how").textContent = "";
      rich($("how"), engine.howToSubmit(lvl));
      var shown = engine.hintsShown(lvl), hints = $("hints"), btn = $("hint-btn");
      hints.textContent = "";
      lvl.hints.slice(0, shown).forEach(function (h) { hints.appendChild(rich(make("li"), h)); });
      btn.disabled = shown >= lvl.hints.length;
      btn.textContent = shown >= lvl.hints.length ? "No more hints" : shown ? "Show the next hint" : "Show a hint";
    }
    var prog = $("progress");
    prog.textContent = "";
    engine.levels.forEach(function (l, i) {
      var li = make("li", i < n ? "done" : i === n ? "current" : "", l.title);
      if (i < n) li.appendChild(make("span", "sr-only", " (done)"));
      if (i === n && lvl) { li.setAttribute("aria-current", "step"); }
      prog.appendChild(li);
    });
    var cheat = $("cheat");
    cheat.textContent = "";
    engine.learned().forEach(function (l) {
      l.learned.concat(l.alsoHandy || []).forEach(function (pair) {
        cheat.appendChild(make("dt")).appendChild(make("code", "", pair[0]));
        cheat.appendChild(make("dd", "", pair[1]));
      });
    });
    $("cheat-empty").hidden = cheat.children.length > 0;

    var links = $("next-links"), steps = (TL.CONFIG && TL.CONFIG.nextSteps) || [];
    links.textContent = "";
    steps.forEach(function (step) {
      var a = make("a", "", step.text);
      a.href = step.url;
      links.appendChild(make("li")).appendChild(a);
    });
    links.hidden = !!lvl || !steps.length;
    $("jump-btn").hidden = !lvl;
  }

  function run(line) {
    echo(line);
    var before = engine.state.level;
    var res = engine.exec(line);
    if (res.clear) log.textContent = "";
    res.chunks.forEach(function (c) { print(c.text, c.kind); });
    render();
    save();
    scrollDown();
    if (engine.state.level > before) newLevel(before);
  }

  // Mark the change of level: highlight the new task and read it to screen readers.
  function newLevel(before) {
    var lvl = engine.current(), box = $("task-box");
    if (lvl) {
      box.classList.remove("is-new");
      void box.offsetWidth; // restart the highlight if two levels pass in a row
      box.classList.add("is-new");
      $("announce").textContent = "Level " + (engine.state.level + 1) + ": " + lvl.title + ". Your task: " + lvl.task.replace(/`/g, "");
    }
    if (TL.celebrate) {
      TL.celebrate({ level: before + 1, total: engine.levels.length, title: engine.levels[before].title, finished: engine.state.finished });
    }
  }

  function welcome() {
    log.textContent = "";
    if (engine.resumed && engine.current()) {
      print("Welcome back! Your progress was saved. You're on level " + (engine.state.level + 1) + ": " + engine.current().title + ".", "game");
    } else if (engine.resumed) {
      print("Welcome back! You've finished every level. Press Start over to play again.", "game");
    } else {
      print("Welcome to Terminal Lab. Your task is " + (narrow.matches ? "above the terminal" : "in the panel on the left") +
        ". Type commands on the line below and press Enter. Type `help` any time for a list of commands.", "game");
    }
    render();
  }

  // ------------------------------------------------------------ keyboard
  var histPos = null, draft = "", escaped = false;
  $("cmd-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var line = input.value;
    input.value = "";
    histPos = null;
    run(line);
  });
  input.addEventListener("keydown", function (e) {
    var hist = engine.shell.history;
    if (e.key === "Escape") { escaped = true; return; }
    if (e.key === "Tab") {
      // Shift+Tab, Esc then Tab, or Tab on an empty line lets keyboard users leave the terminal.
      if (escaped || e.shiftKey || !input.value.trim()) { escaped = false; return; }
      e.preventDefault();
      var res = engine.shell.complete(input.value);
      if (res.options.length) { echo(input.value); print(res.options.join("  "), "out"); scrollDown(); }
      input.value = res.line;
      return;
    }
    escaped = false;
    if (e.key === "ArrowUp" && hist.length) {
      e.preventDefault();
      if (histPos === null) { draft = input.value; histPos = hist.length; }
      histPos = Math.max(0, histPos - 1);
      input.value = hist[histPos];
    } else if (e.key === "ArrowDown" && histPos !== null) {
      e.preventDefault();
      histPos++;
      if (histPos >= hist.length) { histPos = null; input.value = draft; } else input.value = hist[histPos];
    } else if (e.ctrlKey && e.key === "c" && !window.getSelection().toString()) {
      e.preventDefault();
      echo(input.value + "^C");
      input.value = "";
      scrollDown();
    } else if (e.ctrlKey && e.key === "l") {
      e.preventDefault();
      log.textContent = "";
    }
  });
  // Clicking anywhere in the terminal puts the cursor on the command line (unless selecting text).
  scroller.addEventListener("click", function () {
    if (!window.getSelection().toString()) input.focus();
  });

  // ------------------------------------------------------------- buttons
  // The hint also shows under the button, so in one column stay there rather than jumping to the terminal.
  $("hint-btn").addEventListener("click", function () {
    run("hint");
    if (!narrow.matches || $("hint-btn").disabled) input.focus({ preventScroll: narrow.matches });
  });

  var resetArmed = null;
  $("reset-btn").addEventListener("click", function () {
    var btn = $("reset-btn");
    if (!resetArmed) {
      btn.textContent = "Click again to erase your progress";
      btn.classList.add("danger");
      resetArmed = setTimeout(function () {
        resetArmed = null; btn.textContent = "Start over"; btn.classList.remove("danger");
      }, 5000);
      return;
    }
    clearTimeout(resetArmed);
    resetArmed = null;
    btn.textContent = "Start over";
    btn.classList.remove("danger");
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    engine.reset();
    welcome();
    focusStart();
  });

  $("jump-btn").addEventListener("click", function () {
    $("term-scroll").scrollIntoView({ behavior: "smooth", block: "start" });
    input.focus({ preventScroll: true });
  });

  var feedback = TL.CONFIG && TL.CONFIG.feedbackUrl;
  if (feedback) { $("feedback-link").href = feedback; $("feedback-item").hidden = false; }
  $("year").textContent = new Date().getFullYear();

  // First visit: show the welcome screen instead of the game.
  welcome();
  if (!engine.resumed) {
    $("game").hidden = true;
    $("welcome").hidden = false;
    $("start-btn").focus();
    $("start-btn").addEventListener("click", function () {
      $("welcome").hidden = true;
      $("game").hidden = false;
      focusStart();
    });
  } else {
    focusStart();
  }
})();
