# How strokes work (笔顺)

Research behind the worksheets and the stroke-order animation. Simplified characters, mainland China order.

## The standard
The current mainland standard is 《通用规范汉字笔顺规范》 (GF 0023-2020, Ministry of Education and State Language Commission, in force 2021). It fixes the order for the 8,105 characters of 通用规范汉字表 and replaces the 1997 《现代汉语通用字笔顺规范》. It sorts strokes into five families, numbered 1–5: 横 (一), 竖 (丨), 撇 (丿), 点 (丶), 折 (𠃍).

## Stroke names in Levels 1 and 2
| Family | Strokes |
|---|---|
| 横 | 横, 提 |
| 竖 | 竖, 竖钩 |
| 撇 | 撇 |
| 点 | 点, 捺 |
| 折 (a turn or a hook) | 横折, 横钩, 横撇, 横折钩, 横折提, 横折弯, 横折弯钩, 横折折撇, 横斜钩, 横撇弯钩, 横折折折钩, 竖提, 竖折, 竖弯, 竖弯钩, 竖折折钩, 竖折撇, 撇折, 撇点, 弯钩, 斜钩, 卧钩 |

A turning stroke is one stroke: the pen does not lift. Its name lists the parts in order.

## Order rules
| Rule | Meaning | Examples (order as on the sheets) |
|---|---|---|
| 先横后竖 | across before down | 十: 横 竖 |
| 先撇后捺 | left-falling before right-falling | 人, 八 |
| 从上到下 | top before bottom | 二, 三 |
| 从左到右 | left part before right part | 地, 好 |
| 从外到内 | outside before inside | 风, 床 |
| 先里头后封口 | inside, then close the box | 四, 回 (last stroke is the bottom 横) |
| 先中间后两边 | middle before the sides | 小, 水 |

Extra rules:
- A dot at the top or top left is written first (头, 门). A dot at the top right, or inside, is written last (我).
- 火 writes its two side dots before the 人 in the middle.
- 走 is written before what sits on it (起). 辶 and 廴 are written after (这; none in Levels 1–2).

## Mainland and elsewhere
Order is not the same everywhere. Mainland China writes the 横 first in 𠂇 (左, 右) in all cases, joins the two halves of 艹, and often gives traditional characters a mainland-style order (門) that differs from the older traditional one. Taiwan and Hong Kong differ for some components. These worksheets are simplified and follow the mainland. The tracing game's traditional characters are a separate question.

## How the animation works
Each character is a set of filled outlines (one per stroke) plus a middle line for each stroke, in writing order (`hanzi-writer-data`, from Make Me a Hanzi). To animate a stroke, a very wide line is drawn along the middle line and clipped to the outline, so ink appears in the direction the pen moves.

## Where the data comes from, and how it was checked
- Shapes and order: `hanzi-writer-data` 2.0.1.
- Names, 部首 and 结构: `cnchar` 3.2.6 (MIT), a separate source.
- All 120 characters (771 strokes): both sources give the same number of strokes. The named direction matches the drawn shape, except that 了 and 好 draw their 竖钩 curved, like a 弯钩.
- `cnchar` gives one label to some pairs. `tools/build_sheets.js` separates them: 横钩 / 横撇 by the length of the tail (the second stroke of 饣 and 欠 is always 横钩); 卧钩 / 斜钩 by whether it lies flat; 横撇弯钩 (阝, followed by its 竖) / 横折折折钩; 竖折 / 竖弯 (四); 横折弯钩 (九, 几, 机) / 横斜钩 (气, 风, 飞); 横折弯 (朵, 没, 船); 竖折撇 (转). Checked on levels 1 to 5.
- 美 is filed under 羊 (cnchar says 八). Dictionaries do not always agree on 部首.

## Limits
- The official standard's PDF was not read. The standard's facts and the mainland differences come from Wikipedia; the order rules are Wikipedia's plus the usual school list (先横后竖 … 先中间后两边).
- The names come from a third-party library, not the standard itself. Worth a parent's eye on the sheets.
- The 形近字, 写法 tips and 造句 sentences in `data/levels.json` were written by Claude and are not yet checked.

## Sources
- https://en.wikipedia.org/wiki/Stroke_order
- https://en.wikipedia.org/wiki/Stroke_Orders_of_the_Commonly_Used_Standard_Chinese_Characters
- https://en.wikipedia.org/wiki/Chinese_character_strokes
- Official text (not read): http://www.moe.gov.cn/jyb_sjzl/ziliao/A19/202103/W020210318300204215237.pdf
