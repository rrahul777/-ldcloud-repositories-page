/**
 * Standalone Static Gateway & Preview Server (Hardened)
 * ---------------------------------------------------------------------------
 * Serves the static Next.js export (`frontend/out/`) on port 5175 and reverse-
 * proxies all `/api/*` requests cleanly to the backend Express API server.
 */

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '..', 'out');
const OUT_DIR_PREFIX = OUT_DIR.endsWith(path.sep) ? OUT_DIR : `${OUT_DIR}${path.sep}`;

const HOST = process.env.HOST || '::';
const PORT = Number(process.env.PORT) || 5175;
const API_TARGET = new URL(process.env.API_TARGET || 'http://127.0.0.1:5176');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function isApiRequest(requestUrl) {
  const pathname = (requestUrl || '/').split('?')[0].split('#')[0];
  return pathname === '/api' || pathname.startsWith('/api/');
}

function proxyApiRequest(req, res) {
  const transport = API_TARGET.protocol === 'https:' ? https : http;
  const targetPort = API_TARGET.port
    ? Number(API_TARGET.port)
    : API_TARGET.protocol === 'https:'
      ? 443
      : 80;

  const basePath = API_TARGET.pathname === '/' ? '' : API_TARGET.pathname.replace(/\/+$/, '');
  const targetPath = `${basePath}${req.url || '/api'}`;

  const forwardedHeaders = { ...req.headers };
  forwardedHeaders.host = API_TARGET.host;
  if (req.socket?.remoteAddress) {
    forwardedHeaders['x-forwarded-for'] = forwardedHeaders['x-forwarded-for']
      ? `${forwardedHeaders['x-forwarded-for']}, ${req.socket.remoteAddress}`
      : req.socket.remoteAddress;
  }
  if (!forwardedHeaders['x-forwarded-host'] && req.headers.host) {
    forwardedHeaders['x-forwarded-host'] = req.headers.host;
  }
  if (!forwardedHeaders['x-forwarded-proto']) {
    forwardedHeaders['x-forwarded-proto'] = req.socket?.encrypted ? 'https' : 'http';
  }

  const proxyReq = transport.request(
    {
      protocol: API_TARGET.protocol,
      hostname: API_TARGET.hostname,
      port: targetPort,
      method: req.method,
      path: targetPath,
      headers: forwardedHeaders,
    },
    (proxyRes) => {
      const responseHeaders = {
        ...SECURITY_HEADERS,
        ...proxyRes.headers,
      };
      res.writeHead(proxyRes.statusCode || 502, responseHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    console.error('[API Proxy Error]', err.message);
    if (!res.headersSent) {
      res.writeHead(502, {
        ...SECURITY_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
    }
    res.end(JSON.stringify({ ok: false, error: 'Backend API unavailable.' }));
  });

  req.on('aborted', () => {
    proxyReq.destroy();
  });

  req.pipe(proxyReq);
}

function resolveFilePath(requestUrl) {
  const cleanUrl = (requestUrl || '/').split('?')[0].split('#')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(cleanUrl);
  } catch {
    return { status: 400, filePath: null };
  }

  const normalized = path.posix.normalize(decoded.replace(/\\/g, '/'));
  const rel = normalized.replace(/^\/+/, '');
  const candidate = path.resolve(OUT_DIR, rel);

  if (candidate !== OUT_DIR && !candidate.startsWith(OUT_DIR_PREFIX)) {
    return { status: 403, filePath: null };
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return { status: 200, filePath: candidate };
  }

  const indexCandidate = path.join(candidate, 'index.html');
  if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
    return { status: 200, filePath: indexCandidate };
  }

  const notFoundPage = path.join(OUT_DIR, '404.html');
  if (fs.existsSync(notFoundPage) && fs.statSync(notFoundPage).isFile()) {
    return { status: 404, filePath: notFoundPage };
  }

  return { status: 404, filePath: null };
}

if (!fs.existsSync(OUT_DIR)) {
  console.error(`Static build directory not found at: ${OUT_DIR}`);
  console.error('Run "npm run build" before running "npm run preview".');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (isApiRequest(req.url)) {
    proxyApiRequest(req, res);
    return;
  }

  const { status, filePath } = resolveFilePath(req.url);
  if (!filePath || !fs.existsSync(filePath)) {
    res.writeHead(status, {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end(status === 400 ? 'Bad request' : status === 403 ? 'Forbidden' : 'Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader =
    ext === '.html'
      ? 'no-cache'
      : filePath.includes(`${path.sep}_next${path.sep}static${path.sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=3600';

  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': contentType,
    'Cache-Control': cacheHeader,
  });
  fs.createReadStream(filePath).pipe(res);
});

const listenOptions =
  HOST === '::' ? { port: PORT, host: HOST, ipv6Only: false } : { port: PORT, host: HOST };

server.on('error', (err) => {
  if (HOST === '::' && (err.code === 'EAFNOSUPPORT' || err.code === 'EADDRNOTAVAIL')) {
    server.listen({ port: PORT, host: '0.0.0.0' });
    return;
  }
  console.error('Preview server error:', err);
  process.exit(1);
});

server.listen(listenOptions, () => {
  const addr = server.address();
  const boundHost = typeof addr === 'object' && addr ? addr.address : HOST;
  console.log(
    `LD Cloud Repositories preview server running at http://localhost:${PORT}/ (bind: ${boundHost}:${PORT}, API proxy: ${API_TARGET.origin})`
  );
});
