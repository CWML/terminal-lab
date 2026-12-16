// Track 1, "Find your way around": the files and the levels.
// The player's first week in the lab, before Sam leaves. It teaches what a
// terminal is, moving between folders, paths, hidden files, and making,
// copying, renaming and deleting files. It ends by leading into Track 2.
// Everything here is made up. Level fields are explained at the top of js/levels.js.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});
  var HOME = TL.HOME;
  var J = TL.judge;

  var WELCOME = [
    "Welcome to the lab!",
    "",
    "I'm Priya, the lab manager. A few things for your first week:",
    "",
    "- Your bench is B4, by the window.",
    "- The lab's shared files are in the lab folder: protocols, the",
    "  freezer map and templates. You can read them but not change them.",
    "- Keep your own work in the projects folder.",
    "",
    "Sam will show you the cisplatin study before they leave next week.",
    "",
    "Priya",
  ].join("\n") + "\n";

  var DRAFT = [
    "RNA extraction: my notes from the training session",
    "",
    "- Keep everything on ice.",
    "- Change gloves between samples.",
    "- Ask Sam where the spin columns are kept.",
  ].join("\n") + "\n";

  var SCRATCH = "test test 123\n";

  var HIDDEN_NOTE = [
    "From Sam:",
    "qpcr_setup.txt is the old version. Please don't use it.",
    "Use qpcr_setup_v2.txt instead. I'll ask Priya to delete the old one.",
  ].join("\n") + "\n";

  var PROTOCOLS = {
    "dissection.txt": "Tissue collection\n\n1. Label tubes before you start.\n2. Collect kidney, liver, heart and lung in that order.\n3. Snap-freeze each tissue within 5 minutes.\n",
    "rna_extraction.txt": "RNA extraction\n\n1. Homogenise 20 mg of tissue in lysis buffer.\n2. Spin through the column and wash twice.\n3. Elute in 30 ul of water and measure the concentration.\n",
    "qpcr_setup.txt": "qPCR setup (2024)\n\n1. Thaw the master mix on ice.\n2. Load 8 ul of mix per well.\n",
    "qpcr_setup_v2.txt": "qPCR setup (2026)\n\n1. Thaw the master mix on ice.\n2. Load 9 ul of mix and 1 ul of cDNA per well.\n3. Run the plate within an hour.\n",
  };

  var FREEZER = [
    "-80 freezer 2 (room 214)",
    "",
    "Shelf 1: RNA extracts, 2025",
    "Shelf 2: tissue blocks, kidney study",
    "Shelf 3: cisplatin stock aliquots (Sam)",
    "Shelf 4: empty",
  ].join("\n") + "\n";

  var TEMPLATE = [
    "Project: (name)",
    "Owner:   (your name)",
    "Started: (date)",
    "",
    "What goes where:",
    "  data/     raw files, never edited",
    "  results/  anything you make",
  ].join("\n") + "\n";

  var CHEATSHEET = [
    "My command cheat sheet",
    "======================",
    "Terminal Lab adds the commands you learn here as you finish each level.",
    "",
  ].join("\n") + "\n";

  // Returns { entries, facts }, like TL.buildLab. lab/ is the shared,
  // read-only lab folder; the rest of the home folder is the player's own.
  function buildBasics() {
    var e = {};
    function ro(p, text) { e[HOME + p] = text === undefined ? { dir: true, ro: true } : { text: text, ro: true }; }
    e["/"] = { dir: true };
    e["/home"] = { dir: true };
    e[HOME] = { dir: true };
    ro("/welcome.txt", WELCOME);
    e[HOME + "/protocl_rna.txt"] = { text: DRAFT };
    e[HOME + "/scratch.txt"] = { text: SCRATCH };
    e[HOME + "/projects"] = { dir: true, keep: true };
    e[HOME + "/notes"] = { dir: true, keep: true };
    e[HOME + "/notes/my_cheatsheet.txt"] = { text: CHEATSHEET, keep: true };
    ro("/lab");
    ro("/lab/protocols");
    Object.keys(PROTOCOLS).forEach(function (name) { ro("/lab/protocols/" + name, PROTOCOLS[name]); });
    ro("/lab/protocols/.read_me_first.txt", HIDDEN_NOTE);
    ro("/lab/freezer");
    ro("/lab/freezer/freezer_map.txt", FREEZER);
    ro("/lab/templates");
    ro("/lab/templates/project_README.txt", TEMPLATE);
    return { entries: e, facts: { home: HOME, bench: "b4", shelf: 3, skip: "qpcr_setup.txt", use: "qpcr_setup_v2.txt", template: TEMPLATE, draft: DRAFT } };
  }

  var PROTOCOLS_DIR = HOME + "/lab/protocols";

  var LEVELS = [
    {
      key: "hello",
      title: "Hello, terminal",
      how: "action",
      story: "It's your first day in the lab, and the lab manager has set you up on the lab computer.\n\n" +
        "A terminal is a way to use a computer by typing instead of clicking. You type a command, press Enter, and the computer prints its reply underneath. " +
        "Researchers use it to handle data files too big for a spreadsheet program, and to run work on computing clusters.\n\n" +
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
      key: "where",
      title: "Where am I?",
      how: "answer",
      story: "Every file on a computer lives in a folder, and folders live inside other folders, all the way up to the top folder, `/`. " +
        "Your home folder is where your own files go. The terminal always has one folder it's working in. When you open it, that's your home folder.",
      task: "What's the full name (the path) of your home folder? Type `answer` and the path.",
      hints: [
        "`pwd` stands for \"print working directory\". It prints the folder you're in. (Directory is another word for folder.)",
        "Type `pwd` and press Enter. Your home folder's path starts with `/`.",
        "`pwd` prints `/home/student`. Type `answer /home/student`.",
      ],
      learned: [
        ["pwd", "print which folder you're in"],
        ["~", "short for your home folder"],
      ],
      note: "A path that starts with `/` is a full path: it says where something is, starting from the very top folder.",
      judge: function (f, fs, a) {
        var x = J.norm(a).replace(/\/+$/, "");
        if (x === f.home) return { ok: true };
        if (x === "~") return { ok: false, msg: "That's the short name for it. Type `pwd` to see the full path." };
        if (x === "student") return { ok: false, msg: "That's your user name. The path is the whole line `pwd` prints, starting with `/`." };
        if (x === "/home") return { ok: false, msg: "Close. That's the folder above yours. Type `pwd` and copy the whole path." };
        if (!x) return { ok: false, msg: "Type `answer` followed by the path." };
        return { ok: false, msg: J.NOT_QUITE };
      },
    },
    {
      key: "welcome-note",
      title: "Read the welcome note",
      how: "answer",
      story: "The lab manager left you a note in your home folder.",
      task: "Read the welcome note. Which bench is yours? Type `answer` and the bench.",
      hints: [
        "`cat FILE` prints a whole file. Type `ls` to see the note's name.",
        "Type `cat wel` and press the Tab key: the terminal finishes the name for you. Then press Enter.",
        "`cat welcome.txt` prints the note. The bench is a letter and a number. Type `answer` and that bench.",
      ],
      learned: [
        ["cat FILE", "print a whole file"],
        ["Tab key", "finish typing a file name for you"],
      ],
      alsoHandy: [["clear", "clear the screen (your files stay put)"]],
      note: "Use Tab whenever you type a file name. It saves typing, and it can't make a typo.",
      judge: function (f, fs, a) {
        var x = J.norm(a).replace(/^bench\s*/, "");
        if (x === f.bench) return { ok: true };
        if (x === f.bench.slice(1)) return { ok: false, msg: "Almost. Include the letter as well: the bench has a letter and a number." };
        if (!x) return { ok: false, msg: "Type `answer` followed by the bench." };
        return { ok: false, msg: J.NOT_QUITE };
      },
    },
    {
      key: "into-lab",
      title: "Into the lab folder",
      how: "action",
      story: "The lab's shared files are in the `lab` folder. Inside it are more folders: `protocols`, `freezer` and `templates`.\n\n" +
        "`cd` (\"change directory\") moves the terminal into another folder. Watch the prompt: it changes to show where you are.",
      task: "Move into the `protocols` folder inside `lab`, then list what's there with `ls`.",
      hints: [
        "`cd lab` moves you into the lab folder. Then `ls` shows what's inside it.",
        "From there, `cd protocols` moves you one folder further. You can also do both at once: `cd lab/protocols`.",
        "Type `cd lab/protocols`, then `ls`. If you get lost, `cd` on its own takes you home, and `cd ..` goes up one folder.",
      ],
      learned: [
        ["cd FOLDER", "move into a folder"],
        ["cd ..", "move up one folder"],
        ["cd", "go back to your home folder"],
      ],
      note: "`..` always means \"the folder above this one\". The prompt now says `~/lab/protocols`: you're in protocols, inside lab, inside your home folder.",
      action: function (ran, sh) {
        return sh.cwd === PROTOCOLS_DIR && ran.some(function (r) { return r.name === "ls" && r.code === 0; });
      },
    },
    {
      key: "paths",
      title: "Paths",
      how: "answer",
      story: "You don't have to move into a folder to use a file in it. You can give the file's path instead: the folders to go through, separated by `/`.\n\n" +
        "A path can start from where you are. `..` means the folder above, so from `protocols`, `../freezer` is the freezer folder next door. " +
        "A path can also start from your home folder (`~/lab/freezer`) or from the very top (`/home/student/lab/freezer`).",
      task: "Without using `cd`, print the freezer map in `lab/freezer`. Which shelf holds the cisplatin stock? Type `answer` and the shelf number.",
      hints: [
        "`ls ../freezer` lists the freezer folder from inside protocols. If you're somewhere else, `ls ~/lab/freezer` works from anywhere.",
        "Press Tab as you type a path: `cat ../fr` then Tab, then `fr` and Tab again.",
        "`cat ../freezer/freezer_map.txt` (or `cat ~/lab/freezer/freezer_map.txt`) prints the map. Find the cisplatin line, then type `answer` and its shelf number.",
      ],
      learned: [
        ["../FOLDER", "a path through the folder above"],
        ["~/lab/...", "a path that starts from your home folder"],
        ["ls FOLDER", "list another folder without moving there"],
      ],
      note: "When a command says \"No such file or directory\", check where you are with `pwd` and look with `ls`. It's almost always the path, not you.",
      judge: function (f, fs, a) {
        var t = J.norm(a).replace(/^shelf\s*/, "");
        var n = /^\d+$/.test(t) ? parseInt(t, 10) : null;
        if (n === f.shelf) return { ok: true };
        if (n === null) return { ok: false, msg: "This one wants the shelf number, like `answer 2`." };
        return { ok: false, msg: "That shelf holds something else. Look for the line that says cisplatin." };
      },
    },
    {
      key: "hidden",
      title: "Look closer",
      how: "answer",
      story: "Names that start with a dot are hidden: plain `ls` skips them, so they don't clutter the list. Programs keep settings in hidden files, and people sometimes leave notes in them.",
      task: "Sam left a hidden note in `lab/protocols`. Find it and read it. Which protocol does Sam say not to use? Type `answer` and its file name.",
      hints: [
        "Go back into protocols if you've moved (`cd ~/lab/protocols`). The `-a` option (\"all\") makes ls show hidden files too: `ls -a`.",
        "The note's name starts with a dot. Read it with `cat`, and press Tab after typing `cat .r` to finish the name.",
        "`cat .read_me_first.txt` prints Sam's note. Type `answer` and the name of the protocol Sam says is out of date.",
      ],
      learned: [["ls -a", "list hidden files too (names starting with .)"]],
      alsoHandy: [["ls -l", "list with details: size, and who can change each file"]],
      note: "`ls -a` also shows `.` and `..`: this folder and the one above. They're in every folder.",
      judge: function (f, fs, a) {
        var x = J.norm(a).replace(/^.*\//, "");
        if (x === f.skip) return { ok: true };
        if (x + ".txt" === f.skip) return { ok: false, msg: "Almost. Include the `.txt` ending: the full file name." };
        if (x === f.use) return { ok: false, msg: "That's the one Sam says to use instead. Which one should you skip?" };
        if (x === ".read_me_first.txt") return { ok: false, msg: "That's the hidden note itself. Read it with `cat` to find the protocol it warns about." };
        if (!x) return { ok: false, msg: "Type `answer` followed by the file name." };
        return { ok: false, msg: J.NOT_QUITE };
      },
    },
    {
      key: "project",
      title: "Set up your project",
      how: "check",
      story: "Time to make a home for your own work. The lab keeps a template that every project folder starts with.\n\n" +
        "`mkdir` (\"make directory\") makes a new folder, and `cp` copies a file. Your own folders are yours to change; the lab folder is read-only.",
      task: "Make the folder `projects/cisplatin` in your home folder, and copy the lab's template (`lab/templates/project_README.txt`) into it. Then type `check`.",
      hints: [
        "Type `cd` to go home first. Then `mkdir projects/cisplatin` makes the folder inside projects.",
        "`cp FILE FOLDER/` copies a file into a folder and keeps its name. Tab helps with the long names.",
        "`cp lab/templates/project_README.txt projects/cisplatin/`, then `ls projects/cisplatin` to see it, then `check`. Tip: press the Up arrow to bring back a command and edit it, instead of retyping.",
      ],
      learned: [
        ["mkdir FOLDER", "make a new folder"],
        ["cp FILE FOLDER/", "copy a file into a folder"],
      ],
      alsoHandy: [
        ["Up arrow", "bring back your last command to edit"],
        ["history", "list the commands you've typed"],
      ],
      judge: function (f, fs) {
        var dir = HOME + "/projects/cisplatin";
        if (!fs.isDir(dir)) {
          var other = J.findElsewhere(fs, "cisplatin").filter(function (p) { return fs.isDir(HOME + p.slice(1)); });
          if (other.length) return { ok: false, msg: "I found `" + other[0] + "`, but it needs to be `~/projects/cisplatin`. Type `cd`, then `mkdir projects/cisplatin`." };
          return { ok: false, msg: "There's no `~/projects/cisplatin` folder yet. Type `cd` to go home, then make it with `mkdir projects/cisplatin`." };
        }
        var inside = fs.list(dir).map(function (n) { return fs.get(dir + "/" + n); });
        if (inside.some(function (x) { return x && !x.dir && x.text === f.template; })) return { ok: true };
        if (inside.length) return { ok: false, msg: "There's something in the folder, but it isn't a copy of the template. Copy it with `cp lab/templates/project_README.txt projects/cisplatin/`." };
        return { ok: false, msg: "The folder is there. Now copy the template into it with `cp`." };
      },
    },
    {
      key: "tidy",
      title: "Tidy up",
      how: "check",
      story: "Your home folder has a file with a typo in its name, `protocl_rna.txt`, and a `scratch.txt` you don't need any more.\n\n" +
        "`mv` (\"move\") moves a file, and moving it to a new name in the same folder renames it. `rm` (\"remove\") deletes a file. " +
        "There's no trash can and no undo, so look before you delete.",
      task: "In your home folder, rename `protocl_rna.txt` to `protocol_rna.txt`, then delete `scratch.txt`. Then type `check`.",
      hints: [
        "Type `cd` to go home first. `mv OLD NEW` renames OLD to NEW.",
        "`mv protocl_rna.txt protocol_rna.txt` renames the file. Check with `ls`.",
        "`rm scratch.txt` deletes the scratch file. Then `ls` to see your tidy folder, and type `check`.",
      ],
      learned: [
        ["mv OLD NEW", "rename a file (or move it into a folder)"],
        ["rm FILE", "delete a file, for good"],
      ],
      note: "`rm` doesn't ask \"are you sure?\". Get in the habit of running `ls` first to see exactly what you're about to delete.",
      judge: function (f, fs) {
        var oldP = HOME + "/protocl_rna.txt", newP = HOME + "/protocol_rna.txt";
        var hasOld = !!fs.get(oldP), hasNew = !!fs.get(newP), hasScratch = !!fs.get(HOME + "/scratch.txt");
        if (!hasOld && !hasNew) {
          var moved = J.findElsewhere(fs, "protocol_rna.txt").concat(J.findElsewhere(fs, "protocl_rna.txt"));
          if (moved.length) return { ok: false, msg: "I found `" + moved[0] + "`, but it should stay in your home folder, named `protocol_rna.txt`. Move it back with `mv`." };
          // Deleted by mistake. A real terminal can't undo that, but here the file comes back once.
          fs.e[oldP] = { text: f.draft };
          return { ok: false, msg: "`protocl_rna.txt` was deleted rather than renamed. A real terminal has no undo, so take care with `rm`! This once, I've put the file back. Rename it with `mv`." };
        }
        if (hasOld && hasNew) return { ok: false, msg: "There are two copies now: `protocl_rna.txt` is still there. `mv` renames a file; `cp` makes a copy. Delete the misspelled one with `rm`." };
        if (hasOld) return { ok: false, msg: "`protocl_rna.txt` still has its typo. Rename it with `mv protocl_rna.txt protocol_rna.txt`." };
        if (hasScratch) return { ok: false, msg: "The rename worked. Now delete `scratch.txt` with `rm`." };
        return { ok: true };
      },
    },
  ];

  TL.BASICS_LEVELS = LEVELS;
  TL.buildBasics = buildBasics;
  TL.BASICS_FINALE = "You've finished Track 1!\n\n" +
    "You can find your way around a computer from the terminal: where you are, what's there, how to get somewhere else, and how to make, copy, rename and delete files.\n\n" +
    "Sam stops by your bench: \"I'm off next week. I'm leaving you the cisplatin study's sample sheet. Could you check it from the command line before it goes to the sequencing core?\"\n\n" +
    "That's Track 2, \"Check the sample sheet\". Everything you learned is in your cheat sheet: `cat ~/notes/my_cheatsheet.txt`.";
})();
