import { onTick } from './tick.js';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => window.matchMedia('(hover:hover) and (pointer:fine)').matches;

/** Phần tử đang bị ẩn bởi breakpoint (display:none ở tổ tiên) */
export const isHidden = (el) => el.offsetParent === null && getComputedStyle(el).position !== 'fixed';

/**
 * Chờ preloader / page-transition nhả màn (html không còn class vn-hold*), tối đa 9s — như hook H() gốc.
 * @returns {Promise<void>}
 */
export function whenReleased() {
  const html = document.documentElement;
  const free = () => !/(^|\s)vn-hold/.test(html.className);
  if (free()) return Promise.resolve();
  return new Promise((resolve) => {
    const mo = new MutationObserver(() => {
      if (free()) done();
    });
    const timer = setTimeout(done, 9000);
    function done() {
      mo.disconnect();
      clearTimeout(timer);
      resolve();
    }
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  });
}

/**
 * "Đã vào khung nhìn" một lần, theo đúng hook ue() gốc:
 * threshold = min(t, max(.005, 80/height)), rootMargin đáy -6%; nếu nằm trong .vn-rev.is-act thì đợi --rv > .1.
 * Focus bàn phím vào bên trong cũng tính là đã vào.
 * @param {Element} el
 * @param {(el:Element)=>void} cb
 * @param {number} [threshold=.16]
 */
export function onceInView(el, cb, threshold = 0.16) {
  let fired = false;
  const fire = () => {
    if (fired) return;
    fired = true;
    cb(el);
  };
  if (prefersReducedMotion()) {
    whenReleased().then(fire);
    return;
  }
  el.addEventListener('focusin', (e) => {
    try {
      if (e.target.matches(':focus-visible')) el.setAttribute('data-kb', '');
    } catch {
      /* selector không hỗ trợ: bỏ qua */
    }
    fire();
  });
  el.addEventListener('focusout', (e) => {
    if (!el.contains(e.relatedTarget)) el.removeAttribute('data-kb');
  });
  whenReleased().then(() => {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        io.disconnect();
        const stop = onTick(() => {
          const rev = el.closest('.vn-rev.is-act');
          const rv = rev ? parseFloat(rev.style.getPropertyValue('--rv') || '0') : 1;
          if (rv > 0.1) {
            stop();
            fire();
          }
        });
      },
      { threshold: Math.min(threshold, Math.max(0.005, 80 / Math.max(1, el.offsetHeight))), rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
  });
}

/** Ép ảnh trong section tải sớm khi còn cách 150% viewport (như et() gốc). */
export function eagerImagesNear(el) {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      el.querySelectorAll('img').forEach((img) => {
        img.loading = 'eager';
        img.decode().catch(() => {});
      });
    },
    { rootMargin: '150% 0px 150% 0px' },
  );
  io.observe(el);
}
