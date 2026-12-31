#!/usr/bin/env python3
"""Draw a learner's profile page from dated reports. Standard library only; sends nothing.

  python3 -I profile.py <reports.json> <page.html>

The JSON is {"learner", "note", "reports": [{person, subject, role, observed_on, title, data}]},
the shape of the family database's report table (see sample_profile.json). Subjects sit side by
side and every date is a column. A real profile is private: keep it and the page outside every
repo. Writing inside a git folder is refused.
"""
import html, json, os, sys

E = lambda s: html.escape(str(s))
STATUS = [("focus", "Focus next", "#ffd9c2"), ("work", "Needs work", "#ffe9a8"),
          ("well", "Used well", "#cfe8cf"), ("heard", "Heard, not yet said", "#d3e8fb")]

def stars(n):
    return "not observed" if n is None else "★" * n + "☆" * (5 - n)

def word(w):
    # the database keeps words as short rows
    if isinstance(w, list):
        theme, status, zh, py, en, evidence, unsure = w
        return dict(theme=theme, status=status, w=zh, py=py, en=en, evidence=evidence, unsure=bool(unsure))
    return w

def subject_block(subject, reports):
    reports = sorted(reports, key=lambda r: (r["observed_on"], r["title"]))
    words = {}
    for r in reports:
        for w in map(word, r["data"].get("words", [])):
            words[w["w"]] = w  # the newest report wins
    out = [f'<details open id="{E(subject)}"><summary>📘 {E(subject)}</summary>']
    if words:
        out.append("<h3>🗺️ Word and character map</h3><p>Colour shows what to do next. ? means the word is uncertain.</p>")
        for theme in dict.fromkeys(w["theme"] for w in words.values()):
            out.append(f"<h4>{E(theme)}</h4>")
            for key, label, colour in STATUS:
                for w in words.values():
                    if w["theme"] == theme and w["status"] == key:
                        mark = " ?" if w.get("unsure") else ""
                        out.append(f'<div class="chip" style="background:{colour}" title="{E(w.get("evidence", ""))}">'
                                   f'<b>{E(w["w"])}{mark}</b><span>{E(w.get("py", ""))} · {E(w.get("en", ""))}</span><span>{label}</span></div>')
    for role, title in (("learner", "⭐ Learner"), ("mentor", "⭐ Mentor")):
        rated = [r for r in reports if r["role"] == role and r["data"].get("ratings")]
        if not rated:
            continue
        out.append(f"<h3>{title}</h3><div class=\"wide\"><table><tr><th>Area</th>" +
                   "".join(f"<th>{E(r['observed_on'])}<br>{E(r['person'])}</th>" for r in rated) + "<th>Why (latest)</th></tr>")
        for name in dict.fromkeys(x["area"] for r in rated for x in r["data"]["ratings"]):
            row = [next((x for x in r["data"]["ratings"] if x["area"] == name), None) for r in rated]
            last = next((x for x in reversed(row) if x), None)
            out.append(f"<tr><th>{E(name)}</th>" +
                       "".join(f'<td class="s">{stars(x["stars"]) if x else "–"}</td>' for x in row) +
                       f'<td>{E(last["why"])} <i>({E(last["sure"])})</i></td></tr>')
        out.append("</table></div>")
    for r in reversed(reports):
        d = r["data"]
        out.append(f'<details><summary>📒 {E(r["observed_on"])} · {E(r["person"])} ({E(r["role"])}) · {E(r["title"])}</summary>'
                   f'<p><i>{E(d.get("source", ""))}</i></p>')
        for head, key in (("Lesson notes", "notes"), ("Report", "report"), ("Lessons learned", "learned"), ("Next focus", "next"), ("Lesson ideas", "ideas")):
            if d.get(key):
                out.append(f"<h3>{head}</h3><ul>" + "".join(f"<li>{E(x)}</li>" for x in d[key]) + "</ul>")
        out.append("</details>")
    return "".join(out) + "</details>"

def page(p):
    by_subject = {}
    for r in p["reports"]:
        by_subject.setdefault(r["subject"], []).append(r)
    # rated subjects first
    order = sorted(by_subject, key=lambda s: (not any(r["data"].get("ratings") for r in by_subject[s]), s))
    out = [f'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
           f'<title>{E(p["learner"])}: learning profile</title><style>'
           'body{margin:0 auto;max-width:860px;padding:14px;background:#fff8ec;color:#3b3350;font:16px/1.45 system-ui,"PingFang SC",sans-serif}'
           'details{background:#fff;border:3px solid #3b3350;border-radius:18px;box-shadow:0 4px 0 #3b3350;margin:14px 0;padding:10px 14px}'
           'summary{font-size:19px;font-weight:700;cursor:pointer;min-height:36px}'
           '.chip,.tile{display:inline-block;border:2.5px solid #3b3350;border-radius:14px;padding:6px 10px;margin:4px;text-align:center;vertical-align:top}'
           '.chip b{display:block;font-size:26px}.chip span,.tile span{display:block;font-size:12px}'
           '.tile{color:inherit;text-decoration:none;background:#c4ecd9;min-width:130px;min-height:48px;font-weight:700}'
           '.wide{overflow-x:auto}table{border-collapse:collapse;width:100%}td,th{border:1.5px solid #3b3350;padding:5px;text-align:left;vertical-align:top;font-size:13px}'
           '.s{white-space:nowrap}h3{margin:12px 0 4px}h4{margin:8px 0 2px}</style>'
           f'<h1>{E(p["learner"])}: learning profile</h1><p>{E(p.get("note", ""))}</p><h3>Subjects</h3>']
    for s in order:
        rs = by_subject[s]
        rated = any(r["data"].get("ratings") for r in rs)
        out.append(f'<a class="tile" href="#{E(s)}">{E(s)}<span>{"rated" if rated else "notes only"} · latest {E(max(r["observed_on"] for r in rs))}</span></a>')
    out += [subject_block(s, by_subject[s]) for s in order]
    return "".join(out) + "</html>"

def in_repo(path):
    d = os.path.dirname(os.path.realpath(path))
    while d != os.path.dirname(d):
        if os.path.exists(os.path.join(d, ".git")):
            return True
        d = os.path.dirname(d)
    return False

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, dst = sys.argv[1:]
    sample = os.path.basename(src) == "sample_profile.json"
    if in_repo(dst) and not sample:
        sys.exit("Refused: a real profile page must be written outside every repo.")
    with open(src, encoding="utf-8") as fh:
        data = json.load(fh)
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write(page(data))
    print("Wrote", dst)
