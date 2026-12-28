"""Record again only the sections whose words changed, without the piece cache of the machine that made the rest.

`npm run audio:generate` joins every section of a language from .audio-cache/, so on a computer
without that cache it records a whole course to fix one sentence. This records the sections whose
fingerprint differs from tools/audio/manifest.json (or that have none), and leaves every other
file as it is. The voices and settings are generate.py's own.

  npm run audio:update                # every language
  npm run audio:update -- --lang vi   # one language
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import generate


def timings_of(lang: str, entries: dict) -> bytes:
    """The timings file, from the manifest's entries: the same bytes generate.assemble writes."""
    sections = {
        key: {"f": e["file"], "h": e["hash"], "b": e["bytes"], "t": [p["time"] if p["time"] else 0 for p in e["pieces"]]}
        for key, e in entries.items()
    }
    return json.dumps({"lang": lang, "sections": sections}, separators=(",", ":"), sort_keys=True).encode()


def update(track: dict, saved: dict, course: str | None) -> int:
    lang = track["lang"]
    folder = generate.PUBLIC / lang / course if course else generate.PUBLIC / lang
    old_timings = generate.PUBLIC.parent / saved["timings"]
    if timings_of(lang, saved["sections"]) != old_timings.read_bytes():
        raise SystemExit(f"[{lang}] {course or 'our-world'}: the manifest and {old_timings.name} disagree; record the language in full instead.")
    if saved["voice"] != generate.VOICES[lang] or saved["normaliser"] != track["normaliser"]:
        raise SystemExit(f"[{lang}] the voice or the normaliser changed; record the language in full instead.")
    changed = [s for s in track["sections"] if saved["sections"].get(s["key"], {}).get("hash") != s["hash"]]
    if not changed:
        return 0
    generate.log(f"[{lang}] {course or 'our-world'}: " + ", ".join(s["key"] for s in changed))
    generate.synthesise(lang, changed)
    scratch = generate.CACHE / "changed" / lang / (course or "our-world")
    made = generate.assemble(lang, changed, track["normaliser"], out_dir=scratch, prune=False)["sections"]
    for key, entry in made.items():
        (folder / entry["file"]).write_bytes((scratch / entry["file"]).read_bytes())
        before = saved["sections"].get(key)
        if before and before["file"] != entry["file"]:
            (folder / before["file"]).unlink(missing_ok=True)
    # In the export's order, as a full run writes them.
    entries = {s["key"]: made.get(s["key"]) or saved["sections"][s["key"]] for s in track["sections"]}
    timings = timings_of(lang, entries)
    name = f"timings.{hashlib.sha256(timings).hexdigest()[:10]}.json"
    old_timings.unlink()
    (folder / name).write_bytes(timings)
    saved.update(
        timings=str((folder / name).relative_to(generate.PUBLIC.parent)),
        files=len(entries),
        bytes=sum(e["bytes"] for e in entries.values()),
        seconds=round(sum(e["seconds"] for e in entries.values()), 1),
        sections=entries,
    )
    return len(changed)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("export")
    parser.add_argument("--lang", action="append")
    args = parser.parse_args()
    export = json.loads(Path(args.export).read_text("utf-8"))
    manifest = json.loads(generate.MANIFEST.read_text("utf-8"))
    languages, courses = manifest["languages"], manifest.get("courses", {})
    wanted = lambda t: not args.lang or t["lang"] in args.lang
    count = sum(update(t, languages[t["lang"]], None) for t in export["languages"] if wanted(t) and t["lang"] in languages)
    count += sum(
        update(t, courses[t["course"]][t["lang"]], t["course"])
        for t in export.get("courses", [])
        if wanted(t) and t["lang"] in courses.get(t["course"], {})
    )
    generate.write_manifest(manifest, languages, courses)
    line = lambda e: {"timings": f"/{e['timings']}", "files": e["files"], "bytes": e["bytes"]}
    generate.INDEX.write_text(json.dumps({l: line(e) for l, e in sorted(languages.items())}, indent=2) + "\n", "utf-8")
    generate.COURSE_INDEX.write_text(
        json.dumps({c: {l: line(e) for l, e in sorted(ls.items())} for c, ls in sorted(courses.items())}, indent=2) + "\n", "utf-8"
    )
    generate.log(f"{count} section(s) recorded again")


if __name__ == "__main__":
    main()
