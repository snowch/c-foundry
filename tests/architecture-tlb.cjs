const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
require('./tlb-model.cjs');
const {assertTlbGuest}=require('./tlb-guest-evidence.cjs');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.TLB_EVIDENCE;
const bytes=fs.readFileSync(e.source.path);assert.equal(e.source.text,bytes.toString());assert.equal(e.source.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));
assert.ok(e.pageSize>=2);
for(const level of ['-O0','-O2'])for(const first of [17,23,0,255])assert.equal(e.levels[level].outputs[first],`page bytes=${e.pageSize} first=${first} last=29\n`);
const guestLines=['-O0','-O2'].flatMap(level=>[17,23,0,255].flatMap(first=>[level,'page bytes=8192 first='+first+' last=29'])).concat('PASS safe native mapping original, literal edited and byte boundaries');
assert.equal(assertTlbGuest({exitCode:0,lines:guestLines}),8192);
assert.throws(()=>assertTlbGuest({exitCode:0,lines:guestLines.slice(1)}),/both levels/);
assert.throws(()=>assertTlbGuest({exitCode:0,lines:guestLines.map(line=>line.replace('first=23','first=24'))}),/both levels/);
assert.throws(()=>assertTlbGuest({exitCode:1,lines:guestLines}),/exited nonzero/);
assert.throws(()=>assertTlbGuest({exitCode:0,lines:['SKIP anonymous POSIX mapping example on this target']}),/both levels/);
console.log('PASS mapping guest oracle rejects wrong/missing values, nonzero status, skipped guest mapping; page size is observed');
const expected=[
 ['0x13','read','0','1','3','1','miss','root then leaf','9','read/write','none','0x93','none','0','1','0','1'],
 ['0x1f','write','0','1','15','1','hit','no walk','9','read/write','none','0x9f','none','1','1','0','2'],
 ['0x20','read','0','2','0','2','miss','root then leaf','3','read only','none','0x30','none','1','2','0','3'],
 ['0x2a','write','0','2','10','2','hit','no walk','3','read only','protection','—','none','2','2','1','3'],
 ['0x40','read','1','0','0','4','miss','root then leaf','—','none','nonpresent leaf','—','none','2','3','2','3'],
 ['0x80','read','2','0','0','8','miss','root only; root absent','—','none','absent root','—','none','2','4','3','3'],
 ['0x31','read','0','3','1','3','miss','root then leaf','7','read/write','none','0x71','1','2','5','3','4'],
 ['0x13','read','0','1','3','1','miss','root then leaf','9','read/write','none','0x93','2','2','6','3','5']
];
const residents=[['1','empty'],['1','empty'],['2','1'],['2','1'],['2','1'],['2','1'],['3','2'],['1','3']];
const normal=nodes=>Array.from(nodes,node=>node.textContent);
for(const embedded of [false,true]){
 main.innerHTML=embedded?m.embedded({id:'allocation'},{id:'1'}):m.render('tlb');
 if(embedded)assert.ok(main.querySelector('[data-machine-model=virtual]'),'existing virtual model remains');
 const host=main.querySelector('[data-machine-model=tlb]'),input=host.querySelector('[data-machine-input]'),prev=host.querySelector('[data-machine-move="-1"]'),next=host.querySelector('[data-machine-move="1"]');
 assert.deepEqual(normal(host.querySelectorAll('[data-tlb-residents] tr td:first-of-type')),['empty','empty']);
 for(let i=0;i<expected.length;i++){
  next.click();assert.deepEqual(normal(host.querySelectorAll('[data-machine-value]')),expected[i]);
  assert.deepEqual(normal(host.querySelectorAll('[data-tlb-residents] tr td:first-of-type')),residents[i]);
  assert.equal(host.querySelector('[aria-current=step]').textContent,expected[i][1]+' '+expected[i][0]);
 }
 assert.equal(next.getAttribute('aria-disabled'),'true');prev.click();assert.equal(host.dataset.step,'7');host.querySelector('[data-tlb-reset]').click();assert.equal(host.dataset.step,'0');
 for(const [name,count,totals,entries] of [['lru',5,['2','3','0','5'],['1','3']],['denied',4,['1','3','1','3'],['3','1']],['cold-write',4,['2','2','2','2'],['2','empty']]]){
  input.value=name;input.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(host.dataset.step,'0');
  for(let i=0;i<count;i++)next.click();
  assert.deepEqual(normal(host.querySelectorAll('[data-machine-value]')).slice(-4),totals);
  assert.deepEqual(normal(host.querySelectorAll('[data-tlb-residents] tr td:first-of-type')),entries);
 }
 const key='c-foundry:machine-transfers:v1:tlb';w.localStorage.removeItem(key);
 const form=host.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 for(const [name,value] of Object.entries({root:'1',leaf:'3',offset:'4',physical:'180',hits:'2',faults:'1'}))form.elements[name].value=value;
 for(const name of ['root','leaf','offset','physical','hits','faults']){
  const value=form.elements[name].value;form.elements[name].value='99';submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem(key),null);form.elements[name].value=value;
 }
 submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.equal(w.localStorage.getItem(key),'true');
}
dom.window.close();console.log('PASS actual TLB route and embedded virtual model coexistence, literal worked states, independent transfer and compiler evidence hashes');
