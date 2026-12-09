"""Record one quarter of one language with the site's existing voice and sentence cache."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import generate


def record_quarter(lang: str, quarter: int) -> None:
    if lang not in generate.VOICES or quarter not in range(4):
        raise ValueError('Expected a supported language and a quarter from 0 to 3.')
    root = generate.ROOT / 'content/courses/world-history'
    lessons = root / 'lessons' if lang == 'en' else root / lang / 'lessons'
    for number in range(1, 41):
        # The UI can fall back to English. A translated voice must only receive the actual translation.
        lesson = json.loads((lessons / f'WH{number:02}.json').read_text('utf-8'))
        source = json.loads((root / 'lessons' / f'WH{number:02}.json').read_text('utf-8'))
        parts = lesson['read']['sections']
        if len(parts) != len(source['read']['sections']) or any(
            not isinstance(part.get(field), str) or not part[field].strip()
            for part in parts for field in ('heading', 'text', 'simpler')
        ):
            raise ValueError(f'{lang} lesson {number} has incomplete Read text.')
    export = json.loads((generate.CACHE / 'export.json').read_text('utf-8'))
    track = next(t for t in export['courses'] if t['course'] == 'world-history' and t['lang'] == lang)
    ids = sorted({s['key'].split('/')[0] for s in track['sections']})
    if len(ids) != 40:
        raise ValueError(f'Expected 40 lessons in the {lang} narration export, found {len(ids)}.')
    selected = set(ids[quarter::4])
    sections = [s for s in track['sections'] if s['key'].split('/')[0] in selected]
    generate.THREADS = int(os.environ.get('AUDIO_THREADS', '2'))
    generate.synthesise(lang, sections)
    output = generate.CACHE / 'world-history-part'
    paths = {generate.cache_path(lang, piece['speak']) for s in sections for piece in s['pieces'] if piece['speak']}
    for path in paths:
        target = output / path.relative_to(generate.CACHE)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            os.link(path, target)
    print(f'{lang} quarter {quarter + 1} recorded {len(paths)} pieces across {len(selected)} lessons.')


if __name__ == '__main__':
    record_quarter(sys.argv[1], int(sys.argv[2]))
