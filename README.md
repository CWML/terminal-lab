# Terminal Lab

A free browser game that teaches complete beginners the basic Unix terminal
commands in a (made-up) biomedical research lab. Players open a link and start
typing. There's nothing to install and no account to create, and progress is
saved in their browser so they can come back later.

It has two tracks, and the welcome screen lets players pick one. A link ending
in `?track=1` or `?track=2` skips the choice, for example from a workshop page.

**Track 1, Find your way around** (about 25 minutes): for people who have
never used a terminal. It's your first week in the lab, before the postdoc
Sam leaves: you find your way around the lab's folders and set up a project.

| # | Level | Teaches |
|---|-------|---------|
| 1 | Hello, terminal | what a terminal and prompt are, `ls` |
| 2 | Where am I? | `pwd`, the home folder, `~` |
| 3 | Read the welcome note | `cat`, Tab completion |
| 4 | Into the lab folder | `cd FOLDER`, `cd ..`, `cd` |
| 5 | Paths | relative paths with `..`, paths from `~`, `ls FOLDER` |
| 6 | Look closer | hidden files and `ls -a` |
| 7 | Set up your project | `mkdir`, `cp`, the Up arrow |
| 8 | Tidy up | `mv` to rename, `rm`, and that there's no undo |

**Track 2, Check the sample sheet** (about 30 minutes): for people who can
move around a terminal. Sam has left you a mouse study of cisplatin kidney
damage. Before the samples go to the sequencing core, you check the sample
sheet (a CSV) from the command line.

| # | Level | Teaches |
|---|-------|---------|
| 1 | Find the data | `cat`, `ls FOLDER`, Tab completion |
| 2 | Peek at the sheet | `head`, `head -n`, pipes `\|`, `tr` |
| 3 | Count the rows | `wc -l`, `tail -n +2` |
| 4 | Find the liver samples | `grep`, `grep -c` |
| 5 | Which strain? | `cut -d, -f`, `sort`, `uniq -c`, `sort -nr` |
| 6 | Save the liver samples | `>` and `>>` |
| 7 | Entered twice | `sort \| uniq -d` |
| 8 | The redo list | a full pipeline saved to a file |

The plan behind the two tracks is in [docs/track-1-plan.md](docs/track-1-plan.md).

## How it works

- It's a static site (HTML, CSS and plain JavaScript, with no build step and no
  server code), so it can be hosted on GitHub Pages and linked from any page.
- The terminal is **simulated** in the browser. It covers the commands above
  and copies GNU/Linux behaviour (output formats, error messages, pipes,
  redirection, globbing, Tab completion, history), so what players learn works
  the same on a real Linux machine or cluster. Nothing runs on a server, so
  there's no shell for anyone to break into.
- Each track has its own files. Track 2's dataset is generated from a fixed
  seed (`js/data.js`); Track 1's are a few short text files
  (`js/track1.js`). Everything is synthetic, and every player gets the same
  files and answers.
- Progress lives in the browser's `localStorage`, separately for each track.
  "Start over" clears the current track only. Saves from before Track 1 carry
  over as Track 2 progress.

| File | What it is |
|------|------------|
| `css/cwml.css`, `js/cwml-theme.js` | the CWML web style ([CWML/cwml-web-style](https://github.com/CWML/cwml-web-style)) and its dark mode switch, copied unchanged from its `add-dark-mode` branch until that's merged |
| `css/style.css` | the game's own styles, built on the style's tokens |
| `js/data.js` | builds Track 2's synthetic study: sample sheets, qPCR files, notes |
| `js/shell.js` | the simulated bash shell and file system |
| `js/levels.js` | Track 2's levels: story, task, hints, what each one teaches, how answers are judged |
| `js/track1.js` | Track 1's files and levels |
| `js/engine.js` | the list of tracks, game state, and the game commands (`task`, `hint`, `answer`, `check`, `progress`) |
| `js/ui.js` | the page: track picker, terminal box, mission panel, saving |
| `js/celebrate.js` | the level-up celebration: a Harvey Cushing robot cheers with confetti over the mission panel, or from the top corner on phones (decorative; respects reduced motion) |
| `tests/game.test.js` | plays every level with real commands and checks shell behaviour |

## Look and branding

The page follows the CWML web style (draft 0.1): the app template's header,
skip link and footer, with the required Yale copyright line, Accessibility at
Yale and Privacy Policy links. It uses the library's teal and aqua palette and
no Yale logos, which the style keeps off github.io sites. Yale's fonts only
load on yale.edu, so here the style's fallbacks (Gill Sans/Calibri, Georgia)
show. Dark mode and the moon/sun switch in the header come from the style too. To
pick up a new version of the style, copy its `dist/cwml.css` and
`js/cwml-theme.js` over the copies here.

## Run it locally

```sh
python3 -m http.server 8000 --bind 127.0.0.1
# then open http://127.0.0.1:8000
```

Opening `index.html` directly also works.

## Test

```sh
npm test        # or: node --test tests/game.test.js
```

Needs Node 18 or newer. There are no dependencies to install.

## Add a level

Add an object to `LEVELS` in `js/levels.js` (Track 2) or `js/track1.js`
(Track 1); the comment at the top of `js/levels.js` explains the fields. Then
add the commands that solve it to `SOLUTIONS` (Track 2) or `SOLUTIONS_1`
(Track 1) in `tests/game.test.js`. The tests fail if a level has no solution.

## For instructors

The answers are the reference solutions in `tests/game.test.js`.
