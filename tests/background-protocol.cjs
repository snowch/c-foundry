const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict"),
  { webcrypto, createHash } = require("node:crypto");
// Execute the actual client connection and browser-event boundary, with only
// the browser's ServiceWorkerContainer, network status and UI/RPC substituted.
// This is deterministic lifecycle coverage, not a network/guest receipt.
async function verifyOfflineRegistration() {
  const base = 'https://example.test/c-foundry/', script = base + 'sw.js';
  const source = fs.readFileSync('dist/offline.mjs', 'utf8');
  const connection = source.slice(source.indexOf('function connect() {'),source.indexOf('async function remember() {'));
  assert.ok(connection.includes('function connect() {') && connection.includes('function resumeOnlineConnection()'));
  const events = source.split('\n').filter(x=>/^addEventListener\('(online|offline)'/.test(x));
  assert.equal(events.length,2);
  const active = {scriptURL:script,state:'activated'}, installed = {scope:base,active};
  const next = () => new Promise(resolve=>setImmediate(resolve));
  function fixture({online=false,registration=installed,controller=active,lookup,supported=true,registered=installed,ready}={}) {
    const calls=[],handlers={},errors=[],saved={offlineReady:true,pendingReady:true,saved:true,work:'untouched'};
    const serviceWorker={controller,
      async getRegistration(url){calls.push(['lookup',url]);return lookup?lookup():registration;},
      async register(url,options){calls.push(['register',String(url),JSON.parse(JSON.stringify(options))]);return registered;},
      get ready(){calls.push(['ready']);return ready?ready():Promise.resolve(registered);}
    };
    const c=vm.createContext({URL,base:new URL(base),navigator:{onLine:online,serviceWorker},supported,
      registration:undefined,worker:undefined,connecting:null,registrationDeferred:false,removed:true,
      connected:false,snapshot:{...saved},unavailable:!supported,latest:null,version:'',lastCheck:1,checkingAbort:null,
      async refresh(){calls.push(['refresh']);},async remember(){calls.push(['remember']);},
      resumeDownloads(){if(c.navigator.onLine)calls.push(['resume']);},
      render(){calls.push(['render']);},error(message){errors.push(message);},
      async check(force){calls.push(['check',force]);},addEventListener(type,handler){handlers[type]=handler;},
      setTimeout(){return 1;} // ready is resolved by the explicit fixture, no wall timer
    });
    vm.runInContext(connection+'\n'+events.join('\n'),c);
    return {c,calls,errors,handlers,saved,count:type=>calls.filter(x=>x[0]===type).length,
      emit(type){c.navigator.onLine=type==='online';handlers[type]();}};
  }
  const exactRegister=['register',script,{scope:base,updateViaCache:'none'}];
  for(const controller of [null,active]) {
    const f=fixture({controller});await f.c.connect();
    assert.deepEqual(f.calls.filter(x=>['lookup','register','ready'].includes(x[0])),[['lookup',base]]);
    assert.equal(f.c.registration,installed);assert.equal(f.c.worker,active);assert.equal(f.c.connected,true);
    assert.deepEqual(f.c.snapshot,f.saved,'A valid local connection preserves saved state');
    assert.equal(f.c.removed,false);assert.equal(f.c.registrationDeferred,true);assert.equal(f.errors.length,0);
    f.emit('online');await next();await next();
    assert.deepEqual(f.calls.filter(x=>x[0]==='register'),[exactRegister]);assert.equal(f.c.registrationDeferred,false);
    f.emit('offline');await next();assert.equal(f.count('register'),1,'Going offline must not register');
  }
  for(const bad of [null,{scope:base,active:null},{scope:'https://example.test/',active},
      {scope:base,active:{scriptURL:'https://example.test/other/sw.js',state:'activated'}},
      {scope:base,active:{scriptURL:script,state:'redundant'}}]) {
    const f=fixture({registration:bad});await f.c.connect();
    assert.equal(f.count('lookup'),1);assert.equal(f.count('register'),0);assert.equal(f.count('ready'),0);
    assert.equal(f.c.worker,undefined);assert.equal(f.c.registration,undefined);assert.equal(f.c.connected,false);
    assert.equal(f.c.unavailable,true);assert.equal(f.c.snapshot.offlineReady,false);assert.equal(f.c.snapshot.pendingReady,false);
    assert.equal(f.c.snapshot.saved,true);assert.equal(f.c.snapshot.work,'untouched');assert.match(f.errors[0],/Offline access unavailable/);
    f.emit('online');await next();await next();assert.deepEqual(f.calls.filter(x=>x[0]==='register'),[exactRegister]);
  }
  for(const bad of [{controller:{scriptURL:'https://example.test/sw.js',state:'activated'}},
                    {lookup:()=>Promise.reject(new Error('Storage lookup failed'))}]) {
    const f=fixture(bad);await f.c.connect();assert.equal(f.count('register'),0);assert.equal(f.count('ready'),0);
    assert.equal(f.c.unavailable,true);assert.equal(f.c.worker,undefined);assert.equal(f.errors.length,1);
  }
  const activating={scriptURL:script,state:'activating'};
  const local=fixture({registration:{scope:base,active:activating},controller:null});await local.c.connect();assert.equal(local.c.worker,activating);assert.equal(local.count('register'),0);
  const ordinary=fixture({online:true});await ordinary.c.connect();assert.deepEqual(ordinary.calls.filter(x=>x[0]==='register'),[exactRegister]);assert.equal(ordinary.count('lookup'),0);
  const pending={scope:base,active:null};const first=fixture({online:true,registered:pending,ready:()=>{pending.active=active;return Promise.resolve(pending);}});
  await first.c.connect();assert.equal(first.count('ready'),1);assert.equal(first.c.worker,active);assert.equal(first.count('register'),1);
  const legacy=fixture({online:true,registered:{scope:base,active:{scriptURL:base+'legacy.js',state:'activated'}}});
  await legacy.c.connect();assert.equal(legacy.count('register'),1);assert.equal(legacy.count('lookup'),0);assert.match(legacy.errors[0],/A previous installation must be closed/);
  const unsupported=fixture({supported:false});await unsupported.c.connect();assert.equal(unsupported.count('lookup'),0);assert.equal(unsupported.count('register'),0);assert.equal(unsupported.c.unavailable,true);
  // A return while getRegistration is pending must not lose or duplicate the
  // deferred register. A second disconnect before completion must not send it.
  for(const disconnect of [false,true]){
    let release;const f=fixture({lookup:()=>new Promise(resolve=>{release=resolve;})});
    const pending=f.c.connect();assert.equal(f.c.connect(),pending,'Concurrent connects share one lookup');
    f.emit('online');f.emit('online');if(disconnect)f.emit('offline');release(installed);await pending;await next();await next();
    assert.equal(f.count('lookup'),1);assert.equal(f.count('register'),disconnect?0:1);
    if(disconnect){assert.equal(f.c.registrationDeferred,true);f.emit('online');await next();await next();assert.deepEqual(f.calls.filter(x=>x[0]==='register'),[exactRegister]);}
    assert.equal(f.c.registrationDeferred,false);
  }
  console.log('PASS offline client uses exact installed active worker without register/ready; missing/conflicting lookup unavailable, saved state retained, ordinary online options/ready and deferred in-flight online/offline transitions exact (fake boundary)');
}
(async () => {
  await verifyOfflineRegistration();
  const origin = "https://example.test/c-foundry/",
    a = "a".repeat(64),
    b = "b".repeat(64),
    id = "c-foundry-stalled",
    good = "verified native bytes",
    bad = "canonical remaining bytes";
  const files = {
    "index.html": "<html>new course</html>",
    "good.bin": good,
    "missing.bin": bad,
    "pending.bin": "canonical pending bytes",
  };
  const hash = (s) => createHash("sha256").update(s).digest("hex");
  const release = (id, entries) => ({
    schema: 1,
    id,
    commit: null,
    date: null,
    bytes: Object.values(entries).reduce((n, s) => n + Buffer.byteLength(s), 0),
    files: Object.entries(entries).map(([path, body]) => ({
      path,
      bytes: Buffer.byteLength(body),
      sha256: hash(body),
    })),
  });
  const old = release(a, { "index.html": "old complete course" }),
    next = release(b, files),
    stores = new Map(),
    url = (value) =>
      typeof value === "string"
        ? value
        : value.url || value.href || String(value);
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const data = stores.get(name);
      return {
        async match(request) {
          return data.get(url(request))?.clone();
        },
        async put(request, response) {
          data.set(url(request), response.clone());
        },
        async delete(request) {
          return data.delete(url(request));
        },
        async keys() {
          return [...data.keys()].map((u) => new Request(u));
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    },
  };
  const prefix = "c-foundry:" + origin + ":",
    meta = await caches.open(prefix + "status-v1"),
    older = await caches.open(prefix + "release-" + a),
    current = await caches.open(prefix + "release-" + b);
  await older.put(
    origin + "__release_manifest__",
    new Response(JSON.stringify(old)),
  );
  await older.put(origin + "index.html", new Response("old complete course"));
  await current.put(
    origin + "__release_manifest__",
    new Response(JSON.stringify(next)),
  );
  await meta.put(
    origin + "__app_status_state__",
    new Response(JSON.stringify({ active: a, saved: true, partial: b })),
  );
  await meta.put(
    origin + "__download_request_v1__",
    new Response(
      JSON.stringify({
        id,
        release: b,
        running: a,
        mode: "update",
        save: true,
        wanted: true,
        state: "background",
        started: Date.now(),
        bytes: 0,
        cachedBytes: 0,
        total: next.bytes,
      }),
    ),
  );
  const native = {
    id,
    result: "",
    recordsAvailable: true,
    async abort() {
      this.result = "failure";
      return true;
    },
    async matchAll() {
      return [
        {
          request: new Request(origin + "releases/" + b + "/good.bin"),
          responseReady: Promise.resolve(new Response(good)),
        },
        {
          request: new Request(origin + "releases/" + b + "/missing.bin"),
          responseReady: Promise.resolve(
            new Response("incomplete wrong bytes"),
          ),
        },
        {
          request: new Request(origin + "releases/" + b + "/pending.bin"),
          responseReady: new Promise(() => {}),
        },
      ];
    },
  };
  const handlers = {},
    requested = [];
  const context = {
    URL,
    Request,
    Response,
    Headers,
    TextEncoder,
    TextDecoder,
    crypto: webcrypto,
    caches,
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
    console,
    fetch: async (request) => {
      const path = new URL(url(request)).pathname.split("/").at(-1);
      requested.push(path);
      return new Response(files[path], { status: path in files ? 200 : 404 });
    },
    self: {
      registration: {
        scope: origin,
        backgroundFetch: {
          get: async (candidate) => (candidate === id ? native : null),
        },
      },
      clients: { matchAll: async () => [], claim: async () => {} },
      addEventListener: (name, fn) => (handlers[name] = fn),
      skipWaiting: async () => {},
    },
  };
  vm.createContext(context);
  const code =
    fs
      .readFileSync("dist/release-contract.mjs", "utf8")
      .replace(/export /g, "") +
    "\n" +
    fs.readFileSync("dist/media-range.mjs", "utf8").replace(/export /g, "") +
    "\n" +
    fs.readFileSync("tools/service-worker.js", "utf8");
  vm.runInContext(code, context);
  const rpc = async (data) => {
    let reply, work;
    handlers.message({
      data,
      source: { id: "tab", url: origin + "index.html" },
      ports: [
        {
          postMessage: (value) => {
            if (!value.progress) reply = value;
          },
        },
      ],
      waitUntil: (value) => (work = value),
    });
    await work;
    if (reply?.error) throw Error(reply.error);
    return reply;
  };
  await rpc({ type: "FALLBACK_BACKGROUND", id, running: a });
  const job = await (
    await meta.match(origin + "__download_request_v1__")
  ).json();
  assert(job.wanted && job.foregroundOnly);
  assert.equal(job.state, "paused");
  assert.equal(await (await current.match(origin + "good.bin")).text(), good);
  assert.equal(await current.match(origin + "missing.bin"), undefined);
  assert.equal(await current.match(origin + "pending.bin"), undefined);
  assert.equal(
    (await (await meta.match(origin + "__app_status_state__")).json()).active,
    a,
  );
  await rpc({
    type: "PREPARE",
    release: next,
    save: true,
    requestDownload: true,
    mode: "update",
    downloadId: id,
    running: a,
  });
  const done = await (
      await meta.match(origin + "__download_request_v1__")
    ).json(),
    state = await (await meta.match(origin + "__app_status_state__")).json();
  assert.equal(done.state, "ready");
  assert.equal(done.wanted, false);
  assert.equal(state.active, a);
  assert.equal(state.pending, b);
  assert(
    !requested.includes("good.bin"),
    "verified native file must be reused",
  );
  for (const [path, body] of Object.entries(files))
    assert.equal(await (await current.match(origin + path)).text(), body);
  assert.equal(
    await (await older.match(origin + "index.html")).text(),
    "old complete course",
  );
  let late;
  handlers.backgroundfetchabort({
    registration: native,
    waitUntil(work) {
      late = work;
    },
  });
  await late;
  assert.equal(
    (await (await meta.match(origin + "__download_request_v1__")).json()).state,
    "ready",
    "A late native event must not downgrade a finished verified download",
  );
  const finalized = await (
    await meta.match(origin + "__app_status_state__")
  ).json();
  assert.equal(finalized.active, a);
  assert.equal(finalized.pending, b);
  assert.equal(
    await (await older.match(origin + "index.html")).text(),
    "old complete course",
  );
  console.log(
    "PASS native abort handoff keeps consent, imports only verified responses, bounds unresolved records, resumes missing files, retains earlier complete course and stages a verified update and ignores late native events",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
