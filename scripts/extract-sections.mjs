// Tách các section code-component (bản desktop) + các khối <style> từ HTML SSR của Framer.
// Dùng: node scripts/extract-sections.mjs <input.html> <outDir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [, , inputPath, outDir] = process.argv;
if (!inputPath || !outDir) {
  console.error('Usage: node extract-sections.mjs <input.html> <outDir>');
  process.exit(1);
}
const html = readFileSync(inputPath, 'utf8');
mkdirSync(outDir, { recursive: true });

/** Trả về outerHTML của phần tử bắt đầu tại vị trí `start` (đếm thẻ cùng tên). */
function extractElement(src, start) {
  const tagName = /^<([a-zA-Z0-9]+)/.exec(src.slice(start))[1];
  const re = new RegExp(`<(/?)${tagName}(?=[\\s>/])[^>]*?(/?)>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  let m;
  while ((m = re.exec(src))) {
    if (m[1]) depth -= 1;
    else if (!m[2]) depth += 1;
    if (depth === 0) return src.slice(start, re.lastIndex);
  }
  throw new Error(`Unbalanced <${tagName}> at ${start}`);
}

// 1) Section: phần tử có class "vn ... vnX" không kèm is-ph / is-tab (bản desktop)
const sectionRe = /<([a-z]+)[^>]*class="vn (?:vn-(?:dark|lt) )?(?:vn-sec )?(vn[a-z]{1,3})(?: is-stack)?"[^>]*>/g;
const sections = [];
let m;
while ((m = sectionRe.exec(html))) {
  const outer = extractElement(html, m.index);
  sections.push({ key: m[2], pos: m.index, len: outer.length });
  writeFileSync(join(outDir, `${String(sections.length).padStart(2, '0')}-${m[2]}.html`), outer);
}
// header (class "vn vnhd vn-dark")
const hd = html.indexOf('class="vn vnhd vn-dark"');
if (hd > -1) {
  const s = html.lastIndexOf('<', hd);
  writeFileSync(join(outDir, '00-vnhd.html'), extractElement(html, s));
}

// 2) Style blocks
const styleRe = /<style([^>]*)>([\s\S]*?)<\/style>/g;
let i = 0;
const styleIndex = [];
while ((m = styleRe.exec(html))) {
  i += 1;
  const name = `style-${String(i).padStart(2, '0')}.css`;
  writeFileSync(join(outDir, name), m[2]);
  const firstSel = m[2].trim().slice(0, 60).replace(/\s+/g, ' ');
  styleIndex.push(`${name}\t${m[2].length}\t${m[1].trim()}\t${firstSel}`);
}
writeFileSync(join(outDir, 'styles-index.tsv'), styleIndex.join('\n'));
console.log(sections.map((s) => `${s.key}\t@${s.pos}\t${s.len}`).join('\n'));
console.log(`styles: ${i}`);
