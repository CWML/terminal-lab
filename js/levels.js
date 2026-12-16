// The levels. Each one teaches a few commands using the sample sheet.
//
// To add a level, add an object to LEVELS:
//   how: "action" passes when the player runs a command that action() accepts,
//        "answer" passes with `answer VALUE`, judged by judge(facts, fs, value),
//        "check"  passes with `check`, which looks at a file the player made.
//   judge returns { ok: true } or { ok: false, msg: "feedback" }.
//   learned lists what the level's task practises; alsoHandy (optional) lists
//   related commands the hints mention, shown separately so the recap only
//   credits what the player used. Both go into the cheat sheet.
// Text can use `backticks` for commands; blank lines start a new paragraph.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});
  var S = "data/" + TL.MAIN_SHEET;
  var NOT_QUITE = "Not quite. Type `hint` (or press the Hint button) for a nudge.";
  var NOT_A_NUMBER = "This one wants a number, like `answer 42`.";

  function norm(s) { return String(s).trim().replace(/^["']|["']$/g, "").trim().toLowerCase(); }
  function asInt(s) { var t = norm(s).replace(/,/g, ""); return /^-?\d+$/.test(t) ? parseInt(t, 10) : null; }
  function readFile(fs, rel) { var x = fs.get(TL.HOME + "/" + rel); return x && !x.dir ? x.text : null; }
  function nonEmptyLines(text) {
    return text.split("\n").map(function (l) { return l.replace(/\r$/, ""); }).filter(function (l) { return l.trim(); });
  }
  function findElsewhere(fs, name) {
    return Object.keys(fs.e).filter(function (k) { return k.slice(k.lastIndexOf("/") + 1) === name; })
      .map(function (k) { return "~" + k.slice(TL.HOME.length); });
  }
  function missingFile(fs, rel) {
    var name = rel.slice(rel.lastIndexOf("/") + 1), other = findElsewhere(fs, name);
    if (other.length) return { ok: false, msg: "I found `" + other[0] + "`, but it needs to be `~/" + rel + "`. Use `mv` to move it, or make it again from your home folder (type `cd` first)." };
    return { ok: false, msg: "There's no `" + rel + "` yet. Make it first, then type `check`." };
  }

  var LEVELS = [
    {
      key: "hello",
      title: "Hello, terminal",
      how: "action",
      story: "A terminal is a way to use a computer by typing instead of clicking. You type a command, press Enter, and the computer prints its reply underneath. Researchers use it to handle data files too big or too numerous for a spreadsheet program, and to run work on computing clusters.\n\n" +
        "The line ending in `$` is the prompt. It shows who you are (`student`), which computer you're on (`lab`) and which folder you're in. `~` is short for your home folder.",
      task: "In the terminal, type `ls` (short for \"list\") and press Enter. It lists the files and folders in the folder you're in.",
      hints: [
        "Click or tap inside the terminal window (the dark box) so the cursor is on its last line, type the two letters `ls` and press the Enter key.",
        "That's a lowercase L followed by a lowercase S. Commands care about upper and lower case.",
      ],
      learned: [["ls", "list the files in this folder"]],
      note: "Names ending in `/` are folders. The rest are files.",
      action: function (ran) { return ran.some(function (r) { return r.name === "ls" && r.code === 0; }); },
    },
    {
      key: "find-data",
      title: "Find the data",
      how: "answer",
      story: "You've just joined a lab studying kidney damage caused by the cancer drug cisplatin, in mice. Sam, the postdoc who ran the study, has left for a new job, and the data is now yours. Sam left you a note.",
      task: "Read Sam's note, then look inside the `data` folder. Which file is the newest sample sheet? Answer with its name, like `answer some_file.csv`.",
      hints: [
        "`cat README_from_Sam.txt` prints Sam's note. Tip: type `cat RE` and press the Tab key, and the terminal finishes the name for you.",
        "`ls data` lists what's inside the data folder without moving there. Or move in with `cd data`, look with `ls`, and come back with `cd ..` (two dots mean \"the folder above\").",
        "Sam says to use the newest version. Look for the sheet with the highest version number at the end of its name, then type `answer` and that name.",
      ],
      learned: [
        ["cat FILE", "print a whole file"],
        ["ls FOLDER", "list what's in another folder"],
        ["Tab key", "finish typing a file name for you"],
      ],
      alsoHandy: [
        ["cd FOLDER", "move into a folder"],
        ["cd ..", "move up one folder"],
        ["cd", "go back to your home folder (~)"],
        ["pwd", "print which folder you're in"],
      ],
      judge: function (f, fs, a) {
        var x = norm(a).replace(/^~\//, "").replace(/^data\//, "");
        if (x === f.sheet.toLowerCase()) return { ok: true };
        if (x + ".csv" === f.sheet.toLowerCase()) return { ok: false, msg: "Almost. Include the `.csv` ending: the full file name." };
        if (f.olderSheets.some(function (s) { return s.toLowerCase() === x; })) return { ok: false, msg: "That's one of the sample sheets, but not the newest version. Compare the endings of the names." };
        if (!x) return { ok: false, msg: "Type `answer` followed by the file name." };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "peek",
      title: "Peek at the sheet",
      how: "answer",
      story: "The sample sheet has hundreds of rows. `cat` would print them all at once, far too fast to read. With a new data file, researchers usually look at just the top first.\n\n" +
        "This sheet is a CSV file (comma-separated values): a spreadsheet saved as plain text. Each line is a row, and commas separate the columns.",
      task: "How many columns does the sample sheet have? Type `answer` and the number.",
      hints: [
        "`head " + S + "` shows the first 10 lines. (Type `head data/sa`, then press Tab to fill in the rest.) The first line is the header: the column names, separated by commas.",
        "`head -n 1 " + S + "` shows just the header. The `-n 1` part is an option: it tells head to show 1 line. You could count the names by hand...",
        "...or let the computer count. `tr ',' '\\n'` turns each comma into a new line, and `wc -l` counts lines. Connect commands with a pipe `|`, which sends one command's output into the next: `head -n 1 " + S + " | tr ',' '\\n' | wc -l`",
      ],
      learned: [
        ["head FILE", "print the first 10 lines"],
        ["head -n 1 FILE", "print just the first line"],
        ["A | B", "pipe: send A's output into B"],
        ["tr ',' '\\n'", "turn commas into new lines"],
      ],
      alsoHandy: [
        ["tail FILE", "print the last 10 lines"],
        ["Up arrow", "bring back your last command to edit"],
      ],
      note: "Press the Up arrow key to bring back a command you typed before, then edit it. It saves a lot of typing.",
      judge: function (f, fs, a) {
        var n = asInt(a);
        if (n === null) return { ok: false, msg: NOT_A_NUMBER };
        if (n === f.nColumns) return { ok: true };
        if (n === f.nColumns - 1) return { ok: false, msg: "So close. That's the number of commas, and there's always one more column than commas." };
        if (n === 1) return { ok: false, msg: "That's how many lines the header is. Count the column names inside it." };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "count",
      title: "Count the rows",
      how: "answer",
      story: "The sequencing core wants to know how many samples are coming. Before anything else, find out how big the sheet is.",
      task: "How many rows of samples are in the sheet, not counting the header line? Type `answer` and the number.",
      hints: [
        "`wc -l FILE` counts the lines in a file. (wc stands for \"word count\", and `-l` asks for lines.)",
        "The header is one of those lines, but it isn't a sample.",
        "Take 1 away from what `wc -l " + S + "` says. Or skip the header first: `tail -n +2 " + S + " | wc -l` prints everything from line 2 on, then counts it.",
      ],
      learned: [
        ["wc -l FILE", "count the lines in a file"],
        ["tail -n +2 FILE", "print everything except the first line"],
      ],
      judge: function (f, fs, a) {
        var n = asInt(a);
        if (n === null) return { ok: false, msg: NOT_A_NUMBER };
        if (n === f.nRows) return { ok: true };
        if (n === f.nRows + 1) return { ok: false, msg: "Close! That count includes the header line, which isn't a sample." };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "grep",
      title: "Find the liver samples",
      how: "answer",
      story: "The pathologist is planning a follow-up and wants to know how many liver samples there are. Each row has a `tissue` column.",
      task: "How many rows in the sheet are liver samples? Type `answer` and the number.",
      hints: [
        "`grep WORD FILE` prints only the lines that contain WORD. Try `grep liver " + S + "`.",
        "Too many lines to count by hand? You've already met a command that counts lines. Pipe grep's output into it with `|`.",
        "`grep liver " + S + " | wc -l` works. So does `grep -c liver " + S + "`: the `-c` option makes grep count matches itself.",
      ],
      learned: [
        ["grep WORD FILE", "print lines that contain WORD"],
        ["grep -c WORD FILE", "count lines that contain WORD"],
      ],
      alsoHandy: [
        ["grep -v WORD FILE", "print lines that DON'T contain WORD"],
        ["grep -i WORD FILE", "ignore upper and lower case"],
      ],
      note: "grep matches text anywhere on the line. Here only the tissue column ever says \"liver\", but in other files check that your word can't turn up in another column too.",
      judge: function (f, fs, a) {
        var n = asInt(a);
        if (n === null) return { ok: false, msg: NOT_A_NUMBER };
        if (n === f.nLiver) return { ok: true };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "tally",
      title: "Which strain?",
      how: "answer",
      story: "The study used three strains of mice. Your PI asks which strain makes up most of the samples, since some strains are more sensitive to cisplatin than others.",
      task: "Which strain appears in the most rows? Type `answer` and the strain's name, exactly as it's written in the sheet.",
      hints: [
        "`cut -d, -f3 " + S + "` prints only column 3, the strain. `-d,` says the columns are separated by commas, and `-f3` picks field (column) 3.",
        "`sort` puts identical lines next to each other. Then `uniq -c` squashes each run of identical lines into one and counts how many there were. Connect all three with pipes.",
        "`cut -d, -f3 " + S + " | sort | uniq -c` gives a count for each strain. Add `| sort -nr` on the end to put the biggest number first.",
      ],
      learned: [
        ["cut -d, -f3 FILE", "print column 3 of a comma-separated file"],
        ["sort", "sort lines alphabetically"],
        ["sort -nr", "sort as numbers, biggest first"],
        ["uniq -c", "count runs of identical lines (use after sort)"],
      ],
      note: "`cut -d,` splits on every comma. If a real spreadsheet has commas inside a value (like \"Smith, J\"), the columns will shift. Check a few lines with head before you trust it.",
      judge: function (f, fs, a) {
        var x = norm(a);
        if (x === f.topStrain.toLowerCase()) return { ok: true };
        if (x === "strain") return { ok: false, msg: "That's the column's name, from the header line. Look at the values below it." };
        if (f.strains.some(function (s) { return s.toLowerCase() === x; })) return { ok: false, msg: "That strain is in the sheet, but it isn't the most common one. Count each strain with `uniq -c`." };
        if (/^\d+$/.test(x)) return { ok: false, msg: "That's a count. Answer with the strain's name instead." };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "save",
      title: "Save the liver samples",
      how: "check",
      story: "The pathologist would like a spreadsheet of just the liver samples, with the column names on top so it opens nicely in Excel.\n\n" +
        "So far every command has printed to the screen. Now you'll save output to a file in your `results` folder.",
      task: "Make the file `results/liver_samples.csv`: the header line first, then every liver row. When it's ready, type `check`.",
      hints: [
        "`>` sends a command's output into a file instead of to the screen, and replaces whatever was in that file. `>>` adds to the end of a file instead.",
        "Type `cd` to go to your home folder, then save the header: `head -n 1 " + S + " > results/liver_samples.csv`",
        "Now add the liver rows: `grep liver " + S + " >> results/liver_samples.csv`. Look at the result with `head results/liver_samples.csv`, then type `check`.",
      ],
      learned: [
        ["COMMAND > FILE", "save output to a file (replaces the file)"],
        ["COMMAND >> FILE", "add output to the end of a file"],
      ],
      note: "Mixing up `>` and `>>` is the classic way to wipe out a file by accident: `>` empties the file before the command even runs. The raw data folder here is read-only, which is a good habit for real projects too.",
      judge: function (f, fs) {
        var text = readFile(fs, "results/liver_samples.csv");
        if (text === null) return missingFile(fs, "results/liver_samples.csv");
        var lines = nonEmptyLines(text);
        if (!lines.length) return { ok: false, msg: "The file is empty. Run `head -n 1 ... > results/liver_samples.csv` to put the header in it." };
        var body = lines.slice(1);
        if (lines[0] !== f.header) {
          if (lines.indexOf(f.header) > 0) return { ok: false, msg: "The header is in there, but not on the first line. Write it first with `>`, then add the rows with `>>`." };
          return { ok: false, msg: "The first line should be the header (the column names). Start over with `head -n 1 " + S + " > results/liver_samples.csv`." };
        }
        if (body.indexOf(f.header) >= 0) return { ok: false, msg: "The header appears more than once. Start over: `>` for the header, then `>>` for the rows." };
        if (!body.length) return { ok: false, msg: "Good start: the header is in. Now add the liver rows with `>>`. (A single `>` would replace the header.)" };
        if (body.join("\n") === f.liverLines.join("\n")) return { ok: true };
        var expected = {};
        f.liverLines.forEach(function (l) { expected[l] = true; });
        var other = body.filter(function (l) { return !expected[l]; }).length;
        if (other) return { ok: false, msg: "The file has " + other + " row(s) that aren't liver samples. Use grep to pick just the liver rows." };
        if (body.length === 2 * f.liverLines.length) return { ok: false, msg: "Every liver row is in there twice. Did the `>>` command run twice? Start over with `>` for the header." };
        return { ok: false, msg: "The file has " + body.length + " liver rows, but the sheet has more than that. Start over with `>` for the header, then `>>` for the rows." };
      },
    },
    {
      key: "dupes",
      title: "Entered twice",
      how: "answer",
      story: "Sam's note warned that one row was pasted in twice. If the sheet goes to the sequencing core like that, the sample will be sequenced (and billed) twice.",
      task: "Find the sample_id that appears in two rows. Type `answer` and the ID.",
      hints: [
        "The sample ID is column 1, so start with `cut -d, -f1 " + S + "`.",
        "After `sort`, the two copies of the ID sit next to each other. `uniq -d` prints only lines that are repeated.",
        "`cut -d, -f1 " + S + " | sort | uniq -d`. Afterwards, see both copies with `grep` and the ID.",
      ],
      learned: [
        ["uniq -d", "print only repeated lines (use after sort)"],
      ],
      alsoHandy: [
        ["grep ID FILE", "find every row for one sample"],
      ],
      note: "`uniq` only notices repeats that sit right next to each other, which is why it nearly always comes after `sort`.",
      judge: function (f, fs, a) {
        var x = norm(a).toUpperCase();
        if (x === f.duplicateId) return { ok: true };
        if (f.sampleIds.indexOf(x) >= 0) return { ok: false, msg: "That sample is only in the sheet once. Look for the ID that's repeated." };
        return { ok: false, msg: NOT_QUITE };
      },
    },
    {
      key: "redo",
      title: "The redo list",
      how: "check",
      story: "Last job. A few samples have `NA` (not available) in the `rin` column: their RNA quality was never measured. The core needs a plain list of their sample IDs, one per line, so the samples can be rechecked.",
      task: "Make `results/redo.txt` containing the sample_id of every row whose rin is NA, one per line. Then type `check`.",
      hints: [
        "`grep NA " + S + "` finds the rows. A missing value sits between two commas, so `grep ,NA, " + S + "` is more precise.",
        "Pipe those rows into `cut -d, -f1` to keep just the IDs, then save with `>`.",
        "`grep ,NA, " + S + " | cut -d, -f1 > results/redo.txt`, then `cat results/redo.txt` to look at it.",
      ],
      learned: [
        ["A | B > FILE", "run a pipeline and save the result"],
      ],
      note: "Searching for `,NA,` instead of `NA` is a good habit: a bare pattern can match inside other values.",
      judge: function (f, fs) {
        var text = readFile(fs, "results/redo.txt");
        if (text === null) return missingFile(fs, "results/redo.txt");
        var lines = nonEmptyLines(text).map(function (l) { return l.trim(); });
        if (!lines.length) return { ok: false, msg: "The file is empty. Check that your grep finds the rows before you add `> results/redo.txt`." };
        if (lines.some(function (l) { return l.indexOf(",") >= 0; })) return { ok: false, msg: "The file has whole rows in it. Keep only the first column with `| cut -d, -f1` before saving." };
        if (lines.indexOf("sample_id") >= 0) return { ok: false, msg: "The header word `sample_id` got in. Only the IDs should be in the list." };
        var want = f.missingRinIds.slice().sort(), got = lines.slice().sort();
        if (got.join("\n") === want.join("\n")) return { ok: true };
        if (new Set(got).size < got.length) return { ok: false, msg: "Some IDs are listed more than once. Did you add to the file with `>>` twice? Remake it with `>`." };
        return { ok: false, msg: "The list has " + got.length + " ID(s), but it isn't the right set yet. Look at what `grep ,NA, " + S + "` prints." };
      },
    },
  ];

  TL.LEVELS = LEVELS;
  // Shared with Track 1's levels (js/track1.js).
  TL.judge = { norm: norm, asInt: asInt, readFile: readFile, findElsewhere: findElsewhere, NOT_QUITE: NOT_QUITE, NOT_A_NUMBER: NOT_A_NUMBER };
})();
