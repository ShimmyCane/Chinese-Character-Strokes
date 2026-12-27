#!/usr/bin/env python3
"""Sample pages for three template ideas (D, E, F). Not yet in use; for looking at, see planning/new-templates.md.

  python3 tools/templates/build_ideas.py [--out print/templates/ideas]

D 词梯 (word ladder): per character, its two words as rows of blank boxes to write them, under a traced character.
E 部首家族 (radical family): one big radical, the characters that share it, each with a small box to trace.
F 句子条 (sentence strip): a sentence from data/levels.json, with a box under each character of the sentence.

Reads data/levels.json (pinyin, words, say). Writes one Letter PDF per idea, through Chrome.
Needs: pip install playwright; Chrome at /usr/bin/google-chrome.
"""
import argparse
import asyncio
import base64
import html
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
FONT = os.path.join(ROOT, 'assets', 'fonts', 'wenkai-subset.woff2')

CSS = """
@font-face{font-family:'WenKai Sheet';src:url(data:font/woff2;base64,%FONT%) format('woff2')}
@page{size:Letter;margin:0}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#22262b;font-family:'WenKai Sheet','Kaiti SC',serif}
.page{width:8.5in;height:11in;padding:0.45in;overflow:hidden;display:flex;flex-direction:column}
h1{font-size:22px;border-bottom:2px solid #22262b;margin:0 0 12px;padding-bottom:4px;display:flex;justify-content:space-between}
h1 small{font-size:13px;color:#3a62a8;font-weight:normal}
.box{width:0.62in;height:0.62in;border:1.5px solid #2f7a52;position:relative;display:inline-block;margin:2px}
.box:before,.box:after{content:'';position:absolute;background:#2f7a52;opacity:.35}
.box:before{left:50%;top:0;bottom:0;width:0;border-left:1px dashed #2f7a52;background:none}
.box:after{top:50%;left:0;right:0;height:0;border-top:1px dashed #2f7a52;background:none}
.trace{width:0.9in;height:0.9in;border:2px solid #c0452f;position:relative;display:inline-block;vertical-align:middle;font-size:0.8in;line-height:0.9in;text-align:center;color:rgba(34,38,43,.14)}
.py{color:#3a62a8;font-size:14px}
.row{display:flex;align-items:center;gap:12px;border-bottom:1px solid #d9d4c7;padding:8px 0}
.label{width:1.6in;font-size:15px}
"""


def page(title, sub, body):
    return f'<div class="page"><h1><span>{html.escape(title)}</span><small>{html.escape(sub)}</small></h1>{body}</div>'


def d_word_ladder(chars):
    rows = []
    for c in chars:
        words = c['words']
        ladder = ''.join(f'<div class="row"><span class="label">{html.escape(w)}</span>'
                         + ''.join('<span class="box"></span>' for _ in w) + '</div>' for w in words)
        rows.append(f'<div class="row"><span class="trace">{html.escape(c["char"])}</span>'
                    f'<div><div class="py">{html.escape(c["pinyin"])}</div>{ladder}</div></div>')
    return page('词梯', '每个字的两个词，写在格子里', ''.join(rows))


def e_radical_family(groups):
    blocks = []
    for rad, members in groups:
        cells = ''.join(f'<span class="trace" style="width:.7in;height:.7in;font-size:.55in;line-height:.7in">'
                        f'{html.escape(m)}</span>' for m in members)
        blocks.append(f'<div class="row"><span class="label"><span style="font-size:0.7in">{html.escape(rad)}</span>'
                      f'<br><small>部首</small></span><div>{cells}</div></div>')
    return page('部首家族', '同一个部首的字放在一起', ''.join(blocks))


def f_sentence_strip(sentences):
    blocks = []
    for sent in sentences:
        cells = ''.join(f'<span style="display:inline-block;text-align:center;margin:2px">'
                        f'<span class="box" style="font-size:.4in;line-height:.62in;color:#22262b">{html.escape(ch)}</span>'
                        f'</span>' if ch not in '，。！？' else f'<span style="font-size:.4in">{ch}</span>' for ch in sent)
        blocks.append(f'<div class="row" style="flex-wrap:wrap">{cells}</div>')
    return page('句子条', '一句话，每个字一格；先描，再写', ''.join(blocks))


def document(pages):
    font_b64 = base64.b64encode(open(FONT, 'rb').read()).decode()
    return ('<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="utf-8"><style>'
            + CSS.replace('%FONT%', font_b64) + '</style></head><body>' + ''.join(pages) + '</body></html>')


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
    ap.add_argument('--out', default=os.path.join(ROOT, 'print', 'templates', 'ideas'))
    a = ap.parse_args()
    lv = json.load(open(os.path.join(ROOT, 'data', 'levels.json'), encoding='utf-8'))
    C = lv['chars']
    sample = ['前', '南', '孩', '很']
    chars = [{'char': c, 'pinyin': C[c]['py'], 'words': C[c]['words']} for c in sample]
    groups = [('女', ['好', '妈', '她', '妹']), ('木', ['树', '本', '板', '林']), ('口', ['吃', '吗', '叫', '哭'])]
    groups = [(r, [m for m in ms if m in C]) for r, ms in groups]
    sentences = [C[c]['say'] for c in ['前', '南', '孩', '很'] if C.get(c, {}).get('say')][:2]
    os.makedirs(a.out, exist_ok=True)
    outs = {
        'template-d-word-ladder.pdf': document([d_word_ladder(chars)]),
        'template-e-radical-family.pdf': document([e_radical_family(groups)]),
        'template-f-sentence-strip.pdf': document([f_sentence_strip(sentences)]),
    }
    for name, doc in outs.items():
        h = os.path.join(a.out, name.replace('.pdf', '.html'))
        open(h, 'w', encoding='utf-8').write(doc)
        asyncio.run(render(h, os.path.join(a.out, name), '/usr/bin/google-chrome'))
        os.remove(h)
        print('PDF:', os.path.join(a.out, name))


if __name__ == '__main__':
    main()
