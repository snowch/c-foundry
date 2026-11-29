const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
for(const file of ['machine-evidence','architecture'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const m=w.cMachine,e=w.MACHINE_EVIDENCE,d=w.document,main=d.querySelector('main');
const plain=x=>JSON.parse(JSON.stringify(x));
const expectedInstructions={pointer:['movl (%rdi), %eax','addl $1, %eax','movl %eax, (%rdi)','ret'],branch:['cmpl $3, %edi','je .L3','movl $11, %eax','ret','.L3:','movl $7, %eax','ret']};
for(const [id,l] of Object.entries(e.listings)){
 assert.equal(l.source,fs.readFileSync(l.sourcePath,'utf8'));
 assert.equal(l.sha256,crypto.createHash('sha256').update(l.source).digest('hex'));
 assert.deepEqual(plain(l.instructions),expectedInstructions[id]);
 const lines=l.assembly.split('\n').map(x=>x.trim().replace(/\s+/g,' '));
 for(const instruction of l.instructions)assert.ok(lines.includes(instruction));
}
assert.equal(e.driver,fs.readFileSync(e.driverPath,'utf8'));
assert.equal(e.output,'pointer: cell=11 return=11\npointer transfer: cell=-1 return=-1\nbranch: x=3 return=7\nbranch: x=4 return=11\nbranch transfer: x=0 return=11\n');
const fixtures={
 pointer:[
 ['10',[-1,0,1,2,3],[['not yet assigned',10,'not returned'],[10,10,'not returned'],[11,10,'not returned'],[11,11,'not returned'],[11,11,11]]],
 ['-2',[-1,0,1,2,3],[['not yet assigned',-2,'not returned'],[-2,-2,'not returned'],[-1,-2,'not returned'],[-1,-1,'not returned'],[-1,-1,-1]]]
 ],
 branch:[
 ['3',[-1,0,1,5,6],[['not yet assigned','not yet set','not returned'],['not yet assigned',1,'not returned'],['not yet assigned',1,'not returned'],[7,1,'not returned'],[7,1,7]]],
 ['4',[-1,0,1,2,3],[['not yet assigned','not yet set','not returned'],['not yet assigned',0,'not returned'],['not yet assigned',0,'not returned'],[11,0,'not returned'],[11,0,11]]],
 ['0',[-1,0,1,2,3],[['not yet assigned','not yet set','not returned'],['not yet assigned',0,'not returned'],['not yet assigned',0,'not returned'],[11,0,'not returned'],[11,0,11]]]
 ]
};
for(const [id,cases] of Object.entries(fixtures)){
 main.innerHTML=m.render(id);
 const host=main.querySelector('[data-machine-model]'),select=host.querySelector('[data-machine-input]'),prev=host.querySelector('[data-machine-move="-1"]'),next=host.querySelector('[data-machine-move="1"]');
 for(const [input,active,states] of cases){
  const model=plain(m.steps(id,input));assert.deepEqual(model.map(s=>s.active),active);
  select.value=input;select.dispatchEvent(new w.Event('change',{bubbles:true}));
  for(let i=0;i<5;i++){
   const s=model[i],nextInstruction=i===4?'caller':expectedInstructions[id][active[i+1]];
   assert.deepEqual(s.state,[id==='pointer'?'0x1000':Number(input),states[i][0],states[i][1],nextInstruction,states[i][2]]);
   assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(el=>el.textContent),s.state.map(String));
   assert.equal(host.querySelector('[aria-current=step]')?.textContent,active[i]<0?undefined:expectedInstructions[id][active[i]]);
   assert.equal(prev.getAttribute('aria-disabled'),String(i===0));assert.equal(next.getAttribute('aria-disabled'),String(i===4));
   assert.equal(host.querySelector('[data-machine-what]').textContent,s.what);assert.equal(host.querySelector('[data-machine-why]').textContent,s.why);
   assert.equal(host.querySelector('[data-machine-flow]').textContent,m.flow[id][i]);
   next.click();
  }
  assert.equal(host.dataset.step,'4');for(let i=0;i<6;i++)prev.click();assert.equal(host.dataset.step,'0');
 }
 const form=host.querySelector('form');form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
 for(const [name,value] of id==='pointer'?[['cell','-1'],['result','-1']]:[['branch','no'],['result','11']])form.elements[name].value=value;
 form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);
 const [chapter,topic]=m.slices[id].anchor.split('/');assert.match(m.embedded({id:chapter},{id:topic}),/How the machine executes this/);
 assert.equal(m.embedded({id:chapter},{id:'999'}),'');
}
assert.match(m.render(),/2 \/ 2 machine transfer checks passed/);
for(const id of ['pointer','branch'])assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:'+id),'true');
assert.equal(m.render('missing'),null);
console.log('PASS recorded source SHA, full listings, all five input paths and complete independent state oracles, boundaries, transfer checks and local progress');
dom.window.close();
