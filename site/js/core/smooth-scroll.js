// Cuộn mượt Lenis — cấu hình như bản gốc: lerp .1, wheelMultiplier 1, chỉ bật với chuột (pointer:fine)
// và khi không bật reduced-motion. Lenis chạy trong pha "pre" của vòng frame chung.
import Lenis from '../vendor/lenis.mjs';
import { onTick } from './tick.js';
import { finePointer, prefersReducedMotion } from './util.js';

const ANCHOR_OFFSET = 72;

/** @returns {Lenis|null} */
export function initSmoothScroll() {
  if (prefersReducedMotion() || !finePointer()) return null;
  const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
  window.__ltLenis = lenis;
  onTick(() => {}, undefined, (t) => lenis.raf(t));
  document.documentElement.classList.add('lenis');

  // Link neo "#id" trong cùng trang -> cuộn mượt, chừa 72px cho header
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.("a[href*='#']");
    if (!a) return;
    const href = a.getAttribute('href') || '';
    const hashAt = href.indexOf('#');
    const path = href.slice(0, hashAt);
    if (path && path !== location.pathname) return;
    const target = href.slice(hashAt + 1) && document.getElementById(href.slice(hashAt + 1));
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: -ANCHOR_OFFSET });
    history.pushState(null, '', `#${target.id}`);
  });
  return lenis;
}

/** Cuộn tức thì tới y (dùng khi focus bàn phím nhảy vào section ghim) */
export function jumpTo(y) {
  const l = window.__ltLenis;
  if (l) l.scrollTo(Math.round(y), { immediate: true, force: true });
  else window.scrollTo(0, Math.round(y));
}
