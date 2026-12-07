// .vn-rev — "rèm" lộ dần section bên dưới (footer...) khi cuộn tới, chép component Fe gốc trong toplevel:
//  --h   : chiều cao nội dung (.vn-rev-in)
//  --rv  : 0→1 tiến độ lộ ra, nội suy .18/frame; tính theo khoảng đệm .vn-rev-sp
import { onTick } from './tick.js';
import { clamp01, prefersReducedMotion } from './util.js';

const SMOOTH = 0.18;

function setupCurtain(wrap) {
  const inner = wrap.querySelector(':scope > .vn-rev-in');
  const spacer = wrap.querySelector(':scope > .vn-rev-sp');
  if (!inner || !spacer || prefersReducedMotion()) return;
  const measure = () => wrap.style.setProperty('--h', `${inner.offsetHeight}px`);
  measure();
  new ResizeObserver(measure).observe(inner);
  if (inner.offsetHeight <= 0) return;
  wrap.classList.add('is-act');

  let near = true;
  new IntersectionObserver((e) => (near = e[0].isIntersecting), { rootMargin: '30% 0px 30% 0px' }).observe(wrap);
  let rv = -1;
  let last = -1;
  let sp = 0;
  let vh = 1;
  let top = 0;
  let live = false;
  onTick(
    () => {
      if (!live || !sp) return;
      const t = clamp01((vh - sp - top) / sp);
      if (rv < 0) rv = t;
      else {
        rv += (t - rv) * SMOOTH;
        if (Math.abs(t - rv) < 5e-4) rv = t;
      }
      if (Math.abs(rv - last) < 4e-4) return;
      last = rv;
      wrap.style.setProperty('--rv', rv.toFixed(4));
    },
    () => {
      if (!near) {
        live = false;
        return;
      }
      sp = spacer.offsetHeight;
      vh = window.innerHeight;
      top = wrap.getBoundingClientRect().top;
      live = true;
    },
  );
}

export function initCurtain() {
  document.querySelectorAll('.vn-rev').forEach(setupCurtain);
}
