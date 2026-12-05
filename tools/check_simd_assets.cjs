// Verify the vendored immutable profile rather than downloading at build time.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../dist/compiler/simd');
const lock=JSON.parse(fs.readFileSync(path.join(root,'asset-lock.json'),'utf8'));
const all=fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.relative(root,path.join(e.parentPath||e.path,e.name)).split(path.sep).join('/')).filter(p=>p!=='asset-lock.json').sort();
assert.deepEqual(all,Object.keys(lock.files).sort(),'Every vendored file must be pinned');
for(const [name,receipt] of Object.entries(lock.files)){
 const bytes=fs.readFileSync(path.join(root,name));assert.equal(bytes.length,receipt.bytes,name);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),receipt.sha256,name);
}
const wrapper=fs.readFileSync(path.resolve(root,'../simd-profile.js'),'utf8');
const receipts=JSON.parse(wrapper.match(/const SIMD_ASSET_RECEIPTS = (\{[\s\S]*?\n\});/)[1]);
for(const name of ['runtime-manifest.v1.json','clang-wasm-toolchain.global.js','wasm_simd128.h','bin/clang.wasm.gz','bin/lld.wasm.gz','bin/memfs.wasm.gz','bin/sysroot.tar.gz'])assert.deepEqual(receipts[name],lock.files[name],name+' runtime receipt');
assert.equal(Object.keys(receipts).length,7);
const zlib=require('node:zlib');
const memfs=fs.readFileSync(path.join(root,'bin/memfs.wasm.gz'));
assert.deepEqual(memfs,fs.readFileSync(path.resolve(root,'../memfs.gz')),'Unchanged already-qualified memfs only');
const rawMemfs=zlib.gunzipSync(memfs);assert.equal(rawMemfs.length,lock.memfsOrigin.rawBytes);assert.equal(crypto.createHash('sha256').update(rawMemfs).digest('hex'),lock.memfsOrigin.rawSha256);
const tar=zlib.gunzipSync(fs.readFileSync(path.join(root,'bin/sysroot.tar.gz'))),entries=[];
for(let offset=0;offset+512<=tar.length;){const field=(at,n)=>tar.subarray(offset+at,offset+at+n).toString('utf8').replace(/\0.*$/s,'');const name=field(0,100),prefix=field(345,155);if(!name)break;const full=(prefix?prefix+'/':'')+name;entries.push(full);const size=parseInt(field(124,12),8);assert.ok(Number.isSafeInteger(size)&&size>=0);offset+=512+Math.ceil(size/512)*512;}
assert.equal(entries.length,lock.sysrootDerivation.entries);
for(const name of entries.filter(n=>n.startsWith('include/c++/')))assert.ok(['include/c++/','include/c++/v1/','include/c++/v1/ext/'].includes(name),name+' unexpected C++ header');
for(const name of ['stdio.h','stdlib.h','stdint.h','inttypes.h','stddef.h'])assert.ok(entries.some(p=>p.endsWith('/'+name)),name+' required C header');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'runtime-manifest.v1.json')));
assert.equal(manifest.compiler.provenance.revision,lock.llvmRevision);
assert.equal(manifest.compiler.provenance.version,'22.1.8');assert.equal(manifest.defaultTarget,'wasm32-wasi');
console.log(`PASS pinned SIMD assets: ${all.length} files, ${Object.values(lock.files).reduce((n,f)=>n+f.bytes,0)} bytes.`);
