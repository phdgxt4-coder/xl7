import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequestPost as pushHandler } from './functions/api/push.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '1mb' }));

// Port of the Cloudflare Pages Function at /functions/api/push.js
app.post('/api/push', async (req, res) => {
  try {
    const headers = new Headers({ 'content-type': 'application/json' });
    const token = req.get('x-xl7-token');
    if (token) headers.set('x-xl7-token', token);

    const rawHost = String(req.headers.host || '').trim();
    const safeHost = /^[a-zA-Z0-9.\-:\[\]]+$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
    const request = new Request(`http://${safeHost}${req.originalUrl}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req.body ?? {})
    });

    const response = await pushHandler({ request });
    const text = await response.text();
    res.status(response.status)
      .setHeader('Content-Type', response.headers.get('content-type') || 'application/json')
      .send(text);
  } catch (err) {
    console.error('[api/push]', err);
    res.status(500).json({ ok: false, error: 'push_failed' });
  }
});

// Expose only Three.js runtime modules under /vendor/* (keeps /node_modules blocked)
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build'), {
  maxAge: '7d',
  immutable: true
}));
app.use('/vendor/three-addons', express.static(path.join(__dirname, 'node_modules/three/examples/jsm'), {
  maxAge: '7d',
  immutable: true
}));

// Block direct static access to server-only files, SQL scripts, and dotfiles
const BLOCKED_PREFIXES = ['/functions', '/sql', '/node_modules', '/.'];
const BLOCKED_FILES = new Set(['/server.js', '/package.json', '/package-lock.json', '/readme.md']);

app.use((req, res, next) => {
  const p = String(req.path || '').toLowerCase();
  if (BLOCKED_FILES.has(p) || BLOCKED_PREFIXES.some((prefix) => p.startsWith(prefix))) {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(__dirname, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    } else if (filePath.endsWith('sw.js') || filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    }
  }
}));

// SPA fallback for unmatched non-API GET routes
app.get('/{*splat}', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ ok: false, error: 'not_found' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Xl7 running on http://${HOST}:${PORT}`);
});
