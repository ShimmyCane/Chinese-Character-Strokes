#!/usr/bin/env python3
"""Make a Chinese character practice sheet: US Letter, five characters per page.

Each page has, for every character: pinyin, 部首, 笔画, 结构, 形近字, a 笔顺 strip,
nine practice boxes (three traced, one outline, two traced, three outline),
写法, 组词 and 造句, and a 词语练习 row at the bottom.

Usage:
  python3 make_practice_sheet.py chars.json \
      --strokes STROKES \
      --font-dir FONTDIR \
      --title 汉字练习 --level 第5级 --start 1 \
      --out OUTDIR

  chars.json   a list of characters in order (see chars_level5.json for an example).
  --strokes    either the project file assets/strokes.json (a JSON object keyed by
               character), or a folder with one <char>.json per character, such as the
               package/ folder from `npm pack hanzi-writer-data`. The folder works for any
               character.
  --font-dir   the files/ folder from `npm pack lxgw-wenkai-webfont` (LXGW WenKai,
               SIL OFL). It is subset to the characters on the sheet and embedded.
  --start      the number of the first character, used in the header (1 gives 1–5, 6–10).
  --out        output folder: practice.html and practice.pdf.
  --chrome     Chrome binary for the PDF (default /usr/bin/google-chrome if it exists).
  --no-pdf     write only the HTML.

Needs: pip install shapely fonttools brotli playwright

chars.json fields (every field is optional except "char"):
  char       the character
  pinyin     e.g. "gōng"
  radical    部首
  structure  结构 (e.g. 独体, 上下, 左右)
  similar    形近字
  tip        写法, a short note on how to write it
  words      组词, a list of two-character words
  sentence   造句, one sentence
"""
import argparse
import base64
import functools
import glob
import html
import json
import logging
import os
import re
import shutil
import sys
import tempfile

GREEN, RED, BLUE, INK, GREY = '#2f7a52', '#c0452f', '#3a62a8', '#22262b', '#a3a6aa'
TRACE_BOXES = {0, 1, 2, 4, 5}      # the nine practice boxes: these are traced, the rest are outlines
PER_PAGE = 5                       # characters per page
WORDS_PER_PAGE = 6                 # 词语练习 boxes per page
BOX = 60                           # practice box size (px)
TOP = 29                           # height of the stroke-order strip (px)
WORD_BOX = 55                      # size of one character in 词语练习 (px)


# ---------- stroke data ----------

_source = None
_cache = {}


def load_strokes_source(path):
    if os.path.isdir(path):
        def get(ch):
            f = os.path.join(path, ch + '.json')
            if not os.path.exists(f):
                return None
            with open(f, encoding='utf-8') as fh:
                return {'strokes': json.load(fh)['strokes']}
        return get
    with open(path, encoding='utf-8') as fh:
        data = json.load(fh)
    return lambda ch: data.get(ch)


def strokes(ch):
    if ch not in _cache:
        _cache[ch] = _source(ch)
    return _cache[ch]


def path_points(d):
    """Sample an SVG path made of M/L/Q/C segments into a list of points (for the outline halo)."""
    tokens = re.findall(r'[MLQCZ]|-?\d+\.?\d*', d)
    i, out, cmd, cur = 0, [], None, (0.0, 0.0)

    def take(k):
        nonlocal i
        v = [float(x) for x in tokens[i:i + k]]
        i += k
        return v

    while i < len(tokens):
        if tokens[i] in 'MLQCZ':
            cmd = tokens[i]
            i += 1
        if cmd == 'Z':
            break
        if cmd in ('M', 'L'):
            cur = tuple(take(2))
            out.append(cur)
        else:
            v = take(4 if cmd == 'Q' else 6)
            p = [cur] + [tuple(v[j:j + 2]) for j in range(0, len(v), 2)]
            for k in range(1, 9):
                q, u = p, k / 8
                while len(q) > 1:
                    q = [((1 - u) * a[0] + u * b[0], (1 - u) * a[1] + u * b[1]) for a, b in zip(q, q[1:])]
                out.append(q[0])
            cur = p[-1]
    return out


@functools.lru_cache(None)
def halo(ch):
    """The outline of a character's strokes, grown and smoothed, used for the faint guide lines."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    g = unary_union([Polygon(path_points(s)).buffer(0).buffer(95) for s in strokes(ch)['strokes']])
    g = g.buffer(-33).simplify(3)
    polys = getattr(g, 'geoms', [g])
    return ' '.join('M' + ' '.join(f'{x:.0f} {y:.0f}' for x, y in p.exterior.coords[:-1]) + 'Z' for p in polys)


# ---------- SVG helpers ----------

def esc(s):
    return html.escape(str(s), quote=True)


def tf(x, y, box, pad):
    """Place a 1024-unit em box at (x, y) inside a square of size box, with padding."""
    k = (box - 2 * pad) / 1024
    return f'translate({x + pad:g} {y + pad + 900 * k:.2f}) scale({k:.5f} {-k:.5f})'


def glyph(ch, x, y, box, fill, pad=3):
    return f'<path transform="{tf(x, y, box, pad)}" d="{" ".join(strokes(ch)["strokes"])}" fill="{fill}"></path>'


def outline(ch, x, y, box, col, pad=3):
    return f'<path transform="{tf(x, y, box, pad)}" d="{halo(ch)}" fill="none" stroke="{col}" stroke-width="17"></path>'


def cells(x0, y0, n, m, b):
    """A grid of n by m boxes: dashed centre lines, solid border."""
    W, H = n * b, m * b
    dash = ''.join(f'M{x0 + (i + .5) * b:g} {y0}v{H}' for i in range(n)) + \
        ''.join(f'M{x0} {y0 + (j + .5) * b:g}h{W}' for j in range(m))
    sol = ''.join(f'M{x0 + i * b:g} {y0}v{H}' for i in range(n + 1)) + \
        ''.join(f'M{x0} {y0 + j * b:g}h{W}' for j in range(m + 1))
    return (f'<path d="{dash}" fill="none" stroke="{GREEN}" stroke-width=".7" stroke-dasharray="3 3" opacity=".6"></path>'
            f'<path d="{sol}" fill="none" stroke="{GREEN}" stroke-width="1.1"></path>')


# ---------- page parts ----------

def char_row(c):
    ch, py = c['char'], c.get('pinyin', '')
    st = strokes(ch)['strokes']
    n = len(st)
    W = 9 * BOX

    left = (f'<svg width="62" height="{TOP + BOX + 2}" viewBox="0 0 62 {TOP + BOX + 2}" role="img" '
            f'aria-label="{esc(ch)} {esc(py)}" style="display:block;flex:none">'
            f'<rect x="1" y="{TOP + 1}" width="60" height="{BOX}" fill="#dbe7f6"></rect>'
            f'<path d="M1 8h60M1 15h60M1 22h60" stroke="{GREEN}" stroke-width=".6" stroke-dasharray="2 2" opacity=".55"></path>'
            f'<rect x="1" y="1" width="60" height="{TOP}" fill="none" stroke="{GREEN}" stroke-width="1.1"></rect>'
            f'{cells(1, TOP + 1, 1, 1, BOX)}{glyph(ch, 1, TOP + 1, BOX, INK)}'
            f'<text x="31" y="21.5" text-anchor="middle" font-size="20" fill="{INK}">{esc(py)}</text></svg>')

    # 笔顺: each stroke in red, the ones before it in green; shrinks for characters with many strokes
    steps = ''
    avail = W - 60
    step = min(31, avail / max(n, 1))
    size = min(26, step - 5)
    for k in range(n):
        t = tf(54 + k * step, 2, size, 0)
        if k:
            steps += f'<path transform="{t}" d="{" ".join(st[:k])}" fill="{GREEN}"></path>'
        steps += f'<path transform="{t}" d="{st[k]}" fill="{RED}"></path>'

    bx = ''
    for i in range(9):
        tr = i in TRACE_BOXES
        bx += outline(ch, 1 + i * BOX, TOP + 1, BOX, RED if tr else BLUE)
        if tr:
            bx += glyph(ch, 1 + i * BOX, TOP + 1, BOX, GREY)

    strip = (f'<svg width="{W + 2}" height="{TOP + BOX + 2}" viewBox="0 0 {W + 2} {TOP + BOX + 2}" role="img" '
             f'aria-label="{esc(ch)} 的笔顺和描红格" style="display:block;flex:none">'
             f'<rect x="1" y="1" width="{W}" height="{TOP}" fill="none" stroke="{GREEN}" stroke-width="1.1"></rect>'
             f'<text x="8" y="20.5" font-size="15" fill="{RED}">笔顺：</text>{steps}'
             f'{cells(1, TOP + 1, 9, 1, BOX)}{bx}</svg>')

    info = ''.join(f'<div>{a}：<span style="color:{GREEN}">{esc(b)}</span></div>' for a, b in [
        ('部首', c.get('radical', '')), ('笔画', n), ('结构', c.get('structure', '')), ('形近字', c.get('similar', ''))])

    def label(t):
        return f'<span style="color:{RED}">{t}：</span>'

    words = '　'.join(esc(w) for w in c.get('words', []))
    return (f'<section style="display:flex;flex-direction:column;gap:5px">'
            f'<div style="display:flex">{left}'
            f'<div style="width:130px;box-sizing:border-box;padding-left:12px;font-size:16px;line-height:23px">{info}</div>'
            f'{strip}</div>'
            f'<div style="display:flex;gap:18px;padding-left:4px;font-size:16px;line-height:22px;white-space:nowrap">'
            f'<div>{label("写法")}{esc(c.get("tip", ""))}</div>'
            f'<div>{label("组词")}{words}</div>'
            f'<div>{label("造句")}{esc(c.get("sentence", ""))}</div></div></section>')


def word_box(w, b=WORD_BOX):
    g = ''.join(glyph(c, 1 + i * b, 1, b, RED, 4) for i, c in enumerate(w))
    return (f'<svg width="{2 * b + 2}" height="{3 * b + 2}" viewBox="0 0 {2 * b + 2} {3 * b + 2}" '
            f'role="img" aria-label="{esc(w)}" style="display:block">{cells(1, 1, 2, 3, b)}{g}</svg>')


def practice_words(chunk, n=WORDS_PER_PAGE):
    """Take 组词 from the page's characters, first word of each character, then second, and so on.
    Skip any word with a character that has no stroke data (the boxes need it)."""
    out = []
    for k in range(max((len(c.get('words', [])) for c in chunk), default=0)):
        for c in chunk:
            ws = c.get('words', [])
            if k < len(ws):
                w = ws[k]
                if len(w) == 2 and all(strokes(x) for x in w) and w not in out:
                    out.append(w)
    return out[:n]


def sheet(chunk, idx, a, first, last):
    rows = ''.join(char_row(c) for c in chunk)
    words = ''.join(word_box(w) for w in practice_words(chunk))
    return (f'<div class="sheet" style="width:816px;height:1056px;box-sizing:border-box;overflow:hidden;'
            f'padding:36px 40px 26px;background:#fff;color:{INK};'
            f"font-family:'WenKai Sheet','Kaiti SC',KaiTi,serif;display:flex;flex-direction:column;justify-content:space-between\">"
            f'<header style="display:flex;align-items:baseline;gap:14px;border-bottom:2px solid {GREEN};padding-bottom:8px">'
            f'<h1 style="margin:0;font-size:28px;line-height:34px;font-weight:400;letter-spacing:2px">{esc(a.title)}</h1>'
            f'<div style="font-size:18px;color:{GREEN}">{esc(a.level)}　{first}–{last}</div>'
            f'<div style="margin-left:auto;font-size:17px;white-space:nowrap">姓名 ______________　日期 __________</div></header>'
            f'{rows}'
            f'<section style="display:flex;flex-direction:column;gap:8px">'
            f'<h2 style="margin:0;font-size:20px;line-height:24px;font-weight:400">词语练习</h2>'
            f'<div style="display:flex;justify-content:space-between">{words}</div></section>'
            f'<footer style="text-align:center;font-size:15px;line-height:16px;color:{GREEN}">{idx}</footer>'
            f'</div>')


def document(body, title, font_b64):
    font_css = ''
    if font_b64:
        font_css = ("@font-face{font-family:'WenKai Sheet';src:url(data:font/woff2;base64," + font_b64 +
                    ") format('woff2')}")
    return ('<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>'
            + font_css +
            '@page{size:8.5in 11in;margin:0}body{margin:0}'
            '.sheet{break-after:page}.sheet:last-child{break-after:auto}'
            '</style></head><body>' + body + '</body></html>')


# ---------- font and PDF ----------

def font_bytes(text, font_dir):
    """Subset LXGW WenKai to the Chinese characters on the sheet, return WOFF2 bytes."""
    from fontTools import subset, merge
    from fontTools.ttLib import TTFont
    logging.getLogger('fontTools').setLevel(logging.ERROR)
    wanted = {c for c in text if '\u4e00' <= c <= '\u9fff'}
    tmp = tempfile.mkdtemp()
    parts, rem = [], set(wanted)
    for path in sorted(glob.glob(os.path.join(font_dir, 'lxgwwenkai-regular-subset-*.woff2'))):
        f = TTFont(path)
        cmap = f.getBestCmap()
        here = [c for c in rem if ord(c) in cmap]
        if not here:
            continue
        opts = subset.Options()
        opts.layout_features = []
        opts.notdef_outline = False
        opts.glyph_names = False
        s = subset.Subsetter(opts)
        s.populate(text=''.join(here))
        s.subset(f)
        f.flavor = None
        out = os.path.join(tmp, f'part{len(parts)}.ttf')
        f.save(out)
        parts.append(out)
        rem -= set(here)
    if rem:
        print('No font glyph for:', ''.join(sorted(rem)), file=sys.stderr)
    if not parts:
        raise SystemExit(f'No LXGW font files found in {font_dir} (expected lxgwwenkai-regular-subset-*.woff2)')
    m = merge.Merger().merge(parts)
    m.flavor = 'woff2'
    out = os.path.join(tmp, 'sheet.woff2')
    m.save(out)
    with open(out, 'rb') as fh:
        data = fh.read()
    shutil.rmtree(tmp, ignore_errors=True)
    return data


def to_pdf(html_path, pdf_path, chrome):
    from playwright.sync_api import sync_playwright
    kw = {'args': ['--no-sandbox']}
    if chrome and os.path.exists(chrome):
        kw['executable_path'] = chrome
    with sync_playwright() as p:
        b = p.chromium.launch(**kw)
        page = b.new_page()
        page.goto('file://' + os.path.abspath(html_path))
        page.evaluate('document.fonts.ready')
        page.pdf(path=pdf_path, width='8.5in', height='11in', print_background=True)
        b.close()


# ---------- main ----------

def main():
    global _source
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('chars_json')
    ap.add_argument('--strokes', required=True, help='assets/strokes.json, or a folder of <char>.json files')
    ap.add_argument('--font-dir', help='LXGW WenKai package files/ folder')
    ap.add_argument('--title', default='汉字练习')
    ap.add_argument('--level', default='', help='label in the header, e.g. 第5级')
    ap.add_argument('--start', type=int, default=1, help='number of the first character')
    ap.add_argument('--out', default='practice_out')
    ap.add_argument('--chrome', default='/usr/bin/google-chrome')
    ap.add_argument('--no-pdf', action='store_true')
    a = ap.parse_args()

    _source = load_strokes_source(a.strokes)
    with open(a.chars_json, encoding='utf-8') as fh:
        data = json.load(fh)
    if isinstance(data, dict):
        data = data['chars']

    missing = [c['char'] for c in data if not strokes(c['char'])]
    if missing:
        sys.exit('No stroke data for: ' + ''.join(missing) +
                 '. Use a folder with <char>.json files, or rebuild strokes.json (tools/build_strokes.py).')

    pages = []
    for p, start in enumerate(range(0, len(data), PER_PAGE)):
        chunk = data[start:start + PER_PAGE]
        first = a.start + start
        pages.append(sheet(chunk, p + 1, a, first, first + len(chunk) - 1))
    body = ''.join(pages)

    text = html.unescape(re.sub(r'<[^>]+>', '', body))
    font_b64 = None
    if a.font_dir:
        font_b64 = base64.b64encode(font_bytes(text, a.font_dir)).decode()
    else:
        print('No --font-dir: the sheet will use the system Kai font.', file=sys.stderr)

    os.makedirs(a.out, exist_ok=True)
    html_path = os.path.join(a.out, 'practice.html')
    with open(html_path, 'w', encoding='utf-8') as fh:
        fh.write(document(body, a.title, font_b64))
    print('HTML:', html_path)
    if not a.no_pdf:
        pdf_path = os.path.join(a.out, 'practice.pdf')
        to_pdf(html_path, pdf_path, a.chrome)
        print('PDF:', pdf_path)


if __name__ == '__main__':
    main()
