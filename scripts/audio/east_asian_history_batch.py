"""Prepare the East Asian History sentence cache, one unit and voice at a time.

Run npm run audio:export -- .audio-cache/export.json first. After all units in
a language use the usual audio:generate command to assemble the complete track.
Never publish a partial timings index or change another course's recordings.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import generate

COURSE = 'east-asian-history'
LANGUAGES = ('en', 'id', 'ms', 'th', 'vi')


def sections_for(lang: str, export: Path) -> list[dict]:
    data = json.loads(export.read_text('utf-8'))
    tracks = [t for t in data['courses'] if t['course'] == COURSE and t['lang'] == lang]
    if len(tracks) != 1 or lang not in generate.VOICES:
        raise ValueError(f'Expected one exported track and a configured voice for {lang}.')
    sections = tracks[0]['sections']
    by_key = {s['key']: s for s in sections}
    if len(sections) != 220 or len(by_key) != len(sections):
        raise ValueError(f'Expected 220 distinct Read sections for {lang}.')
    root = generate.ROOT / 'content' / 'courses' / COURSE
    lessons = (root if lang == 'en' else root / lang) / 'lessons'
    for number in range(1, 56):
        source = json.loads((lessons / f'EAH{number:02}.json').read_text('utf-8'))
        parts = source['read']['sections']
        if len(parts) != 2:
            raise ValueError(f'Expected two readings in {lang} lesson {number}.')
        for part, text in enumerate(parts, 1):
            for level, field in [('standard', 'text'), ('simpler', 'simpler')]:
                key = f'eah-{number:02}/{level}/{part}'
                pieces = by_key[key]['pieces']
                if not text[field].strip() or not text['heading'].strip() or len(pieces) < 2:
                    raise ValueError(f'Missing text in {lang} {key}.')
                # Listen can fall back to English. Never render a missing translation.
                # Listen punctuates the heading or omits it if the first sentence repeats it.
                heading = pieces[0]['text']
                expected = ''.join(text[field].split())
                actual = ''.join(''.join(p['text'].split()) for p in pieces[1:])
                if actual != expected or heading not in ('', text['heading'], text['heading'] + '.'):
                    raise ValueError(f'Stale export or incomplete translation in {lang} {key}.')
    return sections


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lang', choices=LANGUAGES, required=True)
    parser.add_argument('--unit', type=int, choices=range(1, 12))
    parser.add_argument('--check-only', action='store_true')
    parser.add_argument('--threads', type=int, default=2, help='CPU threads for this batch')
    args = parser.parse_args()
    if args.threads < 1:
        parser.error('--threads must be positive')
    generate.THREADS = args.threads
    sections = sections_for(args.lang, generate.CACHE / 'export.json')
    if args.check_only:
        print(f'{args.lang}  {len(sections)} sections ready to record')
        return
    if not args.unit:
        parser.error('--unit is required for recording')
    first = (args.unit - 1) * 5 + 1
    ids = {f'eah-{i:02}' for i in range(first, first + 5)}
    chosen = [s for s in sections if s['key'].split('/')[0] in ids]
    generate.synthesise(args.lang, chosen)


if __name__ == '__main__':
    main()
