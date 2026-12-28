#!/usr/bin/env python3
"""Put the two story maps' stops into the home page, copied from the case pages word for word.

    python3 tools/build-home.py            # after tools/build-storymaps.py, or any change to a stop
    python3 tools/build-home.py --check    # verify that the home page still matches the case pages

Standard library only.
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'
START, END = '<!-- stops:start (copied from the case pages by tools/build-home.py; do not edit by hand) -->', '<!-- stops:end -->'
CASES = [('adam', 'adam.html', 'Adam Saffin', 'Boston &amp; Bristol, New England · c. 1694–1715'), ('jp', 'juan-patricio.html', 'Juan Patricio', 'Yucatán Peninsula · 1690s')]


def stops(page):
    found = re.findall(r'<ol class="j-stops">\n?(.*?)</ol>', (SITE / page).read_text(encoding='utf-8'), re.S)
    if len(found) != 1:
        sys.exit(f'{page}: expected one list of stops, found {len(found)}')
    # The ids stay on the case pages; here each stop only remembers which one it came from.
    return re.sub(r' id="((?:adam|jp)-stop-\d+)"', r' data-id="\1"', found[0])


def main():
    home = SITE / 'index.html'
    page = home.read_text(encoding='utf-8')
    if page.count(START) != 1 or page.count(END) != 1:
        sys.exit('index.html: the stops markers are missing')
    block = START + '\n' + ''.join(f'<template data-who="{who}" data-page="{file}" data-name="{name}" data-about="{about}">\n{stops(file)}</template>\n' for who, file, name, about in CASES)
    new = page[:page.index(START)] + block + page[page.index(END):]
    if '--check' in sys.argv:
        sys.exit(0 if new == page else 'index.html does not match the case pages: run tools/build-home.py')
    home.write_text(new, encoding='utf-8')
    print('index.html:', new.count('<li class="j-stop'), 'stops')


main()
