/* The worksheet pages: a Learning Kangaroo sheet (#LK code, Kip, two-sided, black and white) with a
   straight ruled grid, eight big boxes across. For each character the first boxes add one stroke at a time
   (the new stroke black with a dot where it starts, the earlier ones grey); the rest are empty, for the
   child to write alone. Up to 5 strokes takes one row of 8; more takes two rows (16), or three past 15.
   Pages are Letter portrait SVG, 850 x 1100 units (1/100 inch).
   Works in the browser (window.HZDraw) and in Node. */
(function (root) {
  "use strict";
  const W = 850, H = 1100, INK = "#111", DONE = "#b4b4b4";
  // the header at the top left of every page (one place to change it)
  const NAME = "Learning Chinese strokes as kangaroos";
  const COLS = 8, LEFT = 35, CELL = 97.5, RIGHT = LEFT + COLS * CELL;
  const TOP = 96, BOTTOM = 1030, LABEL = 18, GAP = 4;   // the rows go between TOP and BOTTOM; the saying sits under them
  const f = n => Math.round(n * 10) / 10;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- text: Playpen Sans for words, LXGW WenKai (kai) for Chinese ----------
  const FONTS = "'Playpen Sans', 'Segoe Print', 'Bradley Hand', 'WenKai Sub', 'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', 'Noto Sans SC', sans-serif";
  function text(x, y, s, o = {}) {
    return `<text x="${f(x)}" y="${f(y)}" lang="zh-Hans" text-anchor="${o.anchor || "start"}" font-family="${FONTS}" font-size="${o.size || 20}" font-weight="${o.weight || 500}" fill="${o.fill || INK}">${esc(s)}</text>`;
  }

  // ---------- Kip: the one hand-drawn thing on the page (copied from Learning Kangaroo js/kangaroo.js) ----------
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const deg = a => a * Math.PI / 180;
  const wave = amt => { const p1 = rnd() * 6.3, p2 = rnd() * 6.3, k1 = 28 + rnd() * 20, k2 = 11 + rnd() * 8; return s => amt * (0.7 * Math.sin(s / k1 + p1) + 0.5 * Math.sin(s / k2 + p2)); };
  function sketchPts(pts, closed, amt) {
    const n = pts.length, segs = closed ? n : n - 1, wv = wave(amt), out = []; let run = 0;
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.max(1, Math.round(len / 12)), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      for (let j = 0; j < k; j++) { const t = j / k, d = wv(run + len * t); out.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d]); }
      run += len;
    }
    if (!closed) out.push([pts[n - 1][0] + (rnd() - 0.5) * amt, pts[n - 1][1] + (rnd() - 0.5) * amt]);
    return out;
  }
  const dOf = (pts, closed) => "M" + pts.map(p => f(p[0]) + " " + f(p[1])).join(" L") + (closed ? " Z" : "");
  function sketch(pts, closed, o = {}) {
    const w = o.w, amt = Math.min(1.4, 0.4 + w * 0.22);
    let out = `<path d="${dOf(sketchPts(pts, closed, amt), closed)}" fill="${o.fill || "none"}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (w >= 2) out += `<path d="${dOf(sketchPts(pts, closed, amt * 1.3), closed)}" fill="none" stroke="${INK}" stroke-width="${f(w * 0.45)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>`;
    return out;
  }
  const ellPts = (x, y, rx, ry, rot = 0) => { const n = Math.max(18, Math.round((rx + ry) / 3)), r = deg(rot), out = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, px = Math.cos(a) * rx, py = Math.sin(a) * ry; out.push([x + px * Math.cos(r) - py * Math.sin(r), y + px * Math.sin(r) + py * Math.cos(r)]); } return out; };
  function kangaroo(x, y, s) {   // our own simple kangaroo, facing right, feet on y, about s tall
    const k = s / 100, w = Math.max(2.2, 3.6 * Math.min(1, k * 1.4));
    const P = (px, py) => [x + (px - 30) * k, y - 100 * k + py * k];
    const E = (px, py, rx, ry, rot) => { const [cx, cy] = P(px, py); return sketch(ellPts(cx, cy, rx * k, ry * k, rot), true, { fill: "#fff", w }); };
    return sketch([P(28, 72), P(-14, 99), P(30, 88)], true, { w, fill: "#fff" })
      + E(52, 13, 3.5, 10, -12) + E(58, 13, 3.5, 10, 8)
      + E(42, 60, 19, 29, -14) + E(36, 82, 16, 14, 0)
      + sketch([P(30, 93), P(72, 99), P(28, 99)], true, { w, fill: "#fff" })
      + E(57, 27, 11, 9, 10) + sketch([P(64, 26), P(72, 31), P(64, 33)], false, { w })
      + `<circle cx="${f(P(58, 24)[0])}" cy="${f(P(58, 24)[1])}" r="${f(Math.max(1.6, 2 * k))}" fill="${INK}"/>`
      + sketch([P(52, 50), P(62, 58), P(66, 63)], false, { w });
  }

  // ---------- characters, drawn from their stroke outlines (1024 units, y upwards) ----------
  const place = (x, y, size) => `translate(${f(x)} ${f(y)}) scale(${(size / 1024).toFixed(5)}) translate(0 900) scale(1 -1)`;
  const paths = (list, fill) => list.map(d => `<path d="${d}" fill="${fill}"/>`).join("");
  // the character up to stroke k: earlier strokes grey, stroke k black, with a dot where the pen starts
  function step(c, k, x, y, size) {
    const [sx, sy] = c.medians[k][0];
    return `<g transform="${place(x, y, size)}">${paths(c.strokes.slice(0, k), DONE)}${paths([c.strokes[k]], INK)}`
      + `<circle cx="${sx}" cy="${sy}" r="34" fill="#fff" stroke="${INK}" stroke-width="14"/></g>`;
  }

  // ---------- the ruled grid: straight lines only ----------
  // returns the dashed 田字格 guides (drawn under the characters) and the box lines (drawn over them)
  function grid(y, rows) {
    let guides = "", boxes = "";
    const width = COLS * CELL, height = rows * CELL;
    for (let r = 0; r < rows; r++) guides += `M${LEFT} ${f(y + (r + 0.5) * CELL)}h${width}`;
    for (let k = 0; k < COLS; k++) guides += `M${f(LEFT + (k + 0.5) * CELL)} ${f(y)}v${f(height)}`;
    for (let r = 1; r < rows; r++) boxes += `M${LEFT} ${f(y + r * CELL)}h${width}`;
    for (let k = 1; k < COLS; k++) boxes += `M${f(LEFT + k * CELL)} ${f(y)}v${f(height)}`;
    return {
      guides: `<path d="${guides}" fill="none" stroke="#bbb" stroke-width="0.9" stroke-dasharray="4 4"/>`,
      lines: `<path d="${boxes}" fill="none" stroke="#333" stroke-width="1.2"/>`
        + `<rect x="${LEFT}" y="${f(y)}" width="${width}" height="${f(height)}" fill="none" stroke="${INK}" stroke-width="2.2"/>`,
    };
  }

  // ---------- options (set by the page; the defaults are the printed defaults) ----------
  //   english: show the English line under the blurb (off by default)
  //   ghost:   the character drawn at 25% in every empty box, to trace from (off by default)
  const options = { english: false, ghost: false };

  // ---------- page parts ----------
  function head(code, side, title, blank) {
    return text(LEFT, 40, `Writing Chinese Worksheet #LK-${code} · ${side === 1 ? "正面" : "背面"}`, { size: 19, weight: 700 })
      + text(RIGHT, 40, "姓名 ____________", { size: 18, anchor: "end" })
      + kangaroo(52, 88, 40)
      + text(82, 80, title, { size: 22, weight: 700 })
      + text(RIGHT, 80, blank ? "写一写你喜欢的字。" : "看笔顺，自己写。", { size: 13, anchor: "end", fill: "#333" });
  }
  // one character: a thin label (the character, pinyin, two words), then its rows of boxes
  function block(data, ch, rows, y) {
    const c = data.chars[ch], top = y + LABEL, g = grid(top, rows), pad = 6;
    let o = text(LEFT + 2, y + 13, c.ch || ch, { size: 17, weight: 700 }) + text(LEFT + 28, y + 13, c.py, { size: 15, weight: 700 });
    if (c.words.length) o += text(RIGHT - 2, y + 13, c.words.join("　"), { size: 14, anchor: "end", fill: "#444" });
    o += g.guides;
    c.strokes.forEach((d, k) => { o += step(c, k, LEFT + (k % COLS) * CELL + pad, top + Math.floor(k / COLS) * CELL + pad, CELL - 2 * pad); });
    if (options.ghost) {   // the rest of the boxes: the character at 25%, to trace from
      for (let k = c.strokes.length; k < rows * COLS; k++) {
        const x = LEFT + (k % COLS) * CELL + pad, yy = top + Math.floor(k / COLS) * CELL + pad;
        o += `<g opacity="0.25">` + `<g transform="${place(x, yy, CELL - 2 * pad)}">${paths(c.strokes, INK)}</g></g>`;
      }
    }
    o += g.lines;
    o += `<rect x="${LEFT}" y="${f(y)}" width="${COLS * CELL}" height="${f(LABEL + rows * CELL)}" fill="transparent"/>`;   // a tap plays it on screen
    return `<g data-ch="${esc(ch)}">${o}</g>`;
  }
  // the spare side of a last sheet: empty boxes to write in
  function freeBoxes() {
    const g = grid(TOP, Math.floor((BOTTOM - TOP) / CELL));
    return g.guides + g.lines;
  }

  // ---------- pages and sheets ----------
  // rows of eight a character needs: one for up to 5 strokes, else two, and always at least one empty box
  const rowsFor = strokes => (strokes <= 5 ? 1 : Math.max(2, Math.ceil((strokes + 1) / COLS)));
  const tall = rows => LABEL + rows * CELL + GAP;
  // fills pages in order: [[{ ch, rows }, …], …]
  function paginate(data, chars) {
    const count = ch => data.chars[ch].strokes.length, out = [];
    let list = [], used = 0;
    for (const ch of chars) {
      const rows = rowsFor(count(ch));
      if (list.length && used + tall(rows) > BOTTOM - TOP) { out.push(list); list = []; used = 0; }
      list.push({ ch, rows }); used += tall(rows);
    }
    if (list.length) out.push(list);
    // room left on a page becomes extra rows for the characters with the fewest empty boxes
    const empty = b => b.rows * COLS - count(b.ch);
    out.forEach(page => {
      let spare = BOTTOM - TOP - page.reduce((sum, b) => sum + tall(b.rows), 0);
      for (; spare >= CELL; spare -= CELL) page.reduce((a, b) => (empty(b) < empty(a) ? b : a)).rows++;
    });
    return out;
  }
  // the script: "simplified" (the default) or "traditional". The traditional view uses the traditional
  // records (data.trad, same keys); each script has its own sheets, because a traditional character can
  // have a different number of strokes and so needs different rows.
  const view = (data, script) => (script === "traditional" && data.trad ? { ...data, chars: data.trad } : data);
  const SCRIPT_NAME = { simplified: "简体", traditional: "繁體" };
  // a sheet is one piece of paper: { code, title, chars, pages: [front, back], script }
  // groups (optional): lists of characters that each start a new sheet, e.g. one per photographed book page
  function toSheets(data, chars, code, title, script, groups) {
    const v = view(data, script), out = [];
    const runs = groups ? groups.map(g => paginate(v, g)) : [paginate(v, chars)];
    for (const all of runs) for (let i = 0; i < all.length; i += 2) {
      const pages = [all[i], all[i + 1] || []], list = pages.flat().map(b => b.ch), n = out.length + 1;
      const suffix = script === "traditional" ? "-T" : "";   // simplified keeps its codes; traditional adds -T
      out.push({ code: `${code}-${String(n).padStart(2, "0")}${suffix}`, title: title(n, list) + " · " + SCRIPT_NAME[script || "simplified"], chars: list, pages, script: script || "simplified" });
    }
    return out;
  }
  const label = id => (String(id)[0] === 'G' ? 'Graded ' + String(id).slice(1) : 'Level ' + id);
  const cnLabel = id => (String(id)[0] === 'G' ? '分级' + ['零', '一', '二', '三', '四', '五'][Number(String(id).slice(1))] : '第' + ['零', '一', '二', '三', '四', '五'][Number(id)] + '级');
  const sheetsOf = (data, levelId, script) => {
    const level = data.levels.find(l => l.id === levelId);
    return toSheets(data, [...level.chars], `HZ${levelId}`, n => `会写字 · ${cnLabel(levelId)} · 第${n}张`, script, level.sheets && level.sheets.map(g => [...g]));
  };
  // sheets for any characters the data has
  const customSheets = (data, chars, script, code) => {
    const shown = ch => view(data, script).chars[ch].ch || ch;   // the title names the characters as printed
    return toSheets(data, [...chars].filter(ch => data.chars[ch]), code || "HZX", (n, list) => "会写字 · " + list.slice(0, 8).map(shown).join("") + (list.length > 8 ? "…" : ""), script);
  };
  // the fun line at the foot of each page: the sheet's own saying, else one from the bank
  function saying(data, sheet) {
    const code = sheet.code.replace(/-T$/, ''), all = data.sayings;
    // a sheet without its own saying (a picked set) takes one from the bank by its code, so sheets differ
    const s = all && (all.sheets[code] || all.bank[[...code].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100003, 7) % all.bank.length]);
    if (!s) return "";
    return text(LEFT, 1062, s.zh, { size: 19, weight: 700 }) + (options.english ? text(LEFT, 1084, s.en, { size: 13, fill: "#333" }) : "");
  }
  function page(data0, sheet, side) {   // side 1 = front, 2 = back
    seed = 7 + side;
    const data = view(data0, sheet.script), list = sheet.pages[side - 1];
    let y = TOP, body = "";
    list.forEach(b => { body += block(data, b.ch, b.rows, y); y += tall(b.rows); });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="8.5in" height="11in">
<rect width="${W}" height="${H}" fill="#fff"/>
${head(sheet.code, side, sheet.title, !list.length)}
${list.length ? body : freeBoxes()}
${saying(data, sheet)}
</svg>`;
  }
  const pages = (data, sheets) => sheets.flatMap(s => [page(data, s, 1), page(data, s, 2)]);
  // the sheets of a level in one script, with the script's own rows

  const api = { rowsFor, paginate, label, view, SCRIPT_NAME, sheetsOf, customSheets, page, pages, options };
  root.HZDraw = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
