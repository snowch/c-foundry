#!/usr/bin/env node
// Verify proposed learner data against the complete originals and independently
// specified edits/expectations; summaries are tested on actual native receipts.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
require(path.join(root, 'dist/native-ne3-routes.js'));
const {routes, locate, summarize} = globalThis.nativeNE3Routes;
const cases = require('./native-ne3-cases.json');
const receiptPath = process.argv[2];
assert.ok(receiptPath, 'Usage: node tests/native-ne3-route-data.cjs <actual-host-receipts.json>');
const report = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
assert.equal(report.kind, 'host-native-only');
const entries = Object.values(report.compilers).filter(compiler=>compiler.available);
assert.ok(entries.length, 'No available compilers in actual receipts');
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
assert.deepEqual(Object.keys(routes).sort(), cases.map(c=>c.route.replace('/','-')).sort());
for(const c of cases) {
  const id = c.route.replace('/','-');
  const route = routes[id];
  const source = fs.readFileSync(path.join(root,'native/examples',id,c.file),'utf8');
  assert.equal(sha(source),c.sourceFiles[c.file]);
  assert.equal(route.file,c.file);
  assert.ok(route.prediction && route.explain);
  const edited = c.variants.find(v=>v.name==='edited');
  assert.equal(route.edits.length,edited.edits.length);
  let draft=source;
  for(const [i,edit] of edited.edits.entries()) {
    assert.equal(route.edits[i].anchor,edit.from);
    assert.ok(route.edits[i].instruction);
    const selection=locate(id,draft,i);
    assert.ok(selection);
    assert.equal(draft.slice(selection.start,selection.end),edit.from);
    assert.equal(selection.line,draft.slice(0,selection.start).split('\n').length);
    assert.equal(locate(id,draft.replace(edit.from,''),i),null);
    assert.equal(locate(id,draft+'\n'+edit.from,i),null);
    draft=draft.replace(edit.from,edit.to);
  }
  assert.notEqual(sha(draft),sha(source));
  if(id==='portable-c-9') assert.equal(c.variants[0].stdout,edited.stdout);
  for(const compiler of entries) {
    const receipts=compiler.variants.filter(v=>v.route===c.route);
    assert.equal(receipts.length,c.variants.length);
    for(const variant of c.variants) {
      const receipt=receipts.find(r=>r.variant===variant.name);
      let expectedSource=source;
      for(const edit of variant.edits) expectedSource=expectedSource.replace(edit.from,edit.to);
      assert.equal(receipt.sourceSha256,sha(expectedSource));
      assert.equal(receipt.status,variant.build?'ran':'build-failed');
      if(!variant.build) {
        assert.ok(receipt.build.exit!==0 && receipt.build.stderr);
        assert.equal(receipt.run,undefined);
        assert.equal(summarize(id,receipt.run),null);
        continue;
      }
      assert.equal(receipt.build.exit,0);
      assert.equal(receipt.run.exit,variant.exit);
      assert.equal(receipt.run.stdout,variant.stdout);
      assert.equal(summarize(id,receipt.run),variant.summary??null);
      for(const change of [{exit:1},{stdoutTruncated:true},{stderrTruncated:true},{timedOut:true},{cancelled:true},{stdout:'\n\nunrecognized\n'}])
        assert.equal(summarize(id,{...receipt.run,...change}),null);
    }
  }
}
// Independent receipt-shaped counterexample from the curriculum review:
const portableRun={exit:0,stdout:'portable\n',stderr:'',stdoutTruncated:false,
  stderrTruncated:false,timedOut:false,cancelled:false};
assert.equal(summarize('portable-c-1',portableRun),'Output line: portable');
assert.equal(summarize('portable-c-1',{...portableRun,stderr:'truncated diagnostic',stderrTruncated:true}),null);
assert.equal(locate('unknown','some text'),null);
assert.equal(summarize('unknown',{exit:0,stdout:'anything'}),null);
console.log('PASS all ten NE3 learner route data, unique ordered edit anchors (five for ship-7), true source SHA and summaries derived from real native receipts; no editor wiring asserted.');
