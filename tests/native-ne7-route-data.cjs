/* Current native course inventory, proposed presentation and actual host receipts. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
require(path.join(ROOT,'dist/native-ne7-routes.js'));
const {routes,locate,summarize}=globalThis.nativeNE7Routes;
const data=require('./native-ne7-cases.json');
const manifest=JSON.parse(read('native/examples/tests.json'));
const context=vm.createContext({window:{}});
for(const file of ['dist/course.js','dist/part9.js']) vm.runInContext(read(file),context);
const inventory=[];
const part=context.window.PART_NINE;
for(const chapter of context.window.COURSE.chapters.filter(c=>['service-frames','local-db-service'].includes(c.id))){
  for(const topic of chapter.topics){
    const native=part[chapter.id].topics[topic.id];
    assert(native.runtime==='native' && !native.browser);
    inventory.push(chapter.id+'-'+topic.id);
  }
}
assert.deepEqual(inventory,['service-frames-1','service-frames-2','service-frames-3','local-db-service-1',
  'local-db-service-2','local-db-service-3','local-db-service-4']);
assert.deepEqual(Object.keys(routes),inventory);
assert.deepEqual(Object.keys(routes),data.cases.map(c=>c.id));
assert(Object.isFrozen(routes));
const expected={
 'service-frames-1':[
 'First more: 1 · First used: 1 · First published: 0 · Ready: 1 · Next used: 35 · Payload: 34 · Clean EOF: 1',
 'First more: 1 · First used: 3 · First published: 0 · Ready: 1 · Next used: 33 · Payload: 34 · Clean EOF: 1',
 'First more: 1 · First used: 2 · First published: 0 · Ready: 1 · Next used: 34 · Payload: 34 · Clean EOF: 1',null],
 'service-frames-2':[
 'Frame 1 consumed: 3 · Frame 1 value: X · Frame 2 consumed: 3 · Frame 2 value: Y · Invalid: 1 · Invalid consumed: 2 · Preserved: Y',
 'Frame 1 consumed: 3 · Frame 1 value: X · Frame 2 consumed: 3 · Frame 2 value: Z · Invalid: 1 · Invalid consumed: 2 · Preserved: Z',
 'Frame 1 consumed: 3 · Frame 1 value: X · Frame 2 consumed: 3 · Frame 2 value: W · Invalid: 1 · Invalid consumed: 2 · Preserved: W'],
 'service-frames-3':[
 'Wire bytes: 00 0a 01 00 00 00 08 0a 03 4c 69 6e · Row ID: 8 · Name: Lin · Score: 10',
 'Wire bytes: 00 0a 01 00 00 00 08 0b 03 4c 69 6e · Row ID: 8 · Name: Lin · Score: 11',
 'Wire bytes: 00 0a 01 00 00 00 08 0c 03 4c 69 6e · Row ID: 8 · Name: Lin · Score: 12',null],
 'local-db-service-1':[
 'INSERT code: 0 · SELECT code: 1 · Row ID: 8 · Name: Lin · Score: 10 · Generation: 1',
 'INSERT code: 0 · SELECT code: 1 · Row ID: 8 · Name: Lin · Score: 11 · Generation: 1',
 'INSERT code: 0 · SELECT code: 1 · Row ID: 8 · Name: Lin · Score: 12 · Generation: 1'],
 'local-db-service-2':[
 'First submitted part: 1 · Second submitted part: 42 · Reply bytes: 00 01 00 · Requests: 1 · Clean EOF: 1',
 'First submitted part: 8 · Second submitted part: 35 · Reply bytes: 00 01 00 · Requests: 1 · Clean EOF: 1',
 'First submitted part: 7 · Second submitted part: 36 · Reply bytes: 00 01 00 · Requests: 1 · Clean EOF: 1'],
 'local-db-service-3':[
 'Clients: 2 · First replies: 1 · Second replies: 1 · Same bytes: 1 · Score: 10',
 'Clients: 2 · First replies: 1 · Second replies: 1 · Same bytes: 1 · Score: 11',
 'Clients: 2 · First replies: 1 · Second replies: 1 · Same bytes: 1 · Score: 12'],
 'local-db-service-4':[
 'Requests: 1 · Complete replies: 0 · Generation: 1 · Row ID: 8 · Name: Lin · Score: 10',
 'Requests: 1 · Complete replies: 0 · Generation: 1 · Row ID: 8 · Name: Lin · Score: 11',
 'Requests: 1 · Complete replies: 0 · Generation: 1 · Row ID: 8 · Name: Lin · Score: 12']
};
for(const c of data.cases){
  const id=c.id,route=routes[id],source=read(c.file),[a,b]=id.split(/-(?=\d$)/);
  const topic=part[a].topics[b];
  assert(Object.isFrozen(route) && Object.isFrozen(route.edits) &&
    Object.isFrozen(route.sources) && Object.isFrozen(route.flags));
  assert.equal(source,topic.files['main.c']);
  assert.equal(source,topic.code);
  assert.equal(topic.expected+'\n',c.variants[0].stdout);
  assert.equal(route.file,'main.c');
  assert.deepEqual(route.sources,c.sources);
  assert.deepEqual(route.flags,c.flags);
  assert.equal(route.input,c.input);
  assert.equal(topic.input,c.input);
  assert.deepEqual(Array.from(topic.flags),route.flags);
  assert.deepEqual(route.sources,manifest[id][0].sources.map(p=>'native/examples/'+p));
  assert.deepEqual(Object.keys(topic.files).sort(),c.sources.map(p=>path.basename(p)).sort());
  for(const p of c.sources){
    assert.equal(read(p),topic.files[path.basename(p)]);
    assert.equal(digest(read(p)),c.sourceFiles[p]);
  }
  assert.deepEqual(route.referenceModules,route.sources.slice(1).map(p=>'native/projects/tinydb/.reference/'+path.basename(p).replace('reference_','')));
  assert(route.referenceModules.every(p=>data.projectFiles[p]));
  assert.equal(route.edits[0].anchor,c.variants[1].edits[0].from);
  assert(route.ownership.includes('not your cumulative learner project'));
  assert.equal(route.checkpoint,16);
  assert.equal(route.checkpointHref,'#/capstone/tinydb-checkpoint-sixteen');
  assert.equal(route.learnerFile,'native/projects/tinydb/service.c');
  assert.equal(route.workspaceCheck,'make project PROJECT=tinydb-service');
  assert(!route.workspaceCheck.includes('REFERENCE'));
  const found=locate(id,c.file,source);
  assert(found && source.slice(found.start,found.end)===route.edits[0].anchor);
  assert.equal(found.line,source.slice(0,found.start).split('\n').length);
  assert.equal(locate(id,c.file,source.replace(route.edits[0].anchor,c.variants[1].edits[0].to)),null);
  assert.equal(locate(id,c.file,source+'\n'+route.edits[0].anchor),null);
  assert.equal(locate(id,route.learnerFile,source),null);
  assert.equal(locate(id,c.sources[1],source),null);
  assert.equal(locate(id,c.file,source,1),null);
  for(const [i,v] of c.variants.entries()){
    const run={exit:v.exit,stdout:v.stdout,stderr:'',timedOut:false,cancelled:false,stdoutTruncated:false,stderrTruncated:false};
    assert.equal(summarize(id,run),expected[id][i]);
    if(v.exit!==0) continue;
    for(const patch of [{exit:1},{timedOut:true},{cancelled:true},{stdoutTruncated:true},{stderrTruncated:true},
      {stdoutTruncated:undefined},{stderrTruncated:undefined},{timedOut:undefined},{cancelled:undefined},
      {stderr:'diagnostic'},{stdout:v.stdout+'\n'},{stdout:v.stdout+'garbage\n'}])
      assert.equal(summarize(id,{...run,...patch}),null);
  }
  assert.notEqual(expected[id][1],expected[id][2],'wrong result remains distinct');
}
assert.equal(locate('service-frames-1','native/examples/local-db-service-2/main.c',read('native/examples/local-db-service-2/main.c')),null);
assert.equal(locate('toString','bad','bad'),null);
assert.equal(summarize('toString',{}),null);
console.log('PASS exact current seven native F5 routes, all file/manifest contracts, explicit private learner ownership, selected-file and strict summary controls');
if(process.argv[2]){
  const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  assert.equal(report.base,data.base);
  assert.equal(report.manifestSha256,data.manifestSha256);
  assert.deepEqual(report.projectFiles,data.projectFiles);
  let actual=0;
  for(const compiler of Object.values(report.compilers)){
    if(!compiler.available) continue;
    assert.equal(compiler.variants.length,30);
    for(const c of data.cases){
      const observations=compiler.variants.filter(o=>o.id===c.id);
      assert.deepEqual(observations.map(o=>o.variant),[...c.variants.map(v=>v.name),'starter']);
      assert.deepEqual(observations.map(o=>o.replay),[...c.variants.map(()=>false),true]);
      for(const o of observations){
        const index=c.variants.findIndex(v=>v.name===o.variant),v=c.variants[index];
        const result=observations.find(x=>x.variant==='edited');
        assert(index>=0);
        const submitted=v.edits.reduce((s,e)=>s.replace(e.from,e.to),read(c.file));
        assert.equal(o.sourceSha256,digest(submitted));
        assert.deepEqual(o.submittedSourceHashes,{...c.sourceFiles,[c.file]:digest(submitted)});
        for(const k of ['timedOut','cancelled','stdoutTruncated','stderrTruncated']) assert.equal(o.build[k],false);
        if(v.build){
          assert.equal(o.build.exit,0);
          assert.equal(o.build.stdout,'');
          assert.equal(o.build.stderr,'');
          assert.equal(o.run.exit,v.exit);
          assert.equal(o.run.stdout,v.stdout);
          assert.equal(o.run.stderr,'');
          for(const k of ['timedOut','cancelled','stdoutTruncated','stderrTruncated']) assert.equal(o.run[k],false);
          assert.deepEqual(Object.keys(o.runFiles),c.runFiles);
          if(v.name==='wrong-result') assert.notEqual(o.run.stdout,result.run.stdout);
          actual++;
        }else{
          assert(o.build.exit>0);
          assert(o.build.stderr.length>0);
          assert.equal(o.run,undefined);
        }
        assert.equal(summarize(c.id,o.run),expected[c.id][index]);
      }
    }
  }
  assert(actual>0);
  console.log('PASS presentation and exact literal result checks of '+actual+' actual native host program receipts; no guest or checkpoint completion claim');
}
