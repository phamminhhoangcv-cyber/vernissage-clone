// Hero (.vnh) — chép component VnHero gốc:
//  - slider 5 tác phẩm đầu trong CMS, tự chuyển mỗi 7s (dừng khi hover nhãn / tab ẩn / đã cuộn xuống)
//  - chuyển ảnh = 5 nét cọ SVG (mask + feTurbulence/feDisplacementMap) quét lần lượt, 1850ms
//  - --sy: tiến độ "treo tranh" khi cuộn qua .vnh-pin (khung thu nhỏ lại như treo lên tường)
//  - --px/--py + con trỏ tròn "View" bám chuột (pointer:fine)
import { onTick } from '../core/tick.js';
import { clamp01, finePointer, prefersReducedMotion, whenReleased } from '../core/util.js';
import { magnetic, revealInlineChildren } from '../core/section.js';
import { readRows, toArtwork, srcSet, statusKind, imgAt } from '../core/cms.js';

const MAX_WORKS = 5;
/** Ảnh banner thay cho ảnh CMS (mỗi ảnh có sẵn bản -w512/-w1024/-w2048 cùng thư mục) */
const BANNER_IMAGES = ['assets/img/banner/banner-1.jpg', 'assets/img/banner/banner-2.jpg'];
const AUTO_SECONDS = 7;
const PAINT_MS = 1850; // En gốc
const STROKES = 5; // wn gốc
const SVG_NS = 'http://www.w3.org/2000/svg';
const ENQUIRE_ARROW =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"></path></svg>';

/** Đường cong nét cọ thứ i (chép Tn gốc): nét chẵn quét trái→phải, nét lẻ ngược lại */
function strokePath(i, w, h) {
  const y = (h * (i + 0.5)) / STROKES;
  const even = i % 2 === 0;
  const x0 = even ? -0.12 * w : 1.12 * w;
  const x1 = even ? 1.12 * w : -0.12 * w;
  const s = (i % 2 ? -1 : 1) * h * 0.05;
  const f = (v) => v.toFixed(0);
  return `M${f(x0)} ${f(y + s)} C ${f(w * (even ? 0.3 : 0.7))} ${f(y - s * 1.6)}, ${f(w * (even ? 0.62 : 0.38))} ${f(y + s * 1.4)}, ${f(x1)} ${f(y - s)}`;
}

function paintSvg(work, w, h, seq) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'vnh-svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  const strokeW = ((h / STROKES) * 1.75).toFixed(0);
  const paths = Array.from(
    { length: STROKES },
    (_, i) =>
      `<path class="vnh-st" d="${strokePath(i, w, h)}" pathLength="1" fill="none" stroke="#fff" stroke-width="${strokeW}" stroke-linecap="round" style="animation-delay:${i * 150}ms"></path>`,
  ).join('');
  svg.innerHTML =
    `<defs><filter id="vnh-rough-${seq}" x="-10%" y="-10%" width="120%" height="120%">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves="3" seed="${seq % 9}" result="n"></feTurbulence>` +
    `<feDisplacementMap in="SourceGraphic" in2="n" scale="${Math.round(h * 0.09)}" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>` +
    `</filter><mask id="vnh-m-${seq}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><g filter="url(#vnh-rough-${seq})">${paths}</g></mask></defs>` +
    `<image class="vnh-inc" href="${work.img}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" mask="url(#vnh-m-${seq})"></image>`;
  return svg;
}

function labelBody(work) {
  const kind = statusKind(work.status);
  const body = document.createElement('div');
  body.className = 'vnh-lb-body';
  const price =
    kind === 'sold'
      ? '<i class="vn-dot" aria-hidden="true"></i>Sold'
      : kind === 'res'
        ? '<i class="vnh-res" aria-hidden="true"></i>Reserved'
        : esc(work.price);
  body.innerHTML =
    `<p class="vnh-lb-a">${esc(work.artist)}</p>` +
    `<p class="vnh-lb-t"><em>${esc(work.title)}</em>${work.year ? `<span>, ${esc(work.year)}</span>` : ''}</p>` +
    `<p class="vnh-lb-m">${esc([work.medium, work.size].filter(Boolean).join(' · '))}</p>` +
    `<div class="vnh-lb-row"><span class="vnh-lb-p is-${kind}">${price}</span>` +
    `<a class="vnh-lb-e" href="/contact?artwork=${encodeURIComponent(work.slug)}">Enquire${ENQUIRE_ARROW}</a></div>`;
  return body;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function withImage(work, img) {
  return { ...work, img, imgW: (w) => imgAt(img, w) };
}

export function initHero(root) {
  // Banner của Bố (2026-12-07): chỉ chạy các ảnh trong BANNER_IMAGES; nhãn (tên/tác giả/giá) tạm mượn từ CMS
  const cmsWorks = readRows('artworks').map(toArtwork).filter((w) => w.img);
  const works = BANNER_IMAGES.length
    ? BANNER_IMAGES.map((img, i) => withImage(cmsWorks[i % cmsWorks.length], img))
    : cmsWorks.slice(0, MAX_WORKS);
  const total = works.length;
  const reduced = prefersReducedMotion();
  const pin = root.querySelector('.vnh-pin');
  const stage = root.querySelector('.vnh-stage');
  const art = root.querySelector('.vnh-art');
  const label = root.querySelector('.vnh-label');
  const hit = root.querySelector('.vnh-hit');
  const cursor = root.querySelector('.vnh-cur');
  const fontStyleT = root.querySelector('.vnh-lb-t')?.getAttribute('style') || '';
  const fontStyleP = root.querySelector('.vnh-lb-p')?.getAttribute('style') || '';
  if (reduced) root.classList.add('is-rm');

  let current = 0; // T
  let busy = false; // F
  let hoverLabel = false; // I
  let sy = 0; // L
  let seq = 0; // k

  // ----- đổi slide -----
  function render(index) {
    const w = works[index];
    // nhãn tranh / vùng bấm đã bỏ theo yêu cầu Bố (2026-12-07) -> không còn gì để cập nhật
    if (!label) return;
    root.querySelector('.vnh-idx').textContent = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    const room = root.querySelector('.vnh-lb-top > span:first-child');
    if (room) room.textContent = w.room ? `Now on · ${w.room}` : 'Now on';
    const oldBody = root.querySelector('.vnh-lb-body');
    const body = labelBody(w);
    body.querySelector('.vnh-lb-t').setAttribute('style', fontStyleT);
    body.querySelector('.vnh-lb-p').setAttribute('style', fontStyleP);
    oldBody.replaceWith(body);
    if (hit) {
      hit.href = `/artworks/${w.slug}`;
      hit.setAttribute('aria-label', `View: ${w.title} by ${w.artist}`);
    }
  }
  function restartProgress() {
    const prog = root.querySelector('.vnh-prog');
    if (!prog) return;
    const i = document.createElement('i');
    i.style.animationDuration = `${AUTO_SECONDS}s`;
    prog.replaceChildren(i);
  }
  function setBase(index) {
    const w = works[index];
    const img = document.createElement('img');
    img.className = 'vnh-base';
    img.src = w.imgW(2048);
    img.srcset = srcSet(w.img);
    img.sizes = '100vw';
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.style.animationDuration = `${AUTO_SECONDS + 3}s`;
    art.querySelector('.vnh-base')?.replaceWith(img);
  }

  function go(target) {
    if (busy || total < 1) return;
    const next = ((target % total) + total) % total;
    if (next === current && !root.classList.contains('is-pre')) return;
    busy = true;
    seq += 1;
    render(next);
    restartProgress();
    art.querySelector('.vnh-svg, .vnh-fade')?.remove();
    let layer;
    if (reduced) {
      layer = document.createElement('img');
      layer.className = 'vnh-fade';
      layer.src = works[next].imgW(2048);
      layer.alt = '';
    } else {
      layer = paintSvg(works[next], stage.offsetWidth || 1440, stage.offsetHeight || 900, seq);
    }
    art.append(layer);
    setTimeout(
      () => {
        current = next;
        setBase(next);
        layer.remove();
        root.classList.remove('is-pre');
        busy = false;
      },
      reduced ? 700 : PAINT_MS,
    );
  }

  root.querySelectorAll('.vnh-arw').forEach((btn, i) => btn.addEventListener('click', () => go(current + (i === 0 ? -1 : 1))));
  label?.addEventListener('pointerenter', () => (hoverLabel = true));
  label?.addEventListener('pointerleave', () => (hoverLabel = false));
  label?.addEventListener('focusin', () => (hoverLabel = true));
  label?.addEventListener('focusout', (e) => {
    if (!label.contains(e.relatedTarget)) hoverLabel = false;
  });

  // Ảnh/nhãn SSR là của CMS -> đổi ngay sang slide đầu của danh sách banner (trước khi preloader mở màn)
  if (BANNER_IMAGES.length) {
    setBase(0);
    render(0);
  }

  // ----- vào cảnh -----
  whenReleased().then(() =>
    setTimeout(() => {
      root.classList.add('is-in');
      revealInlineChildren(root);
      root.querySelectorAll('.vn-hd, .vn-eb').forEach((h) => h.classList.add('is-on'));
      if (!reduced) go(0);
      else root.classList.remove('is-pre');
      if (total > 1) {
        setInterval(() => {
          if (!hoverLabel && !document.hidden && !busy && sy < 0.02) go(current + 1);
        }, AUTO_SECONDS * 1000);
      }
    }, 150),
  );

  // ----- --sy: treo tranh khi cuộn -----
  let target = 0;
  let last = -1;
  onTick(
    () => {
      if (target === last) return;
      last = target;
      sy = target;
      root.style.setProperty('--sy', target.toFixed(4));
    },
    () => {
      const r = pin.getBoundingClientRect();
      target = reduced ? 0 : clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
    },
  );

  // ----- con trỏ tròn (nếu còn .vnh-cur) + parallax ảnh -----
  if (finePointer()) {
    if (cursor) root.classList.add('has-cur');
    let mx = 0;
    let my = 0;
    let cx = 0;
    let cy = 0;
    let on = false;
    let tx = 0;
    let ty = 0;
    let px = 0;
    let py = 0;
    root.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      const r = root.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / Math.max(1, Math.min(r.height, window.innerHeight)) - 0.5;
      if (!cursor) return;
      const t = e.target;
      const mode = t.closest('a:not(.vnh-hit),button,[role=button]') ? 'btn' : t.closest('.vnh-label') ? 'lbl' : 'view';
      if (cursor.dataset.m !== mode) cursor.dataset.m = mode;
      if (!on) {
        on = true;
        cx = mx;
        cy = my;
        cursor.classList.add('is-on');
      }
    });
    root.addEventListener('pointerleave', () => {
      on = false;
      tx = 0;
      ty = 0;
      cursor?.classList.remove('is-on');
    });
    onTick(() => {
      cx += (mx - cx) * 0.2;
      cy += (my - cy) * 0.2;
      px += (tx - px) * 0.06;
      py += (ty - py) * 0.06;
      if (cursor) cursor.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      root.style.setProperty('--px', px.toFixed(4));
      root.style.setProperty('--py', py.toFixed(4));
    });
  }
  magnetic(root);
}
