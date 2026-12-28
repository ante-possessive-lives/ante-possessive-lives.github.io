#!/usr/bin/env python3
"""Mark the text blocks that can be edited in place (preview editor, Dec 2026).

Adds data-edit="<page>-<n>" to paragraphs, headings and plain list items inside
each page's <main>. Built regions (story maps, the home page's copied stops),
navigation, forms and figures stay locked. Ids already present are kept, so a
block keeps its id across runs and the editor's saves stay pointed at it.
Run again after adding prose; it only adds attributes and never changes text.
"""
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'
PAGES = ['index', 'theory', 'adam', 'juan-patricio', 'bibliography', 'credits']
LOCKED = [
    (re.compile(r'<!-- storymap:start'), re.compile(r'<!-- storymap:end -->')),
    (re.compile(r'<!-- stops:start'), re.compile(r'<!-- stops:end -->')),
    (re.compile(r'<nav\b'), re.compile(r'</nav>')),
    (re.compile(r'<form\b'), re.compile(r'</form>')),
    (re.compile(r'<figure\b'), re.compile(r'</figure>')),
    (re.compile(r'<template\b'), re.compile(r'</template>')),
    (re.compile(r'<script\b'), re.compile(r'</script>')),
]
BLOCK = re.compile(r'<(p|h2|h3|h4|li)(\s[^>]*)?>')


def spans(text, start, end):
    out, i = [], 0
    while (m := start.search(text, i)):
        e = end.search(text, m.end())
        if not e:
            raise SystemExit(f'unclosed region at {m.start()}')
        out.append((m.start(), e.end()))
        i = e.end()
    return out


def mark(name):
    path = SITE / f'{name}.html'
    text = path.read_text(encoding='utf-8')
    main_start = text.index('<main')
    main_end = text.index('</main>')
    locked = [s for st, en in LOCKED for s in spans(text, st, en)]
    used = {int(n) for n in re.findall(rf'data-edit="{re.escape(name)}-(\d+)"', text)}
    nxt = max(used, default=0) + 1
    out, last, added = [], 0, 0
    for m in BLOCK.finditer(text):
        pos = m.start()
        if not (main_start < pos < main_end) or any(a <= pos < b for a, b in locked):
            continue
        attrs = m.group(2) or ''
        if 'data-edit=' in attrs or 'data-no-edit' in attrs:
            continue
        tag = m.group(1)
        close = text.find(f'</{tag}>', m.end())
        inner = text[m.end():close]
        # Only plain text blocks: a list item holding paragraphs or lists is a container, not a block.
        if close < 0 or re.search(r'<(p|ul|ol|li|div|section|figure|img|svg|button|input|details|h\d)\b', inner):
            continue
        if not re.sub(r'<[^>]+>', '', inner).strip():
            continue
        out.append(text[last:m.end() - 1] + f' data-edit="{name}-{nxt}">')
        last = m.end()
        nxt += 1
        added += 1
    out.append(text[last:])
    new = ''.join(out)
    if new != text:
        path.write_text(new, encoding='utf-8')
    return added


if __name__ == '__main__':
    for p in PAGES:
        print(f'{p}: {mark(p)} blocks marked')
