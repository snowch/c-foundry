const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
require('./cache-geometry-model.cjs');
require('./cache-geometry-guest-evidence-test.cjs');
require('./tinydb-guest-evidence-test.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.CACHE_GEOMETRY_EVIDENCE;
for(const file of e.sources){const bytes=fs.readFileSync(file.path);assert.equal(file.text,bytes.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));}
assert.deepEqual(Array.from(e.sizes),[4,16,96]);
for(const level of ['-O0','-O2'])for(const [last,total] of [[24,300],[40,316],[0,276],[1000,1276]])assert.equal(e.levels[level].outputs[last],`int bytes=4 row bytes=16 matrix bytes=96\nlast=${last} rows=${total} visits=24 columns=${total} visits=24\n`);
const expected=[
 ['0','0','0','0','0','cold','none','0','1','0','0'],
 ['32','2','0','0','1','cold','none','0','2','0','0'],
 ['0','0','0','0','0','hit','none','1','2','0','0'],
 ['64','4','0','0','2','cold','block 2 (tag 1)','1','3','0','0'],
 ['32','2','0','0','1','conflict','block 0 (tag 0)','1','3','1','0'],
 ['16','1','0','1','0','cold','none','1','4','1','0'],
 ['48','3','0','1','1','cold','none','1','5','1','0'],
 ['80','5','0','1','2','cold','block 1 (tag 0)','1','6','1','0'],
 ['0','0','0','0','0','capacity','block 4 (tag 2)','1','6','1','1']
];
const residents=[['0','empty'],['1, 0','empty'],['0, 1','empty'],['2, 0','empty'],['1, 2','empty'],['1, 2','0'],['1, 2','1, 0'],['1, 2','2, 1'],['0, 1','2, 1']];
const shadow=['0','2, 0','0, 2','4, 0, 2','2, 4, 0','1, 2, 4, 0','3, 1, 2, 4','5, 3, 1, 2','0, 5, 3, 1'];
const normal=values=>Array.from(values,el=>el.textContent);
for(const embedded of [false,true]){
 main.innerHTML=embedded?m.embedded({id:'structured-data'},{id:'3'}):m.render('cache-geometry');
 if(embedded)assert.ok(main.querySelector('[data-machine-model=layout]'),'layout model must remain');
 const host=main.querySelector('[data-machine-model=cache-geometry]'),previous=host.querySelector('[data-machine-move="-1"]'),next=host.querySelector('[data-machine-move="1"]'),input=host.querySelector('[data-machine-input]');
 assert.deepEqual(normal(host.querySelectorAll('[data-cache-residents] td')),['empty','empty']);
 assert.equal(host.querySelector('[data-cache-shadow]').textContent,'empty');
 for(let i=0;i<expected.length;i++){
  next.click();
  assert.deepEqual(normal(host.querySelectorAll('[data-machine-value]')),expected[i]);
  assert.deepEqual(normal(host.querySelectorAll('[data-cache-residents] td')),residents[i]);
  assert.equal(host.querySelector('[data-cache-shadow]').textContent,shadow[i]);
  assert.equal(host.querySelector('[aria-current=step]').textContent,'Offset '+expected[i][0]);
 }
 assert.equal(next.getAttribute('aria-disabled'),'true');previous.click();assert.equal(host.dataset.step,'8');host.querySelector('[data-cache-reset]').click();assert.equal(host.dataset.step,'0');
 for(const [value,steps,totals,sets] of [['direct',9,['2','6','0','1'],4],['rows',24,['18','6','0','0'],2],['columns',24,['0','6','0','18'],2]]){
  input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(host.dataset.step,'0');
  assert.equal(host.querySelectorAll('[data-cache-residents] tr').length,sets);
  for(let i=0;i<steps;i++)next.click();
  assert.deepEqual(normal(host.querySelectorAll('[data-machine-value]')).slice(-4),totals);
 }
 const key='c-foundry:machine-transfers:v1:cache-geometry';w.localStorage.removeItem(key);
 const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 for(const [name,value] of Object.entries({within:'15',set:'1',fit:'4',conflict:'3'}))form.elements[name].value=value;
 for(const name of ['within','set','fit','conflict']){
  const value=form.elements[name].value;form.elements[name].value='99';submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem(key),null);form.elements[name].value=value;
 }
 submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.equal(w.localStorage.getItem(key),'true');
}
dom.window.close();console.log('PASS actual cache route and embedded layout coexistence, every literal worked step, independent transfer and compiler evidence hashes');
