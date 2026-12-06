const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {execFileSync,spawnSync}=require('node:child_process');
const delta=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-qualified-execution-delta.json','utf8'));
const scope={
  'files-bytes':{number:'10',file:'dist/part2.js',part:'PART_TWO',topic:'5'},
  'simd-dispatch':{number:'54',file:'dist/part10.js',part:'PART_TEN',topic:'2'}
};
const normalized=text=>text.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
function explanation(source,chapter,part,topic) {
  const context={window:{}};
  vm.runInNewContext(source,context);
  return normalized(context.window[part][chapter].topics[topic].explanation);
}
assert.equal(delta.baseline,'88aa5dd9cb3f97acfaa0d156739effb4bffdbc3a');
assert.deepEqual(delta.items.map(x=>x.chapter).sort(),Object.keys(scope).sort());
const baselineAvailable=spawnSync('git',['cat-file','-e',delta.baseline+'^{commit}'],{stdio:'ignore'}).status===0;
for(const row of delta.items) {
  const {file,part,topic,number}=scope[row.chapter];
  assert.equal(row.route,'#/chapter/'+row.chapter+'/'+topic);
  assert.equal(row.source,file);
  assert.equal(row.field,'topics.'+topic+'.explanation');
  assert.ok(row.replacement.length>row.original.length);
  assert.deepEqual(row.replacement.slice(0,row.original.length),row.original,'preserve preceding lesson');
  assert.equal(explanation(fs.readFileSync(file,'utf8'),row.chapter,part,topic),row.replacement.join(' '));
  const ledger=JSON.parse(fs.readFileSync('docs/course-audit/chapter-'+number+'.json','utf8'));
  const field=ledger.fields.find(x=>x.route===row.route&&x.source===row.source&&x.field===row.field);
  assert.ok(field);
  assert.deepEqual(field.items.flatMap(x=>x[3]===null?[]:[x[3]]),row.replacement);
  if(baselineAvailable)assert.equal(explanation(execFileSync('git',['show',delta.baseline+':'+file],{encoding:'utf8'}),row.chapter,part,topic),row.original.join(' '));
}
const directory='native/qualified-execution/';
const index=JSON.parse(fs.readFileSync('dist/assets/browser-linux-sources.json','utf8')).files;
const manifest=JSON.parse(fs.readFileSync('dist/assets/c-foundry-browser-manifest.json','utf8')).files;
const evidence=fs.readFileSync(directory+'evidence.txt','utf8');
const guide=fs.readFileSync('docs/qualified-execution.md','utf8');
assert.equal(fs.readFileSync('dist/assets/qualified-execution-guide.txt','utf8'),guide,'direct release guide must exactly mirror canonical source');
for(const file of ['driver.c','packed.h','neon.c','sve.c','leak.c','arithmetic.c','sync.c']) {
  const name=directory+file,source=fs.readFileSync(name,'utf8'),hash=crypto.createHash('sha256').update(source).digest('hex');
  assert.equal(index[name],source);
  assert.equal(manifest.find(x=>x.path===name)?.sha256,hash);
  assert.ok(evidence.includes(hash+' '+file),'recorded original source must match: '+name);
  assert.ok(guide.includes(file));
}
for(const file of ['docs/qualified-execution.md',directory+'debian-packages.txt',directory+'evidence.txt','tools/check_qualified_execution.py']) {
  assert.equal(manifest.find(x=>x.path===file)?.sha256,crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'));
}
const scripts=JSON.parse(fs.readFileSync('package.json','utf8')).scripts;
assert.ok(scripts['test'].includes('node tests/qualified-execution-audit.cjs'));
assert.ok(scripts['test:browser'].includes('node tests/qualified-execution-browser.cjs'));
const workflow=fs.readFileSync('.github/workflows/pages.yml','utf8');
assert.ok(workflow.includes("python3 tools/check_qualified_execution.py scalar --cc gcc && python3 tools/check_qualified_execution.py scalar --cc clang"));
console.log('PASS qualified-execution exact current ledger delta, '+(baselineAvailable?'accepted baseline comparison, ':'baseline object absent in shallow checkout, ')+'recorded source hashes, archive/source parity and required gate wiring');
