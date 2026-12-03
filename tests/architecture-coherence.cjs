const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),w=dom.window;
for(const file of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const m=w.cMachine,main=w.document.querySelector('main');
for(const f of w.COHERENCE_EVIDENCE.sources){const actual=fs.readFileSync(f.path,'utf8');assert.equal(f.text,actual);assert.equal(f.sha256,crypto.createHash('sha256').update(actual).digest('hex'));}
assert.match(w.COHERENCE_EVIDENCE.assembly,/lock xaddl/);assert.match(w.COHERENCE_EVIDENCE.assembly,/movl\s+%edx, \(%rsi\)/);
const rows={
 same:[[0,0,'none','none',0],[1,0,'core 0','none',0],[1,1,'core 1','none',1],[2,1,'core 0','none',2],[2,2,'core 1','none',3],[3,2,'core 0','none',4],[3,3,'core 1','none',5]],
 separate:[[0,0,'none','none',0],[1,0,'core 0','none',0],[1,1,'core 0','core 1',0],[2,1,'core 0','core 1',0],[2,2,'core 0','core 1',0],[3,2,'core 0','core 1',0],[3,3,'core 0','core 1',0]],
 grouped:[[0,0,'none','none',0],[1,0,'core 0','none',0],[2,0,'core 0','none',0],[3,0,'core 0','none',0],[3,1,'core 1','none',1],[3,2,'core 1','none',1],[3,3,'core 1','none',1]]
};
function verify(machine){for(const [input,expected] of Object.entries(rows))assert.deepEqual(JSON.parse(JSON.stringify(machine.steps('coherence',input).map(r=>r.state))),expected);}
verify(m);main.innerHTML=m.render('coherence');const host=main.querySelector('[data-machine-model=coherence]');
for(const [input,expected] of Object.entries(rows)){
 const select=host.querySelector('[data-machine-input]');select.value=input;select.dispatchEvent(new w.Event('change',{bubbles:true}));
 for(let i=0;i<expected.length;i++){
  assert.deepEqual(Array.from(host.querySelectorAll('[data-machine-value]'),el=>el.textContent),expected[i].map(String));
  assert.equal(host.querySelector('[data-machine-move="-1"]').getAttribute('aria-disabled'),String(i===0));
  assert.equal(host.querySelector('[data-machine-move="1"]').getAttribute('aria-disabled'),String(i===6));
  host.querySelector('[data-machine-move="1"]').click();
 }
 host.querySelector('[data-machine-move="-1"]').click();assert.equal(host.dataset.step,'5');
}
const f=host.querySelector('form');for(const [name,value] of Object.entries({same:'3',a:'3',b:'2',separate:'0'}))f.elements[name].value=value;
const submit=()=>f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);f.elements.same.value='2';submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);
assert.match(m.embedded({id:'atomics'},{id:'1'}),/data-machine-model="coherence"/);
const source=fs.readFileSync('dist/architecture.js','utf8');
for(const [a,b] of [['previous!==null&&previous!==core)transfers++','previous!==core)transfers++'],['lines[core]','core'],['counts[core]++','counts[0]++']]){
 assert.ok(source.includes(a));w.eval(source.replace(a,b));assert.throws(()=>verify(w.cMachine));
}
dom.window.close();console.log('PASS independent line ownership and joined totals, all model states and wrong-result controls');
