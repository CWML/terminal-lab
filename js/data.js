// Builds the made-up mouse study that Terminal Lab is played on.
// Everything here is synthetic: random values from a fixed seed, so every
// player sees the same files and the same answers. No real data is used.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});

  var HOME = "/home/student";
  var SEED = 2026;
  var MAIN_SHEET = "sample_sheet_FINAL_v3.csv";
  var HEADER = ["sample_id", "mouse_id", "strain", "sex", "age_weeks", "treatment",
    "dose_mg_per_kg", "tissue", "collection_date", "rna_conc_ng_per_ul", "rin", "batch"];
  var COL = {};
  HEADER.forEach(function (h, i) { COL[h] = i; });
  var STRAINS = ["C57BL/6J", "BALB/cJ", "FVB/NJ"];
  var STRAIN_WEIGHTS = [5, 3, 2];
  var TISSUES = [["liver", 0.9], ["kidney", 0.97], ["heart", 0.85], ["lung", 0.8]];
  var N_MICE = 72;
  var N_MISSING_RIN = 6;

  // Small seeded random number generator (mulberry32).
  function rng(seed) {
    var s = seed >>> 0;
    var next = function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      random: next,
      int: function (a, b) { return a + Math.floor(next() * (b - a + 1)); },
      choice: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      weighted: function (arr, w) {
        var total = w.reduce(function (x, y) { return x + y; }, 0), r = next() * total;
        for (var i = 0; i < arr.length; i++) { if ((r -= w[i]) < 0) return arr[i]; }
        return arr[arr.length - 1];
      },
      uniform: function (a, b) { return a + next() * (b - a); },
      sample: function (n, k) {
        var pool = []; for (var i = 0; i < n; i++) pool.push(i);
        for (var j = 0; j < k; j++) {
          var m = j + Math.floor(next() * (n - j)), tmp = pool[j];
          pool[j] = pool[m]; pool[m] = tmp;
        }
        return pool.slice(0, k).sort(function (x, y) { return x - y; });
      },
    };
  }

  function pad(n, width) { return String(n).padStart(width, "0"); }

  function drawRows(r) {
    var rows = [];
    for (var m = 1; m <= N_MICE; m++) {
      var treated = m % 2 === 0;
      var mouse = {
        mouse_id: "M" + pad(m, 3),
        strain: r.weighted(STRAINS, STRAIN_WEIGHTS),
        sex: r.choice(["F", "M"]),
        age_weeks: String(r.choice([8, 10, 12])),
        treatment: treated ? "cisplatin" : "vehicle",
        dose_mg_per_kg: treated ? r.choice(["5", "10"]) : "0",
        collection_date: "2026-02-" + pad(r.int(9, 27), 2),
        batch: "B" + r.int(1, 4),
      };
      TISSUES.forEach(function (t) {
        if (r.random() < t[1]) {
          var row = Object.assign({}, mouse, {
            sample_id: "S" + pad(rows.length + 1, 4),
            tissue: t[0],
            rna_conc_ng_per_ul: r.uniform(20, 400).toFixed(1),
            rin: r.uniform(5.5, 9.8).toFixed(1),
          });
          rows.push(HEADER.map(function (h) { return row[h]; }));
        }
      });
    }
    return rows;
  }

  // The finished sheet: a few missing RIN values, and one row pasted in twice.
  // Redraws until one strain is clearly the most common, so level 6 has one answer.
  function makeSheet(r) {
    for (;;) {
      var rows = drawRows(r);
      var missingIdx = r.sample(rows.length, N_MISSING_RIN);
      missingIdx.forEach(function (i) { rows[i][COL.rin] = "NA"; });
      var missingIds = missingIdx.map(function (i) { return rows[i][0]; });
      var candidates = [];
      for (var i = 0; i < rows.length - 40; i++) {
        if (rows[i][COL.tissue] !== "liver" && rows[i][COL.rin] !== "NA") candidates.push(i);
      }
      var src = r.choice(candidates);
      rows.splice(r.int(src + 25, rows.length), 0, rows[src].slice());
      var counts = {};
      rows.forEach(function (row) { counts[row[COL.strain]] = (counts[row[COL.strain]] || 0) + 1; });
      var sorted = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      if (sorted.length === 3 && counts[sorted[0]] > counts[sorted[1]]) {
        return { rows: rows, duplicateId: rows[src][0], missingIds: missingIds, strainCounts: counts, topStrain: sorted[0] };
      }
    }
  }

  function csv(rows, cols) {
    cols = cols || HEADER;
    var lines = [cols.join(",")].concat(rows.map(function (row) {
      return cols.map(function (c) { return row[COL[c]]; }).join(",");
    }));
    return lines.join("\n") + "\n";
  }

  function qpcrPlate(r, rows, plate) {
    var kidney = rows.filter(function (row) { return row[COL.tissue] === "kidney"; });
    var lines = ["well\tsample_id\tgene\tct"];
    var well = 0;
    for (var s = 0; s < 8; s++) {
      var id = kidney[(plate - 1) * 8 + s][0];
      ["Havcr1", "Lcn2", "Gapdh"].forEach(function (gene) {
        var name = "ABCDEFGH"[Math.floor(well / 12)] + ((well % 12) + 1);
        var ct = gene === "Gapdh" ? r.uniform(17, 19.5) : r.uniform(22, 32);
        lines.push([name, id, gene, ct.toFixed(2)].join("\t"));
        well++;
      });
    }
    return lines.join("\n") + "\n";
  }

  var NOTE_FROM_SAM = [
    "Hi, and welcome to the lab!",
    "",
    "Sorry to leave in such a rush. Everything from the cisplatin study",
    "is in the data/ folder. There are a few versions of the sample sheet;",
    "please use the newest one.",
    "",
    "Before anything goes to the sequencing core, the sheet needs a check.",
    "I'm fairly sure I pasted one row in twice, and a few samples never got",
    "an RNA quality score (RIN).",
    "",
    "My notes are in notes/lab_notebook.md.",
    "",
    "Good luck!",
    "Sam",
  ].join("\n") + "\n";

  var NOTEBOOK = [
    "# Lab notebook (Sam)",
    "",
    "## 2026-02-02",
    "Started dosing. Cisplatin mice got 5 or 10 mg/kg, one injection.",
    "Vehicle mice got saline.",
    "",
    "## 2026-02-27",
    "Last collections done. Tissues: liver, kidney, heart, lung.",
    "RNA extracted in 4 batches (B1 to B4).",
    "",
    "## 2026-03-04",
    "Ran the Bioanalyzer. RIN = RNA integrity number, from 1 (degraded)",
    "to 10 (intact). The core wants RIN 7 or higher.",
    "A few samples didn't get a RIN; they need a rerun.",
    "",
    "## 2026-03-06",
    "Typed everything into the sheet. v3 is the one to use.",
  ].join("\n") + "\n";

  var CHEATSHEET = [
    "My command cheat sheet",
    "======================",
    "Terminal Lab adds the commands you learn here as you finish each level.",
    "",
  ].join("\n") + "\n";

  // Returns { entries, facts }. entries maps absolute paths to
  // { dir: true } or { text: "..." }; ro marks read-only raw data.
  function buildLab(seed) {
    var r = rng(seed === undefined ? SEED : seed);
    var sheet = makeSheet(r);
    var rows = sheet.rows;
    var e = {};
    // keep: the player can change it but not delete or move it, because the game needs it.
    function dir(p, ro, keep) { e[HOME + p] = ro ? { dir: true, ro: true } : keep ? { dir: true, keep: true } : { dir: true }; }
    function file(p, text, ro, keep) { e[HOME + p] = ro ? { text: text, ro: true } : keep ? { text: text, keep: true } : { text: text }; }

    e["/"] = { dir: true };
    e["/home"] = { dir: true };
    e[HOME] = { dir: true };
    file("/README_from_Sam.txt", NOTE_FROM_SAM, true);
    dir("/data", true);
    dir("/data/raw", true);
    dir("/notes", false, true);
    dir("/results");
    file("/data/sample_sheet.csv", csv(rows.slice(0, 40), HEADER.slice(0, 8)), true);
    file("/data/sample_sheet_FINAL.csv", csv(rows.slice(0, 120), HEADER.slice(0, 10)), true);
    file("/data/sample_sheet_FINAL_v2.csv", csv(rows.slice(0, rows.length - 15)), true);
    file("/data/" + MAIN_SHEET, csv(rows), true);
    for (var p = 1; p <= 3; p++) file("/data/raw/qpcr_plate0" + p + ".tsv", qpcrPlate(r, rows, p), true);
    file("/notes/lab_notebook.md", NOTEBOOK);
    file("/notes/my_cheatsheet.txt", CHEATSHEET, false, true);

    var liverLines = rows.filter(function (row) { return row[COL.tissue] === "liver"; })
      .map(function (row) { return row.join(","); });
    var ids = {};
    rows.forEach(function (row) { ids[row[0]] = true; });

    return {
      entries: e,
      facts: {
        sheet: MAIN_SHEET,
        header: HEADER.join(","),
        nColumns: HEADER.length,
        nRows: rows.length,
        nLiver: liverLines.length,
        liverLines: liverLines,
        strains: STRAINS.slice(),
        strainCounts: sheet.strainCounts,
        topStrain: sheet.topStrain,
        duplicateId: sheet.duplicateId,
        missingRinIds: sheet.missingIds,
        sampleIds: Object.keys(ids),
        olderSheets: ["sample_sheet.csv", "sample_sheet_FINAL.csv", "sample_sheet_FINAL_v2.csv"],
      },
    };
  }

  TL.HOME = HOME;
  TL.SEED = SEED;
  TL.MAIN_SHEET = MAIN_SHEET;
  TL.buildLab = buildLab;
})();
