"""data/char-ranks.js: the 3500 most common simplified characters, most common first.

Counted from the word frequencies of the `wordfreq` library (pip install wordfreq jieba; data CC BY-SA 4.0,
https://github.com/rspeer/wordfreq). Used by the character count and the plan. Run: python3 tools/build_char_ranks.py
"""
import collections, os
from wordfreq import get_frequency_dict

totals = collections.Counter()
for word, freq in get_frequency_dict('zh', 'large').items():
    for ch in word:
        if '\u4e00' <= ch <= '\u9fff':
            totals[ch] += freq

from wordfreq.chinese import simplify_chinese
ranked, seen = [], set()
for ch, _ in totals.most_common():
    s = simplify_chinese(ch)
    if s not in seen:
        seen.add(s)
        ranked.append(s)
    if len(ranked) == 3500:
        break
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'char-ranks.js')
with open(out, 'w', encoding='utf-8') as f:
    f.write("// The 3500 most common characters, most common first. From wordfreq (CC BY-SA 4.0). Built by tools/build_char_ranks.py\n")
    f.write("window.CHAR_RANKS = '%s';\n" % ''.join(ranked))
print(len(ranked), ''.join(ranked[:40]))
