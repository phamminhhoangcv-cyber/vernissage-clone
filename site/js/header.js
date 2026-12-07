// Header cố định (.vnhd): chép logic component VnHeader gốc.
//  is-scr   : đã cuộn > 40px
//  is-hide  : đang cuộn xuống (sau 120px) HOẶC đang ở trang chủ mà nav riêng của hero còn hiện
//  sáng/tối : đo độ chói nền tại điểm (giữa màn, y=86) -> > .45 thì dùng bản sáng (is-lt vn-lt)
//  chip giờ mở cửa, burger + sheet trên mobile
import { prefersReducedMotion } from './core/util.js';

const OPEN_HOURS = '2-6 11:00-18:00'; // Thứ 3–Thứ 7 (1=Thứ 2)
const TIME_ZONE = 'Europe/London';
const MONO = "var(--vn-font-m, 'Red Hat Mono'), ui-monospace, SFMono-Regular, Menlo, monospace";
const HIDE_ON_HOME_TOP = true;

/** @returns {{open:boolean,label:string}|null} */
export function openState(spec = OPEN_HOURS, tz = TIME_ZONE, now = new Date()) {
  const m = String(spec).match(/(\d)\s*-\s*(\d)\s+(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (t) => (parts.find((p) => p.type === t) || { value: '' }).value;
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1;
  const mins = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
  const open = day >= +m[1] && day <= +m[2] && mins >= +m[3] * 60 + +m[4] && mins < +m[5] * 60 + +m[6];
  return {
    open,
    label: open ? `Open · till ${m[5].padStart(2, '0')}:${m[6]}` : `Closed · opens ${m[3].padStart(2, '0')}:${m[4]}`,
  };
}

/** Độ chói tương đối của 1 màu css; null nếu trong suốt (alpha < .5) */
function luminance(color) {
  const t = String(color || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
  if (!t || (t[4] === undefined ? 1 : parseFloat(t[4])) < 0.5) return null;
  const ch = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(+t[1]) + 0.7152 * ch(+t[2]) + 0.0722 * ch(+t[3]);
}

/** Nền dưới header sáng hay tối (true = sáng) */
function backdropIsLight() {
  const stack = document.elementsFromPoint(Math.round(window.innerWidth / 2), 86);
  let lum = null;
  for (const el of stack) {
    if (el.closest('.vnhd')) continue;
    if (el.closest('.vn-dark') && !el.closest('.vn-lt')) {
      const l = luminance(getComputedStyle(el).backgroundColor);
      if (l !== null) {
        lum = l;
        break;
      }
      if (el.tagName === 'IMG' || el.closest('.vnh-art')) {
        lum = 0.05;
        break;
      }
      continue;
    }
    const l = luminance(getComputedStyle(el).backgroundColor);
    if (l !== null) {
      lum = l;
      break;
    }
  }
  return lum === null || lum > 0.45;
}

function heroNavVisible() {
  const nav = document.querySelector('.vnh-nav');
  if (!nav || nav.offsetParent === null) return false;
  const cs = getComputedStyle(nav);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity || '1') > 0.04 && nav.getBoundingClientRect().bottom > 0;
}

function makeOpenChip() {
  const st = openState();
  if (!st) return null;
  const chip = document.createElement('span');
  chip.className = `vnhd-open${st.open ? ' is-open' : ''}`;
  chip.style.fontFamily = MONO;
  chip.style.fontWeight = 'var(--vn-font-mw, 400)';
  chip.innerHTML = '<i aria-hidden="true"></i>';
  chip.append(st.label);
  return chip;
}

function setupSheet(header) {
  const burger = header.querySelector('.vnhd-burger');
  const sheet = header.querySelector('.vnhd-sheet');
  if (!burger || !sheet) return { isOpen: () => false };
  let open = false;
  const label = burger.querySelector('.vnhd-bl');
  const focusables = () => [burger, ...sheet.querySelectorAll('a[href],button,input,[tabindex]:not([tabindex="-1"])')];
  const set = (v) => {
    open = v;
    header.classList.toggle('is-sheet', v);
    header.classList.toggle('is-lt', v || header.classList.contains('is-lt'));
    burger.setAttribute('aria-expanded', String(v));
    burger.setAttribute('aria-label', v ? 'Close' : 'Menu');
    if (label) label.textContent = v ? 'Close' : 'Menu';
    sheet.setAttribute('aria-hidden', String(!v));
    sheet.querySelectorAll('a').forEach((a) => (a.tabIndex = v ? 0 : -1));
    document.documentElement.style.overflow = v ? 'hidden' : '';
    if (v) setTimeout(() => sheet.querySelector('a,button')?.focus(), 80);
    header.dispatchEvent(new Event('vn:sheet'));
  };
  burger.addEventListener('click', () => set(!open));
  sheet.querySelectorAll('.vnhd-slinks a, .vnhd-scta').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      set(false);
      burger.focus();
      return;
    }
    if (e.key !== 'Tab') return;
    const list = focusables();
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  return { isOpen: () => open };
}

function setupHeader(header) {
  // chip giờ mở cửa: desktop chèn trước CTA, mobile chèn đầu chân sheet
  const cta = header.querySelector('.vnhd-right > .vnhd-cta');
  if (cta) {
    const chip = makeOpenChip();
    if (chip) cta.before(chip);
  }
  const sfoot = header.querySelector('.vnhd-sfoot');
  if (sfoot) {
    const chip = makeOpenChip();
    if (chip) sfoot.prepend(chip);
  }
  const sheet = setupSheet(header);
  let kbd = false;
  header.addEventListener('focusin', () => {
    kbd = true;
    update();
  });
  header.addEventListener('focusout', (e) => {
    if (!header.contains(e.relatedTarget)) {
      kbd = false;
      update();
    }
  });

  let lastY = window.scrollY;
  let hiddenByDir = false;
  function update() {
    const y = window.scrollY;
    const dy = y - lastY;
    if (y < 120) hiddenByDir = false;
    else if (dy > 6) hiddenByDir = true;
    else if (dy < -6) hiddenByDir = false;
    lastY = y;
    const isHome = (location.pathname.replace(/\/+$/, '') || '/') === '/' || /index\.html$/.test(location.pathname);
    const heroNav = HIDE_ON_HOME_TOP && isHome && heroNavVisible();
    const sheetOpen = sheet.isOpen();
    let light = false;
    try {
      light = backdropIsLight();
    } catch {
      /* elementsFromPoint lỗi khi tài liệu chưa layout xong */
    }
    const cl = header.classList;
    cl.toggle('is-scr', y > 40 || (kbd && heroNav));
    cl.toggle('is-hide', (hiddenByDir || heroNav) && !sheetOpen && !kbd);
    cl.toggle('is-lt', light || sheetOpen);
    cl.toggle('vn-lt', light || sheetOpen);
    cl.toggle('vn-dark', !(light || sheetOpen));
    cl.toggle('is-kbd', kbd);
  }
  let raf = 0;
  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(update);
  };
  header.addEventListener('vn:sheet', schedule);
  update();
  [120, 400, 900, 1600, 2600, 4200].forEach((t) => setTimeout(update, t));
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  if (prefersReducedMotion()) header.classList.add('is-still');
}

export function initHeader() {
  document.querySelectorAll('header.vnhd').forEach(setupHeader);
  // Nav riêng của hero bị inert khi đã có header chung (giống bản gốc)
  const heroNav = document.querySelector('.vnh-nav');
  if (heroNav && document.querySelector('.vnhd')) {
    heroNav.setAttribute('inert', '');
    heroNav.setAttribute('aria-hidden', 'true');
  }
}
