// Feature 005: serve out/ the way GitHub Pages does, under the base path, for the smoke test
// (playwright.pages.config.ts). A folder asked for without its slash redirects to it; /x serves
// x.html if it exists; anything else is a 404 with out/404.html.
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'out');
const base = (process.env.PAGES_BASE_PATH ?? '/monster-hunter-loadout-manager').replace(/\/+$/, '');
const port = Number(process.env.PORT ?? 3200);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function send(res, status, file) {
  res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    const notFound = () => {
      const page = join(root, '404.html');
      if (existsSync(page)) return send(res, 404, page);
      res.writeHead(404).end('not found');
    };
    if (path !== base && !path.startsWith(`${base}/`)) return notFound();
    const rel = path.slice(base.length) || '/';
    let file = join(root, normalize(rel));
    if (!file.startsWith(root)) return notFound();
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!rel.endsWith('/')) {
        res.writeHead(301, { location: `${base}${rel}/${url.search}` }).end();
        return;
      }
      file = join(file, 'index.html');
    } else if (!existsSync(file) && existsSync(`${file}.html`)) {
      file = `${file}.html`;
    }
    if (!existsSync(file)) return notFound();
    send(res, 200, file);
  })
  .listen(port, '127.0.0.1', () => console.log(`serving out/ at http://127.0.0.1:${port}${base}/`));
