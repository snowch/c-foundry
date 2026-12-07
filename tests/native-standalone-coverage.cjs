// Exact actual current core coverage: independently fixed 63 enrollment,
// no pending SIMD/core-route import and no simulated native execution.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const expected=`files-bytes-1 typed-transactions-2 reliability-1 os-mapping-1 os-mapping-2 threads-1 threads-2 threads-3 coordination-1 coordination-2 coordination-3 persistence-3 persistence-4 persistence-6 recovery-4 concurrent-storage-1 concurrent-storage-2 concurrent-storage-3 concurrent-storage-4 maintenance-2 ship-5 ship-6 ship-7 c-guarantees-8 c-guarantees-9 c-guarantees-10 portable-c-1 portable-c-4 portable-c-9 hardening-tinydb-2 os-processes-1 os-processes-2 os-fd-io-1 os-fd-io-2 os-readiness-1 os-readiness-2 os-readiness-3 os-ipc-2 os-ipc-3 os-loopback-1 os-loopback-2 os-loopback-3 atomics-1 atomics-2 atomics-3 atomics-4 multi-client-1 multi-client-3 isolation-1 typed-transactions-1 typed-transactions-3 bounded-coordinator-1 bounded-coordinator-2 bounded-coordinator-3 snapshot-workers-1 snapshot-workers-2 service-frames-1 service-frames-2 service-frames-3 local-db-service-1 local-db-service-2 local-db-service-3 local-db-service-4`.split(' ');
assert.equal(expected.length,63);assert.equal(new Set(expected).size,63);
const sourceIndex=JSON.parse(fs.readFileSync('dist/assets/browser-linux-sources.json')),manifest=JSON.parse(fs.readFileSync('native/examples/tests.json'));
assert.equal(sourceIndex.format,1);assert.equal(Object.keys(sourceIndex.files).length,900);assert.equal(Object.keys(manifest).length,320);
assert.deepEqual(JSON.parse(fs.readFileSync('dist/assets/native-example-cases.json')),manifest);
const w=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/c-foundry/#/course',runScripts:'outside-only'}).window;
try{
 for(const f of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','native-ne3-routes','native-editor-ne4','native-ne5-routes','native-ne6-routes','native-ne7-routes','native-ne3-ne7-adapter','readings','execution'])w.eval(fs.readFileSync('dist/'+f+'.js','utf8'));
 const routes=[],enrolled=[],editable=new Set();
 for(const chapter of w.COURSE.chapters)for(const topic of chapter.topics){
  const id=chapter.id+'-'+topic.id;routes.push(id);
  const html=w.authoredLessons.render(chapter,topic);
  const match=html.match(/data-native-pilot="([^"]+)"/g)||[];
  assert.ok(match.length<=1,'duplicate native editor '+id);
  if(match.length){assert.equal(match[0],'data-native-pilot="'+id+'"');enrolled.push(id);}
 }
 assert.equal(routes.length,320);assert.equal(new Set(routes).size,320);
 assert.deepEqual(enrolled.sort(),expected.slice().sort());
 for(const id of expected){
  const files=id==='coordination-2'?['queue.h']:id==='concurrent-storage-2'?['main.c','queue.h']:['main.c'];
  for(const file of files){const p='native/examples/'+id+'/'+file;assert.equal(sourceIndex.files[p],fs.readFileSync(p,'utf8'));editable.add(p);}
  assert.equal(manifest[id].length,1);
  for(const src of manifest[id][0].sources){const p='native/examples/'+src;assert.equal(sourceIndex.files[p],fs.readFileSync(p,'utf8'));}
 }
 assert.equal(editable.size,64);
 for(let n=1;n<=8;n++){const id="building-libraries-"+n;assert.ok(routes.includes(id)&&!enrolled.includes(id));for(const src of manifest[id][0].sources){const p="native/examples/"+src;assert.equal(sourceIndex.files[p],fs.readFileSync(p,"utf8"));}}
 for(const excluded of ['multi-client-2','isolation-2','isolation-3','files-bytes-7','ship-8'])assert.ok(routes.includes(excluded)&&!enrolled.includes(excluded));
 console.log('PASS exact actual core320 routes, 63 editor enrollment, 64 selected source strings, all ordered manifest TU source strings, five preserved exclusions, source index900; eight separate multi-file mutable library-workspace routes; no guest result');
}finally{w.close();}
