/* Pure route-data checks; optional actual host observations, no browser claim. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
require(path.join(ROOT, 'dist/native-ne5-routes.js'));
const {routes, locate, summarize} = globalThis.nativeNE5Routes;
const cases = require('./native-ne5-cases.json');
const summaries = {
  'atomics-1': [
    'Relaxed total: 4000 · Sequential total: 4000 · Expected: 4000 · Separate total: 1 · Loaded values (sorted): 0,0 · RMW total: 2 · RMW previous (sorted): 0,1',
    'Relaxed total: 1000 · Sequential total: 1000 · Expected: 1000 · Separate total: 1 · Loaded values (sorted): 0,0 · RMW total: 2 · RMW previous (sorted): 0,1'],
  'atomics-2': [
    'Previous: 0 · Current: 7 · SC trials: 40 · Both zero: 0',
    'Previous: 2 · Current: 9 · SC trials: 40 · Both zero: 0',
    'Previous: 0 · Current: 7 · SC trials: 10 · Both zero: 0'],
  'atomics-3': ['Published: 42 · Twice: 84', 'Published: 17 · Twice: 34',
    'Published: 42 · Twice: 84', 'Published: 17 · Twice: 51'],
  'atomics-4': ['Local volatile: 3 · Atomic total: 4000',
    'Local volatile: 5 · Atomic total: 4000', null],
  'multi-client-1': [
    'Replies by ID (sorted): 1:1,2:2,1:3,2:4,1:5,2:6,1:7,2:8 · Clients: 2 · Scheduled: 8 · Unique: 1 · Session order: 1 · Replies match: 1 · Owner total: 36',
    'Replies by ID (sorted): 1:1,2:2,1:3,2:4,1:5,2:6 · Clients: 2 · Scheduled: 6 · Unique: 1 · Session order: 1 · Replies match: 1 · Owner total: 21'],
  'multi-client-3': [
    'Queue bound: 4 · Full: 1 · Timed out: 1 · Closed: 1 · FIFO: 1 · Drained: 1 · Open try: 1 · Open expired: 1 · First: 1 · Next: 1 · Replay old reply: 1 · Conflict preserved: 1 · Invalid preserved: 1 · State: 8',
    'Queue bound: 2 · Full: 1 · Timed out: 1 · Closed: 1 · FIFO: 1 · Drained: 1 · Open try: 1 · Open expired: 1 · First: 1 · Next: 1 · Replay old reply: 1 · Conflict preserved: 1 · Invalid preserved: 1 · State: 8',
    'Queue bound: 1 · Full: 1 · Timed out: 1 · Closed: 1 · FIFO: 1 · Drained: 1 · Open try: 1 · Open expired: 1 · First: 1 · Next: 1 · Replay old reply: 1 · Conflict preserved: 1 · Invalid preserved: 1 · State: 8', null],
  'isolation-1': [
    'Observations: 2000 · Consistent: 1 · Final a: 100 · Final b: 0 · Final total: 100 · Separate reads (controlled): 100,1 · Mixed total: 101 · Paired after (controlled): 99,1 · Paired total: 100',
    'Observations: 2000 · Consistent: 1 · Final a: 90 · Final b: 10 · Final total: 100 · Separate reads (controlled): 90,11 · Mixed total: 101 · Paired after (controlled): 89,11 · Paired total: 100']
};
assert.deepEqual(Object.keys(routes), cases.map(c=>c.route.replace('/','-')));
assert(Object.isFrozen(routes));
for (const c of cases) {
  const id = c.route.replace('/','-');
  const route = routes[id];
  assert(Object.isFrozen(route) && route.file === c.file && route.prediction && route.explain);
  const file = 'native/examples/'+id+'/'+c.file;
  const source = fs.readFileSync(path.join(ROOT,file),'utf8');
  assert.equal(route.edits.length,c.variants[1].edits.length);
  for (const [i, e] of c.variants[1].edits.entries()) {
    assert.equal(route.edits[i].anchor,e.from);
    const found = locate(id,file,source,i);
    assert(found && source.slice(found.start,found.end) === e.from);
    assert.equal(found.line, source.slice(0,found.start).split('\n').length);
    assert.equal(locate(id,file,source.replace(e.from,e.to),i),null,'stale anchor');
    assert.equal(locate(id,file,source+'\n'+e.from,i),null,'ambiguous anchor');
    assert.equal(locate(id,'native/examples/'+id+'/README.md',source,i),null,'wrong file');
  }
  if (route.separate.length) {
    const e = c.variants[2].edits[0];
    assert.equal(route.separate[0].anchor,e.from);
    const found = locate(id,file,source,0,true);
    assert(found && source.slice(found.start,found.end) === e.from);
  }
  for (const [i,v] of c.variants.entries()) {
    const run = {exit:v.exit, stdout:v.stdout, stderr:'', timedOut:false, cancelled:false,
      stdoutTruncated:false, stderrTruncated:false};
    assert.equal(summarize(id,run),summaries[id][i],id+' '+v.name);
    if (v.exit !== 0) continue;
    for (const patch of [
      {exit:1}, {timedOut:true}, {cancelled:true}, {stdoutTruncated:true},
      {stderrTruncated:true}, {stderr:'warning'}, {stdout:'unexpected'},
      {stdout:v.stdout+'\n'}, {stdout:v.stdout+'unrecognized\n'}
    ]) assert.equal(summarize(id,{...run,...patch}),null,id+' failed/incomplete');
    // Each absent or non-boolean flag fails closed, even with the otherwise
    // exact successful stdout. No defaulting on omission or false-like values.
    for (const flag of ['stdoutTruncated','stderrTruncated','timedOut','cancelled']) {
      const missing = {...run};
      delete missing[flag];
      assert.equal(summarize(id,missing),null,id+' missing '+flag);
      for (const value of [null,0,1,'false','',true,undefined,[],{}]) {
        assert.equal(summarize(id,{...run,[flag]:value}),null,id+' malformed/incomplete '+flag);
      }
    }
  }
}
const sibling = fs.readFileSync(path.join(ROOT,'native/examples/multi-client-1/queue.h'),'utf8');
assert(sibling.includes('WORK_CAP = 4'));
assert.equal(locate('multi-client-3','native/examples/multi-client-1/queue.h',sibling),null);
assert.equal(locate('toString','bad','text'),null);
assert.equal(summarize('toString',{exit:0,stdout:'',stderr:''}),null);
assert.equal(locate('atomics-1','native/examples/atomics-1/main.c','',-1),null);
console.log('PASS seven NE5 route entries, unique and separate anchors, wrong file/route guards, literal summaries, explicit complete boolean metadata and incomplete/failure controls (data only)');
if (process.argv[2]) {
  const report = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  let actual=0, builds=0;
  const checkComplete = stage => {
    for (const flag of ['stdoutTruncated','stderrTruncated','timedOut','cancelled'])
      assert.equal(stage[flag],false,'actual stage has complete boolean metadata: '+flag);
  };
  for (const compiler of Object.values(report.compilers)) {
    if(!compiler.available) continue;
    assert(compiler.variants.length===20);
    for(const observation of compiler.variants) {
      const c = cases.find(x=>x.route===observation.route);
      const i = c.variants.findIndex(x=>x.name===observation.variant);
      assert(i>=0);
      const id=c.route.replace('/','-');
      checkComplete(observation.build);
      builds++;
      if(!observation.runs) {
        assert.equal(observation.status,'build-failed');
        assert.equal(summarize(id,undefined),null);
        continue;
      }
      for(const run of observation.runs) {
        checkComplete(run);
        assert.equal(summarize(id,run),summaries[id][i]);
        actual++;
      }
    }
  }
  assert(actual>0);
  console.log('PASS independent summary expectations on '+actual+' actual host runs and explicit complete metadata for '+builds+' actual builds and all runs (not browser evidence)');
}
