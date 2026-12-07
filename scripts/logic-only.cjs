// Rút gọn bundle đã minify thành "chỉ logic": thay chuỗi template/string dài (CSS, dữ liệu CMS) bằng placeholder.
// Dùng: node scripts/logic-only.cjs <in.mjs> <out.js> [maxLen=300]
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const babelRoot = path.resolve(__dirname, '../../../shadcn-playground/node_modules/@babel');
const parser = require(path.join(babelRoot, 'parser'));
const traverse = require(path.join(babelRoot, 'traverse')).default;
const generate = require(path.join(babelRoot, 'generator')).default;
const t = require(path.join(babelRoot, 'types'));

const [, , input, output, maxArg] = process.argv;
const MAX_LEN = Number(maxArg || 300);
const ast = parser.parse(readFileSync(input, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });

traverse(ast, {
  TemplateLiteral(p) {
    const len = p.node.quasis.reduce((n, q) => n + q.value.raw.length, 0);
    if (len > MAX_LEN) p.replaceWith(t.stringLiteral(`<<TPL ${len} chars: ${p.node.quasis[0].value.raw.slice(0, 60).replace(/\s+/g, ' ')}>>`));
  },
  StringLiteral(p) {
    if (p.node.value.length > MAX_LEN && !p.node.value.startsWith('<<TPL')) {
      p.node.value = `<<STR ${p.node.value.length} chars: ${p.node.value.slice(0, 60)}>>`;
    }
  },
});
const { code } = generate(ast, { comments: false });
writeFileSync(output, code);
console.log(`${output}: ${code.split('\n').length} lines`);
