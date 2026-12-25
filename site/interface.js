/* Progressive enhancements for a static archival publication. */
(() => {
  const pages = [
    ['index.html', 'Home'], ['theory.html', 'Theory & Method'],
    ['adam.html', 'Adam Saffin'], ['juan-patricio.html', 'Juan Patricio'],
    ['bibliography.html', 'Sources'], ['credits.html', 'About']
  ];
  const base = new URL('.', document.currentScript.src);
  const slug = path => /\/$/.test(path) ? 'index' : decodeURIComponent(path).split('/').pop().replace(/\.html$/, '') || 'index';
  const file = pages.find(([name]) => name.replace('.html', '') === slug(location.pathname))?.[0] || 'index.html';
  const compact = matchMedia('(max-width: 900px)');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const main = document.querySelector('main');
  const storage = {
    get(key) { try { return localStorage.getItem(`ante-lives.${key}`); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(`ante-lives.${key}`, value); return true; } catch { return false; } },
    remove(key) { try { localStorage.removeItem(`ante-lives.${key}`); } catch {} }
  };
  const roman = value => {
    let out = '';
    for (const [number, letters] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]) {
      while (value >= number) { out += letters; value -= number; }
    }
    return out;
  };
  const notice = document.createElement('p');
  notice.className = 'interface-status';
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  document.body.append(notice);
  const announce = text => { notice.textContent = text; };

  // Both menus keep their original links, including when JavaScript is absent.
  const chapterMenu = document.querySelector('.chapter-menu');
  if (chapterMenu) {
    const setChapterMenu = () => { chapterMenu.open = !compact.matches; };
    setChapterMenu();
    compact.addEventListener('change', setChapterMenu);
    // Only the three chapters carry numerals (I–III), matching figures and search; Sources and About keep their names.
    chapterMenu.querySelectorAll('.global-nav a').forEach((link, index) => {
      if (index < 3) link.setAttribute('aria-label', `Chapter ${roman(index + 1)}: ${link.textContent.trim()}`);
    });
  }
  const rail = document.querySelector('.section-rail');
  if (rail) {
    const contents = document.createElement('details');
    contents.className = 'contents-disclosure';
    const summary = document.createElement('summary');
    summary.textContent = 'On this page';
    contents.append(summary);
    Array.from(rail.children).filter(el => !el.classList.contains('back-btn')).forEach(el => contents.append(el));
    // The key terms sit after the article in reading order; offer a direct route to them.
    const termsSection = document.querySelector('.side-vocab-stick[id], .theory-vocab-stick[id]');
    const railSource = contents.querySelector('.rail-source-link');
    if (termsSection && railSource) {
      const termsLink = document.createElement('a');
      termsLink.className = 'rail-source-link rail-terms-link';
      termsLink.href = `#${termsSection.id}`;
      termsLink.textContent = 'Key terms';
      railSource.before(termsLink);
    }
    rail.append(contents);
    const setContents = () => { contents.open = !compact.matches; };
    setContents();
    compact.addEventListener('change', setContents);
  }

  // One explicit state controls the definition and the accessible button state.
  const terms = Array.from(document.querySelectorAll('.vocab-term'));
  let pinnedTerm = null;
  const closeTerms = () => {
    pinnedTerm = null;
    terms.forEach(term => { term.classList.remove('definition-open'); term.setAttribute('aria-expanded', 'false'); });
  };
  const pinnedList = term => getComputedStyle(term.closest('.side-vocab-stick,.theory-vocab-stick') || term).position === 'sticky';
  // A definition that would run past the foot of the screen is lifted beside the list, or opens above its word where the list is not beside the text.
  const keepOnScreen = term => {
    const tip = term.querySelector('.vocab-tooltip');
    term.classList.remove('opens-up'); tip.style.removeProperty('--lift');
    const over = Math.ceil(tip.getBoundingClientRect().bottom - innerHeight + 12);
    if (over <= 0) return;
    if (pinnedList(term)) tip.style.setProperty('--lift', `${-over}px`);
    else if (term.getBoundingClientRect().top - tip.offsetHeight > 150) term.classList.add('opens-up');
  };
  const showTerm = term => {
    terms.forEach(other => {
      other.classList.toggle('definition-open', other === term);
      other.setAttribute('aria-expanded', String(other === term));
    });
    keepOnScreen(term);
  };
  terms.forEach(term => {
    term.setAttribute('aria-expanded', 'false');
    term.setAttribute('aria-controls', term.querySelector('.vocab-tooltip').id);
    term.addEventListener('focus', () => showTerm(term));
    term.addEventListener('blur', () => { if (pinnedTerm !== term) closeTerms(); });
    term.addEventListener('pointerenter', event => {
      if (!pinnedTerm && event.pointerType === 'mouse' && matchMedia('(hover: hover)').matches) showTerm(term); // a clicked definition stays until it is closed
    });
    term.addEventListener('pointerleave', () => {
      if (!pinnedTerm && document.activeElement !== term) closeTerms();
    });
    term.addEventListener('click', () => {
      if (pinnedTerm === term) closeTerms();
      else {
        pinnedTerm = term; showTerm(term);
        term.querySelector('.vocab-tooltip').scrollIntoView({ block: 'nearest', inline: 'nearest' }); // a word near the foot of the screen opens its definition below it
      }
    });
  });
  addEventListener('click', event => { if (!event.defaultPrevented && !event.target.closest('.vocab-term')) closeTerms(); });
  addEventListener('focusin', event => { if (!event.target.closest('.vocab-term')) closeTerms(); });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    closeTerms();
    const details = document.activeElement?.closest('details');
    if (details?.open && details.matches('.reading-settings,.chapter-menu,.contents-disclosure')) {
      details.open = false;
      details.querySelector('summary').focus({preventScroll: true});
      event.preventDefault();
      return;
    }
    // Text size stays on screen while the page scrolls, so Escape closes it from anywhere (an open picture or dialog goes first).
    const settings = document.querySelector('.reading-settings[open]');
    if (settings && !event.defaultPrevented && !document.querySelector('dialog[open]')) { settings.open = false; event.preventDefault(); }
  });
  addEventListener('pointerdown', event => {
    const settings = document.querySelector('.reading-settings[open]');
    if (settings && !settings.contains(event.target)) settings.open = false;
  });

  const goToHash = async (hash, updateHistory = true, smooth = true) => {
    let id;
    try { id = decodeURIComponent(hash.replace(/^#/, '')); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    if (updateHistory && location.hash !== hash) history.pushState(null, '', hash);
    const term = target.closest('.vocab-term');
    // A visually hidden heading cannot take focus, so fall back to the first heading that renders.
    const focus = term || (target.matches('main,h1,h2,h3,h4,a,button,input') ? target : [...target.querySelectorAll('h1,h2,h3,h4')].find(heading => heading.getClientRects().length)) || target;
    if (term) { pinnedTerm = term; showTerm(term); }
    if (!focus.matches('a,button,input,summary,[tabindex]')) focus.setAttribute('tabindex', '-1');
    focus.focus({preventScroll: true});
    // A pinned (sticky) panel is already in view; scrolling to it would only jump the reader back up the page.
    const scrollTarget = term || target;
    if (getComputedStyle(scrollTarget.closest('.side-vocab-stick,.theory-vocab-stick') || scrollTarget).position === 'sticky') return;
    term?.classList.remove('opens-up'); // the word is brought to the top, with room below it
    const glide = smooth && !reducedMotion();
    if (glide) { // far away: go there at once, stop half a screen short, and glide the rest
      const far = scrollTarget.getBoundingClientRect().top;
      if (Math.abs(far) > innerHeight * 2) {
        scrollBy({top: far - Math.sign(far) * innerHeight * .5, behavior: 'instant'});
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); // let this jump's own scrollend pass
      }
    }
    scrollTarget.scrollIntoView({behavior: glide ? 'smooth' : 'instant', block: 'start'});
    // Pictures met on the way can push the target down: settle on it when the glide ends, unless the reader has moved.
    if (glide && 'onscrollend' in window) {
      const done = new AbortController(), once = {passive: true, signal: done.signal};
      addEventListener('scrollend', () => { done.abort(); scrollTarget.scrollIntoView({behavior: 'instant', block: 'start'}); }, once);
      ['wheel','touchstart','keydown','pointerdown'].forEach(type => addEventListener(type, () => done.abort(), once));
      setTimeout(() => done.abort(), 4000);
    }
  };
  document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    if (compact.matches && link.closest('.contents-disclosure')) link.closest('details').open = false;
    goToHash(link.hash);
  }));
  document.addEventListener('click', event => { // the phone's Contents links are made after this script and take the same way
    const link = event.target.closest('.band-here a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault(); goToHash(link.hash);
  });
  // The few pictures on a reading page are fetched as soon as it has loaded, so they are there before the reader is.
  addEventListener('load', () => document.querySelectorAll('.article-shell .card figure img[loading="lazy"]').forEach(img => { if (!img.closest('.journey')) img.loading = 'eager'; }));
  addEventListener('popstate', () => { if (leaveViewer()) return; if (location.hash) goToHash(location.hash, false, false); });
  addEventListener('hashchange', () => { if (location.hash) goToHash(location.hash, false, false); });
  if (location.hash) requestAnimationFrame(() => goToHash(location.hash, false, false));

  // Section links use the existing archival anchors and the actual hosting URL.
  // A small copy icon (two overlapping sheets) that turns into a check once the link is copied.
  const linkIcon = copied => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.innerHTML = copied ? '<path d="M3.5 8.5l3 3 6-7"/>' : '<rect x="5.5" y="5.5" width="8" height="8" rx="1.2"/><path d="M10.5 3.5v-.8c0-.66-.54-1.2-1.2-1.2H3.7c-.66 0-1.2.54-1.2 1.2v5.6c0 .66.54 1.2 1.2 1.2h.8"/>';
    return svg;
  };
  const addSectionLink = (container, id, label) => {
    const link = document.createElement('a');
    link.className = 'section-link';
    link.href = `#${id}`;
    link.append(linkIcon(false));
    link.title = 'Copy link';
    link.setAttribute('aria-label', `Copy link to ${label}`);
    link.addEventListener('click', async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.search = '';
      url.hash = id;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url.href);
        link.replaceChildren(linkIcon(true)); link.classList.add('is-copied'); link.title = 'Copied';
        announce(`Copied the link to ${label}.`);
        setTimeout(() => { link.replaceChildren(linkIcon(false)); link.classList.remove('is-copied'); link.title = 'Copy link'; }, 1800);
      } catch {
        goToHash(url.hash);
        announce('The section link is in the address bar, ready to copy.');
      }
    });
    container.append(link);
  };
  main?.querySelectorAll('h2').forEach(heading => {
    if (document.body.classList.contains('landing-page') || heading.closest('.side-vocab-stick')) return;
    const target = heading.closest('[id]');
    if (!target || target === main) return;
    const label = heading.textContent.trim();
    const text = document.createElement('span');
    text.className = 'heading-label';
    text.id = `${target.id}-heading-text`;
    while (heading.firstChild) text.append(heading.firstChild);
    heading.classList.add('linked-heading');
    heading.setAttribute('aria-labelledby', text.id);
    heading.append(text);
    addSectionLink(heading, target.id, label);
  });
  main?.querySelectorAll('figure[id]').forEach(figure => {
    const caption = figure.querySelector('figcaption');
    if (!caption) return;
    const tools = document.createElement('div');
    tools.className = 'figure-link-tools';
    addSectionLink(tools, figure.id, caption.textContent.trim().split('.')[0]);
    caption.append(tools);
  });


  // Reading preferences and saved places stay on the reader's own device.
  const setReadingSize = size => {
    document.documentElement.dataset.readingSize = ['standard','large','larger'].includes(size) ? size : 'standard';
    document.querySelectorAll('[data-text-size]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.textSize === document.documentElement.dataset.readingSize)));
  };
  setReadingSize(storage.get('text-size'));
  const savedPlace = () => {
    try {
      const saved = JSON.parse(storage.get('place'));
      return saved && pages.some(([name]) => name === saved.path) && /^[\w:-]+$/.test(saved.id) && typeof saved.label === 'string' ? saved : null;
    } catch { return null; }
  };
  /* A saved place is a section and the paragraph being read in it (its opening words, or its number if
     the words have changed), or a stop on the story map. "?place" asks the page to go to the paragraph. */
  const placeUrl = saved => new URL(`${saved.path}${saved.start ? '?place' : ''}#${saved.id}`, base);
  const readingLine = () => {
    const foot = el => { const box = el?.getBoundingClientRect(); return box && box.top < innerHeight / 3 && getComputedStyle(el).position === 'sticky' ? box.bottom : 0; };
    return Math.max(0, foot(document.querySelector('.site-masthead')), foot(document.querySelector('.reading-tools'))) + 40;
  };
  const blocksOf = section => [...section.querySelectorAll('p,h2,h3,h4,blockquote,figure,li')].filter(el => !el.closest('.journey,.section-return,.section-sources,.side-vocab-stick,.theory-vocab-stick,.reading-tools') && el.textContent.trim() && el.getClientRects().length);
  const opening = el => el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
  // The story-map stop on screen, while the map fills the window; otherwise null.
  const currentStop = () => {
    const journey = document.querySelector('.journey.is-live');
    const trip = journey?.getBoundingClientRect();
    if (!trip || !(trip.top < readingLine() && trip.bottom > innerHeight * .6)) return null;
    return journey.querySelectorAll('.j-stop')[(parseInt(journey.querySelector('.j-count').textContent.replace(/^\D+/, ''), 10) || 1) - 1] || null;
  };
  const currentPlace = () => {
    const line = readingLine();
    const page = pages.find(([name]) => name === file)[1];
    const links = [...document.querySelectorAll('.nav-group li a[href^="#"]')].filter(link => document.getElementById(link.hash.slice(1)));
    const stop = currentStop();
    if (stop) {
      const title = stop.querySelector('h3').cloneNode(true); title.querySelector('.route-stop-date')?.remove();
      return {path:file, id:stop.id, page, label:`Story Map, ${title.textContent.replace(/\s+/g, ' ').trim()}`};
    }
    const link = links.filter(item => document.getElementById(item.hash.slice(1)).getBoundingClientRect().top <= line).pop() || links[0];
    if (!link) return null;
    const saved = {path:file, id:link.hash.slice(1), page, label:link.textContent.trim()};
    const blocks = blocksOf(document.getElementById(saved.id));
    const block = blocks.findLastIndex?.(el => el.getBoundingClientRect().top <= line) ?? -1;
    if (block > 0) { saved.block = block; saved.start = opening(blocks[block]); const box = blocks[block].getBoundingClientRect(); saved.part = (line - box.top) / box.height; }
    return saved;
  };
  const returnToPlace = () => {
    const saved = savedPlace();
    history.replaceState(null, '', location.pathname + location.hash);
    if (!saved?.start || saved.path !== file || location.hash !== `#${saved.id}`) return;
    const blocks = blocksOf(document.getElementById(saved.id));
    const there = blocks[saved.block];
    const block = there && opening(there) === saved.start ? there : blocks.find(el => opening(el) === saved.start) || there;
    if (!block) return;
    let moved = false;
    const part = saved.part >= 0 && saved.part < 60 ? saved.part : 0;
    const go = () => { if (moved) return; const box = block.getBoundingClientRect(); scrollTo({top: box.top + part * box.height + scrollY - readingLine(), behavior: 'instant'}); };
    ['wheel','touchstart','keydown','pointerdown'].forEach(type => addEventListener(type, () => { moved = true; }, {passive: true, once: true}));
    // Again once the pictures, fonts and the story map above have taken their height.
    requestAnimationFrame(() => requestAnimationFrame(go));
    const settle = () => { go(); setTimeout(go, 400); setTimeout(go, 1200); };
    if (document.readyState === 'complete') settle(); else addEventListener('load', settle);
  };
  const refreshResume = () => {
    document.querySelectorAll('.resume-notice').forEach(el => el.remove());
    const saved = savedPlace();
    document.querySelectorAll('.clear-place').forEach(button => { button.hidden = !saved; });
    document.querySelectorAll('.resume-link').forEach(link => {
      link.hidden = !saved;
      if (saved) { link.href = placeUrl(saved); link.setAttribute('aria-label', `Continue reading ${saved.page}: ${saved.label}`); }
    });
    const topline = document.querySelector('.landing-topline');
    if (!saved || !topline) return;
    const bar = document.createElement('div');
    bar.className = 'resume-notice';
    const link = document.createElement('a');
    link.href = placeUrl(saved);
    link.textContent = `Continue reading: ${saved.page} · ${saved.label}`;
    const clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = 'Clear saved place';
    clear.addEventListener('click', () => { storage.remove('place'); bar.remove(); const maps = document.getElementById('maps'); if (maps) { maps.tabIndex = -1; maps.focus({preventScroll: true}); } announce('Saved place cleared.'); });
    bar.append(link, clear);
    topline.after(bar);
  };
  const articleHeader = document.querySelector('.article-shell > .archive-section > header');
  if (articleHeader) {
    const tools = document.createElement('div');
    tools.className = 'reading-tools';
    tools.innerHTML = '<details class="reading-settings"><summary title="Reading settings: text size"><span class="reading-settings-glyph" aria-hidden="true">Aa</span><span class="reading-settings-name">Reading settings</span></summary><div class="reading-options"><fieldset><legend>Text size</legend><div class="text-size-options"><button type="button" data-text-size="standard">Standard</button><button type="button" data-text-size="large">Large</button><button type="button" data-text-size="larger">Larger</button></div></fieldset><button type="button" class="clear-place">Clear saved place</button><p>Preferences and saved places stay on this device.</p></div></details><div class="place-tools"><a class="resume-link" hidden>Resume saved place</a><button type="button" class="cite-open" hidden>Cite</button><button type="button" class="save-place">Save my place</button></div><p class="reading-status" role="status"></p>';
    articleHeader.after(tools);
    const measureTools = () => document.documentElement.style.setProperty('--reading-tools-height', `${Math.ceil(tools.getBoundingClientRect().height)}px`);
    if ('ResizeObserver' in window) new ResizeObserver(measureTools).observe(tools);
    else addEventListener('resize', measureTools);
    measureTools();
    const list = document.querySelector('.side-vocab-stick,.theory-vocab-stick');
    const measureTerms = () => document.documentElement.style.setProperty('--terms-height', `${Math.ceil(list.getBoundingClientRect().height)}px`);
    if (list && 'ResizeObserver' in window) { new ResizeObserver(measureTerms).observe(list); measureTerms(); }
    setReadingSize(document.documentElement.dataset.readingSize);
    tools.querySelectorAll('[data-text-size]').forEach(button => button.addEventListener('click', () => {
      setReadingSize(button.dataset.textSize);
      storage.set('text-size', button.dataset.textSize);
      tools.querySelector('.reading-status').textContent = `${button.textContent} text selected.`;
    }));
    // The same button waits on the story map's bar and, on phones, in the Contents menu.
    const bar = document.querySelector('.j-bar');
    if (bar) {
      // Cite on the bar cites the stop on screen (Andrew, 14 Dec 2026).
      const cite = document.createElement('button'); cite.type = 'button'; cite.className = 'cite-open'; cite.hidden = true; cite.textContent = 'Cite';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'save-place'; button.textContent = 'Save my place'; bar.append(cite, button);
    }
    document.addEventListener('click', event => {
      const button = event.target.closest('.save-place');
      const saved = button && currentPlace();
      if (!saved) return;
      const didSave = storage.set('place', JSON.stringify(saved));
      tools.querySelector('.reading-status').textContent = didSave ? `Saved “${saved.label}” on this device.` : 'Your browser could not save a place. You can bookmark this section instead.';
      button.textContent = didSave ? 'Place saved' : 'Could not save';
      setTimeout(() => { button.textContent = 'Save my place'; }, 1800);
      refreshResume();
    });
    tools.querySelector('.clear-place').addEventListener('click', () => {
      storage.remove('place'); refreshResume(); tools.querySelector('.reading-status').textContent = 'Saved place cleared.';
    });
  }
  if (location.search === '?place') returnToPlace();
  refreshResume();

  if (document.querySelector('.article-shell')) {
    const progress = document.createElement('div');
    progress.className = 'reading-progress'; progress.setAttribute('aria-hidden', 'true'); document.body.append(progress);
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0})`;
      const links = [...document.querySelectorAll('.nav-group li a[href^="#"]')];
      const masthead = document.querySelector('.site-masthead')?.getBoundingClientRect().height || 0;
      const toolHeight = document.querySelector('.reading-tools')?.getBoundingClientRect().height || 0;
      const current = links.filter(link => document.getElementById(link.hash.slice(1))?.getBoundingClientRect().top <= masthead + toolHeight + 40).pop() || links[0];
      links.forEach(link => {
        link.classList.toggle('active', link === current);
        if (link === current) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
      });
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, {passive:true});
    addEventListener('resize', update); document.addEventListener('DOMContentLoaded', update); update();
  }

  // A lazily fetched static index, with no service or framework dependency.
  let search, searchIndex, lastSearchTrigger, restoreSearchFocus = true, queryTimer;
  const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Keep source offsets when accents or ligatures change the normalized length.
  const matchRanges = (text, tokens) => {
    let folded = '', offset = 0;
    const positions = [], ranges = [];
    for (const character of text) {
      const value = normalize(character), end = offset + character.length;
      for (let i = 0; i < value.length; i++) positions.push([offset, end]);
      if (!value && positions.length) positions[positions.length-1][1] = end;
      folded += value; offset = end;
    }
    for (const token of tokens) {
      let from = 0, found;
      while ((found = folded.indexOf(token, from)) !== -1) {
        ranges.push([positions[found][0], positions[found+token.length-1][1]]);
        from = found + token.length;
      }
    }
    return ranges.sort((a,b) => a[0]-b[0]).reduce((merged, range) => {
      const last = merged[merged.length-1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range);
      return merged;
    }, []);
  };
  const highlight = (element, text, tokens) => {
    let offset = 0;
    for (const [start, end] of matchRanges(text, tokens)) {
      element.append(document.createTextNode(text.slice(offset, start)));
      const mark = document.createElement('mark'); mark.textContent = text.slice(start, end);
      element.append(mark); offset = end;
    }
    element.append(document.createTextNode(text.slice(offset)));
  };
  // A search result opens at its section or stop; mark the words there and bring them into view.
  const showFound = (hash, tokens) => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    const areas = [target, target.closest('.card,section,li,article'), target.closest('main')].filter(Boolean);
    const marksIn = area => {
      const ranges = [], walk = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, node => node.parentElement.closest('script,style,button,.vocab-tooltip,.image-tools') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
      while (walk.nextNode()) for (const [start, end] of matchRanges(walk.currentNode.data, tokens)) { const range = new Range(); range.setStart(walk.currentNode, start); range.setEnd(walk.currentNode, end); ranges.push(range); }
      return ranges.filter(range => range.getClientRects().length);
    };
    const ranges = areas.reduce((found, area) => found.length ? found : marksIn(area), []);
    if (!ranges.length) return;
    // The block holding most of the words is the passage; scattered single words elsewhere are not.
    const blocks = new Map();
    ranges.forEach(range => { const block = range.startContainer.parentElement.closest('p,li,h1,h2,h3,h4,blockquote,figcaption,div'); blocks.set(block, (blocks.get(block) || new Set()).add(normalize(range.toString()))); });
    const best = [...blocks].sort((a, b) => b[1].size - a[1].size)[0][0];
    const passage = ranges.filter(range => best.contains(range.startContainer));
    if (window.Highlight && CSS.highlights) CSS.highlights.set('found', new Highlight(...passage));
    let moved = false;
    ['wheel','touchstart','keydown'].forEach(type => addEventListener(type, () => { moved = true; }, {passive: true, once: true}));
    const bring = () => {
      if (moved) return;
      // A key term below the text: its definition is the thing found, not the first mention in the article.
      const term = target.closest('.vocab-term');
      if (term && !pinnedList(term)) { term.classList.remove('opens-up'); term.scrollIntoView({block: 'start', behavior: 'instant'}); return; }
      const box = passage[0].getBoundingClientRect();
      if (box.top < 130 || box.bottom > innerHeight - 90) scrollBy({top: box.top - innerHeight * .38, behavior: 'instant'});
    };
    setTimeout(bring, 150); setTimeout(bring, 1500);
  };
  addEventListener('ante:found', event => showFound(event.detail.hash, event.detail.tokens)); // from the header's search field
  try {
    const found = JSON.parse(sessionStorage.getItem('ante-lives.found')); sessionStorage.removeItem('ante-lives.found');
    if (found && found.hash === location.hash) addEventListener('load', () => showFound(found.hash, found.tokens));
  } catch {}
  const loadIndex = () => searchIndex ||= fetch(new URL('search-index.json?v=20261214', base)).then(response => {
    if (!response.ok) throw new Error('Index unavailable');
    return response.json();
  }).then(index => index.entries).catch(error => { searchIndex = null; throw error; });
  const renderResults = async () => {
    const input = search.querySelector('input');
    const count = search.querySelector('.search-count');
    const list = search.querySelector('.search-results');
    const query = normalize(input.value.trim());
    const tokens = query.split(/\s+/).filter(Boolean);
    count.textContent = 'Searching…';
    let entries, indexFailed = false;
    try { entries = await loadIndex(); }
    catch {
      count.textContent = 'Search could not load. You can open a chapter below.';
      indexFailed = true;
      entries = pages.map(([path, title]) => ({path, title, page:'', text:'', kind:'Page'}));
    }
    if (query !== normalize(input.value.trim())) return;
    const matches = tokens.length && !indexFailed ? entries.map(entry => {
      const title = normalize(entry.title), body = normalize(`${entry.page} ${entry.title} ${entry.text}`);
      return {...entry, score:tokens.every(token => body.includes(token)) ? tokens.reduce((score, token) => score + (title.includes(token) ? 6 : 1), 0) + (title === query ? 20 : 0) : 0};
    }).filter(entry => entry.score).sort((a,b) => b.score-a.score) : entries.filter(entry => entry.kind === 'Page');
    list.replaceChildren();
    matches.slice(0, 12).forEach(entry => {
      const item = document.createElement('li');
      const link = document.createElement('a'); link.href = new URL(entry.path, base);
      const context = document.createElement('span'); context.className = 'search-context'; context.textContent = entry.kind === 'Page' ? (['theory.html','adam.html','juan-patricio.html'].includes(entry.path) ? 'Chapter' : 'Page') : `${entry.page} · ${entry.kind}`;
      const title = document.createElement('strong'); highlight(title, entry.title, tokens);
      const snippet = document.createElement('p');
      const position = matchRanges(entry.text, tokens)[0]?.[0] || 0;
      let start = Math.max(0, position-55);
      if (start) { const boundary = entry.text.indexOf(' ', start); if (boundary >= 0 && boundary < start+25) start = boundary+1; }
      highlight(snippet, `${start ? '…' : ''}${entry.text.slice(start, start+190)}${entry.text.length > start+190 ? '…' : ''}`, tokens);
      link.append(context, title, snippet); item.append(link); list.append(item);
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
        restoreSearchFocus = false;
        const destination = new URL(link.href);
        const here = slug(destination.pathname) === slug(location.pathname);
        if (tokens.length && entry.kind !== 'Page') {
          if (here) showFound(destination.hash, tokens);
          else try { sessionStorage.setItem('ante-lives.found', JSON.stringify({hash: destination.hash, tokens})); } catch {}
        }
        search.close();
        if (slug(destination.pathname) === slug(location.pathname) && destination.hash) {
          event.preventDefault(); goToHash(destination.hash, true, false);
        }
      });
    });
    if (!indexFailed) count.textContent = tokens.length ? matches.length ? `${matches.length} ${matches.length === 1 ? 'result' : 'results'}${matches.length > 12 ? '; showing the first 12' : ''}.` : 'No matches. Try a name, place, or shorter phrase.' : 'Browse a chapter, or search names, places, concepts, and sources.';
  };
  const openSearch = trigger => {
    if (document.querySelector('dialog[open]') && !search?.open) return;
    if (!search) {
      search = document.createElement('dialog'); search.id = 'project-find'; search.className = 'project-search';
      search.setAttribute('aria-labelledby', 'project-find-title');
      search.innerHTML = '<header class="search-bar"><h2 id="project-find-title">Find in the project</h2><button class="search-close" type="button" aria-label="Close project search">Close ×</button></header><div class="search-body"><label for="project-find-input">Search the project</label><input id="project-find-input" type="search" placeholder="Names, places, concepts…" autocomplete="off" autofocus aria-describedby="project-find-count"/><p class="search-count" id="project-find-count" role="status" aria-live="polite"></p><ol class="search-results"></ol></div>';
      document.body.append(search);
      document.querySelectorAll('.site-find').forEach(button => button.setAttribute('aria-controls', 'project-find'));
      search.querySelector('.search-close').addEventListener('click', () => search.close());
      search.addEventListener('click', event => { if (event.target === search) search.close(); });
      search.addEventListener('close', () => { if (restoreSearchFocus) lastSearchTrigger?.focus({preventScroll: true}); });
      search.querySelector('input').addEventListener('input', () => { CSS.highlights?.delete('found'); clearTimeout(queryTimer); queryTimer = setTimeout(renderResults, 90); });
      search.querySelector('input').addEventListener('keydown', async event => {
        if (event.key === 'Escape') {
          event.preventDefault(); event.stopPropagation(); search.close(); return;
        }
        const first = search.querySelector('.search-results a');
        if (first && event.key === 'ArrowDown') { event.preventDefault(); first.focus(); }
        if (event.key === 'Enter') {
          event.preventDefault(); clearTimeout(queryTimer); await renderResults(); search.querySelector('.search-results a')?.click();
        }
      });
    }
    lastSearchTrigger = trigger; restoreSearchFocus = true; search.showModal(); search.querySelector('input').focus(); renderResults();
  };
  document.querySelectorAll('.site-find').forEach(button => {
    button.hidden = false; button.setAttribute('aria-haspopup', 'dialog');
    button.title = 'Search the project (/)'; button.setAttribute('aria-keyshortcuts', '/ Control+K Meta+K');
    button.addEventListener('click', () => openSearch(button));
  });
  addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); openSearch(document.querySelector('.site-find'));
    }
    // "/" also opens search, as on most reference sites, unless the reader is typing.
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.target.closest('input,textarea,select,[contenteditable]') && !document.querySelector('dialog[open]')) {
      event.preventDefault(); openSearch(document.querySelector('.site-find'));
    }
  });

  // Citations in Chicago and MLA, built from the page's canonical address and today's date.
  const projectTitle = 'Ante-Possessive Lives in the Americas';
  const escapeHTML = text => text.replace(/[&<>"]/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[character]);
  const citations = () => {
    const url = document.querySelector('link[rel="canonical"]')?.href || location.href.split('#')[0];
    const bare = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const now = new Date();
    const months = ['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];
    const mlaDate = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    const title = file === 'index.html' ? '' : pages.find(([name]) => name === file)[1];
    const work = `<i>${projectTitle}</i>`;
    // Each case page is cited under its author (Andrew, 14 Dec 2026).
    const author = {'adam.html': 'Lipman, Braden. ', 'juan-patricio.html': 'Chavez Hernandez, Gabriela. '}[file] || '';
    // Standard forms: the director in the author position, the university as publisher; the full team is on the About page.
    // Chicago omits the access date because the work carries a publication date; MLA keeps it.
    return title ? [
      ['Chicago', `${author}“${escapeHTML(title)}.” In ${work}, directed by David Kazanjian. University of Pennsylvania, 2026. ${url}.`],
      ['MLA', `${author}“${escapeHTML(title)}.” ${work}, directed by David Kazanjian, U of Pennsylvania, 2026, ${bare}. Accessed ${mlaDate}.`]
    ] : [
      ['Chicago', `Kazanjian, David, dir. ${work}. University of Pennsylvania, 2026. ${url}.`],
      ['MLA', `Kazanjian, David, director. ${work}. U of Pennsylvania, 2026, ${bare}. Accessed ${mlaDate}.`]
    ];
  };
  // One stop of a story map: its title and date, its number, and its own address.
  const stopCitations = stop => {
    const [chicago, mla] = citations();
    const heading = stop.querySelector('h3').cloneNode(true);
    const date = heading.querySelector('.route-stop-date')?.textContent.replace(/\s+/g, ' ').trim() || '';
    heading.querySelector('.route-stop-date')?.remove();
    const name = heading.textContent.replace(/\s+/g, ' ').trim();
    const stopTitle = escapeHTML(date ? `${name}, ${date}` : name);
    const n = [...stop.parentElement.querySelectorAll('.j-stop')].indexOf(stop) + 1;
    const url = (document.querySelector('link[rel="canonical"]')?.href || location.href.split('#')[0]) + '#' + stop.id;
    const bare = url.replace(/^https?:\/\//, '');
    const author = {'adam.html': 'Lipman, Braden. ', 'juan-patricio.html': 'Chavez Hernandez, Gabriela. '}[file] || '';
    const page = escapeHTML(pages.find(([name]) => name === file)[1]);
    const work = `<i>${projectTitle}</i>`;
    const where = `Stop ${n} of the story map on “${page}.”`;
    const now = new Date();
    const months = ['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];
    return [
      ['Chicago', `${author}“${stopTitle}.” ${where} In ${work}, directed by David Kazanjian. University of Pennsylvania, 2026. ${url}.`],
      ['MLA', `${author}“${stopTitle}.” ${where} ${work}, directed by David Kazanjian, U of Pennsylvania, 2026, ${bare}. Accessed ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}.`]
    ];
  };
  let citeDialog, citeTrigger;
  const copyCitation = async (html, button) => {
    const holder = document.createElement('div'); holder.innerHTML = html;
    const text = holder.textContent;
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type:'text/html'}), 'text/plain': new Blob([text], {type:'text/plain'})})]);
      } else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error('Clipboard unavailable');
      button.textContent = 'Copied'; announce('Citation copied.');
    } catch {
      const range = document.createRange(); range.selectNodeContents(button.closest('.citation-style').querySelector('.citation-text'));
      getSelection().removeAllRanges(); getSelection().addRange(range);
      button.textContent = 'Selected'; announce('The citation is selected, ready to copy.');
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1800);
  };
  const openCite = trigger => {
    if (!citeDialog) {
      citeDialog = document.createElement('dialog'); citeDialog.className = 'cite-dialog'; citeDialog.setAttribute('aria-labelledby', 'cite-dialog-title');
      citeDialog.innerHTML = '<header class="search-bar"><h2 id="cite-dialog-title"></h2><button class="search-close" type="button" aria-label="Close citation">Close ×</button></header><div class="search-body cite-body"></div>';
      document.body.append(citeDialog);
      citeDialog.querySelector('.search-close').addEventListener('click', () => citeDialog.close());
      citeDialog.addEventListener('click', event => { if (event.target === citeDialog) citeDialog.close(); });
      citeDialog.addEventListener('close', () => citeTrigger?.focus({preventScroll: true}));
    }
    citeTrigger = trigger;
    const stop = currentStop();
    citeDialog.querySelector('h2').textContent = file === 'index.html' ? 'Cite this project' : stop ? 'Cite this stop' : 'Cite this page';
    const body = citeDialog.querySelector('.cite-body'); body.replaceChildren();
    const groups = stop ? [['', stopCitations(stop)], ['The whole page', citations()]] : [['', citations()]];
    groups.forEach(([heading, list]) => {
    if (heading) { const label = document.createElement('h3'); label.className = 'citation-group'; label.textContent = heading; body.append(label); }
    list.forEach(([style, html]) => {
      const block = document.createElement('section'); block.className = 'citation-style';
      const label = document.createElement('h3'); label.textContent = style;
      const text = document.createElement('p'); text.className = 'citation-text'; text.innerHTML = html;
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'citation-copy'; copy.textContent = 'Copy';
      copy.setAttribute('aria-label', `Copy the ${style} citation`);
      copy.addEventListener('click', () => copyCitation(html, copy));
      block.append(label, text, copy); body.append(block);
    });
    });
    const note = document.createElement('p'); note.className = 'citation-note';
    note.textContent = 'The accessed date is today’s. Check the form against the style guide you are following.';
    body.append(note);
    citeDialog.showModal(); citeDialog.querySelector('.citation-copy').focus();
  };
  document.querySelectorAll('.cite-open').forEach(button => {
    button.hidden = false; button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openCite(button));
  });

  const images = Array.from(document.querySelectorAll('.article-shell img')).filter(img => !img.closest('.comparison-slider,.chapter-source-plate'));
  let viewer, lastTrigger, viewerEntry = false, viewerTop = 0;
  // An enlarged picture is one step in the browser's history, so Back closes it and stays on the page.
  function leaveViewer() {
    if (!viewerEntry) return false;
    viewerEntry = false;
    if (viewer.open) viewer.close();
    returnToTrigger();
    return true;
  }
  // Stepping back can make the browser scroll: to the section named in the address, or, in Chrome, gliding to an older place.
  // The button that opened the picture goes back to the height on the screen it had, and takes the focus again.
  function returnToTrigger() {
    const settle = () => {
      if (!lastTrigger?.getClientRects().length) return;
      const off = lastTrigger.getBoundingClientRect().top - viewerTop;
      if (Math.abs(off) > 1) scrollBy({ top: off, behavior: 'instant' });
      if (document.activeElement !== lastTrigger) lastTrigger.focus({ preventScroll: true });
    };
    settle();
    requestAnimationFrame(() => { settle(); requestAnimationFrame(() => { settle(); history.scrollRestoration = 'auto'; }); });
  }
  const openImage = (img, trigger) => {
    if (!viewer) {
      viewer = document.createElement('dialog'); viewer.className = 'image-viewer'; viewer.setAttribute('aria-label', 'Archival image viewer');
      viewer.innerHTML = '<div class="viewer-bar"><p></p><button type="button" class="viewer-zoom" aria-pressed="false">Zoom in +</button><a target="_blank" rel="noopener" class="viewer-original">Original file</a><button type="button" class="viewer-close" autofocus aria-label="Close image viewer">Close ×</button></div><div class="viewer-stage"><img alt=""/></div>';
      document.body.append(viewer);
      viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
      viewer.querySelector('.viewer-zoom').addEventListener('click', event => {
        // Zoom always enlarges: at least the file's own size, and at least 1.6 times the fitted view (a small file would otherwise shrink).
        const full = viewer.querySelector('.viewer-stage img');
        const fit = Math.min(full.clientWidth / full.naturalWidth, full.clientHeight / full.naturalHeight) || 1;
        const enlarged = viewer.querySelector('.viewer-stage').classList.toggle('is-zoomed');
        full.style.width = enlarged && full.naturalWidth ? `${Math.round(Math.max(full.naturalWidth, full.naturalWidth * fit * 1.6))}px` : '';
        event.target.textContent = enlarged ? 'Fit image −' : 'Zoom in +'; event.target.setAttribute('aria-pressed', String(enlarged));
      });
      viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
      viewer.addEventListener('close', () => { if (viewerEntry) history.back(); lastTrigger?.focus({preventScroll: true}); });
    }
    lastTrigger = trigger; viewerTop = trigger.getBoundingClientRect().top;
    const credit = img.closest('figure')?.querySelector('.route-credit')?.textContent;
    viewer.querySelector('.viewer-bar p').textContent = credit ? `${img.alt} ${credit}` : img.alt;
    const full = viewer.querySelector('.viewer-stage img'); full.alt = img.alt;
    // The copy already on the page shows at once; the full original takes its place when it has arrived.
    full.src = img.currentSrc || img.src;
    if (full.src !== img.src) { const original = new Image(); original.onload = () => { if (full.alt === img.alt) full.src = img.src; }; original.src = img.src; }
    viewer.querySelector('.viewer-original').href = img.src;
    viewer.querySelector('.viewer-stage').classList.remove('is-zoomed'); full.style.width = '';
    viewer.querySelector('.viewer-stage').scrollTop = 0; viewer.querySelector('.viewer-stage').scrollLeft = 0;
    viewer.querySelector('.viewer-zoom').textContent = 'Zoom in +'; viewer.querySelector('.viewer-zoom').setAttribute('aria-pressed', 'false'); viewer.showModal();
    if (!viewerEntry) { history.scrollRestoration = 'manual'; history.pushState(null, '', location.href); viewerEntry = true; } // the page keeps its own place while the picture is up
  };
  images.forEach(img => {
    const tools = document.createElement('div'); tools.className = 'image-tools';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'enlarge-image'; button.textContent = 'Enlarge image';
    button.setAttribute('aria-label', `Enlarge image: ${img.alt}`); button.addEventListener('click', () => openImage(img, button));
    tools.append(button); img.insertAdjacentElement('afterend', tools);
  });
})();
