"""Record one quarter of one language with the site's existing voice and sentence cache."""
from __future__ import annotations

import json
import os
import subprocess
import sys

import generate
import numpy as np


def record_quarter(lang: str, quarter: int) -> None:
    if lang not in generate.VOICES or quarter not in range(4):
        raise ValueError('Expected a supported language and a quarter from 0 to 3.')
    root = generate.ROOT / 'content/courses/world-history'
    lessons = root / 'lessons' if lang == 'en' else root / lang / 'lessons'
    total = json.loads((root / 'course.json').read_text('utf-8'))['course']['totalLessons']
    for number in range(1, total + 1):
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
    if len(ids) != total:
        raise ValueError(f'Expected {total} lessons in the {lang} narration export, found {len(ids)}.')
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


def verify_recordings() -> None:
    manifest = json.loads(generate.MANIFEST.read_text('utf-8'))['courses']['world-history']
    # A voice can be configured before recordings are enabled for that language.
    # Match the app's actual Listen export, including previously recorded languages.
    export = json.loads((generate.CACHE / 'export.json').read_text('utf-8'))
    ready = {t['lang'] for t in export['courses'] if t['course'] == 'world-history' and t.get('ready', True)}
    if not ready or not ready.issubset(manifest) or not set(manifest).issubset(generate.VOICES):
        raise ValueError('World History is missing a ready recording language or has an unknown voice.')
    lessons = generate.ROOT / 'content/courses/world-history/lessons'
    expected = set()
    for lesson_file in lessons.glob('WH*.json'):
        lesson = json.loads(lesson_file.read_text('utf-8'))
        for part in range(1, len(lesson['read']['sections']) + 1):
            for level in ('standard', 'simpler'):
                expected.add(f"{lesson['id']}/{level}/{part}")
    for lang, entry in manifest.items():
        if set(entry['sections']) != expected:
            raise ValueError(f'{lang} has missing or unexpected Read recordings.')
        root = generate.PUBLIC / lang / 'world-history'
        for key, section in entry['sections'].items():
            audio = root / section['file']
            output = subprocess.run(
                ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(audio), '-map', '0:a:0',
                 '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
                check=True, stdout=subprocess.PIPE,
            )
            samples = np.frombuffer(output.stdout, dtype='<f4')
            seconds = len(samples) / 16000
            if not samples.size or not np.all(np.isfinite(samples)) or np.max(np.abs(samples)) < 0.01:
                raise ValueError(f'{lang}/{key} is silent or could not be decoded.')
            if abs(seconds - section['seconds']) > 0.2:
                raise ValueError(f'{lang}/{key} duration differs from its reading timings.')
        print(f'{lang}: decoded and checked {len(expected)} Read recordings.')


if __name__ == '__main__':
    if sys.argv[1:] == ['--verify']:
        verify_recordings()
    else:
        record_quarter(sys.argv[1], int(sys.argv[2]))
