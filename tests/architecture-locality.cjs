const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom'),{cells,inputs,oracle}=require('./architecture-locality-oracle.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.LOCALITY_EVIDENCE,plain=x=>JSON.parse(JSON.stringify(x));
for(const file of e.sources){const raw=fs.readFileSync(file.path);assert.equal(file.text,raw.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(raw).digest('hex'));}
assert.deepEqual(plain(e.sizes),[4,16,48]);
for(const level of ['-O0','-O2'])for(const [first,sum] of [[1,78],[20,97],[0,77],[1000,1077]])
 assert.equal(e.levels[level].outputs[first],`int bytes=4 row bytes=16 array bytes=48\nfirst=${first} rows=${sum} columns=${sum}\n`);
const assembly=e.levels['-O0'].assembly.split('\n').map(s=>s.trim().replace(/\s+/g,' '));
for(const op of ['salq $4, %rax','addq %rax, %rdx','movl (%rdx,%rax,4), %eax'])assert.equal(assembly.filter(s=>s===op).length,2);
assert.match(e.levels['-O2'].assembly,/movdqu/);
main.innerHTML=m.render('locality');
const host=main.querySelector('[data-machine-model]'),select=host.querySelector('[data-machine-input]'),next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
assert.match(host.textContent,/source-access model, not an instruction trace/);
assert.match(host.textContent,/two initially empty direct-mapped slots/);
assert.equal(next.textContent,'Next access');assert.equal(prev.textContent,'Previous access');
for(const input of inputs){
 select.value=input;select.dispatchEvent(new w.Event('change',{bubbles:true}));const expected=oracle(input);
 assert.deepEqual(plain(m.steps('locality',input).map(({active,cell,slots,state})=>({active,cell,slots,state}))),expected);
 assert.deepEqual([...host.querySelectorAll('.machine-instructions li')].map(n=>n.textContent),expected.slice(1).map(s=>s.state[0]));
 for(const [i,s] of expected.entries()){
  assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),s.state.map(String));
  assert.equal(host.querySelector('[aria-current=step]')?.textContent,i?s.state[0]:undefined);
  assert.deepEqual([...host.querySelectorAll('[data-locality-cell] code')].map(n=>n.textContent),cells.map(c=>c[0]));
  assert.deepEqual([...host.querySelectorAll('[data-locality-cell] strong')].map(n=>n.textContent),Array.from({length:12},(_,i)=>String(i===0&&input.endsWith('-edit')?20:i+1)));
  assert.equal(host.querySelector('[data-locality-cell][data-target=true]')?.dataset.localityCell,i?String(s.cell):undefined);
  assert.equal(host.querySelectorAll('[data-locality-cell][data-target=true]').length,i?1:0);
  assert.deepEqual([...host.querySelectorAll('[data-locality-slot]')].map(n=>n.textContent),s.state.slice(-2));
  assert.equal(prev.getAttribute('aria-disabled'),String(i===0));assert.equal(next.getAttribute('aria-disabled'),String(i===12));
  next.click();
 }
 assert.equal(host.dataset.step,'12');for(let i=0;i<14;i++)prev.click();assert.equal(host.dataset.step,'0');
}
assert.match(m.embedded({id:'execution'},{id:'1'}),/How traversal order changes the modeled cache/);
for(const id of ['pointer','branch','stride','width','build','call','loop','layout'])w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true})),answer={coordinate:'a[1][1]',offset:'16',line:'1',misses:'2',sum:'21'};
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
for(const [name,value] of Object.entries(answer))form.elements[name].value=value;
for(const [name,wrong] of [['coordinate','a[0][2]'],['offset','12'],['line','0'],['misses','3'],['sum','20']]){
 form.elements[name].value=wrong;submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:locality'),null);form.elements[name].value=answer[name];
}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.match(m.progressText(),/9 \/ 16/);
dom.window.close();console.log('PASS actual locality source/listings and 52 independent source-access/cache states, stable matrix, boundaries and novel transfer');
