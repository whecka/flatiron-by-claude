// Responsive image pipeline: reads content/images.json, writes AVIF + WebP at several widths
// into dist/assets/img/, and records intrinsic size + dominant color in content/_image-meta.json.
// Usage: node tools/images.mjs [sourceRoot]
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const SRC = process.argv[2] || process.env.ASSET_SOURCE || '/mnt/user-data/uploads/Website New';
const OUT = path.join(root, 'dist/assets/img');
const WIDTHS = [480, 720, 960, 1600, 2400];
const HERO_WIDTHS = [480, 720, 960, 1440, 2000];
const manifest = JSON.parse(await fs.readFile(path.join(root, 'content/images.json'), 'utf8'));
const metaPath = path.join(root, 'content/_image-meta.json');
let meta = {};
try { meta = JSON.parse(await fs.readFile(metaPath, 'utf8')); } catch {}
await fs.mkdir(OUT, { recursive: true });
sharp.concurrency(4);

const jobs = Object.entries(manifest);
let done = 0;
async function run([key, item]) {
  const file = path.join(SRC, item.src);
  const st = await fs.stat(file);
  // Skips unchanged photos. Files deleted from dist/ by hand are not noticed: rerun with FORCE=1 to rebuild them.
  if (!process.env.FORCE && meta[key] && meta[key].mtime === st.mtimeMs && meta[key].src === item.src) { done++; return; }
  const img = sharp(file, { failOn: 'none' }).rotate();
  const { width, height } = await img.metadata();
  const stats = await sharp(file).resize(16).stats();
  const d = stats.dominant;
  const color = `#${[d.r, d.g, d.b].map(n => n.toString(16).padStart(2, '0')).join('')}`;
  if (item.og) {
    await sharp(file).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${key}.jpg`));
    meta[key] = { w: 1200, h: 630, color, widths: [], src: item.src, mtime: st.mtimeMs, og: true };
    done++; return;
  }
  const maxW = item.thumb ? 300 : item.cutout ? 800 : (key.startsWith('hero') ? 2400 : 1600);
  let widths = (item.thumb ? [150, 300] : key.startsWith('hero') ? HERO_WIDTHS : WIDTHS).filter(w => w <= Math.min(width, maxW));
  if (!widths.length || widths.at(-1) < Math.min(width, maxW)) widths.push(Math.min(width, maxW));
  widths = [...new Set(widths)];
  for (const w of widths) {
    const base = sharp(file, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true });
    await base.clone().avif({ quality: item.cutout ? 60 : key.startsWith('hero') ? 40 : 52, effort: 4 }).toFile(path.join(OUT, `${key}-${w}.avif`));
    await base.clone().webp({ quality: item.cutout ? 80 : key.startsWith('hero') ? 66 : 74, effort: 4 }).toFile(path.join(OUT, `${key}-${w}.webp`));
  }
  meta[key] = { w: width, h: height, color, widths, src: item.src, mtime: st.mtimeMs, cutout: !!item.cutout };
  done++;
  if (done % 20 === 0) console.log(`${done}/${jobs.length}`);
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await run(queue.shift()); }));
for (const k of Object.keys(meta)) if (!manifest[k]) delete meta[k];
await fs.writeFile(metaPath, JSON.stringify(meta, null, 1));
console.log('images done', Object.keys(meta).length);
