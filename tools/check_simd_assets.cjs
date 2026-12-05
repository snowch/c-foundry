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
const manifest=JSON.parse(fs.readFileSync(path.join(root,'runtime-manifest.v1.json')));
assert.equal(manifest.compiler.provenance.revision,lock.llvmRevision);
assert.equal(manifest.compiler.provenance.version,'22.1.8');assert.equal(manifest.defaultTarget,'wasm32-wasi');
console.log(`PASS pinned SIMD assets: ${all.length} files, ${Object.values(lock.files).reduce((n,f)=>n+f.bytes,0)} bytes.`);
