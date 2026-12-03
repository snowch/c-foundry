const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
for(const file of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const m=w.cMachine,main=w.document.querySelector('main');
main.innerHTML=m.render('virtual');
const host=main.querySelector('[data-machine-model]'),select=host.querySelector('[data-machine-input]');
const prev=host.querySelector('[data-machine-move="-1"]'),next=host.querySelector('[data-machine-move="1"]');
const cases=[
 ['read47',47,'read',2,15,9,'read/write','159'],
 ['read48',48,'read',3,0,4,'read only','64'],
 ['write46',46,'write',2,14,9,'read/write','158'],
 ['write52',52,'write',3,4,4,'read only','no completed access'],
 ['read64',64,'read',4,0,'unmapped','no mapping','no completed access']
];
const states=([,address,operation,vpn,offset,frame,permission,result])=>[
 [address,operation,'—','—','—','—','—'],
 [address,operation,vpn,offset,'—','—','—'],
 [address,operation,vpn,offset,frame,'—','—'],
 [address,operation,vpn,offset,frame,permission,'—'],
 [address,operation,vpn,offset,frame,permission,result]
];
function checkModel(machine){
 for(const c of cases){
  assert.deepEqual(JSON.parse(JSON.stringify(machine.steps('virtual',c[0]).map(step=>step.state))),states(c));
 }
}
checkModel(m);
assert.deepEqual(Array.from(m.slices.virtual.inputs,([id])=>id),cases.map(c=>c[0]));
assert.match(m.slices.virtual.prereq,/Chapter 6 lesson 1.*Chapter 6 lesson 3.*original malloc example in Chapter 7 lesson 1.*sufficient prerequisites/);
const source=fs.readFileSync('native/architecture/virtual.c','utf8');
assert.equal(host.querySelector('.machine-code-pair pre code').textContent,source);
for(const c of cases){
 select.value=c[0];select.dispatchEvent(new w.Event('change',{bubbles:true}));
 for(let i=0;i<5;i++){
  assert.equal(host.dataset.step,String(i));
  assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),states(c)[i].map(String));
  assert.equal([...host.querySelectorAll('.machine-instructions li')].findIndex(n=>n.hasAttribute('aria-current')),i-1);
  assert.equal(prev.getAttribute('aria-disabled'),String(i===0));assert.equal(next.getAttribute('aria-disabled'),String(i===4));
  assert.deepEqual([...host.querySelectorAll('[data-virtual-page]')].map(row=>row.dataset.target),
   [String(i>=2&&c[3]===2),String(i>=2&&c[3]===3)]);
  if(i===0){prev.click();assert.equal(host.dataset.step,'0');}
  next.click();
 }
 assert.equal(host.dataset.step,'4');prev.click();assert.equal(host.dataset.step,'3');
 assert.equal(host.querySelector('[data-machine-value="6"]').textContent,'—');
}
const form=host.querySelector('form'),answers={offset1:'31',address1:'415',offset2:'0',address2:'96',write:'denied'};
const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
for(const [k,v] of Object.entries(answers))form.elements[k].value=v;
for(const [k,v] of Object.entries(answers)){
 form.elements[k].value=k==='write'?'completes':String(Number(v)+1);submit();
 assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
 assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:virtual'),null);
 form.elements[k].value=v;
}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);
assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:virtual'),'true');
assert.match(m.progressText(),/1 \/ 16/);
const code=fs.readFileSync('dist/architecture.js','utf8');
for(const [before,after] of [
 ['mapping.frame*16+offset','vpn*16+offset'],
 ["operation==='read'||mapping.permission==='read/write'","operation==='read'||mapping.permission==='read only'"],
 ["!!mapping&&(operation==='read'||mapping.permission==='read/write')","!!mapping&&operation==='read'"]
]){
 assert.ok(code.includes(before));w.eval(code.replace(before,after));assert.throws(()=>checkModel(w.cMachine));
}
dom.window.close();console.log('PASS independent virtual translation states, faults, backward/boundary, transfer and mutation controls');
