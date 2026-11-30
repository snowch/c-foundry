const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),w=dom.window;
for(const file of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','simd-evidence','architecture'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const m=w.cMachine,main=w.document.querySelector('main');
for(const f of w.SIMD_EVIDENCE.sources){
 const actual=fs.readFileSync(f.path,'utf8');assert.equal(f.text,actual);
 assert.equal(f.sha256,crypto.createHash('sha256').update(actual).digest('hex'));
}
assert.match(w.SIMD_EVIDENCE.assembly,/pcmpgtd/);assert.match(w.SIMD_EVIDENCE.assembly,/movmskps/);
const cases=[
 ['six',[0,4,4,5,6,6],['none','none','0, 2','0, 2, 4','0, 2, 4, 5','0, 2, 4, 5'],5],
 ['edit',[0,4,4,5,6,6],['none','none','none','4','4','4'],0],
 ['high',[0,4,4,5,5],['none','none','1, 2','1, 2, 4','1, 2, 4'],6],
 ['short',[0,1,2,3,3],['none','0','0','0, 2','0, 2'],null],
 ['empty',[0,0],['none','none'],null]
];
function verify(machine){
 for(const [input,examined,selected,mask] of cases){
  const rows=machine.steps('simd',input);
  assert.deepEqual(Array.from(rows,r=>r.state[2]),examined);
  assert.deepEqual(Array.from(rows,r=>r.state[4]),selected);
  if(mask!==null)assert.equal(rows[1].state[3],mask);
  else assert.ok(rows.every(r=>r.batch.length===0));
 }
}
verify(m);main.innerHTML=m.render('simd');const host=main.querySelector('[data-machine-model=simd]');
for(const [input,examined,selected,mask] of cases){
 const select=host.querySelector('[data-machine-input]');select.value=input;select.dispatchEvent(new w.Event('change',{bubbles:true}));
 const next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
 for(let i=0;i<examined.length;i++){
  assert.equal(host.querySelector('[data-machine-value="2"]').textContent,String(examined[i]));
  assert.equal(host.querySelector('[data-machine-value="4"]').textContent,selected[i]);
  assert.equal(prev.getAttribute('aria-disabled'),String(i===0));
  assert.equal(next.getAttribute('aria-disabled'),String(i===examined.length-1));
  if(i===1&&mask!==null)assert.equal(host.querySelector('[data-simd-caption]').textContent,'Vector mask = '+mask+' (decimal).');
  next.click();
 }
 prev.click();assert.equal(host.dataset.step,String(examined.length-2));
}
const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
for(const [k,v] of Object.entries({mask:'4',tail:'3',count:'3',last:'5'}))form.elements[k].value=v;
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:simd'),null);
form.elements.mask.value='5';submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:simd'),'true');
assert.match(m.embedded({id:'execution'},{id:'2'}),/data-machine-model="simd"/);
const source=fs.readFileSync('dist/architecture.js','utf8');
for(const [a,b] of [['v>=threshold?2**lane:0','v>threshold?2**lane:0'],['selected.push(i+lane)','selected.push(i+3-lane)'],['for(;i<values.length;i++)','for(;i<values.length-1;i++)']]){
 assert.ok(source.includes(a));w.eval(source.replace(a,b));assert.throws(()=>verify(w.cMachine));
}
dom.window.close();console.log('PASS independent SIMD masks, tail and ordered row indices, all model steps, transfer and wrong-result controls');
