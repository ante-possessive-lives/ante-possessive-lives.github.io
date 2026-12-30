#!/usr/bin/env python3
"""Checks the site's files without a browser. Runs before every publish (.github/workflows/pages.yml).

    python3 tools/checks/static.py            everything below, in a few seconds
    python3 tools/checks/static.py --release  before a publish: a doubled word, an old http address or a licence without its link is
                                              noted, not refused, so words changed on the page (worker/) always reach the site
    python3 tools/checks/static.py --links    also ask every outside link whether it still answers (slow, needs the network)

Standard library only. It reads; it never changes a file.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent.parent
SITE = ROOT / 'site'
HOST = 'https://ante-possessive-lives.github.io'
PAGES = sorted(p.name for p in SITE.glob('*.html'))
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
MADE_BY_SCRIPT = {'page-contents'}  # anchors the scripts add
HOME_STOPS = re.compile(r'(adam|jp)=\d+(&(adam|jp)=\d+)?')  # a stop on Home's map (site/home-maps.js)
# The repository is public: working notes stay out of it. Only these belong under docs/.
PUBLIC_DOCS = ('docs/storymaps/', 'docs/site-notes/ASSET-CREDITS.md')
# A comment gives the reason, not who asked for it or on which day; and it names no working note.
WHO_ASKED = re.compile(r"\(Andrew\b|\bAndrew['’]s (?:\w+ )?(?:ask|call|choice|decisions?|instructions?|okay|picks?|words?|yes)\b"
                       r'|\bAndrew (?:asked|approved|chose|decided|picked|said|wants|wanted)\b|\bClaude\b|\bChatGPT\b|\bCodex\b'
                       r'|\((?:[A-Z][a-z]+, )?\d{1,2} [A-Z][a-z]{2,8} 20(?:2[6-9]|[3-9]\d)\)')
BIGGEST_FILE, WHOLE_SITE = 4_000_000, 45_000_000

problems = []


def bad(where, what):
    problems.append(f'{where}: {what}')


def words(where, what):
    """A matter of wording: refused while we work, only noted when the site goes out."""
    if '--release' in sys.argv:
        print(f'  note: {where}: {what}')
    else:
        bad(where, what)


class Page(HTMLParser):
    def __init__(self, name):
        super().__init__(convert_charrefs=True)
        self.name, self.open, self.tags, self.ids, self.words = name, [], [], Counter(), []
        self.feed((SITE / name).read_text(encoding='utf-8'))
        for tag, line in self.open:
            bad(f'{name}:{line}', f'<{tag}> is never closed')

    def handle_starttag(self, tag, attrs):
        line = self.getpos()[0]
        attrs = dict(attrs)
        self.tags.append((tag, attrs, line))
        if 'id' in attrs:
            self.ids[attrs['id']] += 1
        if tag not in VOID:
            self.open.append((tag, line))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.open.pop()

    def handle_endtag(self, tag):
        if not self.open or self.open[-1][0] != tag:
            bad(f'{self.name}:{self.getpos()[0]}', f'</{tag}> closes {"<" + self.open[-1][0] + "> from line " + str(self.open[-1][1]) if self.open else "nothing"}')
            if any(t == tag for t, _ in self.open):
                while self.open.pop()[0] != tag:
                    pass
            return
        self.open.pop()

    def handle_data(self, data):
        if self.open and self.open[-1][0] not in ('script', 'style'):
            self.words.append((self.getpos()[0], data, any(t == 'a' for t, _ in self.open)))

    def all(self, tag):
        return [(a, line) for t, a, line in self.tags if t == tag]


def exists(path):
    """The file is there, spelled exactly so (a Mac forgives a wrong capital; the server does not)."""
    here = SITE
    for part in Path(path).parts:
        if not here.is_dir() or part not in os.listdir(here):
            return False
        here = here / part
    return here.is_file()


def local(url):
    """The site file an address points to, or None for an outside address."""
    parts = urlsplit(url)
    if parts.scheme or parts.netloc:
        return None
    return unquote(parts.path).lstrip('/')


def check_pages(pages):
    outside = defaultdict(list)
    versions = defaultdict(lambda: defaultdict(set))
    for name, page in pages.items():
        for i, n in page.ids.items():
            if n > 1:
                bad(name, f'id "{i}" is used {n} times')
        if len(page.all('h1')) != 1:
            bad(name, f'{len(page.all("h1"))} main headings, should be one')
        html = page.all('html')[0][0]
        if not html.get('lang'):
            bad(name, 'no language on <html>')
        if not page.all('title'):
            bad(name, 'no <title>')
        metas = {a.get('name') or a.get('property'): a.get('content') for a, _ in page.all('meta')}
        if name != '404.html' and not metas.get('description'):
            bad(name, 'no description')
        if metas.get('color-scheme') != 'only light':
            bad(name, 'color-scheme must be "only light", or Safari and Chrome may darken the page by themselves')
        if 'darkreader-lock' not in metas:
            bad(name, 'no darkreader-lock, so the Dark Reader extension may darken the page')
        for a, line in page.all('img'):
            where = f'{name}:{line}'
            if 'alt' not in a:
                bad(where, f'{a.get("src")} has no alt text')
            if not a.get('width') or not a.get('height'):
                bad(where, f'{a.get("src")} has no width or height, so the page jumps when it loads')
        refs = []
        for tag, a, line in page.tags:
            for key in ('href', 'src', 'poster', 'data-src'):
                if a.get(key):
                    refs.append((tag, a[key], line, a))
            for item in (a.get('srcset') or '').split(','):
                if item.strip():
                    refs.append((tag, item.split()[0], line, a))
        for tag, url, line, a in refs:
            where = f'{name}:{line}'
            if url.startswith(('data:', 'mailto:', 'tel:')):
                continue
            path = local(url)
            if path is None:
                if tag == 'a':
                    outside[url].append(where)
                    if a.get('target') == '_blank' and 'noopener' not in (a.get('rel') or ''):
                        bad(where, f'{url} opens a new tab without rel="noopener"')
                    if url.startswith('http://'):
                        words(where, f'{url} is not https')
                continue
            file = path or name
            if file.endswith('/') or not exists(file):
                bad(where, f'{url} points to a file that is not there')
                continue
            anchor = unquote(urlsplit(url).fragment)
            if tag == 'a' and anchor and file in pages and anchor not in pages[file].ids and anchor not in MADE_BY_SCRIPT and not (file == 'index.html' and HOME_STOPS.fullmatch(anchor)):
                bad(where, f'{url} points to a section that is not there')
            if re.search(r'\.(css|m?js)$', file):
                versions[file][urlsplit(url).query].add(name)
    for file, found in versions.items():
        if len(found) > 1:
            bad(file, 'asked for under different versions: ' + '; '.join(f'?{v} on {", ".join(sorted(p))}' for v, p in found.items()))
    return outside, versions


def check_scripts(versions):
    """What the scripts and styles ask for is there, and under the version the pages use."""
    for js in list(SITE.glob('*.js')):
        text = js.read_text(encoding='utf-8')
        for url in re.findall(r'''(?:from\s+|import\(\s*|new URL\(\s*|fetch\(\s*)['"]([^'"$]+\.(?:m?js|json|html)[^'"]*)['"]''', text):
            path = local(url)
            if path is None:
                continue
            path = path.removeprefix('./')
            if not exists(path):
                bad(js.name, f'asks for {url}, which is not there')
            used = versions.get(path)
            if used and urlsplit(url).query not in used:
                bad(js.name, f'asks for {url}, but the pages ask for ?{", ?".join(used)}')
    for css in SITE.glob('*.css'):
        for url in re.findall(r'url\(\s*["\']?([^"\')]+)', css.read_text(encoding='utf-8')):
            if not url.startswith(('data:', '%23', '#')) and local(url) is not None and not exists(local(url)):
                bad(css.name, f'asks for {url}, which is not there')


def check_sitemap(pages):
    listed = set(re.findall(r'<loc>([^<]+)</loc>', (SITE / 'sitemap.xml').read_text()))
    named = {a['href'] for p in pages.values() for a, _ in p.all('link') if a.get('rel') == 'canonical'}
    for url in sorted(listed ^ named):
        bad('sitemap.xml', f'{url} is {"not a page address" if url in listed else "missing"}')
    if f'{HOST}/sitemap.xml' not in (SITE / 'robots.txt').read_text():
        bad('robots.txt', 'does not name the sitemap')


def check_builders():
    """Each builder, run on a copy, must give back exactly the pages that are there."""
    with tempfile.TemporaryDirectory() as folder:
        copy = Path(folder)
        shutil.copytree(ROOT / 'tools', copy / 'tools', ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copytree(ROOT / 'docs' / 'storymaps', copy / 'docs' / 'storymaps')
        (copy / 'site').mkdir()
        for item in SITE.iterdir():
            if item.suffix in ('.html', '.json'):
                shutil.copy(item, copy / 'site' / item.name)
            else:
                (copy / 'site' / item.name).symlink_to(item)
        for tool, made in (('build-storymaps.py', ('adam.html', 'juan-patricio.html')), ('build-home.py', ('index.html',)), ('build-search-index.py', ('search-index.json',))):
            run = subprocess.run([sys.executable, copy / 'tools' / tool], capture_output=True, text=True, cwd=copy)
            if run.returncode:
                bad(tool, (run.stderr or run.stdout).strip()[-300:])
            for name in made:
                if (copy / 'site' / name).read_bytes() != (SITE / name).read_bytes():
                    bad(f'site/{name}', f'is out of step: run python3 tools/{tool}')
    for tool in ('build-storymaps.py', 'build-pictures.py'):  # the page still says what the authors wrote, apart from the listed corrections
        run = subprocess.run([sys.executable, ROOT / 'tools' / tool, '--check'], capture_output=True, text=True)
        if run.returncode:
            bad(tool, (run.stderr or run.stdout).strip()[:600])


def check_search_index(pages):
    entries = json.loads((SITE / 'search-index.json').read_text(encoding='utf-8'))
    for entry in entries if isinstance(entries, list) else entries.get('entries', []):
        url = entry.get('url') or entry.get('href') or ''
        file, _, anchor = url.partition('#')
        if (file or 'index.html') not in pages or (anchor and anchor not in pages[file or 'index.html'].ids):
            bad('search-index.json', f'{url} leads nowhere')


def check_words(pages):
    for name, page in pages.items():
        for line, text, linked in page.words:
            for word in re.findall(r'\b(\w{2,}) \1\b', text):
                if word.lower() not in ('that', 'had'):
                    words(f'{name}:{line}', f'"{word} {word}"')
            if '\ufffd' in text or re.search(r'â€|Ã[©¡³­±]', text):
                words(f'{name}:{line}', f'broken characters in "{text.strip()[:50]}"')
            if not linked and re.search(r'\bCC(?: BY\b|0\b)', text):
                words(f'{name}:{line}', f'names a licence without a link to it: "{text.strip()[-50:]}"')


def check_fade():
    for name in PAGES:
        html = (SITE / name).read_text(encoding='utf-8')
        if not 0 <= html.find('@view-transition') < html.find('rel="stylesheet"'):
            bad(name, 'does not ask for the fade between pages before its first stylesheet, so Chrome drops it')


def check_files():
    total = 0
    for f in SITE.rglob('*'):
        if not f.is_file():
            continue
        size = f.stat().st_size
        total += size
        if size > BIGGEST_FILE:
            bad(f.relative_to(ROOT), f'{size // 1_000_000} MB is too heavy to publish')
        if f.name in ('.DS_Store', 'CLAUDE.md', 'HANDOFF.md') or f.suffix in ('.md', '.psd', '.log'):
            bad(f.relative_to(ROOT), 'does not belong on the site')
    if total > WHOLE_SITE:
        bad('site', f'{total // 1_000_000} MB in all')
    git = subprocess.run(['git', '-C', str(ROOT), 'ls-files'], capture_output=True, text=True)
    for f in git.stdout.split('\n') if not git.returncode else []:
        if f in ('CLAUDE.md', 'HANDOFF.md') or (f.startswith('docs/') and not f.startswith(PUBLIC_DOCS)):
            bad(f, 'is a working note, and this repository is public')
        elif f != 'tools/checks/static.py' and re.search(r'\.(css|html|js|md|mjs|py|toml|yml)$|^\.gitignore$', f) and '/vendor/' not in f and (ROOT / f).is_file():
            check_comments(f)


def check_comments(f):
    text = (ROOT / f).read_text(encoding='utf-8')
    if f.endswith('.html'):  # on a page only its comments: the words are the authors'
        text = re.sub(r'(<!--.*?-->)|[^\n]', lambda m: m[1] or '', text, flags=re.S)
    for i, line in enumerate(text.split('\n'), 1):
        found = WHO_ASKED.search(line)
        if found:
            bad(f'{f}:{i}', f'"{found[0]}": a comment says why, not who asked or when')


def check_outside(outside):
    """Which outside links have died. A site that refuses robots (401, 403, 429) is only noted."""
    from concurrent.futures import ThreadPoolExecutor
    from urllib.error import HTTPError
    from urllib.request import Request, urlopen

    def ask(url):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0 (link check)'}), timeout=25) as r:
                return url, r.status
        except HTTPError as e:
            return url, e.code
        except Exception as e:  # noqa: BLE001 (any failure is the answer)
            return url, type(e).__name__
    with ThreadPoolExecutor(6) as pool:
        for url, answer in pool.map(ask, sorted({u.split('#')[0] for u in outside})):
            if answer in (401, 403, 405, 406, 418, 429, 503):
                print(f'  {answer} {url} (refuses robots; open it by hand)')
            elif answer != 200:
                bad('; '.join(w for u, ws in outside.items() if u.split('#')[0] == url for w in ws), f'{url} answers {answer}')


def main():
    pages = {name: Page(name) for name in PAGES}
    outside, versions = check_pages(pages)
    check_scripts(versions)
    check_sitemap(pages)
    check_search_index(pages)
    check_words(pages)
    check_fade()
    check_files()
    check_builders()
    if '--links' in sys.argv:
        check_outside(outside)
    for p in problems:
        print('FAIL', p)
    print(f'{len(PAGES)} pages, {sum(len(p.all("a")) for p in pages.values())} links ({len(outside)} outside), {sum(len(p.all("img")) for p in pages.values())} pictures: '
          + (f'{len(problems)} to fix' if problems else 'all in order'))
    sys.exit(1 if problems else 0)


main()
