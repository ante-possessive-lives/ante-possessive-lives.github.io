/* How a page eases in as it is scrolled. Once each, and only for what starts below the first screen:
   pictures soften in from a fifth to full; headings and paragraphs settle up by 10px in full ink, so words are never faint.
   Sources and the story maps' own text are left still. Nothing is hidden by CSS, so without this script the page is simply still. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const PICTURE = [[{ opacity: .2, offset: 0 }], { duration: 700, easing: 'ease-out' }]; // to whatever the stylesheet gives it
  const WORDS = [[{ transform: 'translateY(10px)' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2, .7, .2, 1)' }];
  const frame = el => (el.closest('.r-pic') || el).getBoundingClientRect(); // a cropped picture is as tall as its crop
  const held = new Map();
  const drop = el => { held.get(el)?.cancel(); held.delete(el); seen.unobserve(el); };
  const all = () => [...held.keys()].forEach(drop);
  const play = el => {
    const ease = held.get(el); held.delete(el);
    if (!ease) return;
    ease.onfinish = () => ease.cancel(); // leave no trace on the element
    ease.play();
  };
  const seen = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    if (frame(target).top < 0) { drop(target); return; } // met from below: it has been passed already
    seen.unobserve(target);
    if (target.tagName !== 'IMG' || target.complete) { play(target); return; }
    for (const done of ['load', 'error']) target.addEventListener(done, () => play(target), { once: true });
  }));
  const hold = (selector, [frames, timing]) => document.querySelectorAll(selector).forEach(el => {
    const box = frame(el);
    if (!box.width || box.top < innerHeight) return;
    const ease = el.animate(frames, { ...timing, fill: 'backwards' }); ease.pause();
    held.set(el, ease); seen.observe(el);
  });
  const start = () => {
    hold('main img:not(.d-stage img, .comparison-slider img, .contributor-signature-link img)', PICTURE);
    hold('main :is(.card > :is(h2, h3, p, blockquote), .adam-media-heading, .storymap-container > h2, .credits-section h2, .contributor-body, .r-entry > span:not(.r-pic)):not(.journey *)', WORDS);
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  addEventListener('beforeprint', all);
  still.addEventListener('change', all);
})();
