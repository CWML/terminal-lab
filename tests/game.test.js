// Run with: node --test tests/
// Plays every level with the commands a player would type, and checks the
// simulated shell against real GNU/Linux behaviour for the commands taught.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

for (const f of ["data", "shell", "levels", "engine"]) require(`../js/${f}.js`);
const TL = globalThis.TL;
const S = "data/" + TL.MAIN_SHEET;

// What a player types to pass each level.
const SOLUTIONS = {
  "hello": ["ls"],
  "find-data": ["cat README_from_Sam.txt", "ls data", "answer sample_sheet_FINAL_v3.csv"],
  "peek": [`head -n 1 ${S} | tr ',' '\\n' | wc -l`],
  "count": [`tail -n +2 ${S} | wc -l`],
  "grep": [`grep -c liver ${S}`],
  "tally": [`cut -d, -f3 ${S} | sort | uniq -c | sort -nr | head -n 1`],
  "save": [`head -n 1 ${S} > results/liver_samples.csv`, `grep liver ${S} >> results/liver_samples.csv`, "check"],
  "dupes": [`cut -d, -f1 ${S} | sort | uniq -d`],
  "redo": [`grep ,NA, ${S} | cut -d, -f1 > results/redo.txt`, "check"],
};

function out(engine, line) {
  return engine.exec(line).chunks.map((c) => c.text).join("\n");
}
// For answer levels, the last command prints the answer; submit it.
function play(engine, key) {
  const lines = SOLUTIONS[key];
  let last = "";
  for (const l of lines) last = out(engine, l);
  const lvl = engine.levels.find((l) => l.key === key);
  if (lvl.how === "answer" && !lines[lines.length - 1].startsWith("answer")) {
    const value = last.trim().split(/\s+/).pop();
    last = out(engine, "answer " + value);
  }
  return last;
}

test("every level has a reference solution", () => {
  for (const l of TL.LEVELS) assert.ok(SOLUTIONS[l.key], `no solution for ${l.key}`);
});

test("a full game can be played start to finish with real commands", () => {
  const g = new TL.Engine(null);
  TL.LEVELS.forEach((lvl, i) => {
    assert.equal(g.state.level, i);
    const result = play(g, lvl.key);
    assert.match(result, /complete/, `level ${lvl.key} didn't pass:\n${result}`);
  });
  assert.equal(g.state.finished, true);
  assert.match(out(g, "cat notes/my_cheatsheet.txt"), /uniq -c/);
});

test("progress survives a save and reload", () => {
  const g = new TL.Engine(null);
  for (const key of ["hello", "find-data", "peek", "count", "grep", "tally", "save"]) play(g, key);
  out(g, "cd results");
  const saved = JSON.parse(JSON.stringify(g.snapshot()));
  assert.ok(JSON.stringify(saved).length < 200000, "save is small enough for localStorage");
  const g2 = new TL.Engine(saved);
  assert.equal(g2.current().key, "dupes");
  assert.equal(g2.shell.cwd, TL.HOME + "/results");
  assert.match(out(g2, "head -n 1 liver_samples.csv"), /^sample_id,/);
  assert.match(out(g2, "wc -l ../" + S), new RegExp("^" + (g.facts.nRows + 1) + " "));
});

test("near misses get specific feedback", () => {
  const g = new TL.Engine(null);
  const f = g.facts;
  const at = (key) => { g.state.level = TL.LEVELS.findIndex((l) => l.key === key); };
  at("find-data");
  assert.match(out(g, "answer sample_sheet_FINAL_v2.csv"), /not the newest/);
  at("peek");
  assert.match(out(g, `answer ${f.nColumns - 1}`), /commas/);
  at("count");
  assert.match(out(g, `answer ${f.nRows + 1}`), /header/);
  assert.match(out(g, "answer lots"), /number/);
  assert.match(out(g, String(f.nRows)), /answer \d+/); // typed the number on its own
  at("tally");
  assert.match(out(g, "answer strain"), /column's name/);
  at("save");
  assert.match(out(g, "answer 3"), /check/);
  assert.match(out(g, "check"), /no `results\/liver_samples.csv` yet/);
  out(g, `head -n 1 ${S} > results/liver_samples.csv`);
  out(g, `grep liver ${S} >> results/liver_samples.csv`);
  out(g, `grep liver ${S} >> results/liver_samples.csv`);
  assert.match(out(g, "check"), /twice/);
  at("redo");
  out(g, `grep ,NA, ${S} > results/redo.txt`);
  assert.match(out(g, "check"), /whole rows/);
});

test("shell matches GNU output formats and errors", () => {
  const g = new TL.Engine(null);
  g.exec("ls"); // pass level 1 so its message doesn't mix into the output below
  const f = g.facts;
  assert.equal(out(g, "pwd"), "/home/student");
  assert.equal(out(g, `wc -l ${S}`), `${f.nRows + 1} ${S}`);
  assert.equal(out(g, `wc -l < ${S}`), String(f.nRows + 1));
  assert.equal(out(g, "ls"), "README_from_Sam.txt  data/  notes/  results/");
  assert.equal(out(g, "ls | wc -l"), "4");
  assert.equal(out(g, "ls nope"), "ls: cannot access 'nope': No such file or directory");
  assert.equal(out(g, "cd nope"), "bash: cd: nope: No such file or directory");
  assert.match(out(g, "foo"), /^bash: foo: command not found/);
  assert.match(out(g, "LS"), /case-sensitive/);
  assert.match(out(g, "cd.."), /space/);
  assert.match(out(g, "lss"), /Did you mean `ls`/);
  assert.match(out(g, "gerp"), /Did you mean `grep`/);
  assert.match(out(g, "hed"), /Did you mean `head`/);
  assert.doesNotMatch(out(g, "xyz"), /Did you mean/);
  assert.match(out(g, `tr ',' '\\n' ${S}`), /extra operand/);
  assert.match(out(g, "cat"), /waiting for input/);
  assert.match(out(g, "awk"), /real command/);
  assert.equal(out(g, "echo hi > data/x.txt"), "bash: data/x.txt: Permission denied");
  assert.equal(out(g, `rm ${S}`), `rm: cannot remove '${S}': Permission denied`);
  const counts = out(g, `cut -d, -f3 ${S} | sort | uniq -c`).split("\n");
  assert.equal(counts.length, 4);
  assert.match(counts[0], /^ {4,6}\d+ BALB\/cJ$/);
  assert.equal(out(g, "echo a,b,c | cut -d , -f 2-"), "b,c");
  assert.equal(out(g, "echo 'b\\na' | sort"), "b\\na"); // single quotes keep the backslash
  assert.equal(out(g, "ls data/*.csv | wc -l"), "4");
  assert.equal(out(g, "echo x | grep -c y; echo after"), "0\nafter");
  assert.equal(out(g, "echo x | grep y && echo shown"), "");
  out(g, "cd data");
  assert.equal(g.shell.prompt(), "student@lab:~/data$");
  assert.equal(g.shell.complete("head sample_sheet_FINAL_v").line, "head sample_sheet_FINAL_v");
  assert.deepEqual(g.shell.complete("head sample_sheet_FINAL_v").options, ["sample_sheet_FINAL_v2.csv", "sample_sheet_FINAL_v3.csv"]);
  assert.equal(g.shell.complete("cd r").line, "cd raw/");
  assert.equal(g.shell.complete("gr").line, "grep ");
});

test("the dataset is the same for every player and has one answer per question", () => {
  const a = TL.buildLab(TL.SEED), b = TL.buildLab(TL.SEED);
  assert.deepEqual(a.facts, b.facts);
  for (let seed = 1; seed <= 20; seed++) {
    const f = TL.buildLab(seed).facts;
    const c = Object.values(f.strainCounts).sort((x, y) => y - x);
    assert.ok(c[0] > c[1]);
    assert.equal(f.missingRinIds.length, 6);
    assert.ok(!f.missingRinIds.includes(f.duplicateId));
  }
});

test("files the game needs can't be deleted, and curly quotes still work", () => {
  const g = new TL.Engine(null);
  g.exec("ls");
  assert.equal(out(g, "rm README_from_Sam.txt"), "rm: cannot remove 'README_from_Sam.txt': Permission denied");
  assert.equal(out(g, "rm -r notes"), "rm: cannot remove 'notes': Permission denied");
  assert.equal(out(g, "rm notes/my_cheatsheet.txt"), "rm: cannot remove 'notes/my_cheatsheet.txt': Permission denied");
  assert.match(out(g, "mv notes/my_cheatsheet.txt results"), /Permission denied/);
  assert.equal(g.fs.get(TL.HOME + "/results/my_cheatsheet.txt"), undefined);
  assert.equal(out(g, "rm notes/lab_notebook.md"), ""); // the player's own notes can still go
  const curly = g.exec(`head -n 1 ${S} | tr ‘,’ ‘\\n’ | wc -l`).chunks;
  assert.equal(curly[0].kind, "tip");
  assert.equal(curly[1].text, String(g.facts.nColumns));
  assert.equal(g.shell.history[g.shell.history.length - 1], `head -n 1 ${S} | tr ',' '\\n' | wc -l`);
  assert.doesNotMatch(out(g, "help"), /`/);
});

test("each level says how to submit exactly once", () => {
  const g = new TL.Engine(null);
  for (const lvl of TL.LEVELS) {
    const text = lvl.task + " " + g.howToSubmit(lvl);
    const n = (text.match(/`(answer|check)\b/g) || []).length;
    assert.ok(lvl.how === "action" ? n === 0 : n === 1, `${lvl.key}: ${n} submit instructions`);
  }
});

test("an old save that deleted the notes folder gets it back", () => {
  const g = new TL.Engine(null);
  const saved = JSON.parse(JSON.stringify(g.snapshot()));
  delete saved.files[TL.HOME + "/notes"];
  delete saved.files[TL.HOME + "/notes/my_cheatsheet.txt"];
  const h = new TL.Engine(saved);
  assert.ok(h.fs.isDir(TL.HOME + "/notes"));
  assert.match(out(h, "cat notes/my_cheatsheet.txt"), /cheat sheet/);
});

test("recaps credit what the level practised, and level 1 explains unknown words", () => {
  const g = new TL.Engine(null);
  assert.match(out(g, "hello"), /Type `task` to see what to do/);
  assert.match(out(g, "answer 3"), /^Nothing to answer on this level\. In the terminal, type `ls`/);
  g.exec("ls");
  const recap = play(g, "find-data");
  const [learned, handy] = recap.split("Also handy:");
  assert.match(learned, /cat FILE/);
  assert.doesNotMatch(learned, /pwd/);
  assert.match(handy, /pwd/);
  assert.match(out(g, "cat notes/my_cheatsheet.txt"), /pwd/); // the cheat sheet keeps both
});
