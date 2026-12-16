// A small simulated bash shell over an in-memory file system.
// It covers the commands the game teaches and copies GNU/Linux behaviour
// (output formats, error messages, pipes and redirection) closely enough
// that what players learn carries over to a real terminal.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});
  var HOME = "/home/student";

  function CmdError(msg, code) { this.message = msg; this.code = code === undefined ? 1 : code; }

  // ---------------------------------------------------------------- paths
  function resolve(cwd, p) {
    if (p === "~" || p.indexOf("~/") === 0) p = HOME + p.slice(1);
    var parts = (p[0] === "/" ? p : cwd + "/" + p).split("/");
    var out = [];
    parts.forEach(function (seg) {
      if (!seg || seg === ".") return;
      if (seg === "..") out.pop(); else out.push(seg);
    });
    return "/" + out.join("/");
  }
  function parentOf(p) { return p.slice(0, p.lastIndexOf("/")) || "/"; }
  function baseName(p) { return p.slice(p.lastIndexOf("/") + 1); }
  function pretty(p) {
    if (p === HOME) return "~";
    return p.indexOf(HOME + "/") === 0 ? "~" + p.slice(HOME.length) : p;
  }

  // ---------------------------------------------------------- file system
  function FS(entries) { this.e = entries; }
  FS.prototype.get = function (p) { return this.e[p]; };
  FS.prototype.isDir = function (p) { return !!this.e[p] && !!this.e[p].dir; };
  FS.prototype.list = function (dir) {
    var pre = dir === "/" ? "/" : dir + "/";
    return Object.keys(this.e).filter(function (k) {
      return k !== dir && k.indexOf(pre) === 0 && k.indexOf("/", pre.length) < 0;
    }).map(function (k) { return k.slice(pre.length); }).sort(cmpC);
  };
  // Players may only change things inside their home folder, and not the raw data.
  FS.prototype.writable = function (p) {
    if (p !== HOME && p.indexOf(HOME + "/") !== 0) return false;
    var x = this.e[p];
    return !(x && x.ro);
  };
  FS.prototype.write = function (p, text, append) {
    var parent = parentOf(p), x = this.e[p];
    if (!this.isDir(parent)) return "No such file or directory";
    if (x && x.dir) return "Is a directory";
    if (!this.writable(p) || (!x && !this.writable(parent))) return "Permission denied";
    this.e[p] = { text: append && x ? x.text + text : text };
    if (x && x.keep) this.e[p].keep = true;
    return null;
  };
  FS.prototype.remove = function (p) {
    var self = this, pre = p + "/";
    Object.keys(this.e).forEach(function (k) { if (k === p || k.indexOf(pre) === 0) delete self.e[k]; });
  };

  function cmpC(a, b) { return a < b ? -1 : a > b ? 1 : 0; } // LC_ALL=C ordering
  function splitLines(text) {
    if (!text) return [];
    var a = text.split("\n");
    if (a[a.length - 1] === "") a.pop();
    return a;
  }
  function joinLines(lines) { return lines.length ? lines.join("\n") + "\n" : ""; }

  // ------------------------------------------------------------ tokenizer
  function tokenize(line) {
    var tokens = [], cur = null, glob = false, tilde = false, i = 0;
    function add(s, quoted) {
      if (cur === null) { cur = ""; tilde = !quoted && s === "~"; }
      if (!quoted && (s === "*" || s === "?")) glob = true;
      cur += s;
    }
    function push() {
      if (cur !== null) tokens.push({ t: "w", v: cur, glob: glob, tilde: tilde });
      cur = null; glob = false; tilde = false;
    }
    while (i < line.length) {
      var c = line[i];
      if (c === "'") {
        var j = line.indexOf("'", i + 1);
        if (j < 0) throw new CmdError("bash: unexpected end of line: there's a ' with no closing '", 2);
        if (cur === null) cur = "";
        cur += line.slice(i + 1, j); i = j + 1; continue;
      }
      if (c === '"') {
        if (cur === null) cur = "";
        i++;
        while (i < line.length && line[i] !== '"') {
          if (line[i] === "\\" && (line[i + 1] === '"' || line[i + 1] === "\\")) i++;
          cur += line[i]; i++;
        }
        if (i >= line.length) throw new CmdError('bash: unexpected end of line: there\'s a " with no closing "', 2);
        i++; continue;
      }
      if (c === "\\") { add(line[i + 1] || "", true); i += 2; continue; }
      if (c === " " || c === "\t") { push(); i++; continue; }
      if (c === "#" && cur === null) break;
      if (c === "|" || c === ";" || c === "<" || c === ">" || c === "&") {
        push();
        var two = line.slice(i, i + 2);
        if (two === ">>" || two === "&&" || two === "||") { tokens.push({ t: "op", v: two }); i += 2; continue; }
        if (c === "&") throw new CmdError("bash: running commands in the background (&) isn't part of this practice terminal", 2);
        tokens.push({ t: "op", v: c }); i++; continue;
      }
      add(c, false); i++;
    }
    push();
    return tokens;
  }

  // -------------------------------------------------------- option parser
  function getopt(cmd, args, flags, valued) {
    var o = {}, rest = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a === "--") { rest = rest.concat(args.slice(i + 1)); break; }
      if (a.indexOf("--") === 0) throw new CmdError(cmd + ": long options like '" + a + "' aren't part of this practice terminal. Try `man " + cmd + "`.");
      if (a.length > 1 && a[0] === "-") {
        for (var j = 1; j < a.length; j++) {
          var c = a[j];
          if (valued.indexOf(c) >= 0) {
            var v = a.slice(j + 1);
            if (!v) {
              if (i + 1 >= args.length) throw new CmdError(cmd + ": option requires an argument -- '" + c + "'");
              v = args[++i];
            }
            o[c] = v; break;
          } else if (flags.indexOf(c) >= 0) o[c] = true;
          else throw new CmdError(cmd + ": invalid option -- '" + c + "'");
        }
      } else rest.push(a);
    }
    return { o: o, rest: rest };
  }

  // Read the named files, or stdin when there are none.
  function inputs(sh, ctx, cmd, files) {
    if (!files.length) {
      if (ctx.stdin === null) throw waiting(cmd);
      return [{ name: null, text: ctx.stdin }];
    }
    var items = [];
    files.forEach(function (f) {
      if (f === "-") { items.push({ name: "-", text: ctx.stdin || "" }); return; }
      var x = sh.fs.get(resolve(sh.cwd, f));
      if (!x) ctx.err(cmd + ": " + f + ": No such file or directory");
      else if (x.dir) ctx.err(cmd + ": " + f + ": Is a directory");
      else items.push({ name: f, text: x.text });
    });
    return items;
  }
  function waiting(cmd) {
    var e = new CmdError("", 130);
    e.tip = "`" + cmd + "` is waiting for input, because you didn't give it a file name. " +
      "In a real terminal it would sit there until you pressed Ctrl+C. Give it a file, like `" + cmd + " notes/lab_notebook.md`, or send it something with a pipe `|`.";
    return e;
  }

  // ------------------------------------------------------------- commands
  var C = {};

  C.pwd = function (sh) { return sh.cwd + "\n"; };

  C.cd = function (sh, args) {
    if (args.length > 1) throw new CmdError("bash: cd: too many arguments");
    var target = args.length ? resolve(sh.cwd, args[0]) : HOME;
    var x = sh.fs.get(target);
    if (!x) throw new CmdError("bash: cd: " + args[0] + ": No such file or directory");
    if (!x.dir) throw new CmdError("bash: cd: " + args[0] + ": Not a directory");
    sh.cwd = target;
    return "";
  };

  C.ls = function (sh, args, ctx) {
    var g = getopt("ls", args, "alF1h", "");
    var targets = g.rest.length ? g.rest : ["."];
    var files = [], dirs = [];
    targets.forEach(function (t) {
      var p = resolve(sh.cwd, t), x = sh.fs.get(p);
      if (!x) ctx.err("ls: cannot access '" + t + "': No such file or directory");
      else if (x.dir) dirs.push([t, p]); else files.push([t, p]);
    });
    function entry(name, p) {
      var x = sh.fs.get(p);
      if (g.o.l) {
        var perm = x.dir ? (x.ro ? "dr-xr-xr-x" : "drwxr-xr-x") : (x.ro ? "-r--r--r--" : "-rw-r--r--");
        var size = x.dir ? 4096 : x.text.length;
        return perm + " 1 student lab " + String(size).padStart(6) + " Mar  6 09:14 " + name;
      }
      return name + (x.dir && (ctx.tty || g.o.F) ? "/" : "");
    }
    function block(names) {
      if (g.o.l || !ctx.tty || g.o["1"]) return names.join("\n");
      return names.join("  ");
    }
    var parts = [];
    if (files.length) parts.push(block(files.map(function (f) { return entry(f[0], f[1]); })));
    dirs.forEach(function (d) {
      var names = sh.fs.list(d[1]).filter(function (n) { return g.o.a || n[0] !== "."; });
      var lines = names.map(function (n) { return entry(n, (d[1] === "/" ? "" : d[1]) + "/" + n); });
      if (g.o.a) lines = [entry(".", d[1]), entry("..", parentOf(d[1]))].concat(lines);
      var body = block(lines);
      parts.push((targets.length > 1 ? d[0] + ":\n" : "") + body);
    });
    var out = parts.filter(function (s) { return s !== ""; }).join(targets.length > 1 ? "\n\n" : "\n");
    if (dirs.length + files.length < targets.length) ctx.code = 2;
    return out ? out + "\n" : "";
  };

  C.cat = function (sh, args, ctx) {
    var g = getopt("cat", args, "n", "");
    var text = inputs(sh, ctx, "cat", g.rest).map(function (i) { return i.text; }).join("");
    if (!g.o.n) return text;
    return joinLines(splitLines(text).map(function (l, i) { return String(i + 1).padStart(6) + "\t" + l; }));
  };

  function headTail(name) {
    return function (sh, args, ctx) {
      args = args.map(function (a) { return /^-\d+$/.test(a) ? "-n" + a.slice(1) : a; });
      var g = getopt(name, args, "", "n");
      var spec = g.o.n === undefined ? "10" : g.o.n;
      var fromStart = name === "tail" && spec[0] === "+";
      var n = parseInt(fromStart ? spec.slice(1) : spec, 10);
      if (isNaN(n) || n < 0) throw new CmdError(name + ": invalid number of lines: '" + spec + "'");
      var items = inputs(sh, ctx, name, g.rest);
      return items.map(function (it, idx) {
        var lines = splitLines(it.text), pick;
        if (name === "head") pick = lines.slice(0, n);
        else if (fromStart) pick = lines.slice(Math.max(n - 1, 0));
        else pick = n === 0 ? [] : lines.slice(-n);
        var title = items.length > 1 ? (idx ? "\n" : "") + "==> " + it.name + " <==\n" : "";
        return title + joinLines(pick);
      }).join("");
    };
  }
  C.head = headTail("head");
  C.tail = headTail("tail");

  C.wc = function (sh, args, ctx) {
    var g = getopt("wc", args, "lwc", "");
    var want = ["l", "w", "c"].filter(function (k) { return g.o[k]; });
    if (!want.length) want = ["l", "w", "c"];
    var rows = inputs(sh, ctx, "wc", g.rest).map(function (it) {
      var counts = {
        l: (it.text.match(/\n/g) || []).length,
        w: it.text.split(/\s+/).filter(Boolean).length,
        c: it.text.length,
      };
      return { name: it.name, nums: want.map(function (k) { return counts[k]; }) };
    });
    if (rows.length > 1) {
      rows.push({ name: "total", nums: want.map(function (_, i) {
        return rows.reduce(function (s, r) { return s + r.nums[i]; }, 0);
      }) });
    }
    var single = rows.length === 1 && want.length === 1;
    var width = single ? 0 : Math.max.apply(null, rows.map(function (r) {
      return Math.max.apply(null, r.nums.map(function (n) { return String(n).length; }));
    }));
    return joinLines(rows.map(function (r) {
      return r.nums.map(function (n) { return String(n).padStart(width); }).join(" ") + (r.name ? " " + r.name : "");
    }));
  };

  // grep's default patterns are "basic" regular expressions, where | + ? ( ) { }
  // are ordinary characters unless escaped. Translate to a JavaScript regex.
  function basicToJs(p) {
    var out = "";
    for (var i = 0; i < p.length; i++) {
      var c = p[i];
      if (c === "\\" && i + 1 < p.length) {
        var n = p[++i];
        out += "|+?(){}".indexOf(n) >= 0 ? n : "\\" + n;
      } else out += "|+?(){}".indexOf(c) >= 0 ? "\\" + c : c;
    }
    return out;
  }

  C.grep = function (sh, args, ctx) {
    var g = getopt("grep", args, "civnwEFhHlo", "e");
    var pattern = g.o.e !== undefined ? g.o.e : g.rest.shift();
    if (pattern === undefined) throw new CmdError("Usage: grep [OPTION]... PATTERNS [FILE]...", 2);
    var src = g.o.F ? pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : g.o.E ? pattern : basicToJs(pattern);
    if (g.o.w) src = "(?<![A-Za-z0-9_])(?:" + src + ")(?![A-Za-z0-9_])";
    var re;
    try { re = new RegExp(src, g.o.i ? "gi" : "g"); } catch (e) { throw new CmdError("grep: Invalid regular expression", 2); }
    var items = inputs(sh, ctx, "grep", g.rest);
    var prefix = (items.length > 1 && !g.o.h) || g.o.H;
    var out = [], any = false;
    items.forEach(function (it) {
      var count = 0;
      splitLines(it.text).forEach(function (line, idx) {
        re.lastIndex = 0;
        var hit = re.test(line);
        if (hit === !!g.o.v) return;
        count++; any = true;
        if (g.o.c || g.o.l) return;
        var lead = (prefix ? it.name + ":" : "") + (g.o.n ? idx + 1 + ":" : "");
        if (g.o.o && !g.o.v) {
          re.lastIndex = 0;
          (line.match(re) || []).forEach(function (m) { if (m) out.push(lead + m); });
        } else out.push(lead + line);
      });
      if (g.o.c) out.push((prefix ? it.name + ":" : "") + count);
      if (g.o.l && count) out.push(it.name || "(standard input)");
    });
    if (!any && ctx.code === 0) ctx.code = 1;
    return joinLines(out);
  };

  function parseList(cmd, spec) {
    var ranges = spec.split(",").map(function (part) {
      var m = /^(\d*)(-?)(\d*)$/.exec(part);
      if (!m || (!m[1] && !m[3])) throw new CmdError(cmd + ": invalid field value '" + part + "'");
      var a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : Infinity) : a;
      if (a === 0 || b === 0) throw new CmdError(cmd + ": fields are numbered from 1");
      return [a, b];
    });
    return function (n) { return ranges.some(function (r) { return n >= r[0] && n <= r[1]; }); };
  }

  C.cut = function (sh, args, ctx) {
    var g = getopt("cut", args, "s", "dfc");
    if (!g.o.f && !g.o.c) throw new CmdError("cut: you must specify a list of bytes, characters, or fields");
    var d = g.o.d === undefined ? "\t" : g.o.d;
    if (d.length !== 1) throw new CmdError("cut: the delimiter must be a single character");
    var pick = parseList("cut", g.o.f || g.o.c);
    var lines = [];
    inputs(sh, ctx, "cut", g.rest).forEach(function (it) {
      splitLines(it.text).forEach(function (line) {
        if (g.o.c) { lines.push(line.split("").filter(function (_, i) { return pick(i + 1); }).join("")); return; }
        if (line.indexOf(d) < 0) { if (!g.o.s) lines.push(line); return; }
        lines.push(line.split(d).filter(function (_, i) { return pick(i + 1); }).join(d));
      });
    });
    return joinLines(lines);
  };

  C.sort = function (sh, args, ctx) {
    var g = getopt("sort", args, "nrufb", "kt");
    var field = null;
    if (g.o.k) {
      var m = /^(\d+)/.exec(g.o.k);
      if (!m || +m[1] === 0) throw new CmdError("sort: invalid number at field start: invalid count at start of '" + g.o.k + "'", 2);
      field = +m[1];
    }
    function key(line) {
      if (!field) return line;
      var parts = g.o.t ? line.split(g.o.t) : line.trim().split(/\s+/);
      return parts[field - 1] || "";
    }
    function num(s) { var m = /^\s*-?\d*\.?\d+/.exec(s); return m ? parseFloat(m[0]) : 0; }
    function cmpKey(a, b) {
      var ka = key(a), kb = key(b);
      if (g.o.n) return num(ka) - num(kb);
      if (g.o.f) { ka = ka.toUpperCase(); kb = kb.toUpperCase(); }
      return cmpC(ka, kb);
    }
    var lines = [];
    inputs(sh, ctx, "sort", g.rest).forEach(function (it) { lines = lines.concat(splitLines(it.text)); });
    lines.sort(function (a, b) {
      var c = cmpKey(a, b) || (g.o.u ? 0 : cmpC(a, b));
      return g.o.r ? -c : c;
    });
    if (g.o.u) lines = lines.filter(function (l, i) { return i === 0 || cmpKey(lines[i - 1], l) !== 0; });
    return joinLines(lines);
  };

  C.uniq = function (sh, args, ctx) {
    var g = getopt("uniq", args, "cdui", "");
    var lines = splitLines(inputs(sh, ctx, "uniq", g.rest.slice(0, 1))[0].text);
    var groups = [];
    lines.forEach(function (l) {
      var last = groups[groups.length - 1];
      var same = last && (g.o.i ? last.line.toLowerCase() === l.toLowerCase() : last.line === l);
      if (same) last.n++; else groups.push({ line: l, n: 1 });
    });
    return joinLines(groups.filter(function (gr) {
      return (!g.o.d || gr.n > 1) && (!g.o.u || gr.n === 1);
    }).map(function (gr) { return g.o.c ? String(gr.n).padStart(7) + " " + gr.line : gr.line; }));
  };

  function trSet(s) {
    var chars = [], classes = { "[:upper:]": "A-Z", "[:lower:]": "a-z", "[:digit:]": "0-9", "[:space:]": " \t\n" };
    Object.keys(classes).forEach(function (k) { s = s.split(k).join(classes[k]); });
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "\\" && i + 1 < s.length) {
        var n = s[++i];
        c = n === "n" ? "\n" : n === "t" ? "\t" : n;
      }
      if (s[i + 1] === "-" && i + 2 < s.length) {
        var end = s[i + 2];
        for (var x = c.charCodeAt(0); x <= end.charCodeAt(0); x++) chars.push(String.fromCharCode(x));
        i += 2;
      } else chars.push(c);
    }
    return chars;
  }

  C.tr = function (sh, args, ctx) {
    var g = getopt("tr", args, "ds", "");
    var need = g.o.d && !g.o.s ? 1 : 2;
    if (g.rest.length < need) throw new CmdError("tr: missing operand\nTry 'tr --help' for more information.");
    if (g.rest.length > need) {
      var e = new CmdError("tr: extra operand '" + g.rest[need] + "'\nTry 'tr --help' for more information.");
      e.tip = "`tr` doesn't take a file name. It only reads what's piped into it, for example: `head -n 1 data/sample_sheet_FINAL_v3.csv | tr ',' '\\n'`";
      throw e;
    }
    if (ctx.stdin === null) throw waiting("tr");
    var s1 = trSet(g.rest[0]), s2 = need === 2 ? trSet(g.rest[1]) : [];
    var map = {};
    if (!g.o.d) s1.forEach(function (c, i) { map[c] = s2[Math.min(i, s2.length - 1)]; });
    var out = "", prev = null, squeeze = g.o.s ? (g.o.d ? s2 : s2.length ? s2 : s1) : [];
    for (var i = 0; i < ctx.stdin.length; i++) {
      var c = ctx.stdin[i];
      if (g.o.d && s1.indexOf(c) >= 0) continue;
      if (map[c] !== undefined) c = map[c];
      if (squeeze.indexOf(c) >= 0 && c === prev) continue;
      out += c; prev = c;
    }
    return out;
  };

  C.echo = function (sh, args) {
    var noNewline = args[0] === "-n";
    return (noNewline ? args.slice(1) : args).join(" ") + (noNewline ? "" : "\n");
  };

  C.mkdir = function (sh, args, ctx) {
    var g = getopt("mkdir", args, "p", "");
    if (!g.rest.length) throw new CmdError("mkdir: missing operand");
    g.rest.forEach(function (name) {
      var p = resolve(sh.cwd, name), chain = [];
      for (var q = p; q !== "/" && !sh.fs.get(q); q = parentOf(q)) chain.unshift(q);
      if (!chain.length) { if (!g.o.p) ctx.err("mkdir: cannot create directory '" + name + "': File exists"); return; }
      if (chain.length > 1 && !g.o.p) { ctx.err("mkdir: cannot create directory '" + name + "': No such file or directory"); return; }
      for (var i = 0; i < chain.length; i++) {
        if (!sh.fs.writable(parentOf(chain[i]))) { ctx.err("mkdir: cannot create directory '" + name + "': Permission denied"); return; }
        sh.fs.e[chain[i]] = { dir: true };
      }
    });
    return "";
  };

  C.touch = function (sh, args, ctx) {
    if (!args.length) throw new CmdError("touch: missing file operand");
    args.forEach(function (name) {
      var p = resolve(sh.cwd, name);
      if (sh.fs.get(p)) return;
      var err = sh.fs.write(p, "");
      if (err) ctx.err("touch: cannot touch '" + name + "': " + err);
    });
    return "";
  };

  C.rm = function (sh, args, ctx) {
    var g = getopt("rm", args, "rfi", "");
    if (!g.rest.length) throw new CmdError("rm: missing operand");
    g.rest.forEach(function (name) {
      var p = resolve(sh.cwd, name), x = sh.fs.get(p);
      if (!x) { if (!g.o.f) ctx.err("rm: cannot remove '" + name + "': No such file or directory"); return; }
      if (x.dir && !g.o.r) { ctx.err("rm: cannot remove '" + name + "': Is a directory"); return; }
      var locked = !sh.fs.writable(p) || !sh.fs.writable(parentOf(p)) || p === HOME || x.keep ||
        Object.keys(sh.fs.e).some(function (k) { return k.indexOf(p + "/") === 0 && (sh.fs.e[k].ro || sh.fs.e[k].keep); });
      if (locked) { ctx.err("rm: cannot remove '" + name + "': Permission denied"); return; }
      sh.fs.remove(p);
    });
    return "";
  };

  function copyOrMove(name) {
    return function (sh, args, ctx) {
      var g = getopt(name, args, "", "");
      if (g.rest.length !== 2) throw new CmdError(name + ": this practice terminal takes exactly two names: " + name + " FROM TO");
      var from = resolve(sh.cwd, g.rest[0]), to = resolve(sh.cwd, g.rest[1]), x = sh.fs.get(from);
      if (!x) throw new CmdError(name + ": cannot stat '" + g.rest[0] + "': No such file or directory");
      if (x.dir) throw new CmdError(name + ": this practice terminal can only " + (name === "cp" ? "copy" : "move") + " files, not folders");
      if (sh.fs.isDir(to)) to = (to === "/" ? "" : to) + "/" + baseName(from);
      var err = sh.fs.write(to, x.text);
      if (err) throw new CmdError(name + ": cannot create regular file '" + g.rest[1] + "': " + err);
      if (name === "mv") {
        if (!sh.fs.writable(from) || x.keep) { delete sh.fs.e[to]; throw new CmdError("mv: cannot move '" + g.rest[0] + "': Permission denied"); }
        sh.fs.remove(from);
      }
      return "";
    };
  }
  C.cp = copyOrMove("cp");
  C.mv = copyOrMove("mv");

  C.history = function (sh) {
    return joinLines(sh.history.map(function (h, i) { return String(i + 1).padStart(5) + "  " + h; }));
  };

  C.clear = function (sh, args, ctx) { ctx.clear = true; return ""; };

  var MAN = {
    pwd: "pwd: print the folder you're in (\"print working directory\").",
    ls: "ls [FOLDER]: list files.\n  -l  long listing (size, permissions)\n  -a  include hidden files (names starting with .)",
    cd: "cd FOLDER: move into a folder.\n  cd ..  up one folder\n  cd     back to your home folder (~)",
    cat: "cat FILE...: print whole files.\n  -n  number the lines",
    head: "head [FILE]: print the first 10 lines.\n  -n N  print the first N lines",
    tail: "tail [FILE]: print the last 10 lines.\n  -n N   print the last N lines\n  -n +N  print everything from line N on",
    wc: "wc [FILE]: count lines, words and characters.\n  -l  lines only\n  -w  words only\n  -c  characters only",
    grep: "grep PATTERN [FILE]: print lines that contain PATTERN.\n  -c  count matching lines\n  -v  lines that DON'T match\n  -i  ignore upper/lower case\n  -n  show line numbers\n  -w  match whole words only",
    cut: "cut -d CHAR -f LIST [FILE]: print chosen columns.\n  -d ,     columns are separated by commas\n  -f 3     column 3\n  -f 1,3   columns 1 and 3\n  -f 2-4   columns 2 to 4",
    sort: "sort [FILE]: sort lines alphabetically.\n  -n  sort as numbers\n  -r  reverse (biggest/last first)\n  -u  drop repeated lines\n  -t , -k 3  sort by column 3 of a comma-separated file",
    uniq: "uniq [FILE]: squash runs of identical lines into one. Use after sort.\n  -c  count how many times each line appears\n  -d  only print lines that are repeated",
    tr: "tr SET1 SET2: swap characters, reading from a pipe.\n  tr ',' '\\n'   commas become new lines\n  tr a-z A-Z    lower case to upper case\n  -d SET        delete those characters",
    echo: "echo TEXT: print TEXT.",
    mkdir: "mkdir FOLDER: make a folder.\n  -p  also make any missing parent folders",
    touch: "touch FILE: make an empty file.",
    rm: "rm FILE: delete a file. There is no undo and no trash can!\n  -r  delete a folder and everything in it",
    cp: "cp FROM TO: copy a file.",
    mv: "mv FROM TO: move or rename a file.",
    history: "history: list the commands you've typed.",
    clear: "clear: clear the screen (or press Ctrl+L).",
    man: "man COMMAND: show help for a command.",
  };
  C.man = function (sh, args) {
    if (!args.length) throw new CmdError("What manual page do you want?\nFor example, try 'man grep'.");
    var page = MAN[args[0]] || (sh.extraHelp && sh.extraHelp[args[0]]);
    if (!page) throw new CmdError("No manual entry for " + args[0]);
    return page + "\n";
  };
  C.help = function (sh) {
    var game = sh.extraHelp ? Object.keys(sh.extraHelp).map(function (k) { return "  " + sh.extraHelp[k]; }).join("\n") + "\n\n" : "";
    return "Game commands:\n" + game + "Terminal commands you can use here:\n  " +
      Object.keys(C).filter(function (k) { return k !== "help"; }).join("  ") +
      "\n\nTo learn about one, type man and its name, for example: man grep\n";
  };

  // Real commands this practice terminal doesn't have.
  var REAL_BUT_MISSING = ["awk", "sed", "less", "more", "nano", "vim", "vi", "emacs", "find", "python",
    "python3", "R", "Rscript", "ssh", "scp", "git", "sudo", "chmod", "curl", "wget", "tree", "diff",
    "paste", "join", "column", "file", "du", "df", "top", "zcat", "gzip", "tar", "open", "code"];

  // ------------------------------------------------------------------ shell
  function Shell(fs) {
    this.fs = fs;
    this.cwd = HOME;
    this.history = [];
    this.extra = {};      // game commands, added by the game engine
    this.extraHelp = null;
    this.onUnknown = null;
    this.lastRun = [];    // [{ name, args, code }] for the last line typed
  }

  Shell.prototype.expand = function (tok) {
    var v = tok.tilde ? resolveTildeOnly(tok.v) : tok.v;
    if (!tok.glob) return [v];
    var dirPart = v.lastIndexOf("/") >= 0 ? v.slice(0, v.lastIndexOf("/") + 1) : "";
    var pat = v.slice(dirPart.length);
    if (/[*?]/.test(dirPart)) return [v];
    var dir = resolve(this.cwd, dirPart || ".");
    if (!this.fs.isDir(dir)) return [v];
    var re = new RegExp("^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
    var hits = this.fs.list(dir).filter(function (n) { return re.test(n) && (n[0] !== "." || pat[0] === "."); });
    return hits.length ? hits.map(function (n) { return dirPart + n; }) : [v];
  };
  function resolveTildeOnly(v) { return v === "~" ? HOME : v.indexOf("~/") === 0 ? HOME + v.slice(1) : v; }

  // Run one line. Returns { chunks: [{ text, kind }], clear }.
  // kind is "out" (normal output), "err" (error), "tip" (a beginner tip) or "game".
  Shell.prototype.run = function (line) {
    var self = this, chunks = [], res = { chunks: chunks, clear: false };
    this.lastRun = [];
    // Phones and some keyboards turn ' and " into curly quotes, which bash doesn't treat as quotes.
    var straight = line.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"');
    if (straight !== line) {
      chunks.push({ text: "Your keyboard typed a curly quote (‘ ’ or “ ”). The terminal needs straight quotes (' or \"), so I switched them for you.", kind: "tip" });
      line = straight;
    }
    if (line.trim()) this.history.push(line);
    var tokens;
    try { tokens = tokenize(line); } catch (e) { chunks.push({ text: e.message, kind: "err" }); return res; }

    var seq = [[]], joins = [];
    tokens.forEach(function (t) {
      if (t.t === "op" && (t.v === ";" || t.v === "&&" || t.v === "||")) { seq.push([]); joins.push(t.v); }
      else seq[seq.length - 1].push(t);
    });
    var code = 0;
    for (var i = 0; i < seq.length; i++) {
      if (i > 0 && ((joins[i - 1] === "&&" && code !== 0) || (joins[i - 1] === "||" && code === 0))) continue;
      if (!seq[i].length) {
        if (i < seq.length - 1 || joins.length) { chunks.push({ text: "bash: syntax error near unexpected token `" + (joins[i] || joins[i - 1]) + "'", kind: "err" }); return res; }
        continue;
      }
      code = this.pipeline(seq[i], res);
    }
    return res;
  };

  Shell.prototype.pipeline = function (tokens, res) {
    var self = this, chunks = res.chunks;
    var segs = [[]];
    tokens.forEach(function (t) { if (t.t === "op" && t.v === "|") segs.push([]); else segs[segs.length - 1].push(t); });
    var cmds = [];
    for (var s = 0; s < segs.length; s++) {
      var words = [], redirs = [], seg = segs[s];
      for (var i = 0; i < seg.length; i++) {
        var t = seg[i];
        if (t.t === "op") {
          var target = seg[i + 1];
          if (!target || target.t !== "w") {
            chunks.push({ text: "bash: syntax error near unexpected token `" + (target ? target.v : s < segs.length - 1 ? "|" : "newline") + "'", kind: "err" });
            return 2;
          }
          redirs.push({ op: t.v, path: resolveTildeOnly(target.v) }); i++;
        } else words = words.concat(this.expand(t));
      }
      if (!words.length) {
        chunks.push({ text: "bash: syntax error near unexpected token `" + (segs.length > 1 ? "|" : "newline") + "'", kind: "err" });
        return 2;
      }
      cmds.push({ words: words, redirs: redirs });
    }

    var stdin = null, code = 0;
    for (var c = 0; c < cmds.length; c++) {
      var cmd = cmds[c], last = c === cmds.length - 1, outFile = null, failed = false;
      var input = stdin;
      for (var r = 0; r < cmd.redirs.length; r++) {
        var rd = cmd.redirs[r], p = resolve(this.cwd, rd.path);
        if (rd.op === "<") {
          var x = this.fs.get(p);
          if (!x || x.dir) { chunks.push({ text: "bash: " + rd.path + ": " + (x ? "Is a directory" : "No such file or directory"), kind: "err" }); failed = true; break; }
          input = x.text;
        } else {
          // Like bash, ">" empties the file before the command even starts.
          var err = this.fs.write(p, "", rd.op === ">>");
          if (err) { chunks.push({ text: "bash: " + rd.path + ": " + err, kind: "err" }); failed = true; break; }
          outFile = p;
        }
      }
      if (failed) { stdin = ""; code = 1; continue; }
      var result = this.exec(cmd.words, input, last && !outFile, chunks, res);
      code = result.code;
      if (outFile) { this.fs.write(outFile, result.out, true); stdin = ""; }
      else if (last) { if (result.out) chunks.push({ text: result.out.replace(/\n$/, ""), kind: result.kind || "out" }); }
      else stdin = result.out;
    }
    return code;
  };

  Shell.prototype.exec = function (words, stdin, tty, chunks, res) {
    var name = words[0], args = words.slice(1);
    var ctx = {
      stdin: stdin, tty: tty, code: 0, clear: false,
      err: function (m) { chunks.push({ text: m, kind: "err" }); ctx.code = 1; },
    };
    var out = "", kind = "out";
    try {
      if (this.extra[name]) {
        var g = this.extra[name](args, this);
        out = g.out ? g.out + "\n" : ""; kind = g.kind || "game"; ctx.code = g.code || 0;
      } else if (C[name]) {
        out = C[name](this, args, ctx);
      } else {
        this.unknown(name, chunks);
        ctx.code = 127;
      }
    } catch (e) {
      if (!(e instanceof CmdError)) throw e;
      if (e.message) chunks.push({ text: e.message, kind: "err" });
      if (e.tip) chunks.push({ text: e.tip, kind: "tip" });
      ctx.code = e.code;
    }
    if (ctx.clear) { res.clear = true; chunks.length = 0; }
    this.lastRun.push({ name: name, args: args, code: ctx.code });
    return { out: out, code: ctx.code, kind: kind };
  };

  Shell.prototype.unknown = function (name, chunks) {
    if (REAL_BUT_MISSING.indexOf(name) >= 0) {
      chunks.push({ text: "`" + name + "` is a real command, but it isn't part of this practice terminal. Type `help` to see what is.", kind: "tip" });
      return;
    }
    chunks.push({ text: "bash: " + name + ": command not found", kind: "err" });
    var tip = null, lower = name.toLowerCase();
    if (/^cd\.\.?\/?$/.test(name)) tip = "Put a space between the command and the folder: `cd ..`";
    else if (lower !== name && (C[lower] || this.extra[lower])) tip = "Commands are case-sensitive. Try `" + lower + "`.";
    else if (this.nearMiss(name)) tip = "Did you mean `" + this.nearMiss(name) + "`?";
    else if (this.onUnknown) tip = this.onUnknown(name);
    if (tip) chunks.push({ text: tip, kind: "tip" });
  };

  // A known command one typo away (a letter added, missing, changed or swapped), if any.
  Shell.prototype.nearMiss = function (name) {
    if (name.length < 2 || /^\d+$/.test(name)) return null;
    var names = Object.keys(C).concat(Object.keys(this.extra));
    function oneOff(a, b) {
      if (Math.abs(a.length - b.length) > 1 || a === b) return false;
      var i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      if (a.length === b.length) {
        return a.slice(i + 1) === b.slice(i + 1) ||
          (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
      }
      return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
    }
    for (var k = 0; k < names.length; k++) if (oneOff(name, names[k])) return names[k];
    return null;
  };

  // Tab completion of command names (first word) and file paths.
  Shell.prototype.complete = function (line) {
    var m = /(^|\s)(\S*)$/.exec(line);
    var word = m[2], before = line.slice(0, line.length - word.length);
    var isCommand = !before.trim() || /[|;&]\s*$/.test(before);
    var options, prefix, dirPart = "";
    if (isCommand && word.indexOf("/") < 0) {
      prefix = word;
      options = Object.keys(C).concat(Object.keys(this.extra)).filter(function (n) { return n.indexOf(word) === 0; }).sort();
      options = options.map(function (n) { return { name: n, dir: false }; });
    } else {
      dirPart = word.lastIndexOf("/") >= 0 ? word.slice(0, word.lastIndexOf("/") + 1) : "";
      prefix = word.slice(dirPart.length);
      var dir = resolve(this.cwd, resolveTildeOnly(dirPart) || ".");
      if (!this.fs.isDir(dir)) return { line: line, options: [] };
      var self = this;
      options = this.fs.list(dir).filter(function (n) { return n.indexOf(prefix) === 0 && (n[0] !== "." || prefix[0] === "."); })
        .map(function (n) { return { name: n, dir: self.fs.isDir((dir === "/" ? "" : dir) + "/" + n) }; });
    }
    if (!options.length) return { line: line, options: [] };
    if (options.length === 1) {
      var o = options[0];
      return { line: before + dirPart + o.name + (o.dir ? "/" : " "), options: [] };
    }
    var common = options.reduce(function (acc, o) {
      var k = 0;
      while (k < acc.length && acc[k] === o.name[k]) k++;
      return acc.slice(0, k);
    }, options[0].name);
    return {
      line: before + dirPart + common,
      options: common.length > prefix.length ? [] : options.map(function (o) { return o.name + (o.dir ? "/" : ""); }),
    };
  };

  Shell.prototype.prompt = function () { return "student@lab:" + pretty(this.cwd) + "$"; };

  TL.FS = FS;
  TL.Shell = Shell;
  TL.resolvePath = resolve;
})();
