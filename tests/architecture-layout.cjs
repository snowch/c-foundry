const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom'),{instructions,cases,trace,ranges,values}=require('./architecture-layout-oracle.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.LAYOUT_EVIDENCE,plain=x=>JSON.parse(JSON.stringify(x));
for(const file of e.sources){const raw=fs.readFileSync(file.path);assert.equal(file.text,raw.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(raw).digest('hex'));}
assert.deepEqual(plain(e.instructions),instructions);
assert.deepEqual(plain(e.layout),{size:12,alignment:4,intAlignment:4,arraySize:36,tagOffset:0,tagSize:1,valueOffset:4,valueSize:4,activeOffset:8,activeSize:1});
for(const level of ['-O0','-O2'])assert.equal(e.levels[level].output,'row size=12 alignment=4 int_alignment=4 array_size=36\ntag offset=0 size=1; value offset=4 size=4; active offset=8 size=1\nrow 0: tag=7 value=11 active=1\nrow 1: tag=8 value=22 active=0\nrow 2: tag=9 value=33 active=1\n');
for(const i of instructions)assert.ok(e.levels['-O2'].assembly.split('\n').some(line=>line.trim().replace(/\s+/g,' ')===i));
main.innerHTML=m.render('layout');const host=main.querySelector('[data-machine-model]'),input=host.querySelector('[data-machine-input]'),next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
const prompt='Choose a row and member in Model input. Predict the record offset, member offset, field address and returned value before stepping. Then calculate the unfamiliar four-row case in Independent transfer check, enter all four fields and choose Check transfer.';
assert.ok([...host.querySelectorAll('p')].some(p=>p.textContent===prompt),'layout prediction and separate transfer instructions');
assert.deepEqual([...input.options].map(o=>o.value),cases.map(c=>c[0]));
assert.deepEqual([...host.querySelectorAll('form[data-machine-transfer="layout"] input')].map(n=>n.name),['stride','offset','address','result']);
for(const c of cases){
 input.value=c[0];input.dispatchEvent(new w.Event('change',{bubbles:true}));const expected=trace(c);
 assert.equal(host.querySelector('[data-machine-flow]').textContent,'Base + index × record stride + member offset → predicted address');
 // Independent row-zero and row-two arithmetic, not just the renderer's state strings.
 assert.equal(0x2000+c[1]*12+c[3],parseInt(c[4],16));
 assert.deepEqual(plain(m.steps('layout',c[0]).map(({active,state})=>({active,state}))),expected);
 for(let i=0;i<expected.length;i++){
  assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),expected[i].state.map(String));
  assert.equal(host.querySelector('[aria-current=step]')?.textContent,i?instructions[expected[i].active]:undefined);
  assert.equal(next.getAttribute('aria-disabled'),String(i===3));assert.equal(prev.getAttribute('aria-disabled'),String(i===0));
  assert.deepEqual([...host.querySelectorAll('[data-layout-cell] code')].map(n=>n.textContent),ranges);
  assert.deepEqual([...host.querySelectorAll('[data-layout-cell] strong')].map(n=>n.textContent),values);
  assert.equal(host.querySelector('[data-layout-cell][data-target=true]').dataset.layoutCell,c[8]);
  assert.equal(host.querySelector('[data-layout-cell][data-target=true]').dataset.phase,i<2?'prediction':'read');
  assert.equal(host.querySelectorAll('[data-layout-cell][data-target=true]').length,1);
  assert.equal(host.querySelectorAll('[data-padding=true][data-target=true]').length,0);
  assert.equal(host.querySelectorAll('[data-padding=true]').length,6);
  assert.match(host.querySelector('[data-layout-caption]').textContent,new RegExp(c[4]));
  next.click();
 }
 for(let i=0;i<5;i++)prev.click();assert.equal(host.dataset.step,'0');
}
assert.match(m.embedded({id:'structured-data'},{id:'3'}),/How the machine executes this/);
for(const id of ['pointer','branch','stride','width','build','call','loop'])w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
const answers={stride:'12',offset:'44',address:'8236',result:'0'};
for(const [name,v] of Object.entries(answers))form.elements[name].value=v;
for(const [name,wrong] of [['stride','9'],['offset','40'],['address','8232'],['result','164']]){form.elements[name].value=wrong;submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:layout'),null);form.elements[name].value=answers[name];}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.match(m.progressText(),/8 \/ 16/);
dom.window.close();console.log('PASS actual layout/listings and independent 24 field states, static byte ranges/padding, targets, boundary and novel transfer');
