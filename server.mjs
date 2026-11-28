// Tiny zero-dependency static server with Range support (needed for video seeking).
// Run: node server.mjs [--no-open] [--port 4173]

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
const portArg = args.indexOf('--port');
const basePort = portArg >= 0 ? Number(args[portArg + 1]) : Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, code, body, headers = {}) {
  res.writeHead(code, headers);
  res.end(body);
}

function cacheFor(ext) {
  if (ext === '.html' || ext === '.js' || ext === '.mjs' || ext === '.css') return 'no-cache';
  if (ext === '.mp4' || ext === '.jpg' || ext === '.png') return 'public, max-age=3600';
  return 'public, max-age=86400';
}

async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';

    const filePath = path.resolve(ROOT, `.${pathname}`);
    if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
      return send(res, 403, 'Forbidden');
    }

    let stat;
    try {
      stat = await fsp.stat(filePath);
    } catch {
      return send(res, 404, 'Not found');
    }
    if (stat.isDirectory()) {
      return send(res, 302, '', { Location: `${pathname.replace(/\/$/, '')}/index.html` });
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        let start = m[1] === '' ? null : Number(m[1]);
        let end = m[2] === '' ? null : Number(m[2]);
        if (start === null && end !== null) {
          start = Math.max(0, stat.size - end);
          end = stat.size - 1;
        }
        start = Math.max(0, start ?? 0);
        end = Math.min(stat.size - 1, end ?? stat.size - 1);
        if (start <= end) {
          res.writeHead(206, {
            'Content-Type': type,
            'Content-Length': end - start + 1,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheFor(ext),
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }
      return send(res, 416, 'Range Not Satisfiable', { 'Content-Range': `bytes */${stat.size}` });
    }

    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheFor(ext),
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    send(res, 500, 'Server error');
  }
}

const server = http.createServer(handler);
let port = basePort;

function listen(p) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(p, '127.0.0.1');
  });
}

for (let attempt = 0; attempt < 8; attempt += 1) {
  try {
    await listen(port);
    break;
  } catch (err) {
    if (err.code !== 'EADDRINUSE') throw err;
    port += 1;
  }
}

const url = `http://127.0.0.1:${port}/`;
console.log(`MOVE! warm-up game running at ${url}`);
console.log('Camera works on localhost. Press Ctrl+C to stop.');

if (!noOpen) {
  try {
    const opener = process.platform === 'win32'
      ? spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' })
      : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' });
    opener.unref();
  } catch {
    // The printed URL is enough.
  }
}
