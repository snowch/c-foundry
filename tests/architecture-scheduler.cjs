const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const {fixtures,verify}=require('./architecture-scheduler-oracle.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
for(const file of ['lessons','course','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','execution','machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture','readings'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const root=w.document.querySelector('main'),e=w.SCHEDULER_EVIDENCE;
for(const file of e.sources){const actual=fs.readFileSync(file.path);assert.equal(file.text,actual.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(actual).digest('hex'));}
assert.equal(e.target,'x86_64-linux-gnu');assert.match(e.levels['-O2'].assembly,/movl\s+\(%rdi\), %eax[\s\S]*addl\s+4\(%rdi\), %eax[\s\S]*addl\s+\$2, %eax/);
for(const level of Object.values(e.levels))assert.equal(level.outputs['20'],'selected=31\nzero=2\nwrap=10\n');
const c=w.COURSE.chapters.find(c=>c.id==='execution'),t=c.topics.find(t=>t.id==='5');
for(const render of [()=>w.cMachine.render('pipeline'),()=>w.authoredLessons.render(c,t)]){
 root.innerHTML=render();const host=root.querySelector('[data-scheduler-model]');assert.ok(host&&root.querySelector('[data-machine-model=pipeline]'));
 const input=host.querySelector('[data-scheduler-input]'),prev=host.querySelector('[data-scheduler-move="-1"]'),next=host.querySelector('[data-scheduler-move="1"]');
 const cells=(sel)=>Array.from(host.querySelectorAll(sel),n=>n.textContent);
 for(const [id,rows] of Object.entries(fixtures)){
  input.value=id;input.dispatchEvent(new w.Event('change',{bubbles:true}));
  const actual=JSON.parse(JSON.stringify(w.SCHEDULER_MODEL.schedule(id)));verify(id,actual);
  const values=id.endsWith('-edit')?[20,22,9,31]:[7,9,9,18],end=rows[3][2];
  const prediction=host.querySelector('[data-scheduler-prediction]');
  prediction.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('[data-scheduler-prediction-feedback]').textContent,/Not yet/);
  prediction.elements.c.value=rows[2][0];prediction.elements.d.value=end;prediction.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('[data-scheduler-prediction-feedback]').textContent,/Correct/);
  const visible=(column,cycle)=>rows.map((r,i)=>r[column]<=cycle?String(column===1?values[i]:r[column]):'—');
  for(let cycle=0;cycle<=end;cycle++){
   const active=rows.findIndex(r=>r[0]===cycle);assert.equal(host.querySelector('[data-scheduler-source-line][aria-current=step]')?.dataset.schedulerSourceLine??null,active<0?null:['A','B','C','D'][active]);
   assert.deepEqual(cells('[data-sch-issue]'),rows.map(r=>r[0]<=cycle?String(r[0]):'—'));
   assert.deepEqual(cells('[data-sch-ready]'),rows.map(r=>r[1]<=cycle?String(r[1]):'—'));
   assert.deepEqual(cells('[data-sch-retire]'),rows.map(r=>r[2]<=cycle?String(r[2]):'—'));
   assert.deepEqual(cells('[data-sch-value]'),visible(1,cycle));
   assert.deepEqual(cells('[data-sch-status]'),actual.snapshots[cycle].states.map(row=>row.status));
   assert.equal(host.querySelector('[data-scheduler-result]').textContent,cycle===end?String(values[3]):'not retired');
   assert.equal(prev.getAttribute('aria-disabled'),String(cycle===0));assert.equal(next.getAttribute('aria-disabled'),String(cycle===end));
   if(cycle===0){prev.click();assert.equal(host.dataset.schedulerStep,'0');}
   next.click();
  }
  assert.equal(host.dataset.schedulerStep,String(end));prev.click();assert.equal(host.dataset.schedulerStep,String(end-1));
  host.querySelector('[data-scheduler-reset]').click();assert.equal(host.dataset.schedulerStep,'0');
 }
 const form=host.querySelector('[data-scheduler-transfer]'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 const answers={c:'2',d:'7',fifo:'9',sum:'18'};
 for(const [name,value] of Object.entries(answers))form.elements[name].value=value;
 for(const [name,value] of Object.entries(answers)){form.elements[name].value=String(+value+1);submit();assert.match(host.querySelector('[data-scheduler-feedback]').textContent,/Not yet/);form.elements[name].value=value;}
 submit();assert.match(host.querySelector('[data-scheduler-feedback]').textContent,/Correct/);assert.equal(w.localStorage.getItem('c-foundry:scheduler-transfer:v1'),'true');
 root.innerHTML=render();assert.match(root.querySelector('[data-scheduler-feedback]').textContent,/previously checked/);
}
// Fresh realm: a durable write without an event is merged on render; wrong/correct
// active feedback and input never get replaced by a storage notification.
const key='c-foundry:scheduler-transfer:v1',fresh=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),fw=fresh.window,area=fw.document.querySelector('main');
for(const file of ['scheduler-model','scheduler-evidence','scheduler-ui'])fw.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const renderFresh=()=>area.innerHTML=fw.cScheduler.render(),feedback=()=>area.querySelector('[data-scheduler-feedback]'),form=()=>area.querySelector('[data-scheduler-transfer]');
const submit=()=>form().dispatchEvent(new fw.Event('submit',{bubbles:true,cancelable:true}));
const notify=()=>fw.dispatchEvent(new fw.StorageEvent('storage',{key,newValue:'true',storageArea:fw.localStorage}));
renderFresh();assert.equal(feedback().textContent,'');
fw.localStorage.setItem(key,'true');renderFresh();assert.equal(feedback().textContent,'Transfer previously checked.');
form().elements.c.value='3';submit();const wrong=feedback().textContent;notify();assert.match(wrong,/Not yet/);assert.equal(feedback().textContent,wrong);assert.equal(form().elements.c.value,'3');
for(const [name,value] of Object.entries({c:'2',d:'7',fifo:'9',sum:'18'}))form().elements[name].value=value;
submit();const correct=feedback().textContent;notify();assert.match(correct,/Correct/);assert.equal(feedback().textContent,correct);
fw.localStorage.removeItem(key);const originalGet=fw.Storage.prototype.getItem;fw.Storage.prototype.getItem=()=>{throw Error('blocked reads');};renderFresh();assert.equal(feedback().textContent,'Transfer previously checked.');fw.Storage.prototype.getItem=originalGet;
fresh.window.close();
// A first successful check must last in memory even when no durable write succeeds.
const blocked=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),bw=blocked.window,ba=bw.document.querySelector('main');
for(const file of ['scheduler-model','scheduler-evidence','scheduler-ui'])bw.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
bw.Storage.prototype.getItem=()=>{throw Error('blocked reads');};bw.Storage.prototype.setItem=()=>{throw Error('blocked writes');};ba.innerHTML=bw.cScheduler.render();
const bf=ba.querySelector('[data-scheduler-transfer]');for(const [name,value] of Object.entries({c:'2',d:'7',fifo:'9',sum:'18'}))bf.elements[name].value=value;
bf.dispatchEvent(new bw.Event('submit',{bubbles:true,cancelable:true}));assert.match(ba.querySelector('[data-scheduler-feedback]').textContent,/Correct.*progress could not be saved/);
ba.innerHTML=bw.cScheduler.render();assert.equal(ba.querySelector('[data-scheduler-feedback]').textContent,'Transfer previously checked.');blocked.window.close();
dom.window.close();console.log('PASS actual standalone and embedded scheduler DOM, source listing identity, all model states, prediction and independent transfer');
