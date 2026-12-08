// Local preview server that mimics Netlify: brotli, cache headers, _redirects-free. node tools/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const root = path.resolve(new URL('../dist', import.meta.url).pathname); const port = +process.argv[2] || 8081;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(root, p); if (p.endsWith('/')) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': types['.html'] }); return res.end(fs.readFileSync(path.join(root, '404.html'))); }
  const ext = path.extname(f); const body = fs.readFileSync(f);
  const h = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' };
  if (/html|css|javascript|svg|xml|plain/.test(h['content-type']) && /br/.test(req.headers['accept-encoding'] || '')) { h['content-encoding'] = 'br'; res.writeHead(200, h); return res.end(zlib.brotliCompressSync(body)); }
  res.writeHead(200, h); res.end(body);
}).listen(port, () => console.log('serving', root, port));
