#!/usr/bin/env python3
"""Template C: printed card style (汉字练习), nine cards per Letter page in a 3 x 3 grid.

Each card: a number, pinyin, a 米字格 box with a faint character to trace over, three
free-practice boxes, and two example words.

  python3 tools/templates/build_template_c.py chars.json out.pdf [--title 汉字练习] [--html out.html]

chars.json: a list of {"char", "pinyin", "words": [two words]}. Nine characters per page.
The font (assets/fonts/wenkai-subset.woff2) is embedded, so the HTML works on its own.
Needs: pip install playwright (and a Chrome at /usr/bin/google-chrome, or set --chrome).
"""
import argparse
import asyncio
import base64
import html
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', '..', 'assets', 'fonts', 'wenkai-subset.woff2')
PER = 9


def grid_svg(color, dash_outer=True):
    return (f'<svg viewBox="0 0 100 100" class="grid" aria-hidden="true">'
            f'<rect x="1" y="1" width="98" height="98" fill="none" stroke="{color}" stroke-width="1.6"/>'
            f'<line x1="50" y1="1" x2="50" y2="99" stroke="{color}" stroke-width="0.8" stroke-dasharray="4 3"/>'
            f'<line x1="1" y1="50" x2="99" y2="50" stroke="{color}" stroke-width="0.8" stroke-dasharray="4 3"/>'
            + (f'<line x1="1" y1="1" x2="99" y2="99" stroke="{color}" stroke-width="0.6" stroke-dasharray="2 3"/>'
               f'<line x1="99" y1="1" x2="1" y2="99" stroke="{color}" stroke-width="0.6" stroke-dasharray="2 3"/>'
               if dash_outer else '')
            + '</svg>')


def card(c, n):
    free = ''.join(f'<div class="free">{grid_svg("#2f7a52", False)}</div>' for _ in range(3))
    words = ' · '.join(c.get('words', []))
    return (f'<section class="card"><header><span class="num">{n}</span>'
            f'<span class="py">{html.escape(c["pinyin"])}</span></header>'
            f'<div class="trace">{grid_svg("#c0452f")}<span class="faint">{html.escape(c["char"])}</span></div>'
            f'<div class="free-row">{free}</div>'
            f'<footer>{html.escape(words)}</footer></section>')


def document(chars, title):
    font_b64 = base64.b64encode(open(FONT, 'rb').read()).decode()
    pages = []
    for p in range(0, len(chars), PER):
        chunk = chars[p:p + PER]
        cards = ''.join(card(c, p + i + 1) for i, c in enumerate(chunk))
        head = f'<span>{html.escape(title)}</span><span class="meta">{html.escape(chunk[0]["char"])} – {html.escape(chunk[-1]["char"])}</span>'
        pages.append(f'<div class="page"><div class="sheet-head">{head}</div><div class="grid3">{cards}</div></div>')
    return f'''<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="utf-8"><title>{html.escape(title)}</title>
<style>
@font-face{{font-family:'WenKai Sheet';src:url(data:font/woff2;base64,{font_b64}) format('woff2')}}
@page{{size:Letter;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;background:#fff;color:#22262b;font-family:'WenKai Sheet','Kaiti SC',serif}}
.page{{width:8.5in;height:11in;padding:0.4in;overflow:hidden;page-break-after:always;display:flex;flex-direction:column}}
.sheet-head{{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #22262b;padding-bottom:4px;margin-bottom:10px;font-size:20px}}
.sheet-head .meta{{font-size:13px;color:#3a62a8}}
.grid3{{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:10px;flex:1;min-height:0}}
.card{{min-height:0;overflow:hidden;border:2.5px solid #22262b;border-radius:10px;padding:6px 8px;display:flex;flex-direction:column;background:#fffdf7;box-shadow:0 3px 0 #22262b}}
.card header{{display:flex;justify-content:space-between;align-items:center;font-size:13px}}
.num{{background:#ffd9c2;border:2px solid #22262b;border-radius:50%;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-weight:bold}}
.py{{color:#3a62a8;font-size:15px}}
.trace{{position:relative;width:100%;flex:1;min-height:0;margin:6px 0;border:1.5px solid #c0452f}}
.trace .grid{{position:absolute;inset:0;width:100%;height:100%}}
.trace .faint{{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:min(150px,22vh);line-height:1;color:rgba(34,38,43,0.14)}}
.free-row{{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}}
.free{{position:relative;aspect-ratio:1/1;border:1px solid #2f7a52}}
.free .grid{{position:absolute;inset:0;width:100%;height:100%}}
footer{{margin-top:6px;font-size:13px;text-align:center;min-height:16px}}
</style></head><body>{''.join(pages)}</body></html>'''


async def render(html_path, pdf_path, chrome):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        kw = {'executable_path': chrome} if chrome and os.path.exists(chrome) else {}
        b = await p.chromium.launch(args=['--no-sandbox'], **kw)
        pg = await b.new_page()
        await pg.goto('file://' + os.path.abspath(html_path))
        await pg.evaluate('document.fonts.ready')
        await pg.pdf(path=pdf_path, format='Letter', print_background=True, prefer_css_page_size=True)
        await b.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('chars_json')
    ap.add_argument('pdf_out')
    ap.add_argument('--title', default='汉字练习')
    ap.add_argument('--html', help='also keep the HTML here')
    ap.add_argument('--chrome', default='/usr/bin/google-chrome')
    a = ap.parse_args()
    chars = json.load(open(a.chars_json, encoding='utf-8'))
    if isinstance(chars, dict):
        chars = chars['chars']
    html_path = a.html or (os.path.splitext(a.pdf_out)[0] + '.html')
    open(html_path, 'w', encoding='utf-8').write(document(chars, a.title))
    asyncio.run(render(html_path, a.pdf_out, a.chrome))
    if not a.html:
        os.remove(html_path)
    print('PDF:', a.pdf_out, f'({len(chars)} characters, {-(-len(chars) // PER)} page(s))')


if __name__ == '__main__':
    sys.exit(main())
