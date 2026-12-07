const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const requestedRoot = path.resolve(__dirname, '../..');
const healthToken = process.argv[2];
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

function isPathInsideRoot(root, candidate) {
  const relativePath = path.relative(root, candidate);
  return relativePath === '' || (
    relativePath !== '..' &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

async function serveFile(request, response, root, pathname) {
  const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
  const requestedPath = path.resolve(root, relativePath);
  if (!isPathInsideRoot(root, requestedPath)) {
    response.writeHead(403).end();
    return;
  }

  let realPath;
  let stats;
  try {
    realPath = await fs.promises.realpath(requestedPath);
    if (!isPathInsideRoot(root, realPath)) {
      response.writeHead(403).end();
      return;
    }
    stats = await fs.promises.stat(realPath);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(404).end();
    return;
  }

  if (!stats.isFile()) {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, {
    'Content-Length': stats.size,
    'Content-Type': contentTypes[path.extname(realPath).toLowerCase()] || 'application/octet-stream'
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  const stream = fs.createReadStream(realPath);
  stream.once('error', () => response.destroy());
  stream.pipe(response);
}

async function startServer() {
  const root = await fs.promises.realpath(requestedRoot);
  const server = http.createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }

    const healthPath = `/__playwright_health/${healthToken}`;
    if (healthToken && pathname === healthPath) {
      response.writeHead(204).end();
      return;
    }

    void serveFile(request, response, root, pathname).catch(() => {
      if (response.headersSent) {
        response.destroy();
      } else {
        response.writeHead(500).end();
      }
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(8001, '127.0.0.1', resolve);
  });
}

startServer().catch((error) => {
  console.error(`Could not start the Playwright static server: ${error.message}`);
  process.exitCode = 1;
});
