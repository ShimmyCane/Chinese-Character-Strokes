/* Chinese character practice sheets, drawn as HTML (a port of the Chinese Character Sudoku game's
   tools/make_practice_sheet.py). US Letter, five characters per page. Each character has: pinyin, 部首,
   笔画, 结构, 形近字, a 笔顺 strip, nine practice boxes (three traced, one outline, two traced, three
   outline), 写法, 组词 and 造句. Each page ends with a 词语练习 row and a header with 姓名 and 日期.

   HZPractice.document(data, chars, opts) returns a complete HTML document string.
     data   globalThis.HZ_SHEETS (data/sheets.js): data.chars[ch] has py, rad, struct, like, tip, words,
            say, and strokes (SVG paths in the 1024-unit box, y up).
     chars  an array of characters, or a string. Every one needs stroke data (an error lists any without).
     opts   title (default 汉字练习), level (e.g. 第5级), start (number of the first character, default 1),
            fontUrl (default assets/fonts/wenkai-subset.woff2, used as the 'WenKai Sheet' font).

   Works in the browser (window.HZPractice) and in Node (module.exports). */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HZPractice = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // the colours and sizes of the script (keep in step with make_practice_sheet.py)
  // the layout (sizes, colours): data/layout.json -> js/practice-layout.js (tools/build_layout.js)
  const LAY = (typeof window !== "undefined" && window.PRACTICE_LAYOUT) || require("./practice-layout.js");
  const { GREEN, RED, BLUE, INK, GREY } = { GREEN: LAY.colors.green, RED: LAY.colors.red, BLUE: LAY.colors.blue, INK: LAY.colors.ink, GREY: LAY.colors.grey };
  const TRACE_BOXES = new Set(LAY.traceBoxes);
  const PER_PAGE = LAY.perPage, WORDS_PER_PAGE = LAY.wordsPerPage, BOX = LAY.box, TOP = LAY.strip, WORD_BOX = LAY.wordBox;
  const HALO = LAY.halo, HALO_W = LAY.haloWidth;
  const DEFAULT_FONT = LAY.font;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const num = n => String(Math.round(n * 1000) / 1000);

  // a 1024-unit em box placed at (x, y) inside a square of size box, with padding (as tf() in the script)
  function tf(x, y, box, pad) {
    const k = (box - 2 * pad) / 1024;
    return `translate(${num(x + pad)} ${(y + pad + 900 * k).toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})`;
  }

  function hasStrokes(data, ch) {
    const c = data && data.chars && data.chars[ch];
    return !!(c && Array.isArray(c.strokes) && c.strokes.length);
  }

  // one character's filled glyph
  function glyph(st, x, y, box, fill, pad = 3) {
    return `<path transform="${tf(x, y, box, pad)}" d="${st.join(" ")}" fill="${fill}"></path>`;
  }

  // The outline guide: the character grown by HALO and drawn as a line of width HALO_W around it. Made as
  // a thick stroke of the glyph (grown), with a mask that keeps only the outer band (the script's halo).
  function outline(st, x, y, box, col, id) {
    const d = st.join(" ");
    const inner = HALO - HALO_W / 2, outer = HALO + HALO_W / 2;
    const mask = `<mask id="${id}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-400" y="-400" width="1824" height="1824">` +
      `<rect x="-400" y="-400" width="1824" height="1824" fill="#fff"></rect>` +
      `<path d="${d}" fill="#000" stroke="#000" stroke-width="${2 * inner}" stroke-linejoin="round"></path></mask>`;
    const shape = `<path transform="${tf(x, y, box, 3)}" d="${d}" fill="${col}" stroke="${col}" stroke-width="${2 * outer}" stroke-linejoin="round" mask="url(#${id})"></path>`;
    return { mask, shape };
  }

  // a grid of n by m boxes: dashed centre lines, solid border
  function cells(x0, y0, n, m, b) {
    const W = n * b, H = m * b;
    let dash = "", sol = "";
    for (let i = 0; i < n; i++) dash += `M${num(x0 + (i + 0.5) * b)} ${y0}v${H}`;
    for (let j = 0; j < m; j++) dash += `M${x0} ${num(y0 + (j + 0.5) * b)}h${W}`;
    for (let i = 0; i <= n; i++) sol += `M${num(x0 + i * b)} ${y0}v${H}`;
    for (let j = 0; j <= m; j++) sol += `M${x0} ${num(y0 + j * b)}h${W}`;
    return `<path d="${dash}" fill="none" stroke="${GREEN}" stroke-width=".7" stroke-dasharray="3 3" opacity=".6"></path>` +
      `<path d="${sol}" fill="none" stroke="${GREEN}" stroke-width="1.1"></path>`;
  }

  // ---------- page parts ----------

  function charRow(c, ctx) {
    const ch = c.char, py = c.py || "";
    const st = ctx.strokes(ch);
    const n = st.length;
    const W = 9 * BOX;
    const uid = ctx.next();

    const left = `<svg width="62" height="${TOP + BOX + 2}" viewBox="0 0 62 ${TOP + BOX + 2}" role="img" ` +
      `aria-label="${esc(ch)} ${esc(py)}" style="display:block;flex:none">` +
      `<rect x="1" y="${TOP + 1}" width="60" height="${BOX}" fill="#dbe7f6"></rect>` +
      `<path d="M1 8h60M1 15h60M1 22h60" stroke="${GREEN}" stroke-width=".6" stroke-dasharray="2 2" opacity=".55"></path>` +
      `<rect x="1" y="1" width="60" height="${TOP}" fill="none" stroke="${GREEN}" stroke-width="1.1"></rect>` +
      `${cells(1, TOP + 1, 1, 1, BOX)}${glyph(st, 1, TOP + 1, BOX, INK)}` +
      `<text x="31" y="21.5" text-anchor="middle" font-size="20" fill="${INK}">${esc(py)}</text></svg>`;

    // 笔顺: each stroke in red, the ones before it in green; shrinks for characters with many strokes
    let steps = "";
    const avail = W - 60;
    const step = Math.min(31, avail / Math.max(n, 1));
    const size = Math.min(26, step - 5);
    for (let k = 0; k < n; k++) {
      const t = tf(54 + k * step, 2, size, 0);
      if (k) steps += `<path transform="${t}" d="${st.slice(0, k).join(" ")}" fill="${GREEN}"></path>`;
      steps += `<path transform="${t}" d="${st[k]}" fill="${RED}"></path>`;
    }

    // nine practice boxes
    let defs = "", bx = "";
    for (let i = 0; i < 9; i++) {
      const tr = TRACE_BOXES.has(i);
      const o = outline(st, 1 + i * BOX, TOP + 1, BOX, tr ? RED : BLUE, `pk${uid}-${i}`);
      defs += o.mask;
      bx += o.shape;
      if (tr) bx += glyph(st, 1 + i * BOX, TOP + 1, BOX, GREY);
    }

    const strip = `<svg width="${W + 2}" height="${TOP + BOX + 2}" viewBox="0 0 ${W + 2} ${TOP + BOX + 2}" role="img" ` +
      `aria-label="${esc(ch)} 的笔顺和描红格" style="display:block;flex:none">` +
      `<defs>${defs}</defs>` +
      `<rect x="1" y="1" width="${W}" height="${TOP}" fill="none" stroke="${GREEN}" stroke-width="1.1"></rect>` +
      `<text x="8" y="20.5" font-size="15" fill="${RED}">笔顺：</text>${steps}` +
      `${cells(1, TOP + 1, 9, 1, BOX)}${bx}</svg>`;

    const info = [["部首", c.radical || ""], ["笔画", n], ["结构", c.structure || ""], ["形近字", c.similar || ""]]
      .map(([a, b]) => `<div>${a}：<span style="color:${GREEN}">${esc(b)}</span></div>`).join("");
    const label = t => `<span style="color:${RED}">${t}：</span>`;
    const words = (c.words || []).map(esc).join("　");

    return `<section style="display:flex;flex-direction:column;gap:5px">` +
      `<div style="display:flex">${left}` +
      `<div style="width:130px;box-sizing:border-box;padding-left:12px;font-size:16px;line-height:23px">${info}</div>` +
      `${strip}</div>` +
      `<div style="display:flex;gap:18px;padding-left:4px;font-size:16px;line-height:22px;white-space:nowrap">` +
      (c.tip ? `<div>${label("写法")}${esc(c.tip)}</div>` : "") +
      `<div>${label("组词")}${words}</div>` +
      (c.sentence ? `<div>${label("造句")}${esc(c.sentence)}</div>` : "") + `</div></section>`;
  }

  // a 2 by 3 box: the word's two characters in red on the top row, the rest empty for writing
  function wordBox(w, ctx) {
    const b = WORD_BOX;
    const g = Array.from(w).map((c, i) => glyph(ctx.strokes(c), 1 + i * b, 1, b, RED, 4)).join("");
    return `<svg width="${2 * b + 2}" height="${3 * b + 2}" viewBox="0 0 ${2 * b + 2} ${3 * b + 2}" ` +
      `role="img" aria-label="${esc(w)}" style="display:block">${cells(1, 1, 2, 3, b)}${g}</svg>`;
  }

  // 组词 from the page's characters: first word of each character, then second, and so on.
  // Words with a character that has no stroke data are skipped.
  function practiceWords(chunk, ctx) {
    const out = [];
    const most = Math.max(0, ...chunk.map(c => (c.words || []).length));
    for (let k = 0; k < most; k++) {
      for (const c of chunk) {
        const ws = c.words || [];
        if (k >= ws.length) continue;
        const w = ws[k];
        if (Array.from(w).length === 2 && Array.from(w).every(x => ctx.has(x)) && !out.includes(w)) out.push(w);
      }
    }
    return out.slice(0, WORDS_PER_PAGE);
  }

  // the blurb at the foot of a page: the Chinese line; the English under it only when asked for (off by default)
  function blurbHtml(b, english) {
    if (!b) return "";
    return `<p style="margin:0;text-align:center;font-size:18px;line-height:24px">${esc(b.zh)}` +
      (english ? `<br><span style="font-size:12px;color:${INK}">${esc(b.en)}</span>` : "") + `</p>`;
  }
  function sheetHtml(chunk, idx, opts, first, last, ctx) {
    const rows = chunk.map(c => charRow(c, ctx)).join("");
    const words = practiceWords(chunk, ctx).map(w => wordBox(w, ctx)).join("");
    return `<div class="sheet" style="width:816px;height:1056px;box-sizing:border-box;overflow:hidden;` +
      `padding:36px 40px 26px;background:#fff;color:${INK};` +
      `font-family:'WenKai Sheet','Kaiti SC',KaiTi,serif;display:flex;flex-direction:column;justify-content:space-between">` +
      `<header style="display:flex;align-items:baseline;gap:14px;border-bottom:2px solid ${GREEN};padding-bottom:8px">` +
      `<h1 style="margin:0;font-size:28px;line-height:34px;font-weight:400;letter-spacing:2px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(opts.title)}</h1>` +
      `<div style="font-size:18px;color:${GREEN}">${esc(opts.level)}　${first}–${last}</div>` +
      `<div style="margin-left:auto;font-size:17px;white-space:nowrap">姓名 ______________　日期 __________</div></header>` +
      `${rows}` +
      `<section style="display:flex;flex-direction:column;gap:8px">` +
      `<h2 style="margin:0;font-size:20px;line-height:24px;font-weight:400">词语练习</h2>` +
      `<div style="display:flex;justify-content:space-between">${words}</div></section>` +
      blurbHtml(opts.blurb, opts.english) +
      `<footer style="text-align:center;font-size:15px;line-height:16px;color:${GREEN}">${idx}</footer>` +
      `</div>`;
  }

  // outline mask ids stay unique even when several documents are joined into one page
  let maskSeq = 0;

  function document(data, chars, opts) {
    opts = opts || {};
    if (!data || !data.chars) throw new Error("HZPractice.document: data (globalThis.HZ_SHEETS) has no chars");
    const o = {
      title: opts.title || "汉字练习",
      level: opts.level || "",
      start: Number.isFinite(Number(opts.start)) && Number(opts.start) >= 1 ? Math.floor(Number(opts.start)) : 1,
      fontUrl: opts.fontUrl || DEFAULT_FONT,
      english: !!opts.english,
    };
    // one blurb a page from the bank (data/sayings.json), in turn, unless the caller gives one
    const bank = (data.sayings && data.sayings.bank) || [];
    const list = typeof chars === "string" ? Array.from(chars) : Array.from(chars || []);
    if (!list.length) throw new Error("HZPractice.document: no characters");
    const missing = list.filter(ch => !hasStrokes(data, ch));
    if (missing.length) {
      throw new Error("No stroke data for: " + missing.join("") + " (leave these out, or add them to data/sheets.js)");
    }

    const ctx = {
      strokes: ch => data.chars[ch].strokes,
      has: ch => hasStrokes(data, ch),
      next: () => ++maskSeq,
    };

    const pages = [];
    for (let s = 0; s < list.length; s += PER_PAGE) {
      const chunk = list.slice(s, s + PER_PAGE).map(ch => {
        const c = data.chars[ch];
        return {
          char: ch, py: c.py || "", radical: c.rad || "", structure: c.struct || "", similar: c.like || "",
          tip: c.tip || "", words: Array.isArray(c.words) ? c.words : [], sentence: c.say || "",
        };
      });
      const first = o.start + s, last = first + chunk.length - 1;
      const blurb = opts.blurb || (bank.length ? bank[pages.length % bank.length] : null);
      pages.push(sheetHtml(chunk, pages.length + 1, Object.assign({}, o, { blurb }), first, last, ctx));
    }

    const css = `@font-face{font-family:'WenKai Sheet';src:url("${esc(o.fontUrl)}") format('woff2')}` +
      `@page{size:8.5in 11in;margin:0}body{margin:0}` +
      `.sheet{break-after:page;page-break-after:always}.sheet:last-child{break-after:auto;page-break-after:auto}`;
    return `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><title>${esc(o.title)}</title>` +
      `<style>${css}</style></head><body>${pages.join("")}</body></html>`;
  }

  return { document, PER_PAGE, WORDS_PER_PAGE, BOX, TOP, WORD_BOX };
});
