#!/usr/bin/env python3
"""Checks lesson.py's analysis on the invented transcript. No models needed: python3 test_lesson.py"""
import os, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import lesson as L

lines, roles = L.read_transcript(os.path.join(here, "sample_transcript.txt"))
assert len(lines) == 21 and not roles
voices = ["S1", "S2", "S3"]
told = L.settle_roles(voices, {}, ["S2"])
r = L.analyse(lines, told, None)          # None: characters, so the result does not depend on jieba
c = r["voices"]["S2"]
assert (c["turns"], c["all_turns"], c["utterances"]) == (8, 17, 9)
assert (len(c["starts"]), c["all_starts"]) == (1, 3)
assert c["answered"] == 7 and abs(L.med(c["waits"]) - 1.5) < 0.01
assert L.med(c["lengths"]) == 4 and max(c["lengths"]) == 12
assert (len(c["english"]), len(c["mixed"])) == (2, 1)
assert dict(c["linking"]) == {"因为": 1, "然后": 1} and dict(c["measures"]) == {"只": 1}
kinds = [a["q"]["q"] for a in r["asked"]]
assert (kinds.count("open"), kinds.count("word"), kinds.count("yesno")) == (3, 2, 3)
assert [a["then"] for a in r["asked"]].count("same adult") == 1
assert (len(r["recasts"]), len(r["echoes"]), len(r["switched"])) == (3, 0, 1)

# question rules
for text, kind in {"为什么？": "open", "你在做什么？": "open", "这是什么？": "word", "好不好？": "yesno", "你喜欢吗": "yesno",
                   "要苹果还是香蕉？": "yesno", "我喜欢吃苹果。": None, "他什么都不吃。": None, "What is this?": "word", "Why did he run?": "open",
                   "Do you like it?": "yesno", "有几只？": "word"}.items():
    assert L.question_kind(text) == kind, (text, L.question_kind(text), kind)

# who is the child: never better than "fair", and a shared range stays unclear
g = L.guess_roles({"S1": (190, 60), "S2": (300, 60), "S3": (250, 60)})
assert [g[s][:2] for s in voices] == [("adult", "fair"), ("child", "fair"), ("unclear", "low")]
assert L.guess_roles({"S1": (255, 60), "S2": (285, 60)})["S2"][:2] == ("child", "low")
assert all(role == "unclear" for role, _, _ in L.settle_roles(voices, {}, []).values())
text = L.report(L.analyse(lines, L.settle_roles(voices, {}, []), None), L.settle_roles(voices, {}, []), "text", False)
assert "no child section" in text and "## The child" not in text

with tempfile.TemporaryDirectory() as tmp:
    # what is written is read back the same, with roles and check marks
    lines[3]["check"] = "S3"
    path = os.path.join(tmp, "t.txt")
    L.write_transcript(path, lines, g)
    again, roles = L.read_transcript(path)
    assert [(u["who"], u["text"], u["start"], bool(u.get("check"))) for u in again] == [(u["who"], u["text"], u["start"], bool(u.get("check"))) for u in lines]
    assert roles["S2"][:2] == ("child", "fair")
    # two children, typed by a person, no end times
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("[0:01] Adult: 你们喜欢什么？\n[0:04] Child: 我喜欢画画。\n[0:07] Child2: 我要那本书。\nthis line is wrong\n")
    run = lambda *a: subprocess.run([sys.executable, "-I", os.path.join(here, "lesson.py"), *a], capture_output=True, text=True)
    p = run(path, "--out", tmp)
    assert p.returncode == 0 and "Skipped 1 line" in p.stderr, p.stderr
    with open(os.path.join(tmp, "report.md"), encoding="utf-8") as fh:
        text = fh.read()
    assert "## The child: Child\n" in text and "## The child: Child2\n" in text and "needs end times" in text
    # refuses a repo folder, and a voice that is not there
    assert "inside a git repo" in run(path, "--out", os.path.join(here, "out")).stderr and not os.path.exists(os.path.join(here, "out"))
    assert "no such voice" in run(path, "--out", tmp, "--child", "S9").stderr
print("ok")
