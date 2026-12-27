#!/usr/bin/env python3
"""The interface text in three languages: data/i18n.json -> data/i18n.js (pip install opencc-python-reimplemented).

A key is the text as written in the page. "en" is its English. "zh" is its Chinese, only for text written in
English. Simplified and Traditional are converted from the Chinese. {} in a key stands for a number or a name.
Changelog lines in js/site.js are added automatically (no English: they stay Chinese).
"""
import json, os, re
import opencc

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
text = json.load(open(os.path.join(root, 'data', 'i18n.json'), encoding='utf-8'))
site = open(os.path.join(root, 'js', 'site.js'), encoding='utf-8').read()
for line in re.findall(r"'(\d+\.\d+\.\d+ [^']*)'", site):
    text.setdefault(line, {})
to_hans, to_hant = opencc.OpenCC('t2s'), opencc.OpenCC('s2t')
maps = {'zh-Hans': {}, 'zh-Hant': {}, 'en': {}}
for key, entry in text.items():
    zh = entry.get('zh', key)
    for lang, value in (('zh-Hans', to_hans.convert(zh)), ('zh-Hant', to_hant.convert(zh).replace('裏', '裡')),
                        ('en', entry.get('en', key))):
        if value != key:
            maps[lang][key] = value
out = '// Written by tools/build_i18n.py from data/i18n.json. Do not edit.\nwindow.I18N = ' + json.dumps(maps, ensure_ascii=False, separators=(',', ':')) + ';\nif (window.Site) window.Site.translate();\n'
open(os.path.join(root, 'data', 'i18n.js'), 'w', encoding='utf-8').write(out)
print('data/i18n.js:', ', '.join(f'{k} {len(v)}' for k, v in maps.items()))
