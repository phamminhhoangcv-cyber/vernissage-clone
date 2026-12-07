// Preloader "Lights on" (.vnld) — chép component VnLoader gốc.
// Script inline trong <body> (giữ từ SSR) đã thêm html.vnld-go + vn-hold-ld nếu phiên này chưa xem lần nào.
// Chuỗi trạng thái: is-shell -> is-load (7 đèn bật lần lượt, đếm 000→100) -> is-ready -> is-exit (màn trượt lên) -> gỡ.

const DURATION_S = 2.6; // prop duration gốc; bị kẹp về [1, 1.2]s
const ONCE = true;

export function initLoader() {
  const html = document.documentElement;
  const el = document.querySelector('.vnld');
  if (!el) return;
  const counter = el.querySelector('.vnld-line b');
  const label = el.querySelector('.vnld-lbl');
  const timers = [];
  let raf = 0;
  let state = 'shell';

  const setState = (s) => {
    el.classList.remove(`is-${state}`);
    state = s;
    el.classList.add(`is-${s}`);
    if ((s === 'ready' || s === 'exit') && label) label.textContent = 'Open';
  };
  const remember = () => {
    if (!ONCE) return;
    try {
      sessionStorage.setItem('vn-loaded', '1');
    } catch {
      /* chế độ riêng tư chặn sessionStorage */
    }
  };
  const gone = () => {
    html.classList.remove('vnld-go', 'vn-hold-ld', 'vnld-rm');
    el.remove();
  };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  if (!html.classList.contains('vnld-go')) {
    gone();
    return;
  }
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.99) {
    gone();
    return;
  }
  el.style.animation = 'none';

  // Bấm vào màn chờ = bỏ qua
  el.addEventListener('click', () => {
    if (state !== 'load' && state !== 'ready') return;
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
    if (counter) counter.textContent = '100';
    remember();
    setState('exit');
    later(gone, 900);
  });

  // Trang tải chậm (đã quá 1.9s) -> vào thẳng pha thoát
  if (performance.now() > 1900) {
    remember();
    setState('exit');
    later(gone, 900);
    return;
  }
  if (html.classList.contains('vnld-rm')) {
    setState('ready');
    later(() => {
      remember();
      setState('exit');
    }, 380);
    later(gone, 800);
    return;
  }

  const total = Math.min(1.2, Math.max(1, DURATION_S)) * 1000;
  const loadPart = total * 0.74;
  const holdPart = total * 0.26;
  setState('load');
  const scale = Math.min(1, Math.max(400, 2100 - performance.now()) / (loadPart + holdPart));
  const tLoad = loadPart * scale;
  const tHold = holdPart * scale;
  const t0 = performance.now();
  const count = () => {
    const p = Math.min(1, (performance.now() - t0) / tLoad);
    if (counter) counter.textContent = String(Math.round(p * 100)).padStart(3, '0');
    if (p < 1) raf = requestAnimationFrame(count);
  };
  raf = requestAnimationFrame(count);
  later(() => setState('ready'), tLoad);
  later(() => {
    remember();
    setState('exit');
  }, tLoad + tHold);
  later(gone, tLoad + tHold + 900);
}
