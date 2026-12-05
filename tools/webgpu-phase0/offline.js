/* Maintainer prototype only, isolated under /phase0/; not the course SW. */
const scope = new URL(self.registration.scope), key = 'c-foundry-phase0:' + scope.href;
const meta = key + ':metadata', pointer = new URL('__prepared',scope).href;
const allowed = new Set(['index.html','app.mjs','contract.mjs','gpu.mjs','compiler-worker.js',
  'host.c','reference.c','kernel.wgsl','style.css','offline.js',
  'compiler/shared.js','compiler/clang.gz','compiler/lld.gz','compiler/memfs.gz',
  'compiler/sysroot.tar.gz','compiler/LICENSE','compiler/LICENSE.llvm']);
let preparation;
const hex = array => [...new Uint8Array(array)].map(n => n.toString(16).padStart(2,'0')).join('');
const sha = async bytes => hex(await crypto.subtle.digest('SHA-256',bytes));

self.addEventListener('install',event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));

async function prepare() {
  const response = await fetch(new URL('manifest.json',scope),{cache:'no-store'});
  if (!response.ok) throw Error('Manifest request failed.');
  const {version,entries} = await response.json();
  if (!Array.isArray(entries) || entries.length !== allowed.size ||
      new Set(entries.map(entry => entry.name)).size !== allowed.size ||
      entries.some(entry => !allowed.has(entry.name) || !Number.isInteger(entry.size) || entry.size < 0 ||
        entry.size > 20 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(entry.sha256)) ||
      version !== await sha(new TextEncoder().encode(JSON.stringify(entries))))
    throw Error('Unexpected prototype manifest.');
  const staging = key + ':copy:' + version + ':' + crypto.randomUUID(), cache = await caches.open(staging);
  let bytes = 0;
  try {
    for (const entry of entries) {
      const url = new URL(entry.name,scope);
      const file = await fetch(url,{cache:'no-store'});
      if (!file.ok) throw Error('Missing ' + entry.name);
      const content = await file.arrayBuffer();
      if (content.byteLength !== entry.size || await sha(content) !== entry.sha256)
        throw Error('Integrity failure: ' + entry.name);
      await cache.put(url,new Response(content,{headers:{'Content-Type':file.headers.get('Content-Type')}}));
      bytes += content.byteLength;
    }
    const metadata = await caches.open(meta);
    const previous = await metadata.match(pointer);
    const old = previous && await previous.text();
    await metadata.put(pointer,new Response(staging));
    if (old?.startsWith(key + ':copy:') && old !== staging)
      await caches.delete(old).catch(() => {});
    return {ok:true,entries:entries.length,bytes,version};
  } catch (error) {
    await caches.delete(staging);
    throw error;
  }
}

self.addEventListener('message',event => {
  if (event.data?.type !== 'prepare' || !event.ports[0]) return;
  if (!preparation) preparation = prepare().finally(() => { preparation = null; });
  event.waitUntil(preparation.then(result => event.ports[0].postMessage(result),
    error => event.ports[0].postMessage({ok:false,message:error.message})));
});
self.addEventListener('fetch',event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || url.search) return;
  const name = url.pathname.slice(scope.pathname.length) || 'index.html';
  if (!allowed.has(name)) return;
  event.respondWith((async () => {
    const pointerResponse = await (await caches.open(meta)).match(pointer);
    if (!pointerResponse) return fetch(event.request);
    const active = await pointerResponse.text();
    if (!active.startsWith(key + ':copy:')) throw Error('Invalid prototype cache pointer.');
    return await (await caches.open(active)).match(new URL(name,scope)) ||
      new Response('Saved prototype file missing; prepare again online.',{status:503});
  })());
});
