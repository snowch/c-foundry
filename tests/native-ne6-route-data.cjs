/* Source inventory, route-data presentation and actual host receipt checks. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
require(path.join(ROOT,'dist/native-ne6-routes.js'));
const {routes,locate,summarize}=globalThis.nativeNE6Routes;
const data=require('./native-ne6-cases.json');
const manifest=JSON.parse(read('native/examples/tests.json'));
const context=vm.createContext({window:{}});
for(const file of ['dist/course.js','dist/part9.js']) vm.runInContext(read(file),context);
const chapters=context.window.COURSE.chapters;
const part=context.window.PART_NINE;
const sourceChapters=['typed-transactions','bounded-coordinator','snapshot-workers'];
const inventory=[];
for(const chapter of chapters.filter(c=>sourceChapters.includes(c.id))){
  for(const topic of chapter.topics){
    const native=part[chapter.id].topics[topic.id];
    assert(native.runtime==='native' && !native.browser);
    inventory.push(chapter.id+'-'+topic.id);
  }
}
assert.deepEqual(inventory,['typed-transactions-1','typed-transactions-2','typed-transactions-3',
  'bounded-coordinator-1','bounded-coordinator-2','bounded-coordinator-3','snapshot-workers-1','snapshot-workers-2']);
assert.deepEqual(Object.keys(routes),inventory.filter(id=>id!=='typed-transactions-2'));
assert.deepEqual(Object.keys(routes),data.cases.map(c=>c.id));
assert(Object.isFrozen(routes));
assert.match(routes['typed-transactions-3'].prediction,/Which query results change.*retained snapshot still contain Lin/);
assert.match(routes['typed-transactions-3'].explain,/still contains Lin’s row;.*excluding Lin only from the old query results/);
assert.match(routes['typed-transactions-3'].explain,/DB_SELECT_SCORE_FIRST chooses the first predicate to evaluate, not the returned row order/);
assert.match(routes['typed-transactions-3'].explain,/full copied rows in ascending ID/);
assert.match(routes['bounded-coordinator-1'].explain,/coordinator retains its own admitted copy of the request/);
assert.match(routes['snapshot-workers-2'].edits[0].instruction,/portable-mode analytics call and the separate scalar loop\/oracle/);
assert.match(routes['snapshot-workers-2'].explain,/db_parallel_analytics call uses DB_COLUMN_PORTABLE/);
const expected={
 'typed-transactions-1':[
 'Old generation: 0 · Old storage IDs: 30,10,50 · Fresh generation: 1 · Fresh storage IDs: 30,50,42 · Last score: 88',
 'Old generation: 0 · Old storage IDs: 30,10,50 · Fresh generation: 1 · Fresh storage IDs: 30,50,42 · Last score: 89',
 'Old generation: 0 · Old storage IDs: 30,10,50 · Fresh generation: 1 · Fresh storage IDs: 30,50,42 · Last score: 87',
 null,null],
 'typed-transactions-3':[
 'Old generation: 0 · Old sum: 170 · Old sorted IDs: 10,30 · Fresh generation: 1 · Fresh sum: 179 · Fresh sorted IDs: 30,42',
 'Old generation: 0 · Old sum: 90 · Old sorted IDs: 30 · Fresh generation: 1 · Fresh sum: 179 · Fresh sorted IDs: 30,42',
 'Old generation: 0 · Old sum: 171 · Old sorted IDs: 10,30 · Fresh generation: 1 · Fresh sum: 179 · Fresh sorted IDs: 30,42'],
 'bounded-coordinator-1':[
 'Ticket: 1 · Success: 1 · Old generation: 0 · Old sum: 170 · Fresh generation: 1 · Fresh sum: 179',
 'Ticket: 1 · Success: 1 · Old generation: 0 · Old sum: 170 · Fresh generation: 1 · Fresh sum: 180',
 'Ticket: 1 · Success: 1 · Old generation: 0 · Old sum: 170 · Fresh generation: 1 · Fresh sum: 178'],
 'bounded-coordinator-2':[
 'Admitted: 4 · Full: 1 · Final generation: 4',
 'Admitted: 3 · Full: 0 · Final generation: 3',
 'Admitted: 4 · Full: 0 · Final generation: 4'],
 'bounded-coordinator-3':[
 'Admitted: 2 · Exhausted: 1 · Stale rejected: 1 · Generation: 2',
 'Admitted: 3 · Exhausted: 0 · Stale rejected: 1 · Generation: 3',
 'Admitted: 1 · Exhausted: 2 · Stale rejected: 1 · Generation: 1'],
 'snapshot-workers-1':[
 'Generation: 0 · Cut: 4 · Two jobs: 1 · Masks: 5,10,1 · IDs: 30,50,60,80,90 · Count: 5 · Sum: 425 · Min: 80 · Max: 90',
 'Generation: 0 · Cut: 4 · Two jobs: 1 · Masks: 5,11,1 · IDs: 30,50,40,60,80,90 · Count: 6 · Sum: 525 · Min: 80 · Max: 100',
 'Generation: 0 · Cut: 4 · Two jobs: 1 · Masks: 0,10,1 · IDs: 60,80,90 · Count: 3 · Sum: 245 · Min: 80 · Max: 85'],
 'snapshot-workers-2':[
 'Rows: 7 · Cut: 0 · Two jobs: 0 · Selected: 3 · Sum: 260 · Oracle: 1',
 'Rows: 8 · Cut: 4 · Two jobs: 1 · Selected: 4 · Sum: 345 · Oracle: 1',
 'Rows: 9 · Cut: 4 · Two jobs: 1 · Selected: 5 · Sum: 425 · Oracle: 1']
};
for(const c of data.cases){
  const id=c.id, route=routes[id], source=read(c.file), [a,b]=id.split(/-(?=\d$)/);
  const topic=part[a].topics[b];
  assert(Object.isFrozen(route) && Object.isFrozen(route.edits));
  assert.equal(source,topic.files['main.c']);
  assert.equal(topic.code,source);
  assert.equal(topic.expected+'\n',c.variants[0].stdout);
  assert.equal(route.file,'main.c');
  assert.deepEqual(route.sources,c.sources);
  assert.deepEqual(route.flags,c.flags);
  assert.equal(route.input,c.input);
  assert.deepEqual(route.sources,manifest[id][0].sources.map(p=>'native/examples/'+p));
  assert.deepEqual(route.referenceModules,route.sources.slice(1).map(p=>'native/projects/tinydb/.reference/'+path.basename(p).replace('reference_','')));
  assert(route.referenceModules.every(p=>data.projectFiles[p]));
  assert.equal(route.edits[0].anchor,c.variants[1].edits[0].from);
  assert(route.ownership.includes('not your cumulative learner project'));
  const transaction=id.startsWith('typed-');
  assert.equal(route.checkpoint,transaction?12:13);
  assert.equal(route.learnerFile,'native/projects/tinydb/'+(transaction?'transaction':'coordinator')+'.c');
  assert.equal(route.workspaceCheck,'make project PROJECT=tinydb-'+(transaction?'transaction':'coordinator'));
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
  assert.notEqual(expected[id][1],expected[id][2],'wrong-result remains distinct');
}
assert.equal(locate('typed-transactions-2','native/examples/typed-transactions-2/main.c',read('native/examples/typed-transactions-2/main.c')),null);
assert.equal(locate('typed-transactions-1','native/examples/bounded-coordinator-1/main.c',read('native/examples/bounded-coordinator-1/main.c')),null);
assert.equal(locate('toString','bad','bad'),null);
assert.equal(summarize('toString',{}),null);
console.log('PASS exact current native inventory, seven route data entries, source/manifest contracts, private learner ownership, wrong-file/edit and summary controls (no guest claim)');
if(process.argv[2]){
  const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  assert.equal(report.base,data.base);
  let actual=0;
  for(const compiler of Object.values(report.compilers)){
    if(!compiler.available) continue;
    assert.equal(compiler.variants.length,30);
    for(const observation of compiler.variants){
      const c=data.cases.find(c=>c.id===observation.id);
      const index=c.variants.findIndex(v=>v.name===observation.variant);
      assert(index>=0);
      assert.equal(summarize(c.id,observation.run),expected[c.id][index]);
      if(observation.run) actual++;
    }
  }
  assert(actual>0);
  console.log('PASS presentation of '+actual+' actual native host results; no guest or checkpoint completion claim');
}
