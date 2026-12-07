// Trích thân các useEffect/useLayoutEffect (và hàm helper cấp module có dùng DOM API) từ bundle Framer.
// Dùng: node scripts/effects-only.cjs <in.mjs> <out.js> <effectIdents comma>  (vd. "h,r")
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const babelRoot = path.resolve(__dirname, '../../../shadcn-playground/node_modules/@babel');
const parser = require(path.join(babelRoot, 'parser'));
const traverse = require(path.join(babelRoot, 'traverse')).default;
const generate = require(path.join(babelRoot, 'generator')).default;
const t = require(path.join(babelRoot, 'types'));

const [, , input, output, idents] = process.argv;
const EFFECT = new Set((idents || 'h,r').split(','));
const ast = parser.parse(readFileSync(input, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });

// thay chuỗi dài
traverse(ast, {
  TemplateLiteral(p) {
    const len = p.node.quasis.reduce((n, q) => n + q.value.raw.length, 0);
    if (len > 200) p.replaceWith(t.stringLiteral(`<<TPL ${len}: ${p.node.quasis[0].value.raw.slice(0, 50).replace(/\s+/g, ' ')}>>`));
  },
});

const chunks = [];
traverse(ast, {
  CallExpression(p) {
    const c = p.node.callee;
    if (!t.isIdentifier(c) || !EFFECT.has(c.name)) return;
    const fn = p.node.arguments[0];
    if (!fn || !(t.isArrowFunctionExpression(fn) || t.isFunctionExpression(fn))) return;
    const top = p.findParent((q) => q.parentPath && q.parentPath.isProgram());
    let owner = '?';
    if (top && top.node.type === 'FunctionDeclaration') owner = top.node.id.name;
    const fnParent = p.getFunctionParent();
    if (fnParent && fnParent.node.id) owner += ' > ' + fnParent.node.id.name;
    const code = generate(p.node, { comments: false }).code;
    chunks.push(`// ===== ${c.name}() in ${owner} @line ${p.node.loc.start.line} (${code.length} chars)\n${code}\n`);
    p.skip();
  },
});
writeFileSync(output, chunks.join('\n'));
console.log(`${chunks.length} effects -> ${output}`);
