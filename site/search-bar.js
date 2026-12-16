// Search bar in the header: results open under the field as the reader types.
(() => {
  const base = document.currentScript.src; // Links and the index resolve from the site root, on any address.
  const form = document.querySelector('.h-search'); if (!form) return;
  form.hidden = false;
  const input = form.querySelector('input'), panel = form.querySelector('#h-results'), status = panel.querySelector('p'), list = panel.querySelector('ol');
  if (matchMedia('(max-width: 480px)').matches) input.placeholder = 'Search the project'; // The longer prompt does not fit beside the bookmark.
  const fold = t => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let index, run = 0;
  const load = () => index ||= fetch(new URL('search-index.json?v=20261214', base)).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => d.entries.map(e => e.kind === 'Key term' ? { ...e, text: e.text.replace(e.title, '').trim().replace(/^(.{1,120}?) Source \1\s*/, '') } : e)).catch(e => { index = null; throw e; });
  const close = () => { run++; panel.hidden = true; };
  const marked = (el, text, words) => {
    const at = words.map(w => [fold(text).indexOf(w), w.length]).filter(m => m[0] >= 0).sort((a, b) => a[0] - b[0])[0];
    if (!at || fold(text).length !== text.length) { el.append(text); return; }
    const m = document.createElement('mark'); m.textContent = text.slice(at[0], at[0] + at[1]);
    el.append(text.slice(0, at[0]), m, text.slice(at[0] + at[1]));
  };
  const show = async () => {
    const q = fold(input.value.trim()), words = q.split(/\s+/).filter(Boolean), mine = ++run;
    if (!words.length) { panel.hidden = true; return; }
    let entries; try { entries = await load(); } catch { if (mine === run) { list.replaceChildren(); status.textContent = 'Search could not load.'; panel.hidden = false; } return; }
    if (mine !== run) return;
    const found = entries.map(e => { const t = fold(e.title), all = fold(`${e.page} ${e.title} ${e.text}`);
      return { e, n: words.every(w => all.includes(w)) ? words.reduce((n, w) => n + (t.includes(w) ? 6 : 1), 0) + (t === q ? 20 : 0) : 0 }; }).filter(x => x.n).sort((a, b) => b.n - a.n);
    list.replaceChildren(...found.slice(0, 20).map(({ e }) => {
      const li = document.createElement('li'), a = document.createElement('a'), k = document.createElement('small'), s = document.createElement('strong'), p = document.createElement('span');
      a.href = new URL(e.path, base); k.textContent = e.kind === 'Page' ? 'Page' : `${e.page} · ${e.kind}`; marked(s, e.title, words);
      const at = Math.max(0, Math.min(...words.map(w => { const i = fold(e.text).indexOf(w); return i < 0 ? 1e9 : i; }))); let from = at > 1e8 ? 0 : Math.max(0, at - 40); if (from) from = e.text.indexOf(' ', from) + 1;
      marked(p, (from ? '…' : '') + e.text.slice(from, from + 120) + (e.text.length > from + 120 ? '…' : ''), words);
      a.append(k, s, p); li.append(a); return li; }));
    status.textContent = found.length ? `${found.length} ${found.length === 1 ? 'result' : 'results'}${found.length > 20 ? ', showing the first 20' : ''}` : 'No matches. Try a name, place, or shorter phrase.';
    panel.hidden = false; panel.scrollTop = 0;
  };
  input.addEventListener('input', () => { CSS.highlights?.delete('found'); show(); }); // a new search: the last one's marks go
  input.addEventListener('focus', () => { if (input.value) show(); });
  form.addEventListener('submit', async ev => { ev.preventDefault(); delete input.dataset.backTo; await show(); list.querySelector('a')?.click(); });
  form.addEventListener('keydown', ev => {
    const links = [...list.querySelectorAll('a')], i = links.indexOf(document.activeElement);
    if (ev.key === 'Escape') {
      ev.preventDefault(); close();
      // Opened from the phone Contents menu: go back to where the reader was (curation.js).
      const back = input.dataset.backTo; delete input.dataset.backTo;
      if (back) { scrollTo({ top: Number(back), behavior: 'instant' }); (document.querySelector('.chapter-menu summary') || input).focus({ preventScroll: true }); }
      else input.focus();
      close();
    }
    if (!panel.hidden && ev.key === 'ArrowDown') { ev.preventDefault(); links[Math.min(i + 1, links.length - 1)]?.focus(); }
    if (!panel.hidden && ev.key === 'ArrowUp' && i >= 0) { ev.preventDefault(); (links[i - 1] || input).focus(); }
  });
  list.addEventListener('click', ev => {
    const a = ev.target.closest('a'); close(); delete input.dataset.backTo;
    if (!a || !a.hash || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    // Tell the page which words were searched, so that it can mark them where the result opens (interface.js).
    const found = { hash: a.hash, tokens: fold(input.value.trim()).split(/\s+/) };
    if (a.pathname === location.pathname) setTimeout(() => dispatchEvent(new CustomEvent('ante:found', { detail: found })), 60);
    else try { sessionStorage.setItem('ante-lives.found', JSON.stringify(found)); } catch {}
  });
  document.addEventListener('pointerdown', ev => { if (!form.contains(ev.target) || ev.target.closest('.bookmark-open')) close(); });
  form.addEventListener('focusout', ev => { if (ev.relatedTarget && !form.contains(ev.relatedTarget)) close(); });
  // "/" and Ctrl/Cmd+K go to this field, not the pop-up used on the other pages.
  addEventListener('keydown', ev => {
    const typing = ev.target.closest?.('input,textarea,select,[contenteditable]');
    if (document.querySelector('dialog[open]')) return;
    if (((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') || (ev.key === '/' && !typing && !ev.metaKey && !ev.ctrlKey && !ev.altKey)) { ev.preventDefault(); ev.stopImmediatePropagation(); input.focus(); input.select(); }
  }, true);
})();
