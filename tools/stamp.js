// Browsers hold on to files for about ten minutes, so after an update a page could mix new parts with old ones. This
// gives every file a version made from its contents. Run it before each push: node tools/stamp.js
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(`${d}${f.name}/`) : f.name.endsWith('.js') ? [d + f.name] : []);
export function stamped(html) {
  const v = Object.fromEntries(walk('src/').sort().map(f => [f, createHash('sha256').update(readFileSync(new URL(f, root))).digest('hex').slice(0, 8)])), main = 'src/ui/main.js';
  const map = JSON.stringify({ imports: Object.fromEntries(Object.entries(v).filter(([f]) => f !== main).map(([f, h]) => [`./${f}`, `./${f}?v=${h}`])) });
  return html.replace(/(<script type="importmap">[^<]*<\/script>\n)?<script type="module" src="src\/ui\/main\.js[^"]*"><\/script>/, `<script type="importmap">${map}</script>\n<script type="module" src="${main}?v=${v[main]}"></script>`);
}
if (process.argv[1]?.endsWith('stamp.js')) { const p = new URL('index.html', root); writeFileSync(p, stamped(readFileSync(p, 'utf8'))); console.log('Stamped.'); }
