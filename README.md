# Terminal Lab

A free browser game that teaches complete beginners the basic Unix terminal
commands by checking a (made-up) biomedical research dataset. Players open a
link and start typing. There's nothing to install and no account to create, and
progress is saved in their browser so they can come back later.

**Story:** you've inherited a mouse study of cisplatin kidney damage from a
postdoc who just left. Before the samples go to the sequencing core, you check
the sample sheet (a CSV) from the command line.

| # | Level | Teaches |
|---|-------|---------|
| 1 | Hello, terminal | what a terminal and prompt are, `ls` |
| 2 | Find the data | `cat`, `ls FOLDER`, `cd`, `cd ..`, `pwd`, Tab completion |
| 3 | Peek at the sheet | `head`, `head -n`, pipes `\|`, `tr`, the Up arrow |
| 4 | Count the rows | `wc -l`, `tail -n +2` |
| 5 | Find the liver samples | `grep`, `grep -c` |
| 6 | Which strain? | `cut -d, -f`, `sort`, `uniq -c`, `sort -nr` |
| 7 | Save the liver samples | `>` and `>>` |
| 8 | Entered twice | `sort \| uniq -d` |
| 9 | The redo list | a full pipeline saved to a file |

## How it works

- It's a static site (HTML, CSS and plain JavaScript, with no build step and no
  server code), so it can be hosted on GitHub Pages and linked from any page.
- The terminal is **simulated** in the browser. It covers the commands above
  and copies GNU/Linux behaviour (output formats, error messages, pipes,
  redirection, globbing, Tab completion, history), so what players learn works
  the same on a real Linux machine or cluster. Nothing runs on a server, so
  there's no shell for anyone to break into.
- The dataset is generated from a fixed seed (`js/data.js`). It's entirely
  synthetic, and every player gets the same files and answers.
- Progress lives in the browser's `localStorage`. "Start over" clears it.

| File | What it is |
|------|------------|
| `css/cwml.css`, `js/cwml-theme.js` | the CWML web style ([CWML/cwml-web-style](https://github.com/CWML/cwml-web-style)) and its dark mode switch, copied unchanged from its `add-dark-mode` branch until that's merged |
| `css/style.css` | the game's own styles, built on the style's tokens |
| `js/data.js` | builds the synthetic study: sample sheets, qPCR files, notes |
| `js/shell.js` | the simulated bash shell and file system |
| `js/levels.js` | the levels: story, task, hints, what each one teaches, how answers are judged |
| `js/engine.js` | game state and the game commands (`task`, `hint`, `answer`, `check`, `progress`) |
| `js/ui.js` | the page: terminal box, mission panel, saving |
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

Add an object to `LEVELS` in `js/levels.js` (the comment at the top explains
the fields), then add the commands that solve it to `SOLUTIONS` in
`tests/game.test.js`. The tests fail if a level has no solution.

## For instructors

The answers are the reference solutions in `tests/game.test.js`.
