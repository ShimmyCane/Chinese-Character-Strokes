/* The worksheet pages, in the Learning Kangaroo look (hand-drawn lines, Kip the kangaroo, black and white).
   The layout copies a school 会写字 page: per character a pinyin box, the character, 部首 / 笔画 / 结构 / 形近字,
   the stroke order one stroke at a time, and a row of eight boxes (trace 3, copy 1, trace 2, copy 2),
   then 写法, 组词 and 造句. Four characters a page, so eight on one two-sided sheet.
   Pages are Letter portrait SVG, 850 x 1100 units (1/100 inch). The drawing code is copied from
   Learning Kangaroo js/kangaroo.js. Works in the browser (window.HZDraw) and in Node. */
(function (root) {
  "use strict";
  const W = 850, H = 1100, INK = "#111", TRACE = "#c4c4c4";
  const NAME = "Learning Kangaroo";
  const f = n => Math.round(n * 10) / 10;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const deg = a => a * Math.PI / 180;

  // ---------- hand-drawn look: every line twice, a little off, with a gentle wobble (fixed seed per page) ----------
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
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
    const w = o.w == null ? 4 : o.w, c = o.c || INK, amt = Math.min(1.4, 0.4 + w * 0.22);
    let out = `<path d="${dOf(sketchPts(pts, closed, amt), closed)}" fill="${o.fill || "none"}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}/>`;
    if (!o.dash && w >= 2) out += `<path d="${dOf(sketchPts(pts, closed, amt * 1.3), closed)}" fill="none" stroke="${c}" stroke-width="${f(w * 0.45)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>`;
    return out;
  }
  const path = (pts, o = {}) => sketch(pts, !!o.close, o);
  const ellPts = (x, y, rx, ry, rot = 0) => { const n = Math.max(18, Math.round((rx + ry) / 3)), r = deg(rot), out = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, px = Math.cos(a) * rx, py = Math.sin(a) * ry; out.push([x + px * Math.cos(r) - py * Math.sin(r), y + px * Math.sin(r) + py * Math.cos(r)]); } return out; };
  function roundRectPts(x, y, w, h, r) {
    const out = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 5; i++) { const a = deg(a0 + i * 18); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    arc(x + w - r, y + r, -90); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, 90); arc(x + r, y + r, 180);
    return out;
  }
  const rect = (x, y, w, h, o = {}) => sketch(roundRectPts(x, y, w, h, o.rx || 0), true, o);
  const line = (x1, y1, x2, y2, o = {}) => `<path d="M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}" fill="none" stroke="${o.c || "#333"}" stroke-width="${o.w || 1.2}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}/>`;

  // ---------- text: Playpen Sans for words, LXGW WenKai (kai) for Chinese ----------
  const FONTS = "'Playpen Sans', 'Segoe Print', 'Bradley Hand', 'WenKai Sub', 'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', 'Noto Sans SC', sans-serif";
  function text(x, y, s, o = {}) {
    return `<text x="${f(x)}" y="${f(y)}" lang="zh-Hans" text-anchor="${o.anchor || "start"}" font-family="${FONTS}" font-size="${o.size || 20}" font-weight="${o.weight || 500}" fill="${o.fill || INK}"${o.fit ? ` textLength="${f(o.fit)}" lengthAdjust="spacingAndGlyphs"` : ""}>${esc(s)}</text>`;
  }
  function kangaroo(x, y, s) {   // Kip: our own simple kangaroo, facing right, feet on y, about s tall
    const k = s / 100, w = Math.max(2.2, 3.6 * Math.min(1, k * 1.4));
    const P = (px, py) => [x + (px - 30) * k, y - 100 * k + py * k];
    const E = (px, py, rx, ry, rot) => { const [cx, cy] = P(px, py); return sketch(ellPts(cx, cy, rx * k, ry * k, rot), true, { fill: "#fff", w }); };
    return path([P(28, 72), P(-14, 99), P(30, 88)], { w, close: true, fill: "#fff" })
      + E(52, 13, 3.5, 10, -12) + E(58, 13, 3.5, 10, 8)
      + E(42, 60, 19, 29, -14) + E(36, 82, 16, 14, 0)
      + path([P(30, 93), P(72, 99), P(28, 99)], { w, close: true, fill: "#fff" })
      + E(57, 27, 11, 9, 10) + path([P(64, 26), P(72, 31), P(64, 33)], { w })
      + `<circle cx="${f(P(58, 24)[0])}" cy="${f(P(58, 24)[1])}" r="${f(Math.max(1.6, 2 * k))}" fill="${INK}"/>`
      + path([P(52, 50), P(62, 58), P(66, 63)], { w });
  }

  // ---------- characters, drawn from their stroke outlines (1024 units, y upwards) ----------
  const place = (x, y, size) => `translate(${f(x)} ${f(y)}) scale(${(size / 1024).toFixed(5)}) translate(0 900) scale(1 -1)`;
  const paths = (list, fill) => list.map(d => `<path d="${d}"${fill ? ` fill="${fill}"` : ""}/>`).join("");
  function glyph(c, x, y, size, o = {}) {
    const n = o.count || c.strokes.length, shown = c.strokes.slice(0, n);
    const body = o.last ? paths(shown.slice(0, -1), o.fill || INK) + paths(shown.slice(-1), o.last) : paths(shown, o.fill || INK);
    return `<g transform="${place(x, y, size)}">${body}</g>`;
  }
  // the dotted outline round a character, as on the school sheet: a wide dashed line with a white middle
  function halo(c, x, y, size, under) {
    return `<g transform="${place(x, y, size)}" stroke-linejoin="round" stroke-linecap="butt">`
      + `<g fill="none" stroke="#8a8a8a" stroke-width="150" stroke-dasharray="48 30">${paths(c.strokes)}</g>`
      + `<g fill="${under || "#fff"}" stroke="${under || "#fff"}" stroke-width="112">${paths(c.strokes)}</g></g>`;
  }
  const tian = (x, y, w, h) => line(x + w / 2, y + 2, x + w / 2, y + h - 2, { c: "#aaa", w: 0.9, dash: "4 4" }) + line(x + 2, y + h / 2, x + w - 2, y + h / 2, { c: "#aaa", w: 0.9, dash: "4 4" });

  // ---------- page parts ----------
  const LEFT = 35, COL_B = 139, COL_C = 259, RIGHT = 815, BOX = (RIGHT - COL_C) / 8;
  const TRACED = [true, true, true, false, true, true, false, false];   // 描3 临1 描2 临2
  const TOP = 204, STEP = 214;

  function head(code, side, title, blank) {
    return text(40, 48, `${NAME} #LK-${code} · ${side === 1 ? "front" : "back"}`, { size: 19, weight: 700 })
      + text(810, 48, "Name ____________", { size: 22, anchor: "end" })
      + kangaroo(66, 130, 62)
      + text(108, 100, title, { size: 33, weight: 700 })
      + text(108, 130, blank ? "Write any characters you like.  写一写你喜欢的字。" : "Look at the stroke order. Trace the grey ones, then write your own.  看笔顺，先描后临。", { size: 15.5, fill: "#333" });
  }
  function columnHeads() {
    const bar = (x1, x2, label) => rect(x1 + 3, 146, x2 - x1 - 6, 24, { rx: 8, w: 1.6, fill: "#eee" }) + text((x1 + x2) / 2, 164, label, { size: 17, anchor: "middle", weight: 700 });
    const brace = (from, to, label) => {   // the dotted bracket over a group of boxes
      const x1 = COL_C + from * BOX + 4, x2 = COL_C + to * BOX - 4, m = (x1 + x2) / 2, half = 24;
      return path([[x1, 200], [x1 + 5, 190], [m - half, 188]], { w: 1.2, c: "#555", dash: "2 4" })
        + path([[m + half, 188], [x2 - 5, 190], [x2, 200]], { w: 1.2, c: "#555", dash: "2 4" })
        + text(m, 193, label, { size: 14, anchor: "middle" });
    };
    return bar(LEFT, COL_B, "看一看") + bar(COL_B, COL_C, "学一学") + bar(COL_C, COL_C + 4 * BOX, "基础练") + bar(COL_C + 4 * BOX, RIGHT, "强化练")
      + brace(0, 3, "描3个") + brace(3, 4, "临1个") + brace(4, 6, "描2个") + brace(6, 8, "临2个");
  }
  function block(ch, c, y) {
    let o = "";
    // 看一看: pinyin on its four lines, then the character
    [10, 20, 30].forEach(dy => { o += line(LEFT + 6, y + dy, COL_B - 6, y + dy, { c: "#999", w: 0.8, dash: "3 3" }); });
    o += text((LEFT + COL_B) / 2, y + 29, c.py, { size: 24, anchor: "middle" }) + line(LEFT, y + 40, COL_B, y + 40);
    o += `<rect x="${LEFT + 5}" y="${y + 45}" width="94" height="94" fill="#e8e8e8"/>`;
    o += halo(c, LEFT + 13, y + 53, 78, "#fff") + tian(LEFT + 5, y + 45, 94, 94) + glyph(c, LEFT + 13, y + 53, 78);
    // 学一学
    [["部首", c.rad], ["笔画", c.strokes.length], ["结构", c.struct], ["形近字", c.like || "—"]].forEach(([k, v], i) => {
      o += text(COL_B + 7, y + 30 + i * 32, k + "：" + v, { size: 17 });
    });
    // 笔顺: one more stroke each time
    const n = c.strokes.length, size = Math.min(42, (RIGHT - COL_C - 62) / n);
    o += text(COL_C + 7, y + 26, "笔顺：", { size: 15, weight: 700 });
    for (let i = 0; i < n; i++) o += glyph(c, COL_C + 54 + i * size, y + (74 - size) / 2 + 3, size, { count: i + 1, fill: "#8a8a8a", last: INK });
    // eight boxes
    for (let k = 0; k < 8; k++) {
      const x = COL_C + k * BOX, gs = 58, gx = x + (BOX - gs) / 2, gy = y + 74 + (70 - gs) / 2;
      o += halo(c, gx, gy, gs) + (TRACED[k] ? glyph(c, gx, gy, gs, { fill: TRACE }) : "") + tian(x, y + 74, BOX, 70);
      if (k) o += line(x, y + 74, x, y + 144);
    }
    o += line(COL_B, y, COL_B, y + 144) + line(COL_C, y, COL_C, y + 144) + line(COL_C, y + 74, RIGHT, y + 74);
    o += rect(LEFT, y, RIGHT - LEFT, 144, { rx: 6, w: 2.2 });
    // 写法, 组词, 造句
    o += text(LEFT + 6, y + 166, "写法：", { size: 16, weight: 700 }) + text(LEFT + 56, y + 166, c.tip, { size: 16 });
    o += text(LEFT + 6, y + 190, "组词：", { size: 16, weight: 700 }) + text(LEFT + 56, y + 190, c.words.join("　"), { size: 16 });
    o += text(COL_C + 40, y + 190, "造句：", { size: 16, weight: 700 }) + text(COL_C + 90, y + 190, c.say, { size: 16 });
    o += `<rect x="${LEFT}" y="${y}" width="${COL_B - LEFT}" height="144" fill="transparent"/>`;   // a tap here plays it on screen
    return `<g data-ch="${esc(ch)}">${o}</g>`;
  }
  // the spare side of the last sheet: empty boxes to write in
  function freeBoxes() {
    let o = text(425, 196, "Your page! 自己写一写", { size: 34, anchor: "middle", weight: 700 });
    const s = 92, x0 = (W - s * 8) / 2;
    for (let r = 0; r < 8; r++) {
      for (let k = 0; k < 8; k++) o += tian(x0 + k * s, 230 + r * 102, s, s) + line(x0 + k * s, 230 + r * 102, x0 + k * s, 230 + r * 102 + s);
      o += line(x0 + 8 * s, 230 + r * 102, x0 + 8 * s, 230 + r * 102 + s) + rect(x0, 230 + r * 102, 8 * s, s, { w: 2.2 });
    }
    return o;
  }

  // ---------- sheets ----------
  // a sheet is one piece of paper: { code, title, chars } with up to 8 characters, 4 a side
  function sheetsOf(data, levelId) {
    const level = data.levels.find(l => l.id === levelId), chars = [...level.chars], out = [];
    for (let i = 0; i < chars.length; i += 8) {
      const n = out.length + 1;
      out.push({ code: `HZ${levelId}-${String(n).padStart(2, "0")}`, title: `Chinese · 会写字 · Level ${levelId} · Sheet ${n}`, chars: chars.slice(i, i + 8) });
    }
    return out;
  }
  function customSheets(data, chars) {   // sheets for any characters the data has
    const list = [...chars].filter(ch => data.chars[ch]), out = [];
    for (let i = 0; i < list.length; i += 8) out.push({ code: `HZX-${String(out.length + 1).padStart(2, "0")}`, title: "Chinese · 会写字 · " + list.slice(i, i + 8).join(""), chars: list.slice(i, i + 8) });
    return out;
  }
  function page(data, sheet, side) {   // side 1 = front, 2 = back
    seed = 7 + side;
    const list = sheet.chars.slice((side - 1) * 4, side * 4);
    const body = list.length ? columnHeads() + list.map((ch, i) => block(ch, data.chars[ch], TOP + i * STEP)).join("") : freeBoxes();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="8.5in" height="11in">
<rect width="${W}" height="${H}" fill="#fff"/>
${head(sheet.code, side, sheet.title, !list.length)}
${body}
${text(425, 1076, `${NAME} #LK-${sheet.code} · page ${side} of 2 · our own sheet, school 会写字 style`, { size: 13, anchor: "middle", fill: "#333" })}
</svg>`;
  }
  const pages = (data, sheets) => sheets.flatMap(s => [page(data, s, 1), page(data, s, 2)]);

  const api = { W, H, sheetsOf, customSheets, page, pages, glyph, kangaroo, esc };
  root.HZDraw = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
