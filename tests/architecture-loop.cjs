const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom'),{instructions,trace}=require('./architecture-loop-oracle.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.LOOP_EVIDENCE;
for(const file of e.sources){const raw=fs.readFileSync(file.path);assert.equal(file.text,raw.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(raw).digest('hex'));}
assert.deepEqual(JSON.parse(JSON.stringify(e.instructions)),instructions);
for(const level of ['-O0','-O1','-O2'])assert.equal(e.levels[level].output,'sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n');
for(const i of instructions)assert.ok(e.levels['-O1'].assembly.split('\n').some(line=>line.trim().replace(/\s+/g,' ')===i));
main.innerHTML=m.render('loop');const host=main.querySelector('[data-machine-model]'),input=host.querySelector('[data-machine-input]'),next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
for(const n of [0,1,3,4]){
 input.value=String(n);input.dispatchEvent(new w.Event('change',{bubbles:true}));const expected=trace(n);
 const actual=JSON.parse(JSON.stringify(m.steps('loop',String(n)).map(({active,state})=>({active,state}))));assert.deepEqual(actual,expected);
 for(let i=0;i<expected.length;i++){
  assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),expected[i].state.map(String));
  assert.equal(host.querySelector('[aria-current=step]')?.textContent,i?instructions[expected[i].active]:undefined);
  assert.equal(next.getAttribute('aria-disabled'),String(i===expected.length-1));assert.equal(prev.getAttribute('aria-disabled'),String(i===0));next.click();
 }
 for(let i=0;i<expected.length;i++)prev.click();assert.equal(host.dataset.step,'0');
 assert.equal(expected.filter(s=>s.active===5).length,n);assert.equal(expected.filter(s=>s.active===8&&s.state[4]==='addl %eax, %edx').length,Math.max(0,n-1));
}
assert.match(m.embedded({id:'control-flow'},{id:'3'}),/How the machine executes this/);
for(const id of ['pointer','branch','stride','width','build','call'])w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form');form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
const answers={zfback:'0',nextback:'addl %eax, %edx',zfexit:'1',nextexit:'movl %edx, %eax'};
for(const [name,value] of Object.entries(answers))form.elements[name].value=value;
for(const [name,wrong] of [['zfback','1'],['nextback','movl %edx, %eax'],['zfexit','0'],['nextexit','ret']]){form.elements[name].value=wrong;submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:loop'),null);form.elements[name].value=answers[name];}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.match(m.progressText(),/7 \/ 16/);
dom.window.close();console.log('PASS actual recorded listings and independent complete four loop traces, zero/one/repeated paths, flags, next instruction and transfer');
