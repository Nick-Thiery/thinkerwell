"""The optional Advanced reading in the content checkers and the review spreadsheet.

Run with the other tests here (npm run test:review). Works on copies in a
temporary folder, so nothing real is changed.
"""
import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "scripts"))

import translatable as T  # noqa: E402
import check_lesson  # noqa: E402


def lesson(*parts):
    with open(os.path.join(REPO, "content", *parts), encoding="utf-8") as f:
        return json.load(f)


def with_advanced(data, text=None):
    """A copy of a lesson with an invented Advanced reading in every part, using that part's key words."""
    data = copy.deepcopy(data)
    for i, section in enumerate(data["read"]["sections"]):
        words = " ".join(f"The word {g['word']} matters to part {i + 1}." for g in data["read"]["glossary"])
        filler = " ".join(f"Reason {n} in part {i + 1} explains one more detail of the evidence." for n in range(14))
        section["advanced"] = text(i, section) if text else f"{words} {filler}"
    return data


class Translations(unittest.TestCase):
    """translatable.py keeps the same rules as src/content/translation.ts."""

    def setUp(self):
        self.english = {"read": {"sections": [
            {"heading": f"Part {n}", "text": f"Standard {n}", "simpler": f"Simpler {n}", "advanced": f"Advanced {n}"} for n in (1, 2)]}}
        self.translated = {"read": {"sections": [
            {"heading": f"Bagian {n}", "text": f"Standar {n}", "simpler": f"Mudah {n}"} for n in (1, 2)]}}

    def test_english_advanced_never_shows_in_a_translation(self):
        merged = T.merge(self.english, self.translated)
        self.assertEqual(merged, self.translated)
        self.assertNotIn("Advanced", json.dumps(merged))

    def test_all_parts_or_none(self):
        self.assertEqual(T.missing(self.english, self.translated), [])
        self.translated["read"]["sections"][0]["advanced"] = "Lanjutan 1"
        self.assertEqual(T.missing(self.english, self.translated), ["read.sections.1.advanced"])
        self.translated["read"]["sections"][1]["advanced"] = "Lanjutan 2"
        self.assertEqual(T.missing(self.english, self.translated), [])
        self.assertEqual([s["advanced"] for s in T.merge(self.english, self.translated)["read"]["sections"]], ["Lanjutan 1", "Lanjutan 2"])

    def test_needs_an_english_one(self):
        english = {"read": {"sections": [{"heading": "Part 1", "text": "Standard 1", "simpler": "Simpler 1"}]}}
        problems = T.problems(english, {"read": {"sections": [{"advanced": "Lanjutan"}]}})
        self.assertEqual(problems, ["read.sections.0.advanced: not in the English file"])


class LessonChecker(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        # The real lesson has its own Advanced reading now; these tests start from one without.
        self.english = lesson("lessons", "L01.json")
        for section in self.english["read"]["sections"]:
            section.pop("advanced", None)

    def check(self, data):
        folder = os.path.join(self.tmp, "content", "lessons")
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, "L01.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        errors, warnings, stats, _ = check_lesson.check(path)
        return errors, warnings, stats

    def test_a_lesson_without_it_is_as_good_as_before(self):
        errors, _, stats = self.check(self.english)
        self.assertEqual(errors, [])
        self.assertNotIn("advanced_words", stats)

    def test_a_complete_one_passes_and_is_measured(self):
        errors, _, stats = self.check(with_advanced(self.english))
        self.assertEqual(errors, [])
        self.assertGreater(stats["advanced_words"], 300)

    def test_some_parts_only(self):
        data = with_advanced(self.english)
        del data["read"]["sections"][1]["advanced"]
        errors, _, _ = self.check(data)
        self.assertEqual(errors, ["read.sections[1].advanced missing: every part needs its Advanced reading, or none of them"])

    def test_a_copy_of_the_standard_text(self):
        errors, _, _ = self.check(with_advanced(self.english, lambda i, s: s["text"]))
        for i in range(len(self.english["read"]["sections"])):
            self.assertTrue(any(f"read.sections[{i}].advanced" in e and "Standard" in e for e in errors), errors)

    def test_an_unfinished_one(self):
        data = with_advanced(self.english)
        data["read"]["sections"][0]["advanced"] += " TODO: check this date."
        errors, _, _ = self.check(data)
        self.assertEqual(len(errors), 1)
        self.assertIn("TODO", errors[0])

    def test_a_key_word_left_out(self):
        errors, _, _ = self.check(with_advanced(self.english, lambda i, s: f"Part {i + 1} says something else entirely. " * 20))
        for entry in self.english["read"]["glossary"]:
            self.assertTrue(any(f'"{entry["word"]}"' in e and "Advanced" in e for e in errors), (entry["word"], errors))


class TranslationChecker(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        for part in ["content", os.path.join("src", "i18n", "messages"), os.path.join("docs", "translation")]:
            shutil.copytree(os.path.join(REPO, part), os.path.join(self.tmp, part))
        self.env = {**os.environ, "THINKERWELL_ROOT": self.tmp}
        self.english = lesson("lessons", "L01.json")
        self.indonesian = lesson("id", "lessons", "L01.json")

    def write(self, data, *parts):
        with open(os.path.join(self.tmp, "content", *parts), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    def run_script(self, *args):
        return subprocess.run([sys.executable, os.path.join(REPO, "scripts", args[0]), *args[1:]], env=self.env, capture_output=True, text=True)

    def indonesian_advanced(self):
        data = copy.deepcopy(self.indonesian)
        forms = [[g["word"]] + list(g.get("forms") or []) for g in data["read"]["glossary"]]
        for i, section in enumerate(data["read"]["sections"]):
            section["advanced"] = " ".join(f"Kata {f[0]} penting di bagian {i + 1}." for f in forms) + " Alasan berikutnya menjelaskan buktinya."
        return data

    def test_not_translated_yet_is_reported_and_is_no_error(self):
        self.write(with_advanced(self.english), "lessons", "L01.json")
        out = self.run_script("check_translation.py", "id", "L01")
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("Advanced: not translated yet", out.stdout)

    def test_english_left_in_is_an_error(self):
        english = with_advanced(self.english)
        self.write(english, "lessons", "L01.json")
        data = copy.deepcopy(self.indonesian)
        for section, source in zip(data["read"]["sections"], english["read"]["sections"]):
            section["advanced"] = source["advanced"]
        self.write(data, "id", "lessons", "L01.json")
        out = self.run_script("check_translation.py", "id", "L01")
        self.assertEqual(out.returncode, 1)
        self.assertIn("read.sections.0.advanced: still the same as English", out.stdout)

    def test_the_translated_standard_text_is_no_advanced_reading(self):
        self.write(with_advanced(self.english), "lessons", "L01.json")
        data = copy.deepcopy(self.indonesian)
        for section in data["read"]["sections"]:
            section["advanced"] = section["text"]
        self.write(data, "id", "lessons", "L01.json")
        out = self.run_script("check_translation.py", "id", "L01")
        self.assertEqual(out.returncode, 1)
        self.assertIn("read.sections.0.advanced is a copy of the standard text", out.stdout)

    def test_the_spreadsheet_has_a_row_for_each_part_once_it_is_translated(self):
        from openpyxl import load_workbook
        self.write(with_advanced(self.english), "lessons", "L01.json")
        xlsx = os.path.join(self.tmp, "review.xlsx")

        def rows():
            out = self.run_script(os.path.join("i18n", "export_review.py"), "id", "--out", xlsx)
            self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
            sheet = load_workbook(xlsx)["Lesson 1"]
            return {r[0]: r for r in sheet.iter_rows(values_only=True) if r[0] and ".advanced" in str(r[0])}

        self.assertEqual(rows(), {})
        self.write(self.indonesian_advanced(), "id", "lessons", "L01.json")
        found = rows()
        self.assertEqual(sorted(found), [f"L01:read.sections.{i}.advanced" for i in range(len(self.english["read"]["sections"]))])
        self.assertEqual(found["L01:read.sections.0.advanced"][1], "Read › part 1 › ADVANCED text")

        wb = load_workbook(xlsx)
        for row in wb["Lesson 1"].iter_rows():
            if row[0].value == "L01:read.sections.1.advanced":
                row[3].value = "Teks lanjutan yang sudah diperbaiki."
        wb.save(xlsx)
        out = self.run_script(os.path.join("i18n", "import_review.py"), "id", xlsx)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        with open(os.path.join(self.tmp, "content", "id", "lessons", "L01.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["read"]["sections"][1]["advanced"], "Teks lanjutan yang sudah diperbaiki.")


if __name__ == "__main__":
    unittest.main()
