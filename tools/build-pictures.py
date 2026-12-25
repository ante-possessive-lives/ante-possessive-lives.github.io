#!/usr/bin/env python3
"""Lighter copies of the site's large pictures, for the page. The originals stay as they are:
"Enlarge image" and "Original file" still open them, and the page falls back to them.

  python3 tools/build-pictures.py          make the copies that are missing (needs Pillow)
  python3 tools/build-pictures.py --all    make every copy again
  python3 tools/build-pictures.py --check  every copy is there and has its original's shape (needs nothing)

A story-map picture is shown at most 404px wide or 300px tall, so one copy, 960px on its
longer side, stays sharp on every screen. tools/build-storymaps.py names the copies in the pages.
"""
import struct
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'
LONGEST = 960


def jobs():
    """(original, copy, width or None for LONGEST on the longer side)"""
    for original in sorted((SITE / 'storymap').glob('*/*.jpg')):
        yield original, original.parent / 'small' / f'{original.stem}.webp', None
    for width in (480, 960, 1600):
        yield SITE / 'adam-new-england-map-1677.jpg', SITE / 'display' / f'adam-new-england-map-1677-{width}.webp', width


def jpeg_size(path):
    data = path.read_bytes()
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        if data[i + 1] in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack('>HH', data[i + 5:i + 9])
            return w, h
        i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]
    sys.exit(f'{path.name}: could not read its size')


def webp_size(path):
    data = path.read_bytes()[:30]
    if data[:4] != b'RIFF' or data[12:16] != b'VP8 ':
        sys.exit(f'{path.name}: not a plain WebP picture')
    w, h = struct.unpack('<HH', data[26:30])
    return w & 0x3FFF, h & 0x3FFF


def target(size, width):
    w, h = size
    k = min(1, width / w if width else LONGEST / max(w, h))
    return round(w * k), round(h * k)


def check():
    wrong = []
    for original, copy, width in jobs():
        want = target(jpeg_size(original), width)
        if not copy.exists():
            wrong.append(f'{copy.relative_to(SITE)}: missing')
        elif webp_size(copy) != want:
            wrong.append(f'{copy.relative_to(SITE)}: {webp_size(copy)}, should be {want}')
    known = {copy for _, copy, _ in jobs()}
    wrong += [f'{f.relative_to(SITE)}: its original is gone' for f in (SITE / 'storymap').glob('*/small/*') if f not in known]
    print('\n'.join(wrong) if wrong else f'{len(known)} lighter copies match their originals')
    sys.exit(1 if wrong else 0)


def main():
    if '--check' in sys.argv:
        check()
    from PIL import Image
    for original, copy, width in jobs():
        if copy.exists() and '--all' not in sys.argv:
            continue
        picture = Image.open(original).convert('RGB')
        size = target(picture.size, width)
        if size != picture.size:
            picture = picture.resize(size, Image.LANCZOS)
        copy.parent.mkdir(exist_ok=True)
        picture.save(copy, quality=82, method=6)
        print(f'{copy.relative_to(SITE)}: {original.stat().st_size // 1024} KB -> {copy.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
