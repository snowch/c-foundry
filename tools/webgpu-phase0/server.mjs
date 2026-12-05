/* Local development only: no course routes, upload, external network or install. */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const prototype = ['index.html','app.mjs','contract.mjs','gpu.mjs','compiler-worker.js',
  'host.c','reference.c','kernel.wgsl','style.css','offline.js'];
const compiler = ['shared.js','clang.gz','lld.gz','memfs.gz','sysroot.tar.gz','LICENSE','LICENSE.llvm'];
const files = new Map();
for (const name of prototype) files.set(name, new URL(name, import.meta.url));
for (const name of compiler) files.set('compiler/' + name, new URL('../../dist/compiler/' + name, import.meta.url));
const mime = name => name.endsWith('.html') ? 'text/html; charset=utf-8' :
  /\.(mjs|js)$/.test(name) ? 'text/javascript; charset=utf-8' :
  name.endsWith('.css') ? 'text/css; charset=utf-8' :
  name.endsWith('.gz') ? 'application/gzip' : 'text/plain; charset=utf-8';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function start(port = 0) {
  // Freeze a file snapshot/manifest at start. Restart after changing prototype files.
  const snapshot = new Map();
  for (const [name, path] of files) snapshot.set(name, await readFile(path));
  const entries = [...snapshot].map(([name, bytes]) => ({name, size:bytes.length, sha256:sha256(bytes)}));
  const version = sha256(JSON.stringify(entries));
  const manifest = Buffer.from(JSON.stringify({version, entries}));
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const name = path.startsWith('/phase0/') ? path.slice(8) || 'index.html' : '';
    const body = name === 'manifest.json' ? manifest : snapshot.get(name);
    if (!body || !['GET','HEAD'].includes(req.method)) { res.writeHead(404).end(); return; }
    res.writeHead(200, {'Content-Type':name === 'manifest.json' ? 'application/json' : mime(name),
      'Cache-Control':'no-store', 'Content-Length':body.length, 'X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return {server, url:`http://127.0.0.1:${server.address().port}/phase0/`, entries, version};
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const {url} = await start(Number(process.env.PORT ?? 8094));
  console.log('Maintainer-only Phase 0:', url);
}
