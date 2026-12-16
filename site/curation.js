/* Static reading tools. No accounts, requests, telemetry, or server state. */
(() => {
  'use strict';
  const pages = [
    ['index.html','Home'], ['theory.html','Theory & Method'],
    ['adam.html','Adam Saffin'], ['juan-patricio.html','Juan Patricio'],
    ['bibliography.html','Sources'], ['credits.html','About']
  ];
  const base = new URL('.',document.currentScript.src);
  const slug = /\/$/.test(location.pathname) ? 'index' : decodeURIComponent(location.pathname).split('/').pop().replace(/\.html$/,'') || 'index';
  const currentFile = pages.find(([path]) => path === `${slug}.html`)?.[0];
  const key = 'ante-lives.bookmarks';
  const valid = value => value && pages.some(([path]) => path === value.path)
    && typeof value.id === 'string' && (!value.id || /^[A-Za-z][\w:-]{0,160}$/.test(value.id))
    && typeof value.label === 'string' && value.label.length > 0 && value.label.length <= 250;
  const load = () => {
    try {
      const values = JSON.parse(localStorage.getItem(key));
      return Array.isArray(values) ? values.filter(valid).slice(0,80).filter((item,index,array) => array.findIndex(other => other.path === item.path && other.id === item.id) === index) : [];
    } catch { return []; }
  };
  let saved = load();
  const same = (a,b) => a.path === b.path && a.id === b.id;
  const isSaved = entry => saved.some(item => same(item,entry));
  const announce = text => { const status = document.querySelector('.interface-status'); if (status) status.textContent = text; };
  const icon = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 18 22'); svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M3 2h12v18l-6-4-6 4Z'); svg.append(path); return svg;
  };
  const span = (className,text) => { const node=document.createElement('span'); node.className=className; node.textContent=text; return node; };
  const bookmarkButtons = [];
  let dialog, list, count, empty, close, returnFocus;
  const write = next => {
    try { localStorage.setItem(key,JSON.stringify(next)); saved=next; return true; }
    catch { announce('This browser could not store a bookmark. You can use the section’s Link control to keep its address.'); return false; }
  };
  const refresh = () => {
    bookmarkButtons.forEach(({button,entry}) => {
      const selected=isSaved(entry);
      button.setAttribute('aria-pressed',String(selected));
      button.setAttribute('aria-label',`${selected?'Remove bookmark for':'Bookmark'} ${entry.label}`);
      button.querySelector('.bookmark-label').textContent=button.dataset.bookmarkContext==='chapter' ? (selected?'Chapter saved':'Save chapter') : (selected?'Saved':'Save');
    });
    document.querySelectorAll('.bookmark-count').forEach(node => { node.textContent=saved.length?String(saved.length):''; });
    if (dialog?.open) render();
  };
  const toggle = entry => {
    const selected=isSaved(entry);
    if (!selected && saved.length >= 80) { announce('Your saved list is full. Remove a bookmark before saving another.'); return; }
    if (!write(selected ? saved.filter(item => !same(item,entry)) : [...saved,entry])) return;
    refresh(); announce(selected?`Removed the bookmark for ${entry.label}.`:`Saved ${entry.label} on this device.`);
  };
  const makeBookmark = (entry,button=document.createElement('button')) => {
    button.type='button'; button.classList.add('bookmark-action'); button.hidden=false;
    button.append(icon(),span('bookmark-label','Save'));
    button.addEventListener('click',() => toggle(entry));
    bookmarkButtons.push({button,entry}); return button;
  };
  // The reading place from "Save my place" (interface.js) leads the list, so the dialog is never empty when something is kept.
  const loadPlace = () => {
    try { const value=JSON.parse(localStorage.getItem('ante-lives.place')); return value && valid({...value,label:value.label||value.page}) && typeof value.page==='string' ? value : null; }
    catch { return null; }
  };
  const render = () => {
    const place=loadPlace();
    list.replaceChildren(); count.textContent=saved.length?`${saved.length} saved ${saved.length===1?'chapter':'chapters'}`:(place?'No chapters saved yet':'Nothing saved yet');
    empty.hidden=!!(saved.length || place);
    if (place) {
      const row=document.createElement('li'),link=document.createElement('a');
      row.className='saved-place';
      link.href=new URL(`${place.path}${place.start?'?place':''}${place.id?`#${place.id}`:''}`,base).href;
      link.append(span('saved-context','Your place'),document.createTextNode(place.label && place.label!==place.page ? `${place.page} · ${place.label}` : place.page));
      link.addEventListener('click',() => dialog.close());
      row.append(link); list.append(row);
    }
    saved.forEach(entry => {
      const row=document.createElement('li'),link=document.createElement('a'),remove=document.createElement('button');
      const chapter=pages.find(([path]) => path===entry.path);
      link.href=new URL(entry.path+(entry.id?`#${entry.id}`:''),base).href;
      // Only a saved section needs its chapter named above it.
      if (entry.id) link.append(span('saved-context',chapter[1]));
      link.append(document.createTextNode(entry.label));
      remove.type='button'; remove.className='bookmark-remove'; remove.textContent='Remove';
      remove.setAttribute('aria-label',`Remove bookmark for ${entry.label}`);
      remove.addEventListener('click',() => { toggle(entry); (list.querySelector('.bookmark-remove') || close).focus(); });
      link.addEventListener('click',() => dialog.close());
      row.append(link,remove); list.append(row);
    });
  };
  const buildDialog = () => {
    dialog=document.createElement('dialog'); dialog.className='saved-sections'; dialog.id='saved-sections';
    dialog.setAttribute('aria-labelledby','saved-sections-title');
    const header=document.createElement('div'),title=document.createElement('h2'),body=document.createElement('div'),note=document.createElement('p');
    header.className='saved-header'; title.id='saved-sections-title'; title.textContent='Saved reading';
    close=document.createElement('button'); close.type='button'; close.className='saved-close'; close.textContent='Close';
    close.addEventListener('click',() => dialog.close());
    body.className='saved-body'; note.className='saved-note'; note.textContent='Kept in this browser only.';
    count=document.createElement('p'); count.className='saved-count'; count.setAttribute('role','status');
    list=document.createElement('ul'); list.className='saved-list';
    empty=document.createElement('p'); empty.className='saved-empty'; empty.textContent='Use the bookmark beside a chapter on Home, or “Save my place” while reading.';
    header.append(title,close); body.append(count,list,empty,note); dialog.append(header,body); document.body.append(dialog);
    dialog.addEventListener('close',() => returnFocus?.focus({preventScroll:true}));
    dialog.addEventListener('click',event => { if(event.target===dialog) { const box=dialog.getBoundingClientRect(); if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close(); } });
    document.querySelectorAll('.bookmark-open').forEach(button => button.setAttribute('aria-controls',dialog.id));
  };
  // The list hangs from the Saved button instead of covering the page.
  const placePanel = () => {
    if (!dialog?.open || !returnFocus) return;
    const button=returnFocus.getBoundingClientRect(),gap=12,top=Math.max(gap,button.bottom+6);
    dialog.style.top=`${top}px`;
    dialog.style.left=`${Math.max(gap,Math.min(button.left,document.documentElement.clientWidth-dialog.offsetWidth-gap))}px`;
    dialog.style.maxHeight=`${Math.max(220,innerHeight-top-gap)}px`;
  };
  addEventListener('resize',placePanel);
  const header=document.querySelector('.site-masthead,.landing-topline nav,.missing-header');
  if (header) {
    const open=document.createElement('button'); open.type='button'; open.className='bookmark-open';
    open.setAttribute('aria-label','Open saved reading'); open.setAttribute('aria-haspopup','dialog'); open.title='Saved reading';
    open.append(icon(),span('bookmark-label','Saved'),span('bookmark-count',''));
    // Saved reading closes the search line: magnifying glass, words, bookmark (Andrew, 14 Dec 2026).
    (document.querySelector('.h-search') || header).append(open);
    open.addEventListener('click',() => { if(!dialog) buildDialog(); returnFocus=open; saved=load(); render(); dialog.showModal(); placePanel(); });
  }
  document.querySelectorAll('[data-bookmark-path]').forEach(button => {
    const entry={path:button.dataset.bookmarkPath,id:'',label:button.dataset.bookmarkLabel};
    if(valid(entry)) makeBookmark(entry,button);
  });
  if (currentFile && currentFile!=='index.html') {
    // Chapters are saved from Contents on Home; a reader's place is kept with "Save my place".
    // Per-heading bookmark buttons were removed on 17 November 2026; sections saved before then still list and open.
  }
  // Phones: the related-scholarship plate follows the first section, so the reading starts on the first screen.
  const plate=document.querySelector('.chapter-heading > .chapter-source-plate');
  const firstSection=document.querySelector('.theory-reading-flow > .card');
  if(plate && firstSection) {
    const plateHome=plate.parentElement, phone=matchMedia('(max-width: 640px)');
    const place=() => { if(phone.matches) firstSection.after(plate); else plateHome.append(plate); };
    phone.addEventListener('change',place); place();
  }
  // Phones: long pages end each section with a way to the Contents bar (shown at ≤900px only, by CSS).
  const pageContents=document.querySelector('.contents-disclosure');
  const sections=document.querySelectorAll('.theory-reading-flow > .card, .source-group');
  if(pageContents && sections.length > 2) {
    pageContents.id ||= 'page-contents';
    sections.forEach(section => {
      const back=document.createElement('p'); back.className='section-return';
      const link=document.createElement('a'); link.href=`#${pageContents.id}`; link.textContent='Contents ↑';
      link.addEventListener('click',event => {
        event.preventDefault(); const bar=document.querySelector('.chapter-menu'); bar.open=true; bar.querySelector('summary').focus({preventScroll:true});
      });
      back.append(link); section.append(back);
    });
  }
  // Each chapter section closes with a route to its group on Sources (Andrew, 19 Nov 2026).
  const sourceGroup={'theory.html':'conceptual','adam.html':'new-england','juan-patricio.html':'yucatan'}[currentFile];
  if(sourceGroup) document.querySelectorAll('.theory-reading-flow > .card').forEach(section => {
    const line=document.createElement('p'); line.className='section-sources';
    const link=document.createElement('a'); link.href=`bibliography.html#${sourceGroup}`; link.textContent='Sources for this section →';
    line.append(link);
    const back=section.querySelector(':scope > .section-return'); if(back) back.before(line); else section.append(line);
  });
  // Phones: the band's right-hand label names the section being read; tapping it opens Contents.
  const bandLabel=document.querySelector('.chapter-menu .chapter-current');
  const railLinks=pageContents ? [...pageContents.querySelectorAll('.nav-group li a[href^="#"]')] : [];
  if(bandLabel && railLinks.length) {
    const chapter=bandLabel.textContent, compactBand=matchMedia('(max-width: 900px)');
    let ticking=false, shown='';
    const update=() => {
      ticking=false;
      let current=null;
      if(compactBand.matches) railLinks.forEach(link => { const target=document.getElementById(link.hash.slice(1)); if(target && target.getBoundingClientRect().top <= 150) current=link; });
      const label=current ? `${chapter} · ${current.textContent.trim()}` : chapter;
      if(label!==shown) { bandLabel.textContent=shown=label; bandLabel.classList.toggle('is-section',!!current); }
    };
    addEventListener('scroll',() => { if(!ticking) { ticking=true; requestAnimationFrame(update); } },{passive:true});
    compactBand.addEventListener('change',update); update();
    // The bar opens in place, with this page's sections first, so the reader keeps their spot.
    const menu=document.querySelector('.chapter-menu'), panel=document.createElement('div'), here=document.createElement('nav');
    panel.className='band-menu'; here.className='band-here'; here.setAttribute('aria-label','On this page');
    railLinks.forEach(link => { const item=document.createElement('a'); item.href=link.hash; item.textContent=link.textContent.trim(); item.addEventListener('click',() => { menu.open=false; }); here.append(item); });
    const terms=document.querySelector('.rail-terms-link');
    if(terms) { const item=document.createElement('a'); item.href=terms.hash; item.textContent='Key terms'; item.addEventListener('click',() => { menu.open=false; }); here.append(item); }
    // Search and Cite sit at the top of a long page; the bar keeps them within reach.
    [['.h-search input','Search the project'],['.cite-open','Cite this page']].forEach(([selector,words]) => {
      const source=document.querySelector(selector); if(!source) return;
      const item=document.createElement('button'); item.type='button'; item.textContent=words; item.addEventListener('click',() => { menu.open=false; if(source.matches('input')) { source.dataset.backTo=String(Math.round(scrollY)); scrollTo({top:0,behavior:'instant'}); source.focus(); } else source.click(); }); here.append(item);
    });
    if(document.querySelector('.reading-tools')) { const save=document.createElement('button'); save.type='button'; save.className='save-place'; save.textContent='Save my place'; here.append(save); }
    document.documentElement.classList.add('one-menu'); // Phones: Contents lists this page's sections, so the second menu is not shown.
    menu.querySelector('.global-nav').before(panel); panel.append(here,menu.querySelector('.global-nav'));
    menu.addEventListener('toggle',() => { if(menu.open && compactBand.matches) here.querySelectorAll('a').forEach((item,i) => item.toggleAttribute('aria-current',railLinks[i]?.getAttribute('aria-current')==='location')); });
    document.addEventListener('pointerdown',event => { if(compactBand.matches && menu.open && !menu.contains(event.target)) menu.open=false; });
  }
  refresh();
  addEventListener('storage',event => { if(event.key===key) { saved=load(); refresh(); } });
  // The color band and mobile disclosure can change the actual sticky height.
  const masthead=document.querySelector('.site-masthead');
  if(masthead) {
    const measure=() => document.documentElement.style.setProperty('--masthead',`${Math.ceil(masthead.getBoundingClientRect().height)}px`);
    if('ResizeObserver' in window) new ResizeObserver(measure).observe(masthead);
    else addEventListener('resize',measure);
    measure();
  }
})();
