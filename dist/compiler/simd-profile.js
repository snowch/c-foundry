// Opt-in C17 wasm32-wasi SIMD128 profile. The ordinary compiler and workspace
// are intentionally unchanged. These are independently pinned local assets.
const SIMD_PROFILE = 'wasm-simd128';
const simdAssets = new Map();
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
async function simdAsset(name) {
  if (!simdAssets.has(name)) simdAssets.set(name, (async()=>{
    const response=await fetch(simdAssetUrl(name));
    if(!response.ok) throw new Error(`Could not load SIMD compiler asset ${name} (${response.status}).`);
    return response.arrayBuffer();
  })());
  try{return await simdAssets.get(name);}catch(error){simdAssets.delete(name);throw error;}
}
async function getSimdToolchain() {
  if (!simdToolchain) simdToolchain=(async()=>{
    // The shipped IIFE and all of its compiler assets are served from this
    // release's own directory, never a CDN. No compiler program runs on a server.
    importScripts('simd/clang-wasm-toolchain.global.js');
    const tools=await self.clangWasmToolchain.createToolchain({baseUrl:simdAssetUrl('')});
    // Finish loading the pinned linker before the first compiling stage so an
    // asset failure is correctly distinguished from a learner compile error.
    await tools.runtime.getModule(tools.runtime.assetUrls.lld);
    const header=await simdAsset('wasm_simd128.h');
    tools.addFile('lib/clang/22/include/wasm_simd128.h',new Uint8Array(header));
    return tools;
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
    // Do not reuse even an identical previous object or a previous failure.
    runtime.lastBuildKey='';
    const compiled=await tools.captureCompilerOutput(()=>runtime.compileArtifact(data.files?.['main.c']??data.code,{
      language:'C', fileName:'main.c', compileArgs:flags,
      workspaceFiles:entries.filter(([path])=>path!=='main.c').map(([path,content])=>({path,content}))
    }));
    const diagnostics=self.clangWasmToolchain.compilerDiagnostics(compiled.raw).join('\n');
    if(compiled.error){compiled.error.diagnostics=diagnostics;throw compiled.error;}
    const artifact=compiled.result;
    const results=[];
    for(const test of data.tests||[{input:data.input||''}]){
      report('running');
      let provided=false, actual='',outputSize=0;
      const output=chunk=>{outputSize+=chunk.length;if(outputSize>100000)throw new Error('Output limit reached (100 KB). Check your loop.');actual+=chunk;};
      const execution=await tools.execute(artifact,{
        stdin:()=>{if(provided)return null;provided=true;return test.input||null;},
        stdout:output,stderr:output, maxWasmMemoryBytes:128*1024*1024
      });
      if(execution.exitCode!==0){const error=new Error(`Program exited with code ${execution.exitCode}.`);error.diagnostics=diagnostics;error.output=actual;throw error;}
      actual=actual.trim();results.push({actual,expected:test.expected,pass:test.expected===undefined?null:actual===test.expected.trim(),name:test.name});
    }
    const bytes=new Uint8Array(artifact.bytes);
    const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
    return {type:'done',results,diagnostics,target:{engine:true,profile:SIMD_PROFILE,compiler:'Clang/LLD 22.1.8',triple:'wasm32-wasi',flags,sha256},artifactBytes:bytes};
  });
}
