import { onTick } from './tick.js';
import { clamp01, finePointer, prefersReducedMotion, onceInView, eagerImagesNear } from './util.js';

const SMOOTH = 0.18; // hằng bt/Xr trong bản gốc

/**
 * Ghi --sp (tiến độ section đi qua viewport) và --pp (tiến độ "ghim" khi section cao hơn viewport),
 * nội suy mượt 0.18/frame — chép công thức hook tt() gốc.
 * @param {HTMLElement} el
 * @param {(sp:number, pp:number)=>void} [onChange]
 */
export function scrollProgress(el, onChange) {
  if (prefersReducedMotion()) return;
  eagerImagesNear(el);
  let visible = true;
  let last = -9;
  let sp = -1;
  let pp = -1;
  let settled = false;
  let top = 0;
  let height = 0;
  let vh = 1;
  let active = false;
  new IntersectionObserver((e) => (visible = e[0].isIntersecting), { rootMargin: '25% 0px 25% 0px' }).observe(el);

  onTick(
    () => {
      if (!active) return;
      const tSp = clamp01((vh - top) / (vh + height));
      const tPp = height > vh * 1.05 ? clamp01(-top / (height - vh)) : tSp;
      if (sp < 0) {
        sp = tSp;
        pp = tPp;
      } else {
        sp += (tSp - sp) * SMOOTH;
        pp += (tPp - pp) * SMOOTH;
        if (Math.abs(tSp - sp) < 5e-4) sp = tSp;
        if (Math.abs(tPp - pp) < 5e-4) pp = tPp;
      }
      settled = sp === tSp && pp === tPp;
      if (Math.abs(sp + pp - last) < 3e-4) return;
      last = sp + pp;
      el.style.setProperty('--sp', sp.toFixed(4));
      el.style.setProperty('--pp', pp.toFixed(4));
      if (onChange) onChange(sp, pp);
    },
    () => {
      if (!visible && settled) {
        active = false;
        return;
      }
      const r = el.getBoundingClientRect();
      top = r.top;
      height = r.height;
      vh = window.innerHeight || 1;
      active = true;
    },
  );
}

/** Nút [data-mag] bị "hút" về con trỏ trong bán kính 150px, lệch tối đa 9px. */
export function magnetic(root) {
  if (!finePointer()) return;
  const targets = () => root.querySelectorAll('[data-mag]');
  root.addEventListener('pointermove', (e) => {
    for (const t of targets()) {
      const r = t.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      const k = d < 150 ? (1 - d / 150) * 9 : 0;
      t.style.setProperty('--mx', `${(dx / (d || 1)) * k}px`);
      t.style.setProperty('--my', `${(dy / (d || 1)) * k}px`);
    }
  });
  root.addEventListener('pointerleave', () => {
    for (const t of targets()) {
      t.style.setProperty('--mx', '0px');
      t.style.setProperty('--my', '0px');
    }
  });
}

/**
 * Lật các phần tử con đang ở trạng thái "chưa vào" (opacity 0 + translate) do SSR render bằng helper Fe()
 * sang trạng thái hiện. Delay đã nằm sẵn trong chuỗi transition inline nên chỉ cần đổi 2 giá trị.
 */
export function revealInlineChildren(root) {
  root.querySelectorAll('[style*="translate 1s cubic-bezier"]').forEach((el) => {
    el.style.opacity = '1';
    el.style.translate = '0px 0px';
  });
  revealMasks(root);
}

/** Cặp clip-path [ẩn, hiện] của helper ảnh .vn-um (bảng ni gốc) */
const MASKS = [
  ['inset(100% 0 0 0)', 'inset(0 0 0 0)'],
  ['inset(0 0 100% 0)', 'inset(0 0 0 0)'],
  ['inset(0 100% 0 0)', 'inset(0 0 0 0)'],
  ['inset(0 0 0 100%)', 'inset(0 0 0 0)'],
  ['polygon(0 100%,0 100%,0 100%,0 100%)', 'polygon(0 -160%,260% 100%,0 100%,0 100%)'],
  ['circle(0% at 50% 55%)', 'circle(85% at 50% 55%)'],
  ['inset(100% 0 0 0 round 999px 999px 0 0)', 'inset(0 0 0 0 round 999px 999px 0 0)'],
  ['inset(0 50% 0 50%)', 'inset(0 0 0 0)'],
];
const norm = (s) => String(s).replace(/\s+/g, '').replace(/px/g, '');
const shown = (clip) => {
  const pair = MASKS.find(([from]) => norm(from) === norm(clip));
  return pair ? pair[1] : 'inset(0 0 0 0)';
};

/** Ảnh .vn-um: mở clip-path theo đúng hình dạng (lên/xuống/chéo/iris/vòm...) + is-on */
export function revealMasks(root) {
  root.querySelectorAll('.vn-um:not(.is-on)').forEach((el) => {
    // đọc chuỗi gốc trong attribute (style.clipPath bị trình duyệt chuẩn hoá, không so khớp được)
    const raw = (el.getAttribute('style') || '').match(/(?:^|;)\s*clip-path:\s*([^;]+)/);
    const end = shown(raw ? raw[1] : '');
    el.style.clipPath = end;
    el.style.webkitClipPath = end;
    el.classList.add('is-on');
  });
}

/**
 * Bộ khung chung cho 1 section code-component:
 *  - is-on khi vào khung nhìn + lật phần tử con + bật heading (.vn-hd / .vn-eb)
 *  - --sp/--pp theo cuộn
 *  - nút nam châm
 * @param {HTMLElement} root
 * @param {{threshold?:number, onIn?:(root:HTMLElement)=>void, onProgress?:(sp:number,pp:number)=>void, progress?:boolean}} [opts]
 *   progress: bật --sp/--pp (bản gốc chỉ có ở Room, Collect, Journal, Visit, Invite, Footer)
 */
export function setupSection(root, opts = {}) {
  const { threshold = 0.16, onIn, onProgress, progress = false } = opts;
  onceInView(
    root,
    () => {
      root.classList.add('is-on');
      revealInlineChildren(root);
      if (onIn) onIn(root);
    },
    threshold,
  );
  // heading/eyebrow có hook in-view riêng
  root.querySelectorAll('.vn-hd, .vn-eb').forEach((h) => onceInView(h, () => h.classList.add('is-on')));
  if (progress) scrollProgress(root, onProgress);
  magnetic(root);
}
