const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
const source=fs.readFileSync('dist/architecture.js','utf8');
const cases={
 '50':[['T','N','N','T',2,0,0],['T','T','T','T',3,1,1],['T','T','T','T',3,2,2],['N','T','T','N',2,2,2],['T','N','T','T',3,2,3],['T','T','T','T',3,3,4],['T','T','T','T',3,4,5],['N','T','T','N',2,4,5]],
 '80':[['N','N','N','N',0,1,1],['N','N','N','N',0,2,2],['N','N','N','N',0,3,3],['N','N','N','N',0,4,4],['T','N','N','T',1,4,4],['T','T','N','T',2,5,4],['N','T','T','N',1,5,4],['N','N','N','N',0,6,5]],
 'all-t':[['T','N','N','T',2,0,0],['T','T','T','T',3,1,1],['T','T','T','T',3,2,2],['T','T','T','T',3,3,3],['T','T','T','T',3,4,4],['T','T','T','T',3,5,5],['T','T','T','T',3,6,6],['T','T','T','T',3,7,7]],
 'all-n':[['N','N','N','N',0,1,1],['N','N','N','N',0,2,2],['N','N','N','N',0,3,3],['N','N','N','N',0,4,4],['N','N','N','N',0,5,5],['N','N','N','N',0,6,6],['N','N','N','N',0,7,7],['N','N','N','N',0,8,8]],
 alternating:[['T','N','N','T',2,0,0],['N','T','T','N',1,0,0],['T','N','N','T',2,0,0],['N','T','T','N',1,0,0],['T','N','N','T',2,0,0],['N','T','T','N',1,0,0],['T','N','N','T',2,0,0],['N','T','T','N',1,0,0]]
};
const initial=['—','—','—','N',1,0,0],normal=x=>JSON.parse(JSON.stringify(x));
function setup(code=source){
 const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
 for(const name of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence'])w.eval(fs.readFileSync('dist/'+name+'.js','utf8'));
 w.eval(code);return dom;
}
function checkModel(m){
 for(const [name,rows] of Object.entries(cases))assert.deepEqual(normal(m.steps('predictor',name).map(s=>s.state)),[initial,...rows],name);
}
const dom=setup(),w=dom.window,m=w.cMachine,e=w.PREDICTOR_EVIDENCE;
try{
 for(const file of e.sources){const bytes=fs.readFileSync(file.path);assert.equal(file.text,bytes.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));}
 assert.match(e.levels['-O0'].listings['predictor.c'],/\bjl\b/);assert.match(e.levels['-O2'].listings['predictor.c'],/\bsetge\b/);assert.doesNotMatch(e.levels['-O2'].listings['predictor.c'],/\bj[a-z]+\b/);
 for(const level of ['-O0','-O2']){assert.equal(e.levels[level].outputs['50'],'threshold=50 outcomes=TTTNTTTN count=6\n');assert.equal(e.levels[level].outputs['80'],'threshold=80 outcomes=NNNNTTNN count=2\n');}
 checkModel(m);
 const main=w.document.querySelector('main');main.innerHTML=m.render('predictor');
 const model=main.querySelector('[data-machine-model]'),select=model.querySelector('[data-machine-input]'),next=model.querySelector('[data-machine-move="1"]'),prev=model.querySelector('[data-machine-move="-1"]');
 for(const [name,rows] of Object.entries(cases)){
  select.value=name;select.dispatchEvent(new w.Event('change',{bubbles:true}));
  for(let i=0;i<=8;i++){
   assert.deepEqual([...model.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),(i?rows[i-1]:initial).map(String));
   const table=[...model.querySelectorAll('[data-predictor-rows] tr')].map(r=>[...r.cells].map(c=>c.textContent));
   for(let j=0;j<8;j++){
    const row=rows[j],before=j?rows[j-1]:initial;
    const want=j<i?[String(j+1),row[0],before[3]+' → '+row[1]+' → '+row[3],before[4]+' → '+row[2]+' → '+row[4],row[5]+' / '+row[6]]:[String(j+1),'—','—','—','—'];
    assert.deepEqual(table[j],want);
   }
   assert.equal(next.getAttribute('aria-disabled'),String(i===8));assert.equal(prev.getAttribute('aria-disabled'),String(i===0));
   next.click();
  }
  prev.click();assert.equal(model.dataset.step,'7');model.querySelector('[data-predictor-reset]').click();assert.equal(model.dataset.step,'0');
 }
 assert.match(m.embedded({id:'control-flow'},{id:'4'}),/How repeated decisions can be predicted/);
 const form=model.querySelector('form'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 for(const [name,value] of Object.entries({one:'4',two:'3',final:'2'}))form.elements[name].value=value;
 for(const [name,bad] of [['one','3'],['two','4'],['final','1']]){
  const original=form.elements[name].value;form.elements[name].value=bad;submit();assert.match(model.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:predictor'),null);form.elements[name].value=original;
 }
 submit();assert.match(model.querySelector('.machine-feedback').textContent,/Correct/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:predictor'),'true');assert.match(m.progressText(),/1 \/ 16/);
}finally{dom.window.close();}
for(const [name,from,to] of [
 ['wrong threshold','score>=Number(input)','score>Number(input)'],
 ['no update',"one=outcome;two=Math.max(0,Math.min(3,two+(outcome==='T'?1:-1)));","one=oldOne;two=oldTwo;"],
 ['wrap at limits',"Math.max(0,Math.min(3,two+(outcome==='T'?1:-1)))","(two+(outcome==='T'?1:-1)+4)%4"],
 ['update before predict',"twoPrediction=oldTwo>=2?'T':'N'","twoPrediction=Math.max(0,Math.min(3,oldTwo+(outcome==='T'?1:-1)))>=2?'T':'N'"]
]){
 assert.ok(source.includes(from),name);const mutated=setup(source.replace(from,to));try{assert.throws(()=>checkModel(mutated.window.cMachine),undefined,name);}finally{mutated.window.close();}
 console.log('PASS predictor negative control: '+name);
}
console.log('PASS literal predictor states, actual C evidence, independent transfer and four wrong-result controls');
