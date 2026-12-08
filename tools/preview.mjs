// Builds a self-contained preview copy of dist/ for hosts that can't serve absolute paths:
// relative links, explicit index.html, WebP only at two widths. Usage: node tools/preview.mjs <outDir>
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname), DIST = path.join(root, 'dist');
const OUT = path.resolve(process.argv[2] || '/home/claude/flatiron/preview');
const meta = JSON.parse(fs.readFileSync(path.join(root, 'content/_image-meta.json'), 'utf8'));
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const keep = {};
for (const [k, m] of Object.entries(meta)) {
  if (m.og) continue;
  const one = m.widths.includes(960) ? 960 : m.widths.at(-1);
  keep[k] = [one];
}
const used = new Set();
const pages = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!f.includes('/assets')) walk(f); } else if (e.name.endsWith('.html') && !e.name.startsWith('tripleseat')) pages.push(f); } })(DIST);
for (const f of pages) {
  const rel = path.relative(DIST, f), depth = rel.split('/').length - 1, pre = '../'.repeat(depth) || './';
  let h = fs.readFileSync(f, 'utf8');
  h = h.replace(/<source type="image\/avif"[^>]*>/g, '').replace(/<link rel="preload" as="image"[^>]*>/g, '').replace(/<link rel="(preconnect|stylesheet)" href="https:\/\/use\.typekit[^>]*>/g, '');
  h = h.replace(/srcset="([^"]+)"/g, (m, s) => {
    const items = s.split(',').map((x) => x.trim()).filter((x) => { const mm = x.match(/\/assets\/img\/(.+)-(\d+)\.webp/); return mm && keep[mm[1]]?.includes(+mm[2]); });
    items.forEach((x) => used.add(x.split(' ')[0]));
    return `srcset="${items.join(', ')}"`;
  });
  h = h.replace(/src="\/assets\/img\/(.+?)-(\d+)\.webp"/g, (m, k, w) => { const ww = keep[k] ? keep[k][0] : w; used.add(`/assets/img/${k}-${ww}.webp`); return `src="/assets/img/${k}-${ww}.webp"`; });
  h = h.replace(/data-full="\/assets\/img\/(.+?)-(\d+)\.webp"/g, (m, k) => { const ww = keep[k].at(-1); used.add(`/assets/img/${k}-${ww}.webp`); return `data-full="/assets/img/${k}-${ww}.webp"`; });
  // internal links -> relative, explicit index.html
  h = h.replace(/(href|src|srcset|data-full)="(\/[^"]*)"/g, (m, a, v) => {
    const fix = (u) => { if (!u.startsWith('/')) return u; let [p, hash] = u.split('#'); if (p.endsWith('/')) p += 'index.html'; return pre + p.slice(1) + (hash !== undefined ? '#' + hash : ''); };
    if (a === 'srcset') return `${a}="${v.split(', ').map((x) => { const [u, w] = x.split(' '); return fix(u) + ' ' + w; }).join(', ')}"`;
    return `${a}="${fix(v)}"`;
  });
  h = h.replace('<title>', '<title>').replace(/<\/title>/, '</title>\n<meta name="claude:search" content="Preview of the rebuilt Flat Iron Hotel website in Asheville: rooms, dining, rooftop, speakeasy, events, offers, and a neighborhood guide. A multi-page boutique hotel site with photography, menus, and booking.">');
  const out = path.join(OUT, rel); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, h);
}
const copy = (rel) => { const s = path.join(DIST, rel), d = path.join(OUT, rel); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(s, d); };
for (const u of used) copy(u.slice(1));
copy('favicon.png');
for (const dir of ['assets/fonts', 'assets/svg']) for (const f of fs.readdirSync(path.join(DIST, dir))) copy(`${dir}/${f}`);
for (const f of fs.readdirSync(path.join(DIST, 'assets'))) if (/\.(js|css)$/.test(f)) copy(`assets/${f}`);
// JS: path-based "current page" check uses absolute paths; harmless in preview.
let n = 0, bytes = 0; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else { n++; bytes += fs.statSync(f).size; } } })(OUT);
console.log(`preview: ${n} files, ${(bytes / 1048576).toFixed(1)} MB -> ${OUT}`);
