/* The worksheet pages: Ying's template, two-sided Letter, black, white and grey. Five characters a side.
   For each character: pinyin above the character, the stroke order above a row of eight boxes. The first
   box shows the character at 25% and the second at 10%; the rest are blank. Under the rows: each
   character's words and sentence. A rule closes the top and the bottom; the sheet's blurb is at the foot.
   Pages are SVG, 850 x 1100 units (1/100 inch). The earlier template is in archive/template_a/.
   Works in the browser (window.HZDraw) and in Node. */
(function (root) {
  "use strict";
  const W = 850, H = 1100, INK = "#111", DONE = "#b4b4b4", SOFT = "#555";
  const COLS = 8, LEFT = 35, SIDE_W = 80, X0 = LEFT + SIDE_W, CELL = 87.5, RIGHT = X0 + COLS * CELL;
  const PER_SIDE = 5, STRIP = 30, ROW = STRIP + CELL, GAP = 14;
  const TOP = 100, FOOT = 1030;              // rows start at TOP; the bottom rule is at FOOT
  const TRACE = [0.25, 0.10];                // the first boxes show the character this strong
  const f = n => Math.round(n * 10) / 10;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- text: Playpen Sans for words, LXGW WenKai (kai) for Chinese ----------
  const FONTS = "'Playpen Sans', 'Segoe Print', 'Bradley Hand', 'WenKai Sub', 'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', 'Noto Sans SC', sans-serif";
  function text(x, y, s, o = {}) {
    return `<text x="${f(x)}" y="${f(y)}" lang="zh-Hans" text-anchor="${o.anchor || "start"}" font-family="${FONTS}" font-size="${o.size || 20}" font-weight="${o.weight || 500}" fill="${o.fill || INK}">${esc(s)}</text>`;
  }

  // ---------- characters, drawn from their stroke outlines (1024 units, y upwards) ----------
  const place = (x, y, size) => `translate(${f(x)} ${f(y)}) scale(${(size / 1024).toFixed(5)}) translate(0 900) scale(1 -1)`;
  const paths = (list, fill) => list.map(d => `<path d="${d}" fill="${fill}"/>`).join("");
  // stroke order: one small picture a stroke, the new stroke black and the earlier ones grey
  function strokeOrder(c, x, y) {
    const n = c.strokes.length, pitch = Math.min(32, COLS * CELL / n), size = Math.min(26, pitch - 3);
    return c.strokes.map((d, k) => `<g transform="${place(x + k * pitch, y + (STRIP - size) / 2, size)}">`
      + `${paths(c.strokes.slice(0, k), DONE)}${paths([d], INK)}</g>`).join("");
  }

  // ---------- the boxes: straight lines only ----------
  // the dashed centre guides (drawn under the characters) and the box lines (drawn over them)
  function grid(y, rows) {
    let guides = "", boxes = "";
    const width = COLS * CELL, height = rows * CELL;
    for (let r = 0; r < rows; r++) guides += `M${X0} ${f(y + (r + 0.5) * CELL)}h${width}`;
    for (let k = 0; k < COLS; k++) guides += `M${f(X0 + (k + 0.5) * CELL)} ${f(y)}v${f(height)}`;
    for (let r = 1; r < rows; r++) boxes += `M${X0} ${f(y + r * CELL)}h${width}`;
    for (let k = 1; k < COLS; k++) boxes += `M${f(X0 + k * CELL)} ${f(y)}v${f(height)}`;
    return {
      guides: `<path d="${guides}" fill="none" stroke="#c4c4c4" stroke-width="0.8" stroke-dasharray="3 4"/>`,
      lines: `<path d="${boxes}" fill="none" stroke="#333" stroke-width="1.2"/>`
        + `<rect x="${X0}" y="${f(y)}" width="${width}" height="${f(height)}" fill="none" stroke="${INK}" stroke-width="2"/>`,
    };
  }

  // ---------- options (set by the page; the defaults are the printed defaults) ----------
  //   english: show the English line under the blurb (off by default)
  const options = { english: false };

  // ---------- page parts ----------
  function head(sheet, side) {
    const trad = sheet.script === "traditional";
    return text(LEFT, 48, trad ? "一筆一畫 · 漢字練習" : "一笔一画 · 汉字练习", { size: 30, weight: 700 })
      + text(RIGHT, 44, `ID ${sheet.code} · ${side === 1 ? "正面" : "背面"}`, { size: 17, weight: 700, anchor: "end" })
      + text(LEFT, 76, sheet.title, { size: 15, fill: SOFT })
      + text(RIGHT, 76, "姓名 ____________　日期 ________", { size: 16, anchor: "end" })
      + `<path d="M${LEFT} 87H${RIGHT}" stroke="${INK}" stroke-width="4"/>`;
  }
  // one character: pinyin and the character on the left; stroke order and the boxes on the right
  function block(data, ch, y) {
    const c = data.chars[ch], top = y + STRIP, g = grid(top, 1), pad = 6;
    let o = text(LEFT + 36, y + 22, c.py, { size: 20, anchor: "middle", fill: SOFT });
    o += `<g transform="${place(LEFT + 3, top + 11, 66)}">${paths(c.strokes, INK)}</g>`;
    o += strokeOrder(c, X0 + 2, y) + g.guides;
    TRACE.forEach((a, k) => {
      o += `<g opacity="${a}"><g transform="${place(X0 + k * CELL + pad, top + pad, CELL - 2 * pad)}">${paths(c.strokes, INK)}</g></g>`;
    });
    o += g.lines;
    o += `<rect x="${LEFT}" y="${f(y)}" width="${RIGHT - LEFT}" height="${f(ROW)}" fill="transparent"/>`;   // a tap plays it on screen
    return `<g data-ch="${esc(ch)}">${o}</g>`;
  }
  // the words and sentence of each character on this side
  function uses(data, list, y) {
    return list.map((b, i) => {
      const c = data.chars[b.ch], yy = y + i * 32;
      return text(X0, yy, c.ch || b.ch, { size: 19, weight: 700 })
        + text(X0 + 34, yy, c.words.join("　"), { size: 18 })
        + (c.say ? text(X0 + 200, yy, c.say, { size: 17, fill: SOFT }) : "");
    }).join("");
  }
  // the spare side of a last sheet: empty boxes to write in
  function freeBoxes() {
    const g = grid(TOP + 20, Math.floor((FOOT - TOP - 30) / CELL));
    return text(X0, TOP + 12, "写一写你喜欢的字。", { size: 15, fill: SOFT }) + g.guides + g.lines;
  }

  // ---------- pages and sheets ----------
  // fills pages in order, five characters a side: [[{ ch }, …], …]
  function paginate(data, chars) {
    const list = [...chars], out = [];
    for (let i = 0; i < list.length; i += PER_SIDE) out.push(list.slice(i, i + PER_SIDE).map(ch => ({ ch })));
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
  const cnLabel = id => (String(id)[0] === 'G' ? '中文小学 · 第' + ['零', '一', '二', '三', '四', '五'][Number(String(id).slice(1))] + '级' : '小羊上山 · 第' + ['零', '一', '二', '三', '四', '五'][Number(id)] + '级');
  const sheetsOf = (data, levelId, script) => {
    const level = data.levels.find(l => l.id === levelId);
    return toSheets(data, [...level.chars], `HZ${levelId}`, n => `${cnLabel(levelId)} · 第${n}张`, script, level.sheets && level.sheets.map(g => [...g]));
  };
  // sheets for any characters the data has
  const customSheets = (data, chars, script, code) => {
    const shown = ch => view(data, script).chars[ch].ch || ch;   // the title names the characters as printed
    return toSheets(data, [...chars].filter(ch => data.chars[ch]), code || "HZX", (n, list) => "会写字 · " + list.slice(0, 8).map(shown).join("") + (list.length > 8 ? "…" : ""), script);
  };
  // the blurb at the foot of each page: the sheet's own saying if it uses two of the sheet's characters,
  // else the saying from the bank that uses the most of them (by code when none does, so sheets differ)
  const COMMON = new Set("的一是了不我在有个大小上下人和也");
  function saying(data, sheet) {
    const code = sheet.code.replace(/-T$/, ''), all = data.sayings;
    if (!all) return "";
    const want = sheet.chars.filter(c => !COMMON.has(c));
    const score = x => (x ? want.filter(c => x.zh.includes(c)).length : 0);
    let s = all.sheets[code];
    if (score(s) < 2) {
      const best = all.bank.reduce((top, x) => (score(x) > score(top) ? x : top), null);
      if (score(best) > score(s)) s = best;
    }
    s = s || all.bank[[...code].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100003, 7) % all.bank.length];
    if (!s) return "";
    return text(LEFT, 1058, s.zh, { size: 19, weight: 700 }) + (options.english ? text(LEFT, 1082, s.en, { size: 13, fill: "#333" }) : "");
  }
  function page(data0, sheet, side) {   // side 1 = front, 2 = back
    const data = view(data0, sheet.script), list = sheet.pages[side - 1];
    let body = list.map((b, i) => block(data, b.ch, TOP + i * (ROW + GAP))).join("");
    body += uses(data, list, TOP + list.length * (ROW + GAP) + 22);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="8.5in" height="11in">
<rect width="${W}" height="${H}" fill="#fff"/>
${head(sheet, side)}
${list.length ? body : freeBoxes()}
<path d="M${LEFT} ${FOOT}H${RIGHT}" stroke="${INK}" stroke-width="4"/>
${saying(data, sheet)}
</svg>`;
  }
  const pages = (data, sheets) => sheets.flatMap(s => [page(data, s, 1), page(data, s, 2)]);
  // the sheets of a level in one script, with the script's own rows

  const api = { PER_SIDE, paginate, label, view, SCRIPT_NAME, sheetsOf, customSheets, page, pages, options };
  root.HZDraw = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
