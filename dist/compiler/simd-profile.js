// Opt-in C17 wasm32-wasi SIMD128 profile. The ordinary compiler and workspace
// are intentionally unchanged. These are independently pinned local assets.
const SIMD_PROFILE = 'wasm-simd128';
// Receipts also checked by tools/check_simd_assets.cjs. Verify online bytes
// even before a verified release service worker controls the page.
const SIMD_ASSET_RECEIPTS = {
  "runtime-manifest.v1.json": {
    "bytes": 876,
    "sha256": "1420808d0391ff2d8a2fdf2a9f6bbce8f728e06b1ed1651029ed80b226101444"
  },
  "clang-wasm-toolchain.global.js": {
    "bytes": 297894,
    "sha256": "dfc2459e4e99d2b3e57485c68a129b4ebb1e7e24c0f8d15a070e114a029831f5"
  },
  "wasm_simd128.h": {
    "bytes": 83675,
    "sha256": "93a4905ac462809f5a5d970286e0ef7cca11b27726c2e8461304e7bc701f9db7"
  },
  "bin/clang.wasm.gz": {
    "bytes": 15721977,
    "sha256": "b1174438d9a67b7ff11e623541b9a0572c024a9e798084b9b021dd9da2da0874"
  },
  "bin/lld.wasm.gz": {
    "bytes": 7837837,
    "sha256": "f842a9b5df3c6d326f0260bfd313c11c2e22bc8b8ae0387deede9a4af55779cd"
  },
  "bin/memfs.wasm.gz": {
    "bytes": 38702,
    "sha256": "cbca9e27ceafbca840603a39fc71e4f83bfb085237c8eab84fd0401ac76806c7"
  },
  "bin/sysroot.tar.gz": {
    "bytes": 5401380,
    "sha256": "195e8083bace1baf86014f134a210db354cd77825988eaac7d262161cf496c4f"
  }
};
let simdFetchInstalled=false;
let simdToolchain;
function supportsWasmSimd128() {
  // A valid standard SIMD128 function: i8x16.splat followed by i8x16.bitmask.
  // This is only an engine capability probe, never evidence of learner C.
  return WebAssembly.validate(new Uint8Array([
    0,97,115,109,1,0,0,0,1,6,1,96,1,127,1,127,3,2,1,0,
    7,8,1,4,109,97,115,107,0,0,10,10,1,8,0,32,0,253,15,253,100,11
  ]));
}
function simdAssetUrl(name) {
  return new URL('simd/'+name, self.location.href).href;
}
async function verifySimdAsset(name, response) {
  if(!response.ok)throw new Error(`Could not load SIMD compiler asset ${name} (${response.status}).`);
  const receipt=SIMD_ASSET_RECEIPTS[name];
  if(!receipt)throw new Error(`Unpinned SIMD compiler asset ${name}.`);
  const bytes=await response.arrayBuffer();
  const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(bytes.byteLength!==receipt.bytes||actual!==receipt.sha256)throw new Error(`SIMD compiler asset ${name} did not match its pinned bytes.`);
  return bytes;
}
function installSimdFetchVerification() {
  if(simdFetchInstalled)return;
  const original=self.fetch.bind(self),base=simdAssetUrl('');
  self.fetch=async (resource,options)=>{
    const link=new URL(typeof resource==='string'||resource instanceof URL?resource:resource.url,self.location.href).href;
    if(!link.startsWith(base))return original(resource,options);
    const name=link.slice(base.length);
    if(!Object.hasOwn(SIMD_ASSET_RECEIPTS,name))throw new Error(`Unpinned SIMD compiler asset ${name}.`);
    const response=await original(resource,options),bytes=await verifySimdAsset(name,response);
    return new Response(bytes,{status:response.status,headers:response.headers});
  };
  simdFetchInstalled=true;
}
async function getSimdToolchain() {
  if (!simdToolchain) simdToolchain=(async()=>{
    installSimdFetchVerification();
    // The verified IIFE is imported from its checked local bytes. No CDN is
    // consulted and no compiler process runs on a server.
    if(!self.clangWasmToolchain){
      const script=await (await fetch(simdAssetUrl('clang-wasm-toolchain.global.js'))).arrayBuffer();
      const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
      try{importScripts(url);}finally{URL.revokeObjectURL(url);}
    }
    let tools;
    try{
      tools=await self.clangWasmToolchain.createToolchain({baseUrl:simdAssetUrl('')});
      // Finish loading the pinned linker before the first compiling stage so
      // an asset failure is distinguished from a learner compile error.
      await tools.runtime.getModule(tools.runtime.assetUrls.lld);
      const header=await (await fetch(simdAssetUrl('wasm_simd128.h'))).arrayBuffer();
      tools.addFile('lib/clang/22/include/wasm_simd128.h',new Uint8Array(header));
      return tools;
    }catch(error){tools?.dispose();throw error;}
  })();
  try{return await simdToolchain;}catch(error){simdToolchain=undefined;throw error;}
}
async function compileAndRunSimd(data, entries, report) {
  const tools=await getSimdToolchain();
  report('compiling');
  // cc1 uses the target-feature spelling of the clang driver flag -msimd128.
  // O0 and explicit intrinsics keep instruction choice inspectable. Do not
  // enable native x86 SIMD compatibility-header or architecture macros.
  const flags=['-target-feature','+simd128','-std=c17','-O0','-Wall','-Wextra','-fno-common'];
  return tools.lock(async()=>{
    const runtime=tools.runtime;
    // Single-translation-unit profile: all current lesson examples use this
    // bounded surface. No previous auxiliary files can affect a later run.
    const compiled=await tools.captureCompilerOutput(async()=>{
      // Always compile the current source into a fresh object, even if it is
      // textually identical to the preceding request. Directly invoke LLD so
      // the memory maximum is present in the artifact, not an unused JS option.
      await runtime.compile({input:'main.c',code:entries[0][1],obj:'main.o',language:'C',compileArgs:flags});
      const lld=await runtime.getModule(runtime.assetUrls.lld);
      await runtime.run(lld,true,'wasm-ld','--export-dynamic','--max-memory=134217728','-z','stack-size=1048576',
        '-Llib/wasm32-wasi/noeh','-Llib/wasm32-wasi','lib/wasm32-wasi/crt1.o','main.o','-lc','-lc++','-lc++abi','-lm',
        '-Llib/clang/22/lib/wasi','-lclang_rt.builtins-wasm32','-o','main.wasm');
      const bytes=Uint8Array.from(runtime.memfs.getFileContents('main.wasm'));
      return {bytes,wasm:await WebAssembly.compile(bytes),target:'wasm32-wasi',format:'wasi-core-wasm',language:'C',fileName:'main.wasm'};
    });
    const diagnostics=self.clangWasmToolchain.compilerDiagnostics(compiled.raw).join('\n').slice(0,100000);
    if(compiled.error){compiled.error.diagnostics=diagnostics;throw compiled.error;}
    const artifact=compiled.result;
    const results=[];
    for(const test of data.tests||[{input:data.input||''}]){
      report('running');
      let provided=false, actual='',outputSize=0;
      const output=chunk=>{outputSize+=chunk.length;if(outputSize>100000)throw new Error('Output limit reached (100 KB). Check your loop.');actual+=chunk;};
      let execution;
      try{execution=await tools.execute(artifact,{
        stdin:()=>{if(provided)return null;provided=true;return test.input||null;},
        stdout:output,stderr:output
      });}catch(error){error.diagnostics=diagnostics;error.output=actual;throw error;}
      if(execution.exitCode!==0){const error=new Error(`Program exited with code ${execution.exitCode}.`);error.diagnostics=diagnostics;error.output=actual;throw error;}
      actual=actual.trim();results.push({actual,expected:test.expected,pass:test.expected===undefined?null:actual===test.expected.trim(),name:test.name});
    }
    const bytes=new Uint8Array(artifact.bytes);
    const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
    return {type:'done',results,diagnostics,target:{engine:true,profile:SIMD_PROFILE,compiler:'Clang/LLD 22.1.8',triple:'wasm32-wasi',flags,sha256},artifactBytes:bytes};
  });
}
