"""Record one unit of East Asian History in one language and set its cached pieces aside for assembly.

Used by the one-off workflow on the audio/east-asian-history-render branch, which
records every unit side by side: python east_asian_history_part.py <lang> <unit>.
"""
from __future__ import annotations

import os
import sys

import east_asian_history_batch as batch
import generate


def main() -> None:
    lang, unit = sys.argv[1], int(sys.argv[2])
    generate.THREADS = int(os.environ.get('AUDIO_THREADS', '2'))
    first = (unit - 1) * 5 + 1
    ids = {f'eah-{i:02}' for i in range(first, first + 5)}
    sections = [s for s in batch.sections_for(lang, generate.CACHE / 'export.json') if s['key'].split('/')[0] in ids]
    generate.synthesise(lang, sections)
    out = generate.CACHE / 'part'
    paths = {generate.cache_path(lang, p['speak']) for s in sections for p in s['pieces'] if p['speak']}
    for path in paths:
        target = out / path.relative_to(generate.CACHE)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            os.link(path, target)
    print(f'{lang} unit {unit}: {len(paths)} pieces')


if __name__ == '__main__':
    main()
