const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom'),{inputs,oracle,visibleRows}=require('./architecture-pipeline-oracle.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.PIPELINE_EVIDENCE,plain=x=>JSON.parse(JSON.stringify(x));
for(const file of e.sources){const raw=fs.readFileSync(file.path);assert.equal(file.text,raw.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(raw).digest('hex'));}
for(const level of ['-O0','-O2'])for(const [first,even,odd] of [[1,10,15],[20,29,34],[0,9,14],[4294967295,8,13]]){
 assert.equal(e.levels[level].outputs[first],`empty: one=0 two=0\none: one=${first} two=${first}\neven: one=${even} two=${even}\nodd: one=${odd} two=${odd}\nwrap: one=4 two=4\n`);
 assert.match(e.levels[level].assembly,/sum_one:/);assert.match(e.levels[level].assembly,/sum_two:/);
}
assert.match(e.levels['-O2'].assembly,/addl\s+\(%rdi\), %eax|addl\s+\(%rdi\),\s*%eax/);
assert.match(e.levels['-O2'].assembly,/addl\s+4\(%rdx\),\s*%ecx/);
main.innerHTML=m.render('pipeline');const host=main.querySelector('[data-machine-model]'),select=host.querySelector('[data-machine-input]'),prev=host.querySelector('[data-machine-move="-1"]'),next=host.querySelector('[data-machine-move="1"]');
for(const input of inputs){
 const {rows,states}=oracle(input);assert.deepEqual(plain(m.steps('pipeline',input).map(({active,statuses,state})=>({active,statuses,state}))),states);
 select.value=input;select.dispatchEvent(new w.Event('change',{bubbles:true}));
 assert.equal(host.querySelector('.machine-step').textContent,'Cycle 0 · before issue');
 assert.match(host.textContent,/Original C header, functions and driver \(read-only\)/);assert.match(host.textContent,/does not edit the original C source/);
 assert.ok([...host.querySelectorAll('pre code')].some(el=>el.textContent===e.sources.find(f=>f.path.endsWith('pipeline-driver.c')).text));
 for(const [index,state] of states.entries()){
  assert.deepEqual([...host.querySelectorAll('.machine-pipeline tbody tr')].map(row=>[...row.cells].slice(0,3).map(c=>c.textContent)),visibleRows(rows,index));
  assert.equal(host.querySelector('.machine-step').textContent,index===0?'Cycle 0 · before issue':'Cycle '+index+(index===states.length-1?' · final result ready':''));
  assert.equal(host.dataset.step,String(index));assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),state.state.map(String));
  assert.deepEqual([...host.querySelectorAll('[data-pipeline-status]')].map(n=>n.textContent),state.statuses);
  assert.equal([...host.querySelectorAll('.machine-instructions li')].findIndex(n=>n.hasAttribute('aria-current')),state.active);
  assert.equal(prev.getAttribute('aria-disabled'),String(index===0));assert.equal(next.getAttribute('aria-disabled'),String(index===states.length-1));
  if(index===0){prev.click();assert.equal(host.dataset.step,'0');}if(index===states.length-1){next.click();assert.equal(host.dataset.step,String(index));}else next.click();
 }
 prev.click();assert.equal(host.dataset.step,String(states.length-2));assert.deepEqual([...host.querySelectorAll('.machine-pipeline tbody tr')].map(row=>[...row.cells].slice(0,3).map(c=>c.textContent)),visibleRows(rows,states.length-2));
}
for(const id of Object.keys(m.slices).filter(id=>id!=='pipeline'))w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true})),answers={second:'2',combine:'6',ready:'8',sum:'22'};
for(const [k,v] of Object.entries(answers))form.elements[k].value=v;
for(const [k,v] of Object.entries(answers)){form.elements[k].value=String(Number(v)+1);submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:pipeline'),null);form.elements[k].value=v;}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.match(m.progressText(),/16 \/ 16/);
dom.window.close();console.log('PASS actual pipeline source/listing evidence, 44 independent cycle states, schedule and ready values, transfer and boundaries');
