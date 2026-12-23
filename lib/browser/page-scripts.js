// Scripts that run inside a page, before any of its own.
'use strict';

// Runs in the page before any of its scripts (strata check only): counts wasm
// instantiations, WebGL 2 contexts, animation frames and WebGL 2 draw calls.
function strataProbe() {
  const st = window.__arcadeWatchStrata = { wasm: 0, webgl2: 0, webgl2Failed: 0, raf: 0, draws: 0 };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) {
    const c = getContext.call(this, type, opts);
    if (type === 'webgl2') { if (c) st.webgl2++; else st.webgl2Failed++; }
    return c;
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { st.raf++; return cb(t); });
  const gl = window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype;
  for (const m of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    const f = gl && gl[m];
    if (f) gl[m] = function () { st.draws++; return f.apply(this, arguments); };
  }
  for (const m of ['instantiate', 'instantiateStreaming']) {
    const f = WebAssembly[m];
    if (f) WebAssembly[m] = function () { const p = f.apply(this, arguments); p.then(() => { st.wasm++; }, () => {}); return p; };
  }
}

// Runs in the page before any of its scripts: until the first press, looks for
// arcade's own link (data-arcade-back, gone at that press) over a control or
// over large words, such as the game's name, and for a page wider than a phone.
// An untouched game's own layout is not judged. Reported, never a failure.
function layoutProbe() {
  if (window.top !== window) return;
  const found = window.__arcadeWatchLayout = { covered: '', wide: 0, link: false };
  const LARGE = 22; // px: a title, not a line of help
  const meets = (a, b) => a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const seen = (el) => (el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true);
  const look = () => {
    if (!document.body) return;
    const wide = document.documentElement.scrollWidth - window.innerWidth;
    found.wide = wide > 1 ? wide : 0;
    const link = [...document.querySelectorAll('[data-arcade-back]')].find((a) => getComputedStyle(a).position === 'fixed' && seen(a));
    found.covered = '';
    if (document.querySelector('[data-arcade-back]')) found.link = !link || getComputedStyle(link).visibility === 'visible';
    if (!link) return;
    const box = link.getBoundingClientRect();
    for (const el of document.querySelectorAll('a,button,input,select,textarea,[role=button]')) {
      if (el !== link && meets(el.getBoundingClientRect(), box) && seen(el)) { found.covered = `the control "${(el.innerText || el.id || el.tagName).trim().slice(0, 40)}"`; return; }
    }
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = words.nextNode(); n; n = words.nextNode()) {
      const el = n.parentElement;
      if (!n.data.trim() || link.contains(el) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || parseFloat(getComputedStyle(el).fontSize) < LARGE) continue;
      range.selectNodeContents(n);
      if ([...range.getClientRects()].some((r) => meets(r, box)) && seen(el)) { found.covered = `"${n.data.trim().slice(0, 40)}"`; return; }
    }
  };
  const timer = setInterval(() => { try { look(); } catch (e) { /* the next look may do */ } }, 250);
  for (const name of ['pointerdown', 'touchstart', 'keydown']) window.addEventListener(name, () => clearInterval(timer), { capture: true, once: true, passive: true });
}

module.exports = { strataProbe, layoutProbe };
