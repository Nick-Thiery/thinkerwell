#!/usr/bin/env python3
"""Check Thinkerwell v2 lesson JSON files against SPEC.md.

Usage: check_lesson.py L01.json [L02.json ...]
Prints ERROR / WARN lines per lesson, reading stats, and (for several files)
a summary of where the correct answer sits.

Our World's lessons are in content/lessons/. Another course's are in
content/courses/<id>/lessons/ (src/content/courses.ts): their sections come
from that course's own course.json, they have no Base44 original (oldId is
null), and a lesson may have an activity (docs/content/DIGITAL_WORLD_SPEC.md
section 5.2). Its learner-facing words are held to the same level and
house style as the rest of the lesson, and a train-model activity's rounds
must give the results the lesson expects.
"""
import json, re, sys, os
from collections import Counter

try:
    from wordfreq import zipf_frequency
except Exception:  # pragma: no cover
    zipf_frequency = None

# A quick-check choice question may carry one of the section checks' four skills (src/content/quizSkills.ts).
QUICK_CHECK_SKILLS = {"vocabulary", "understand", "evidence", "apply"}
SECTIONS = {"history", "geography", "culture", "civics"}
CARD_TYPES = {"items", "timeline", "map", "cases", "sources", "table"}
VISUAL_TYPES = {"map", "timeline", "diagram", "illustration"}
FICTION_LABEL = "Fictional example created for this lesson."
SENSITIVE = [
    r"\byour (home )?country\b", r"\bwhere you (come|came) from\b", r"\byour journey\b",
    r"\bwhy you left\b", r"\byour (mother|father|parents|family's|family)\b", r"\byour religion\b",
    r"\bsalary\b", r"\bget a job\b", r"\bbank loan\b", r"\bcredit card\b", r"\bmortgage\b",
    r"\brefugees?\b", r"\bwar\b", r"\bkill", r"\bdied\b",
]
AMERICAN = [r"\bcolor", r"\bcenter\b", r"\borganiz", r"\burbaniz", r"\bpracticed\b", r"\bfavorite", r"\bneighbor", r"\bbehavior", r"\brecogniz", r"\bcivilizat", r"\bspecializ", r"\bharbor\b"]


# How long and how hard each course's reading may be (all its sections
# together). Our World's: docs/content/SPEC.md. Digital World's Read carries
# more of the lesson now that most activities are gone (Justin's brief of
# 4 November 2026); Art, Architecture and Society's readings are Justin's own,
# written for ages 11 to 15 (brief of 7 November 2026). grade is (target low,
# target high, error above); simpler_grade is (target, error above).
READING_LIMITS = {
    None: {"text": (220, 320), "grade": (5.0, 6.5, 7.0), "simpler": (130, 220), "simpler_grade": (3.5, 4.0)},
    "digital-world": {"text": (220, 400), "grade": (5.0, 6.5, 7.0), "simpler": (130, 270), "simpler_grade": (3.5, 4.0)},
    "southeast-asia-through-time": {"text": (220, 320), "grade": (5.0, 6.5, 7.0), "simpler": (130, 220), "simpler_grade": (3.5, 4.0)},
    "art-architecture-society": {"text": (450, 780), "grade": (6.0, 8.5, 9.5), "simpler": (250, 480), "simpler_grade": (4.0, 4.8)},
    "world-history": {"text": (200, 360), "grade": (5.0, 8.5, 9.0), "simpler": (115, 230), "simpler_grade": (4.5, 5.8)},
    "east-asian-history": {"text": (200, 360), "grade": (5.0, 8.5, 9.0), "simpler": (115, 230), "simpler_grade": (4.5, 5.8)},
    # Shorter map investigations alongside the original, longer regional case studies.
    "world-geography": {"text": (200, 360), "grade": (6.5, 9.0, 10.0), "simpler": (115, 240), "simpler_grade": (4.5, 5.5)},
}

# The Advanced reading's length in words, all parts together: a guide for the writer, so only a warning.
ADVANCED_WORDS = {None: (380, 620), "art-architecture-society": (520, 700)}


def words(t):
    return re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", t)


def sentences(t):
    parts = [s for s in re.split(r"(?<=[.!?])\s+|\n+", t.strip()) if words(s)]
    return parts or [t]


def syllables(w):
    w = w.lower()
    w = re.sub(r"[^a-z]", "", w)
    if len(w) <= 3:
        return 1
    w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w)
    w = re.sub(r"^y", "", w)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", w)))


def fk(t):
    ws = words(t)
    if not ws:
        return 0.0, 0, 0.0, 0
    ss = sentences(t)
    syl = sum(syllables(w) for w in ws)
    grade = 0.39 * len(ws) / len(ss) + 11.8 * syl / len(ws) - 15.59
    longest = max(len(words(s)) for s in ss)
    return round(grade, 1), len(ws), round(len(ws) / len(ss), 1), longest


def has_word(text, forms):
    for f in forms:
        if re.search(r"\b" + re.escape(f) + r"\b", text, re.I):
            return True
    return False


def learner_strings(L):
    """Everything a learner reads outside the main passages."""
    out = []
    out.append(("warmUp", L.get("warmUp", {}).get("question", "")))
    for c in L.get("read", {}).get("checks", []):
        out.append(("check question", c.get("question", "")))
        for o in c.get("options", []) or []:
            out.append(("check feedback", o.get("feedback", "")))
        for x in c.get("hints", []) or []:
            out.append(("check hint", x))
    w = L.get("write", {})
    out.append(("write prompt", w.get("prompt", "")))
    out.append(("write example", w.get("example", "")))
    out.append(("watch summary", (L.get("watch") or {}).get("summary", "")))
    for key in ("visual", "secondVisual"):
        v = L.get(key) or {}
        out.append((key + " caption", v.get("caption", "")))
        out.append((key + " look closely", v.get("lookClosely", "")))
    for p in L.get("reflect", {}).get("prompts", []):
        out.append(("reflect", p.get("text", "")))
    out.append(("another way", L.get("read", {}).get("anotherWay", "")))
    return out


def course_of(path):
    """(course id, its section ids) for a lesson file: Our World's, or another course's from its course.json."""
    full = os.path.abspath(path).replace(os.sep, "/")
    m = re.search(r"/content/courses/([^/]+)/lessons/[^/]+$", full)
    if not m:
        return None, SECTIONS
    course_file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(path))), "course.json")
    try:
        sections = {s["id"] for s in json.load(open(course_file))["sections"]}
    except Exception:
        sections = set()
    return m.group(1), sections


def activity_strings(a):
    """Everything a learner reads in an activity (docs/content/DIGITAL_WORLD_SPEC.md 5.2), as (where, text)."""
    out = [("activity title", a.get("title", "")), ("activity instructions", a.get("instructions", ""))]
    t = a.get("type")

    def question(where, q):
        out.append((where, q.get("question", "")))
        for o in q.get("options") or []:
            out.append((where + " option", o.get("text", "")))
            out.append((where + " feedback", o.get("feedback", "")))

    if t == "sort":
        out += [("group", g.get("label", "")) for g in a.get("groups") or []]
        for i in a.get("items") or []:
            out += [("item", i.get("text", "")), ("item feedback", i.get("feedback", ""))]
    elif t == "train-model":
        out += [("label", l.get("label", "")) for l in a.get("labels") or []]
        for f in a.get("features") or []:
            out += [("feature", f.get("label", "")), ("feature scale", f.get("scale", ""))]
        out += [("card", c.get("description", "")) for c in (a.get("examples") or []) + (a.get("tests") or [])]
        for r in a.get("rounds") or []:
            out += [("round title", r.get("title", "")), ("round debrief", r.get("debrief", ""))]
    elif t == "compare-results":
        out.append(("measure", a.get("measure", "")))
        out += [("group", g.get("label", "")) for g in a.get("groups") or []]
        question("afterTap", a.get("afterTap") or {})
    elif t == "check-claim":
        c = a.get("claim") or {}
        out += [("claim from", c.get("from", "")), ("claim", c.get("text", ""))]
        out += [("askFirst", q) for q in a.get("askFirst") or []]
        for so in a.get("sources") or []:
            out += [("source", so.get("name", "")), ("source who", so.get("who", "")), ("source says", so.get("says", ""))]
        question("question", a.get("question") or {})
    elif t == "spot-signs":
        out += [("sign", g.get("label", "")) for g in a.get("signs") or []]
        out.append(("notASign", a.get("notASign", "")))
        for m in a.get("messages") or []:
            out.append(("message from", m.get("from", "")))
            for p in m.get("parts") or []:
                out += [("message part", p.get("text", "")), ("part feedback", p.get("feedback", "") or "")]
    elif t == "ask-tool":
        out.append(("toolLabel", a.get("toolLabel", "")))
        im = a.get("improve") or {}
        st = im.get("start") or {}
        out += [("prompt", st.get("prompt", "")), ("tool answer", st.get("answer", "")), ("improve question", im.get("question", ""))]
        for o in im.get("options") or []:
            out += [("prompt", o.get("prompt", "")), ("tool answer", o.get("answer", "")), ("improve feedback", o.get("feedback", ""))]
        ch = a.get("check") or {}
        ts = ch.get("trustedSource") or {}
        out += [("prompt", ch.get("prompt", "")), ("tool answer", ch.get("answer", "")), ("source", ts.get("name", "")), ("source says", ts.get("says", ""))]
        question("check", ch)
    elif t == "chart-check":
        out.append(("measure", a.get("measure", "")))
        out += [("bar", b.get("label", "")) for b in a.get("bars") or []]
        for v in a.get("views") or []:
            out += [("view", v.get("label", "")), ("view note", v.get("note", ""))]
        question("question", a.get("question") or {})
    elif t == "design-plan":
        out += [("problem", p.get("text", "")) for p in a.get("problems") or []]
        for st in a.get("steps") or []:
            out += [("step title", st.get("title", "")), ("step prompt", st.get("prompt", "")), ("starter", st.get("starter", "") or "")]
            for o in st.get("options") or []:
                out += [("step option", o.get("text", "")), ("step feedback", o.get("feedback", ""))]
            out += [("step question", q) for q in st.get("questions") or []]
    return [(w, x) for w, x in out if x]


def train_model_errors(a):
    """Each round's expected result against a nearest-neighbour model (k = 1, ties to the example added first)."""
    errs = []
    examples = {c["id"]: c for c in a.get("examples") or []}
    tests = {c["id"]: c for c in a.get("tests") or []}
    added = []
    for r in a.get("rounds") or []:
        added += [examples[i] for i in r.get("addExamples") or [] if i in examples]
        if not added:
            errs.append(f'activity round "{r.get("id")}" has no examples to learn from')
            continue
        wrong = []
        for tid in r.get("test") or []:
            t = tests.get(tid)
            if not t:
                errs.append(f'activity round "{r.get("id")}" tests "{tid}", which is not a test leaf')
                continue
            best = None
            for e in added:
                d = sum((x - y) ** 2 for x, y in zip(t["features"], e["features"])) ** 0.5
                if best is None or d < best[0]:
                    best = (d, e)
            if best[1]["gardenerSays"] != t["gardenerSays"]:
                wrong.append(tid)
        exp = r.get("expectedIfLabelledLikeTheGardener") or {}
        n = len(r.get("test") or [])
        if exp.get("of") != n or exp.get("right") != n - len(wrong) or exp.get("wrong") != wrong:
            errs.append(f'activity round "{r.get("id")}" expects {exp.get("right")} of {exp.get("of")}, but the model gets {n - len(wrong)} of {n} (wrong: {", ".join(wrong) or "none"})')
    return errs


def hint_errors(i, c, parts):
    """A choice question's "Give me a hint": two short steps, neither with the right answer in it, and the part to read again."""
    hints = c.get("hints")
    if hints is None:
        return ["checks[%d]: hintPart without hints" % i] if "hintPart" in c else []
    errs = []
    if not isinstance(hints, list) or len(hints) != 2:
        return [f"checks[{i}].hints: need exactly 2, found {len(hints) if isinstance(hints, list) else hints!r}"]
    if c.get("hintPart") not in range(1, parts + 1):
        errs.append(f"checks[{i}].hintPart must be one of the lesson's {parts} reading parts")
    right = [o.get("text", "") for o in c.get("options") or [] if o.get("correct") is True]
    # The right answer's words that no other option and not the question itself uses: a hint must not say most of them.
    shared = {w.lower() for w in words(c.get("question", ""))}
    for o in c.get("options") or []:
        if o.get("correct") is not True:
            shared |= {w.lower() for w in words(o.get("text", ""))}
    telling = {w.lower() for r in right for w in words(r) if len(w) > 3} - shared
    for j, x in enumerate(hints):
        n = len(words(x))
        if not 5 <= n <= 30:
            errs.append(f"checks[{i}].hints[{j}] is {n} words (need 5–30)")
        said = telling & {w.lower() for w in words(x)}
        if any(r.strip(" .").lower() in x.lower() for r in right) or (len(telling) > 1 and len(said) > len(telling) / 2):
            errs.append(f"checks[{i}].hints[{j}] gives the answer away: {', '.join(sorted(said)) or right[0]}")
    return errs


def check(path):
    errs, warns, stats = [], [], {}
    try:
        L = json.load(open(path))
    except Exception as e:
        return [f"invalid JSON: {e}"], [], {}, None
    course, sections = course_of(path)

    def need(obj, key, where):
        if not isinstance(obj, dict) or key not in obj or obj[key] in (None, "", []):
            errs.append(f"missing {where}{key}")
            return False
        return True

    for k in ["id", "number", "section", "title", "essentialQuestion", "learningGoal",
              "evidence", "read", "write", "speak", "reflect", "sources",
              "changes"]:
        need(L, k, "")
    # Another course's lesson may begin straight with the reading (Justin's
    # briefs of 4 and 7 November 2026); Our World's always has a warm-up.
    if course is None or "warmUp" in L:
        need(L, "warmUp", "")
    # Another course's lesson has no Watch step until a person has watched and
    # approved a video for it (watch: null; Southeast Asia Through Time).
    if course is None or "watch" not in L:
        need(L, "watch", "")
    if course is None:
        need(L, "oldId", "")
    elif "oldId" not in L or L["oldId"] is not None:
        errs.append(f"oldId must be null: {course} lessons have no Base44 original")
    if course is not None and "activity" in L and not isinstance(L["activity"], dict):
        errs.append("activity must be an object (docs/content/DIGITAL_WORLD_SPEC.md 5.2)")
    if course is None and "activity" in L:
        errs.append("activity: Our World lessons have none")
    # Notes for teachers: sensitive topics in sensitiveNotes, everything else
    # in educatorNotes. Either list may be empty, but not both.
    for k in ("sensitiveNotes", "educatorNotes"):
        if not isinstance(L.get(k), list):
            errs.append(f"missing {k} (use [] if there are none)")
    notes = (L.get("sensitiveNotes") or []) + (L.get("educatorNotes") or [])
    if not notes:
        errs.append("sensitiveNotes and educatorNotes are both empty: add at least one note for teachers")
    elif len(notes) > (4 if course != "art-architecture-society" else 6):
        warns.append(f"notes for teachers: aim for 1–4 in all, found {len(notes)}")
    if "visual" not in L:
        errs.append("missing visual (use null only if a picture would not help)")
    if L.get("section") not in sections:
        errs.append(f"section must be one of {sorted(sections)}")
    if "nextLesson" in L:
        warns.append("nextLesson is derived automatically now; remove it")

    # evidence
    ev = L.get("evidence") or {}
    if ev:
        need(ev, "question", "evidence.")
        if ev.get("fictional") is True and ev.get("label") != FICTION_LABEL:
            errs.append(f'evidence.label must be "{FICTION_LABEL}" when fictional')
        if ev.get("fictional") not in (True, False):
            errs.append("evidence.fictional must be true or false")
        cards = ev.get("cards") or []
        if not cards:
            errs.append("evidence.cards is empty")
        for i, c in enumerate(cards):
            if c.get("type") not in CARD_TYPES:
                errs.append(f"evidence.cards[{i}].type must be one of {sorted(CARD_TYPES)}")
            if not c.get("title"):
                errs.append(f"evidence.cards[{i}].title missing")

    # read
    rd = L.get("read") or {}
    secs = rd.get("sections") or []
    if not 2 <= len(secs) <= 3:
        errs.append(f"read.sections: need 2 or 3, found {len(secs)}")
    text = "\n".join(s.get("text", "") for s in secs)
    simp = "\n".join(s.get("simpler", "") for s in secs)
    for i, s in enumerate(secs):
        for k in ("heading", "text", "simpler"):
            if not s.get(k):
                errs.append(f"read.sections[{i}].{k} missing")
    g_t, n_t, a_t, long_t = fk(text)
    g_s, n_s, a_s, long_s = fk(simp)
    stats.update(text_words=n_t, text_grade=g_t, text_avg=a_t, simple_words=n_s, simple_grade=g_s, simple_avg=a_s, simple_longest=long_s)
    lim = READING_LIMITS.get(course, READING_LIMITS[None])
    t_lo, t_hi = lim["text"]
    if not t_lo <= n_t <= t_hi:
        errs.append(f"text length {n_t} words (need {t_lo}–{t_hi})")
    g_lo, g_hi, g_err = lim["grade"]
    if not g_lo <= g_t <= g_hi:
        (errs if (g_t > g_err or g_t < 4.0) else warns).append(f"text grade {g_t} (target {g_lo}–{g_hi})")
    if a_t > 15:
        warns.append(f"text average sentence {a_t} words (target ≤15)")
    s_lo, s_hi = lim["simpler"]
    if not s_lo <= n_s <= s_hi:
        errs.append(f"simpler length {n_s} words (need {s_lo}–{s_hi})")
    sg_hi, sg_err = lim["simpler_grade"]
    if g_s > sg_hi:
        (errs if g_s > sg_err else warns).append(f"simpler grade {g_s} (target ≤{sg_hi})")
    if a_s > 9:
        (errs if a_s > 10 else warns).append(f"simpler average sentence {a_s} words (target ≤9)")
    if long_s > 14:
        warns.append(f"simpler has a sentence of {long_s} words (max 14)")
    if n_t and n_s and n_s > 0.85 * n_t:
        warns.append("simpler is nearly as long as text; make it genuinely simpler")
    # "Explain it another way" (optional): short and plain, at about the standard text's level.
    another = L.get("read", {}).get("anotherWay")
    if another is not None:
        _, n_a, a_a, long_a = fk(another)  # its grade is checked with the other learner strings
        if not 30 <= n_a <= 80:
            errs.append(f"read.anotherWay length {n_a} words (need 30–80)")
        if a_a > 14:
            warns.append(f"read.anotherWay average sentence {a_a} words (target ≤14)")
        if long_a > 22:
            warns.append(f"read.anotherWay has a sentence of {long_a} words (max 22)")
    # The Advanced reading (optional; docs/notes/advanced-reading.md): every part or none, its own text, finished.
    # Its grade is printed, never judged: harder thinking doesn't always show in a formula.
    advanced = [s.get("advanced") for s in secs]
    adv = "\n".join(a for a in advanced if isinstance(a, str))
    if any(a is not None for a in advanced):
        for i, a in enumerate(advanced):
            if not isinstance(a, str) or not a.strip():
                errs.append(f"read.sections[{i}].advanced missing: every part needs its Advanced reading, or none of them")
                continue
            for other, name in ((secs[i].get("text", ""), "Standard"), (secs[i].get("simpler", ""), "Simpler")):
                said = {x.strip().lower() for x in sentences(other)}
                own = [x for x in sentences(a) if len(words(x)) > 6]
                same = [x for x in own if x.strip().lower() in said]
                if same and len(same) * 2 >= len(own):
                    errs.append(f"read.sections[{i}].advanced: {len(same)} of its {len(own)} sentences are copied from the {name} text")
                elif len(same) > 1:
                    warns.append(f"read.sections[{i}].advanced: {len(same)} sentences are copied from the {name} text")
            m = re.search(r"\b(TODO|TBC|TBD|FIXME|XXX|lorem ipsum)\b|\[[^\]]*\]", a, re.I)
            if m:
                errs.append(f'read.sections[{i}].advanced is unfinished: "{m.group(0)}"')
        g_v, n_v, a_v, long_v = fk(adv)
        stats.update(advanced_words=n_v, advanced_grade=g_v, advanced_avg=a_v, advanced_longest=long_v)
        v_lo, v_hi = ADVANCED_WORDS.get(course, ADVANCED_WORDS[None])
        if not v_lo <= n_v <= v_hi:
            warns.append(f"advanced length {n_v} words (aim for {v_lo}–{v_hi})")
    # copied sentences
    ts = {s.strip().lower() for s in sentences(text)}
    copied = [s for s in sentences(simp) if s.strip().lower() in ts and len(words(s)) > 6]
    if len(copied) > 1:
        warns.append(f"{len(copied)} sentences copied word-for-word from text into simpler")

    # glossary
    gl = rd.get("glossary") or []
    if not 4 <= len(gl) <= 6:
        errs.append(f"glossary: need 4–6 words, found {len(gl)}")
    for gword in gl:
        w = gword.get("word", "")
        forms = [w] + list(gword.get("forms", []) or [])
        if not gword.get("definition") or not gword.get("example"):
            errs.append(f'glossary "{w}": needs definition and example')
        if len(words(gword.get("definition", ""))) > 14:
            warns.append(f'glossary "{w}": definition over 14 words')
        in_t = any(has_word(s.get("text", ""), forms) and has_word(s.get("simpler", ""), forms) for s in secs)
        if not in_t:
            where = []
            if not has_word(text, forms): where.append("text")
            if not has_word(simp, forms): where.append("simpler")
            errs.append(f'glossary "{w}" does not appear in both text and simpler of one section (missing from: {", ".join(where) or "same section"})')
        if adv and not has_word(adv, forms):
            errs.append(f'glossary "{w}" does not appear in the Advanced text')
        if re.search(r"\b" + re.escape(w.lower()) + r"\b", gword.get("definition", "").lower()):
            warns.append(f'glossary "{w}": definition uses the word itself')

    # rare words in simpler not in glossary
    if zipf_frequency:
        gforms = {f.lower() for g in gl for f in [g.get("word", "")] + list(g.get("forms", []) or [])}
        rare = sorted({w for w in words(simp) if w[0].islower() and w.lower() not in gforms and zipf_frequency(w.lower(), "en") < 3.3})
        if rare:
            warns.append("uncommon words in simpler (swap or explain): " + ", ".join(rare[:12]))
        stats["rare_simpler"] = len(rare)

    # checks
    positions = []
    ck = rd.get("checks") or []
    types = [c.get("type") for c in ck]
    # Another course's quick check may be left out, or kept short: one or two
    # choice questions, then perhaps a think question. Our World's keeps all three.
    preview_shapes = ([], ["choice"], ["choice", "choice"], ["think"], ["choice", "think"], ["choice", "choice", "think"])
    if course is None and types != ["choice", "choice", "think"]:
        errs.append(f"read.checks must be [choice, choice, think], found {types}")
    elif course is not None and types not in preview_shapes:
        errs.append(f"read.checks must be empty, or one or two choice questions then perhaps a think question, found {types}")
    longest_correct = 0
    tagged = [c.get("skill") for c in ck if c.get("type") == "choice" and "skill" in c]
    if tagged and len(tagged) != sum(1 for c in ck if c.get("type") == "choice"):
        errs.append("read.checks: tag both choice questions with a skill, or neither")
    for i, c in enumerate(ck):
        if c.get("type") == "think" and "skill" in c:
            errs.append(f"checks[{i}]: only choice questions carry a skill")
        if c.get("type") == "choice":
            if "skill" in c and c["skill"] not in QUICK_CHECK_SKILLS:
                errs.append(f"checks[{i}]: skill must be one of {sorted(QUICK_CHECK_SKILLS)}, found {c['skill']!r}")
            opts = c.get("options") or []
            if len(opts) != 3:
                errs.append(f"checks[{i}]: need 3 options, found {len(opts)}")
            corr = [j for j, o in enumerate(opts) if o.get("correct") is True]
            if len(corr) != 1:
                errs.append(f"checks[{i}]: need exactly one correct option")
            else:
                positions.append(corr[0])
                lens = [len(o.get("text", "")) for o in opts]
                if lens[corr[0]] == max(lens) and lens.count(max(lens)) == 1:
                    longest_correct += 1
            for j, o in enumerate(opts):
                fb = o.get("feedback", "")
                if not fb:
                    errs.append(f"checks[{i}].options[{j}] missing feedback")
                elif o.get("correct") and not fb.startswith("Yes."):
                    warns.append(f'checks[{i}] correct feedback should start "Yes."')
                elif not o.get("correct") and not fb.startswith("Not quite."):
                    warns.append(f'checks[{i}].options[{j}] wrong feedback should start "Not quite."')
            errs += hint_errors(i, c, len(secs))
            if re.search(r"\bnot\b", c.get("question", ""), re.I) and re.search(r"\bNOT\b|which .* not", c.get("question", ""), re.I):
                warns.append(f"checks[{i}]: avoid negative questions")
        elif c.get("type") == "think":
            if c.get("optional") is not True:
                errs.append(f"checks[{i}]: think question must be optional: true")
            if not c.get("placeholder"):
                warns.append(f"checks[{i}]: think question needs a placeholder")
    stats["correct_positions"] = positions
    stats["skills"] = [c.get("skill") for c in ck if c.get("type") == "choice"]
    stats["longest_is_correct"] = longest_correct

    # write
    wr = L.get("write") or {}
    # Another course's Write may leave out the planning boxes and the self-check,
    # and needs fewer sentence starters (Justin's briefs of 4 and 7 November 2026).
    for k in ("prompt", "sentenceStarters", "example") + (("planningBoxes", "selfCheck") if course is None else ()):
        need(wr, k, "write.")
    lo_starters = 4 if course is None else 2
    if not lo_starters <= len(wr.get("sentenceStarters") or []) <= 5:
        errs.append(f"write.sentenceStarters: need {lo_starters}–5")
    boxes = wr.get("planningBoxes") or []
    if course is None and not 3 <= len(boxes) <= 4:
        errs.append("write.planningBoxes: need 3–4")
    elif course is not None and len(boxes) > 4:
        errs.append("write.planningBoxes: at most 4")
    sc = wr.get("selfCheck") or []
    if course is None and (not isinstance(sc, list) or len(sc) != 3):
        errs.append("write.selfCheck: need a list of exactly 3")
    elif course is not None and (not isinstance(sc, list) or len(sc) > 3):
        errs.append("write.selfCheck: at most 3")
    elif not all(s.startswith("I ") for s in sc):
        warns.append('write.selfCheck items should start "I "')
    n_ex = len(words(wr.get("example", "")))
    if not 60 <= n_ex <= 100:
        (errs if not 45 <= n_ex <= 115 else warns).append(f"write.example is {n_ex} words (need 60–100)")

    # speak
    sp = L.get("speak") or {}
    need(sp, "partnerTask", "speak.")
    need(sp, "independentTask", "speak.")

    # watch (null for another course's lesson with no approved video yet)
    wa = L.get("watch") or {}
    if L.get("watch") is not None or course is None:
        for k in ("youtubeId", "title", "channel", "why", "beforeQuestion", "afterQuestion", "summary", "keyPoints"):
            need(wa, k, "watch.")
        if "durationSeconds" not in wa:
            errs.append("watch.durationSeconds missing (use null if unknown)")
        if "contentNote" not in wa or "replacementSuggestion" not in wa:
            errs.append("watch.contentNote and watch.replacementSuggestion must be present (null allowed)")
        n_sum = len(words(wa.get("summary", "")))
        if not 90 <= n_sum <= 140:
            (errs if not 75 <= n_sum <= 160 else warns).append(f"watch.summary is {n_sum} words (need 90–140)")
        if len(wa.get("keyPoints") or []) != 3:
            errs.append("watch.keyPoints: need exactly 3")
        yid = wa.get("youtubeId", "")
        if yid and not re.fullmatch(r"[A-Za-z0-9_-]{11}", yid):
            errs.append(f'watch.youtubeId "{yid}" is not an 11-character YouTube id')

    # reflect
    rf = L.get("reflect") or {}
    pr = rf.get("prompts") or []
    # Another course may keep Reflect to its one required prompt (Justin's
    # briefs of 4 and 7 November 2026: one insight or question, no more).
    if course is None and [p.get("required") for p in pr] != [True, False]:
        errs.append("reflect.prompts: need exactly 2, first required true, second false")
    elif course is not None and [p.get("required") for p in pr] not in ([True], [True, False]):
        errs.append("reflect.prompts: need one required prompt, then at most one optional prompt")
    cm = rf.get("completionMessage", "")
    if not cm.startswith(f"You finished Lesson {L.get('number')}."):
        warns.append(f'reflect.completionMessage should start "You finished Lesson {L.get("number")}."')

    # visual
    vi = L.get("visual")
    # Art, Architecture and Society teaches through real works: its first
    # picture is a credited photograph too (brief of 7 November 2026).
    photo_first = course == "art-architecture-society"
    # World Geography's two pictures are each a credited real image (a photo,
    # satellite image or published map) or a Thinkerwell diagram, and its
    # Read asks nothing either (Justin's handoff of 5 December 2026).
    mixed = course == "world-geography"
    caption_only = photo_first or mixed or course in ("world-history", "east-asian-history", "southeast-asia-through-time")
    if vi is not None:
        if vi.get("type") not in VISUAL_TYPES | ({"photo"} if caption_only else set()):
            errs.append(f"visual.type must be one of {sorted(VISUAL_TYPES)}")
        if photo_first and (vi.get("type") != "photo" or not isinstance(vi.get("credit"), dict)):
            errs.append("visual: a photo of a real work with its credit (creator, licence, source)")
        if not vi.get("description") or not vi.get("alt"):
            errs.append("visual needs description and alt")

    # second visual (Southeast Asia Through Time: a real photo or map, or a second diagram)
    sv = L.get("secondVisual")
    for key, v in (("visual", vi), ("secondVisual", sv)):
        if v is not None and course is not None and ("caption" in v or key == "secondVisual"):
            # Art, Architecture and Society's Read asks nothing: a caption, no question.
            for k in ("caption",) + (() if caption_only else ("lookClosely",)):
                if not v.get(k):
                    errs.append(f"{key} needs {k}")
    if mixed or course in ("world-history", "east-asian-history", "southeast-asia-through-time"):
        pictures = (("visual", vi), ("secondVisual", sv)) if mixed or sv is not None else (("visual", vi),)
        for key, v in pictures:
            if not isinstance(v, dict):
                errs.append(f"{key}: missing required course picture")
                continue
            real = str(v.get("src", "")).endswith(".jpg")
            if real and not isinstance(v.get("credit"), dict):
                errs.append(f"{key}: a real image needs its credit (creator, licence, source)")
            if not real and v.get("credit") is not None:
                errs.append(f"{key}: a Thinkerwell diagram has credit null")
    if sv is not None:
        if course is None:
            errs.append("secondVisual: Our World lessons have one picture")
        if not sv.get("description") or not sv.get("alt"):
            errs.append("secondVisual needs description and alt")
        if sv.get("type") == "photo" and not isinstance(sv.get("credit"), dict):
            errs.append("secondVisual: a photo needs its credit (creator, licence, source)")

    # sources
    for s in L.get("sources") or []:
        if not str(s.get("url", "")).startswith("http"):
            errs.append(f'source "{s.get("label")}" has no URL')
    if not 2 <= len(L.get("sources") or []) <= 5:
        warns.append("sources: aim for 2–4")

    # learner-facing strings level
    act = L.get("activity") if isinstance(L.get("activity"), dict) else None
    act_strings = activity_strings(act) if act else []
    if act:
        g_a = fk("\n".join(x for _, x in act_strings))[0]
        stats["activity_grade"] = g_a
        if act.get("type") == "train-model":
            errs += train_model_errors(act)
    for where, s in learner_strings(L) + act_strings:
        if len(words(s)) >= 12:
            g = fk(s)[0]
            if g > 5.5:
                warns.append(f"{where} grade {g} (target ≤5.5): {s[:70]}...")

    # sensitivity and spelling, learner-facing only
    blob_parts = [text, simp, adv] + [s for _, s in learner_strings(L)]
    blob_parts += wr.get("sentenceStarters") or []
    blob_parts += [sp.get("partnerTask", ""), sp.get("independentTask", "")]
    blob_parts += [g.get("definition", "") + " " + g.get("example", "") for g in gl]
    blob_parts += [x for _, x in act_strings]
    blob = "\n".join(blob_parts)
    for pat in SENSITIVE:
        m = re.search(pat, blob, re.I)
        if m:
            warns.append(f'sensitive wording to double-check: "{m.group(0)}"')
    for pat in AMERICAN:
        m = re.search(pat, blob, re.I)
        if m:
            warns.append(f'American spelling? "{m.group(0)}" (use British)')
    if "!" in blob:
        warns.append("exclamation mark in learner text")

    return errs, warns, stats, L


def main(paths):
    all_pos, all_long, total_err = [], 0, 0
    all_skills = []
    for p in paths:
        errs, warns, stats, L = check(p)
        total_err += len(errs)
        name = os.path.basename(p)
        print(f"== {name}: {len(errs)} errors, {len(warns)} warnings")
        if stats:
            print(f"   text {stats.get('text_words')}w grade {stats.get('text_grade')} avg {stats.get('text_avg')} | "
                  f"simpler {stats.get('simple_words')}w grade {stats.get('simple_grade')} avg {stats.get('simple_avg')} longest {stats.get('simple_longest')} | "
                  + (f"advanced {stats['advanced_words']}w grade {stats['advanced_grade']} avg {stats['advanced_avg']} longest {stats['advanced_longest']} | "
                     if "advanced_words" in stats else "")
                  + f"correct at {[x + 1 for x in stats.get('correct_positions', [])]}"
                  + (f" | activity grade {stats['activity_grade']}" if "activity_grade" in stats else ""))
            all_pos += stats.get("correct_positions", [])
            all_long += stats.get("longest_is_correct", 0)
            all_skills += stats.get("skills", [])
        for e in errs:
            print("   ERROR", e)
        for w in warns:
            print("   WARN ", w)
    if len(paths) > 1 and all_pos:
        c = Counter(x + 1 for x in all_pos)
        print(f"\nCorrect option position across files: {dict(sorted(c.items()))} "
              f"(longest option is the correct one in {all_long} of {len(all_pos)})")
    if len(paths) > 1 and any(all_skills):
        tags = Counter(s for s in all_skills if s)
        print(f"Quick-check skill tags: {sum(tags.values())} of {len(all_skills)} questions tagged {dict(sorted(tags.items()))}")
    return 1 if total_err else 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1:]))
