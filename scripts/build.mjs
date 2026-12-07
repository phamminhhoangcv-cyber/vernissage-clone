// Build site/index.html từ HTML SSR của Framer:
//  - bỏ runtime Framer/React, analytics, thanh demo, badge
//  - gộp <style> trùng lặp
//  - tải ảnh + font về site/assets và đổi URL sang local
//  - gắn CSS/JS tự viết (site/css/clone.css, site/js/main.js)
// Dùng: node scripts/build.mjs            (dùng cache ảnh đã tải, chỉ tải cái còn thiếu)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'research/source/index.orig.html');
const OUT_DIR = join(ROOT, 'site');
const ASSET_DIR = join(OUT_DIR, 'assets');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const GOOGLE_FONTS_CSS =
  'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900&family=Commissioner:wght@300..800&family=Red+Hat+Mono:wght@400..600&display=swap';

mkdirSync(join(ASSET_DIR, 'img'), { recursive: true });
mkdirSync(join(ASSET_DIR, 'fonts'), { recursive: true });

let html = readFileSync(SRC, 'utf8');

// ---------- 1. Bỏ script (giữ script inline của preloader vnld) ----------
const KEEP_SCRIPT = /^<script>\(function\(\)\{try\{var h=document\.documentElement;[^<]*vnld-go/;
html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (m) => (KEEP_SCRIPT.test(m) ? m : ''));
// Thẻ <link> Google Fonts mà từng component chèn vào body -> trỏ về file font local
html = html.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]*">/g, '');
html = html.replace(/<link[^>]+rel="modulepreload"[^>]*>/g, '');
html = html.replace(/<link[^>]+href="https:\/\/framer\.com\/edit[^>]*>/g, '');
html = html.replace(/<meta name="framer-[^>]*>/g, '');
html = html.replace(/<meta name="generator"[^>]*>/g, '');

// badge "Made in Framer" + host con trỏ Framer
html = removeElementById(html, '__framer-badge-container');

// Trang chỉ có 1 trang: bỏ khối chuyển trang (vnpt) — đã không còn router để dùng
html = removeElementByClassPrefix(html, 'vnpt');

// Phạm vi đã chốt (2026-12-07): chỉ Home bản PC. Bỏ các ssr-variant bị ẩn ở desktop (>=1200px)
// rồi gỡ class ẩn theo breakpoint ở bản desktop để nó luôn hiện.
const DESKTOP_HIDDEN = ['hidden-72rtr7', 'hidden-1wgd3bt'];
for (;;) {
  const m = new RegExp(`class="ssr-variant[^"]*(?:${DESKTOP_HIDDEN.join('|')})[^"]*"`).exec(html);
  if (!m) break;
  const start = html.lastIndexOf('<', m.index);
  html = html.slice(0, start) + html.slice(findElementEnd(html, start));
}
html = html.replace(/class="ssr-variant((?: hidden-[a-z0-9]+)+)"/g, 'class="ssr-variant"');

// ---------- 2. Gộp <style> trùng ----------
const seenStyles = new Set();
html = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (m, attrs, body) => {
  const key = createHash('sha1').update(body).digest('hex');
  if (seenStyles.has(key) || body.trim() === '" + CSS + "') return '';
  seenStyles.add(key);
  return m;
});

// ---------- 3. Tải ảnh/font Framer về máy ----------
const urlRe = /https:\/\/framerusercontent\.com\/(?:images|assets)\/[A-Za-z0-9._-]+(?:\?[^"'\s)&]*(?:&amp;[^"'\s)&]*)*)?/g;
const urls = [...new Set(html.match(urlRe) || [])];
// Ảnh CMS (data-img) được JS đổi động -> tải sẵn đủ 3 cỡ scale-down mà srcset của component dùng
const cmsImgs = [...html.matchAll(/data-img2?="(https:\/\/framerusercontent\.com\/images\/[^"?]+)[^"]*"/g)].map((m) => m[1]);
const extraUrls = cmsImgs.flatMap((u) => [512, 1024, 2048].map((w) => `${u}?scale-down-to=${w}`));
for (const raw of extraUrls) {
  const u = new URL(raw);
  const base = u.pathname.split('/').pop();
  const ext = base.match(/\.[a-z0-9]+$/i)[0];
  const dest = join(ASSET_DIR, 'img', `${base.slice(0, -ext.length)}-w${u.searchParams.get('scale-down-to')}${ext}`);
  if (!existsSync(dest)) await download(raw, dest);
}
console.log(`assets: ${urls.length}`);
const urlMap = new Map();
for (const raw of urls) {
  const real = raw.replace(/&amp;/g, '&');
  const u = new URL(real);
  const base = u.pathname.split('/').pop();
  const ext = (base.match(/\.[a-z0-9]+$/i) || ['.bin'])[0];
  const stem = base.slice(0, -ext.length);
  const scale = u.searchParams.get('scale-down-to');
  const name = `${stem}${scale ? `-w${scale}` : ''}${ext}`;
  const sub = /\.(woff2?|ttf|otf)$/i.test(ext) ? 'fonts' : 'img';
  const dest = join(ASSET_DIR, sub, name);
  if (!existsSync(dest)) await download(real, dest);
  urlMap.set(raw, `assets/${sub}/${name}`);
}
// thay dài trước để không đụng prefix
for (const raw of [...urlMap.keys()].sort((a, b) => b.length - a.length)) {
  html = html.split(raw).join(urlMap.get(raw));
}

// ---------- 4. Google Fonts -> local ----------
const fontsCssPath = join(ASSET_DIR, 'fonts', 'vn-fonts.css');
if (!existsSync(fontsCssPath)) {
  let css = await (await fetch(GOOGLE_FONTS_CSS, { headers: { 'User-Agent': UA } })).text();
  const fontUrls = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) || [])];
  for (const fu of fontUrls) {
    const name = fu.split('/').slice(-2).join('-');
    const dest = join(ASSET_DIR, 'fonts', name);
    if (!existsSync(dest)) await download(fu, dest);
    css = css.split(fu).join(name);
  }
  writeFileSync(fontsCssPath, css);
  console.log(`google fonts: ${fontUrls.length} files`);
}
// @font-face của Framer (Playfair, Work Sans...) cũng trỏ gstatic -> tải về
const gstatic = [...new Set(html.match(/https:\/\/fonts\.gstatic\.com\/[^)"'\s]+/g) || [])];
for (const fu of gstatic) {
  const name = fu.split('/').slice(-3).join('-');
  const dest = join(ASSET_DIR, 'fonts', name);
  if (!existsSync(dest)) await download(fu, dest);
  html = html.split(fu).join(`assets/fonts/${name}`);
}

// ---------- 5. Gắn CSS/JS clone ----------
const headInject = [
  '<link rel="stylesheet" href="assets/fonts/vn-fonts.css">',
  '<link rel="stylesheet" href="js/vendor/lenis.css">',
  '<link rel="stylesheet" href="css/clone.css">',
].join('\n');
html = html.replace('</head>', `${headInject}\n</head>`);
html = html.replace('</body>', '<script type="module" src="js/main.js"></script>\n</body>');

// Link nội bộ trỏ sang trang con không tồn tại trong bản clone -> giữ href gốc nhưng thêm data để JS chặn điều hướng
writeFileSync(join(OUT_DIR, 'index.html'), html);
console.log(`site/index.html: ${(html.length / 1024).toFixed(0)} KB`);

// ================= helpers =================
async function download(url, dest) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

function findElementEnd(src, start) {
  const tagName = /^<([a-zA-Z0-9]+)/.exec(src.slice(start))[1];
  const re = new RegExp(`<(/?)${tagName}(?=[\\s>/])[^>]*?(/?)>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  let m;
  while ((m = re.exec(src))) {
    if (m[1]) depth -= 1;
    else if (!m[2]) depth += 1;
    if (depth === 0) return re.lastIndex;
  }
  throw new Error(`Unbalanced <${tagName}> at ${start}`);
}

function removeElementById(src, id) {
  const at = src.indexOf(`id="${id}"`);
  if (at < 0) return src;
  const start = src.lastIndexOf('<', at);
  return src.slice(0, start) + src.slice(findElementEnd(src, start));
}

function removeElementByClassPrefix(src, cls) {
  let out = src;
  for (;;) {
    const at = out.search(new RegExp(`class="${cls}(?:\\s[^"]*)?"`));
    if (at < 0) return out;
    const start = out.lastIndexOf('<', at);
    out = out.slice(0, start) + out.slice(findElementEnd(out, start));
  }
}
