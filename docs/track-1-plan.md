# Track 1 plan: finding your way around

Drafted and agreed 2026-12-15. Decisions are at the end.

Terminal Lab gets two tracks. **Track 1** (new, played first) teaches what a
terminal is and how to move around and manage files. **Track 2** is the
current sample-sheet game, which players move on to. Track 1 is for people
who have never typed a command. Track 2 assumes they can find a file and
read it.

## Who it's for and what they leave with

Researchers, students and staff who have never opened a terminal. After
about 25 minutes they can:

- read a prompt and know which folder they're in
- list, read, enter and leave folders, using relative and absolute paths
- use Tab completion, the Up arrow and `history` without thinking about it
- make a folder, copy, rename and delete files, and know there's no undo
- recover calmly from "No such file or directory" and similar errors

Not in Track 1: system information, permissions and scripting. Those belong
to a possible separate game based on the CWML unixclass workshop, so the two don't
overlap.

## Story

**Your first week in the lab, before Sam leaves.** The lab manager has given
you an account on the lab computer and a welcome note. You find the lab's
shared folders, look up a protocol and the freezer map, set up your own
project folder from the lab's template, and tidy a few misnamed files. The
last level ends with Sam saying they'll leave you the cisplatin data, which
leads straight into Track 2.

Same made-up lab, same voice, no real data. The files are small text files
(a welcome note, protocols, a freezer map, a template), so there's no CSV yet.

## Levels

Each level is two to four minutes, with three hints as now. "Pass" says how
the game knows the level is done.

| # | Title | Teaches | Task (sketch) | Pass |
|---|-------|---------|---------------|------|
| 1 | Hello, terminal | what a terminal and the prompt are, `ls` | Type `ls` and press Enter. | runs `ls` |
| 2 | Where am I? | `pwd`, the home folder, `~` | What's the full path of your home folder? | answer |
| 3 | Read the welcome note | files and folders (the trailing `/`), `cat`, Tab completion | The lab manager's note names your bench. Which bench is it? | answer |
| 4 | Into the lab folder | `cd FOLDER`, `cd ..`, `cd`, how the prompt changes | Go into `lab/protocols` and list what's there. | in that folder and runs `ls` |
| 5 | Paths | relative vs absolute paths, `..` inside a path, `ls` on a path without moving | The freezer map is two folders over. Which shelf holds the cisplatin? | answer |
| 6 | Look closer | `ls -l` (size, read-only), `ls -a` (hidden files) | One protocol is read-only because it's the approved version, and a hidden file explains why. Answer with the read-only protocol's name. | answer |
| 7 | Set up your project | `mkdir`, `cp`, the Up arrow and `history` | Make `projects/cisplatin/` and copy the lab's template into it. | check |
| 8 | Tidy up | `mv` to rename and move, `rm`, there's no trash can | Rename `protocl_rna.txt` to `protocol_rna.txt`, then delete `scratch.txt`. | check |

Tips that keep coming back rather than getting their own level: case
matters, spaces in names need quotes, Ctrl+C cancels, `clear` and `help`.

## What changes in Track 2

- **Drop level 1 ("Hello, terminal")** from Track 2. Track 1 covers it.
- **Keep "Find the data" as Track 2's warm-up**, but stop crediting `cd` and
  `pwd` there, since Track 1 taught them.
- Track 2 becomes eight levels: from "Find the data" to "The redo list".
- Its welcome text changes from "No experience needed" to something like
  "For people who can move around a terminal. New to it? Start with Track 1."

## What the game needs

1. **A track picker on the welcome screen:** "Never used a terminal? Start
   here" (Track 1) and "Used one a little? Go to the data game" (Track 2).
   A link like `?track=2` lets a workshop page skip straight to one.
2. **A separate file system for each track.** Track 1 gets its own small lab
   folders; Track 2 keeps the sample sheets as now.
3. **Progress saved per track.** Existing saves become Track 2 progress, with
   their level number moved down by one when level 1 goes.
4. **Two new kinds of level check:** "is in folder X" (level 4) and "these
   files exist, and these don't" (levels 7 and 8). The action check currently
   sees only the commands run, so it also needs the shell's current folder.
5. **One cheat sheet across both tracks,** so Track 1's commands are already
   there when a player starts Track 2.
6. **Tests:** a reference solution for each Track 1 level, plus the save
   migration.

The simulated shell already has every command Track 1 needs (`pwd`, `cd`,
`ls -l -a`, `cat`, `mkdir`, `touch`, `cp`, `mv`, `rm`, `history`, `clear`,
`man`). One gap: `ls -l` shows the same date for every file, so any question about
which file is newest would need real dates per file first.

## Decisions (2026-12-15)

1. **Story:** the tracks are linked. Track 1 is the first week in the lab,
   before Sam leaves, and ends by setting up Track 2.
2. **Track 2 start:** drop "Hello, terminal". Track 2 starts at "Find the
   data" and has eight levels.
3. **File management** stays in Track 1 (levels 7 and 8).
4. **Layout:** one page with a track picker on the welcome screen, and
   `?track=1` or `?track=2` links that skip the choice.
