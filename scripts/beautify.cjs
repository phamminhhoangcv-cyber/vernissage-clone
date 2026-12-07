// Làm đẹp file JS đã minify để đọc. Mượn @babel có sẵn trong shadcn-playground (không cài thêm).
// Dùng: node scripts/beautify.cjs <in.mjs> <out.js>
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const babelRoot = path.resolve(__dirname, '../../../shadcn-playground/node_modules/@babel');
const parser = require(path.join(babelRoot, 'parser'));
const generate = require(path.join(babelRoot, 'generator')).default;

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('Usage: node beautify.cjs <in> <out>');
  process.exit(1);
}
const code = readFileSync(input, 'utf8');
const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
const { code: out } = generate(ast, { compact: false, comments: false, retainLines: false });
writeFileSync(output, out);
console.log(`${input} -> ${output} (${out.split('\n').length} lines)`);
