import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTrackFromUrl } from './resolveTrack.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

async function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const data = await fs.readFile(filePath);
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': isAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  res.end(data);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    // Health check endpoint (useful for Render)
    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    // Track metadata resolver API
    if (pathname === '/api/resolve-track') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      const targetUrl = reqUrl.searchParams.get('url');
      if (!targetUrl) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Missing ?url= parameter' }));
        return;
      }

      try {
        const result = await resolveTrackFromUrl(targetUrl);
        res.statusCode = 200;
        res.end(JSON.stringify(result));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to resolve track link';
        res.statusCode = 422;
        res.end(JSON.stringify({ error: message }));
      }
      return;
    }

    // Static file serving from dist/
    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const candidatePath = path.resolve(distDir, relativePath);

    // Prevent directory traversal outside distDir
    if (candidatePath.startsWith(distDir)) {
      try {
        const stat = await fs.stat(candidatePath);
        if (stat.isFile()) {
          await serveFile(res, candidatePath);
          return;
        }
      } catch {
        // Fall through to SPA index.html
      }
    }

    // SPA fallback
    const indexPath = path.join(distDir, 'index.html');
    await serveFile(res, indexPath);
  } catch (err) {
    console.error('[LyricCard Studio Server Error]', err);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        error: 'Internal server error. Make sure "npm run build" ran before "npm start".',
      })
    );
  }
});

server.listen(PORT, HOST, () => {
  console.log(`LyricCard Studio server listening on http://${HOST}:${PORT}`);
});
