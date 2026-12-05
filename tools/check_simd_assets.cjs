// Verify the vendored immutable profile rather than downloading at build time.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../dist/compiler/simd');
const lock=JSON.parse(fs.readFileSync(path.join(root,'asset-lock.json'),'utf8'));
const all=fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.relative(root,path.join(e.parentPath||e.path,e.name)).split(path.sep).join('/')).filter(p=>p!=='asset-lock.json').sort();
assert.deepEqual(all,Object.keys(lock.files).sort(),'Every vendored file must be pinned');
for(const [name,receipt] of Object.entries(lock.files)){
 const bytes=fs.readFileSync(path.join(root,name));assert.equal(bytes.length,receipt.bytes,name);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),receipt.sha256,name);
}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'runtime-manifest.v1.json')));
assert.equal(manifest.compiler.provenance.revision,lock.llvmRevision);
assert.equal(manifest.compiler.provenance.version,'22.1.8');assert.equal(manifest.defaultTarget,'wasm32-wasi');
console.log(`PASS pinned SIMD assets: ${all.length} files, ${Object.values(lock.files).reduce((n,f)=>n+f.bytes,0)} bytes.`);
