// Game engine: tracks the current level, adds the game commands
// (task, hint, answer, check, progress) to the shell, and judges answers.
// One engine plays one track; the page saves each track's progress separately.
// No page code here, so it can be tested in Node.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});
  var VERSION = 1;
  var FINALE = "You've finished Terminal Lab!\n\n" +
    "Without opening a spreadsheet program, you found the right file, measured it, filtered it, counted it, " +
    "found a duplicate and a set of missing values, and saved clean results. Every step was a command you could rerun on next month's sheet.\n\n" +
    "Everything you learned is in your cheat sheet: `cat notes/my_cheatsheet.txt`. The same commands work in the Terminal app on a Mac, in Linux, and on research computing clusters.";

  // Track 1 teaches moving around and managing files; Track 2 is the sample-sheet game.
  TL.TRACKS = [
    { id: 1, title: "Find your way around", levels: TL.BASICS_LEVELS, build: function () { return TL.buildBasics(); }, finale: TL.BASICS_FINALE },
    { id: 2, title: "Check the sample sheet", levels: TL.LEVELS, build: function () { return TL.buildLab(TL.SEED); }, finale: FINALE },
  ];
  TL.track = function (id) { return TL.TRACKS.filter(function (t) { return t.id === id; })[0]; };

  // saved: this track's snapshot, or null. trackId defaults to Track 2.
  function Engine(saved, trackId) {
    this.track = TL.track(trackId || 2);
    this.levels = this.track.levels;
    this.load(saved);
  }

  Engine.prototype.load = function (saved) {
    var lab = this.track.build();
    var ok = saved && saved.v === VERSION && saved.files;
    var entries = lab.entries;
    if (ok) {
      // Read-only data always comes from the generator; the player's own files come from the save.
      entries = {};
      Object.keys(lab.entries).forEach(function (k) {
        var x = lab.entries[k];
        if (x.ro || k === "/" || k === "/home" || k === TL.HOME) entries[k] = x;
      });
      Object.keys(saved.files).forEach(function (k) { if (!entries[k]) entries[k] = saved.files[k]; });
      // Files the game needs come back if an older save had deleted them.
      Object.keys(lab.entries).forEach(function (k) { if (lab.entries[k].keep && !entries[k]) entries[k] = lab.entries[k]; });
    }
    this.facts = lab.facts;
    this.fs = new TL.FS(entries);
    this.shell = new TL.Shell(this.fs);
    this.state = ok
      ? { level: Math.min(saved.level, this.levels.length), hints: saved.hints || {}, finished: !!saved.finished }
      : { level: 0, hints: {}, finished: false };
    if (ok) {
      this.shell.cwd = this.fs.isDir(saved.cwd) ? saved.cwd : TL.HOME;
      this.shell.history = saved.history || [];
    }
    this.resumed = !!ok;
    this.install();
  };

  Engine.prototype.reset = function () { this.load(null); };

  Engine.prototype.snapshot = function () {
    var files = {}, e = this.fs.e;
    Object.keys(e).forEach(function (k) { if (!e[k].ro) files[k] = e[k]; });
    return {
      v: VERSION, level: this.state.level, hints: this.state.hints, finished: this.state.finished,
      cwd: this.shell.cwd, history: this.shell.history.slice(-200), files: files,
    };
  };

  Engine.prototype.current = function () { return this.state.finished ? null : this.levels[this.state.level]; };
  Engine.prototype.hintsShown = function (lvl) { return this.state.hints[lvl.key] || 0; };
  Engine.prototype.learned = function () { return this.levels.slice(0, this.state.level); };

  // Skip the reminder when the task text already says how to submit.
  Engine.prototype.howToSubmit = function (lvl) {
    if (/`(answer|check)\b/.test(lvl.task)) return "";
    if (lvl.how === "answer") return "When you know it, type `answer` and your answer.";
    if (lvl.how === "check") return "When your file is ready, type `check`.";
    return "";
  };

  Engine.prototype.taskText = function () {
    var lvl = this.current();
    if (!lvl) return this.track.finale;
    return "Level " + (this.state.level + 1) + " of " + this.levels.length + ": " + lvl.title + "\n\n" +
      lvl.task + (this.howToSubmit(lvl) ? "\n\n" + this.howToSubmit(lvl) : "") + "\nStuck? Type `hint`.";
  };

  Engine.prototype.install = function () {
    var self = this, sh = this.shell;
    sh.extra = {
      task: function () { return { out: self.taskText() }; },
      hint: function () { return self.hint(); },
      answer: function (args) { return self.submit("answer", args.join(" ")); },
      check: function () { return self.submit("check", ""); },
      progress: function () { return { out: self.progressText() }; },
    };
    sh.extraHelp = {
      task: "task        show your current task",
      hint: "hint        get a hint (type it again for the next one)",
      answer: "answer X    submit X as your answer",
      check: "check       check a file you've made",
      progress: "progress    see all the levels",
    };
    sh.onUnknown = function (name) {
      var lvl = self.current();
      if (/^answer\W/i.test(name)) return "Leave a space after answer, like `answer 12`.";
      if (lvl && lvl.how === "answer") return "If that's your answer, type `answer " + name + "`.";
      if (lvl) return "That isn't a command this terminal knows. Type `task` to see what to do, or `help` for the list of commands.";
      return null;
    };
  };

  Engine.prototype.hint = function () {
    var lvl = this.current();
    if (!lvl) return { out: "You've finished every level. There are no more hints!" };
    var shown = this.hintsShown(lvl), more = shown < lvl.hints.length;
    if (more) this.state.hints[lvl.key] = ++shown;
    var out = "Hint " + shown + " of " + lvl.hints.length + ": " + lvl.hints[shown - 1];
    if (!more) out += "\n\nThat's every hint for this level. Still stuck? The hints panel lists them all, and it's fine to copy a command from it.";
    return { out: out };
  };

  Engine.prototype.submit = function (how, value) {
    var lvl = this.current();
    if (!lvl) return { out: "You've already finished every level. Nicely done!" };
    if (lvl.how !== how) {
      var msg = lvl.how === "check"
        ? "This level checks a file you make, not a typed answer. When the file is ready, type `check`."
        : lvl.how === "answer"
          ? "This level wants a typed answer. Type `answer` followed by your answer."
          : "Nothing to " + how + " on this level. " + lvl.task;
      return { out: msg, code: 1, kind: "warn" };
    }
    if (how === "answer" && !value.trim()) return { out: "Type your answer after the word answer, like `answer 42`.", code: 1, kind: "warn" };
    var res = lvl.judge(this.facts, this.fs, value);
    if (!res.ok) return { out: res.msg, code: 1, kind: "warn" };
    return { out: this.pass(lvl), kind: "success" };
  };

  Engine.prototype.pass = function (lvl) {
    var n = this.state.level + 1, width = 0, extra = lvl.alsoHandy || [];
    lvl.learned.concat(extra).forEach(function (l) { width = Math.max(width, l[0].length); });
    function rows(list) { return list.map(function (l) { return "  " + l[0].padEnd(width + 3) + l[1]; }).join("\n"); }
    var learned = rows(lvl.learned), handy = extra.length ? "\n\nAlso handy:\n" + rows(extra) : "";
    this.addToCheatsheet(lvl, rows(lvl.learned.concat(extra)));
    this.state.level++;
    var out = "✔ Level " + n + " complete: " + lvl.title + "\n\nWhat you learned:\n" + learned + handy;
    if (lvl.note) out += "\n\nGood to know: " + lvl.note;
    if (this.state.level >= this.levels.length) {
      this.state.finished = true;
      return out + "\n\n" + this.track.finale;
    }
    var next = this.levels[this.state.level];
    return out + "\n\nNext up, level " + (n + 1) + ": " + next.title + (/[.?!]$/.test(next.title) ? "" : ".") + " Your new task is in the panel, or type `task`.";
  };

  Engine.prototype.addToCheatsheet = function (lvl, learned) {
    var p = TL.HOME + "/notes/my_cheatsheet.txt", x = this.fs.get(p);
    if (!this.fs.isDir(TL.HOME + "/notes") || (x && x.dir)) return;
    this.fs.e[p] = { text: (x ? x.text : "") + "\n" + lvl.title + "\n" + learned + "\n", keep: true };
  };

  Engine.prototype.progressText = function () {
    var self = this;
    return this.levels.map(function (l, i) {
      var mark = i < self.state.level ? "✔" : i === self.state.level ? "▶" : "·";
      return mark + " " + String(i + 1).padStart(2) + ". " + l.title;
    }).join("\n");
  };

  // Run a line the player typed. Returns { chunks, clear }.
  Engine.prototype.exec = function (line) {
    var lvl = this.current();
    var res = this.shell.run(line);
    if (lvl && lvl.how === "action" && lvl.action(this.shell.lastRun, this.shell)) {
      res.chunks.push({ text: this.pass(lvl), kind: "success" });
    }
    return res;
  };

  // The page keeps every track's progress in one saved object:
  // { v: 2, track: last track played, tracks: { "1": snapshot, "2": snapshot } }.
  // Saves from before Track 1 were a single Track 2 snapshot.
  TL.upgradeSave = function (saved) {
    if (saved && saved.v === 2 && saved.tracks) return saved;
    var store = { v: 2, track: null, tracks: {} };
    if (saved && saved.v === VERSION && saved.files) {
      // Track 2 used to start with "Hello, terminal", which moved to Track 1.
      saved.level = Math.max(0, (saved.level || 0) - 1);
      store.tracks["2"] = saved;
      store.track = 2;
    }
    return store;
  };

  TL.Engine = Engine;
  TL.FINALE = FINALE;
})();
