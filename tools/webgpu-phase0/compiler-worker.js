/* Isolated feasibility worker. Reuses the shipped compiler, never imports course UI. */
importScripts('compiler/shared.js');
let job, diagnostics = '', toolchain = '';
const commands = [];
const assets = new Map(), modules = new Map();
function write(text) {
  diagnostics += text.replace(/\x1b\[[0-9;]*m/g, '');
  if (diagnostics.length > 32768) throw Error('Compiler diagnostic limit reached.');
}
async function readBuffer(name) {
  if (!assets.has(name)) {
    assets.set(name, (async () => {
      const response = await fetch('compiler/' + name + '.gz');
      if (!response.ok) throw Error(`Compiler asset ${name}: HTTP ${response.status}`);
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    })());
  }
  return assets.get(name);
}
function compileStreaming(name) {
  if (!modules.has(name)) modules.set(name, readBuffer(name).then(WebAssembly.compile));
  return modules.get(name);
}
self.onmessage = async ({data}) => {
  try {
    const {checkCount, words, MAX_C_BYTES, checkEndian} = await import('./contract.mjs');
    if (data.type === 'build') {
      checkEndian();
      if (job) throw Error('Only one C program per worker.');
      job = {count: checkCount(data.count)};
      if ([data.host, data.reference].some(s => typeof s !== 'string' || new TextEncoder().encode(s).length > MAX_C_BYTES))
        throw Error('C source exceeds 16 KiB per file.');
      const api = new API({readBuffer, compileStreaming, hostWrite: write});
      api.hostLog = command => commands.push(command.trim());
      api.hostLogAsync = async (_, p) => p;
      await api.ready;
      await api.run(await api.getModule('clang'), 'clang', '--version');
      await api.run(await api.getModule('lld'), 'wasm-ld', '--version');
      toolchain = diagnostics.trim();
      diagnostics = '';
      await api.compile({input: 'host.c', contents: data.host, obj: 'host.o'});
      await api.compile({input: 'reference.c', contents: data.reference, obj: 'reference.o'});
      // Deliberately separate from API.link(): no WASI CRT, libc or canvas.
      const lld = await api.getModule('lld');
      await api.run(lld, 'wasm-ld', '--no-threads', '--no-entry',
        '--allow-undefined', '--export=plan', '--export=check',
        '--export=reference_address', '-z', 'stack-size=65536',
        '--max-memory=1048576', 'host.o', 'reference.o', '-o', 'host.wasm');
      const module = await WebAssembly.compile(api.memfs.getFileContents('host.wasm'));
      const imports = WebAssembly.Module.imports(module);
      const exports = WebAssembly.Module.exports(module);
      if (imports.length !== 1 || imports[0].module !== 'env' ||
          imports[0].name !== 'gpu_submit' || imports[0].kind !== 'function')
        throw Error('C bridge supports only the env.gpu_submit import.');
      let instance;
      instance = await WebAssembly.instantiate(module, {env: {
        gpu_submit(a, b, output, count) {
          if (!instance || job.request || count !== job.count)
            throw Error('Exactly one submission of the selected count is required.');
          const memory = instance.exports.memory;
          // Copy C inputs before returning. Keep only a checked output offset.
          job.request = {
            count,
            a: words(memory, a, count).slice(),
            b: words(memory, b, count).slice(),
            output: output >>> 0,
          };
          words(memory, output, count);
          return 0;
        }
      }});
      job.instance = instance;
      const program = instance.exports;
      if (program.plan(job.count) !== 0 || !job.request)
        throw Error('C plan refused submission or supplied no request.');
      const ref = words(program.memory, program.reference_address(), job.count).slice();
      postMessage({type: 'planned', a: job.request.a, b: job.request.b, count: job.count,
        expected: ref, diagnostics: diagnostics.trim(), toolchain, commands, imports, exports});
    } else if (data.type === 'readback') {
      if (!job?.request || job.finished || !(data.values instanceof Uint32Array) ||
          data.values.length !== job.count)
        throw Error('Unexpected C readback.');
      job.finished = true;
      const program = job.instance.exports;
      words(program.memory, job.request.output, job.count).set(data.values);
      postMessage({type: 'checked', mismatch: program.check() >>> 0});
    } else {
      throw Error('Unknown compiler request.');
    }
  } catch (error) {
    postMessage({type: 'error', message: error.message, diagnostics: diagnostics.trim(), toolchain, commands});
  }
};
