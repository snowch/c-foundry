const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.BUILD_EVIDENCE,plain=x=>JSON.parse(JSON.stringify(x));
for(const source of e.sources){
 const raw=fs.readFileSync(source.path);assert.equal(source.text,raw.toString());assert.equal(source.sha256,crypto.createHash('sha256').update(raw).digest('hex'));
}
for(const [id,base,result] of [['starter',4,'7'],['edited',9,'12']]){
 const c=e.cases[id];assert.equal(c.base,base);assert.match(c.preprocessed,new RegExp('printf\\("%d'));assert.ok(c.preprocessed.includes(base+' + row_count()'));
 assert.ok(c.rowsPreprocessed.includes('return 3;'));assert.match(c.mainAssembly,/call\s+row_count/);assert.match(c.rowsAssembly,/row_count:/);
 assert.equal(c.undefined,'U row_count');assert.match(c.defined,/ T row_count$/);assert.match(c.relocation,/R_X86_64_PLT32.*row_count/);
 assert.match(c.resolved,/ T row_count$/);assert.match(c.elfType,/DYN.*Position-Independent Executable/);assert.match(c.interpreter,/ld-linux-x86-64/);
 assert.equal(c.output,result+'\n');assert.match(c.missingDiagnostic,/undefined reference.*row_count/);
}
const expected=(id)=>{
 const prefix=id==='edited'?'edited':'starter',base=id==='edited'?9:4,missing=id==='missing',out=id==='edited'?'12':'7';
 const v=[
 [base,'build-main.c','build-rows.c','not inspected','not inspected','not built','not run'],
 [base,prefix+'-main.i',prefix+'-rows.i','declaration visible','definition visible','not built','not run'],
 [base,prefix+'-main.s',prefix+'-rows.s','call reference','function listing','not built','not run'],
 [base,prefix+'-main.o',prefix+'-rows.o','U row_count','T row_count','not linked','not run'],
 [base,prefix+'-main.o',prefix+'-rows.o',missing?'unresolved row_count':'resolved row_count',missing?'not supplied to linker':'included',missing?'link failed; no executable':'ELF executable','not run']
 ];
 if(!missing)v.push([base,prefix+'-main.o',prefix+'-rows.o','resolved row_count','included','ELF executable',out]);return v;
};
main.innerHTML=m.render('build');const host=main.querySelector('[data-machine-model]'),input=host.querySelector('[data-machine-input]'),next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
for(const id of ['starter','edited','missing']){
 input.value=id;input.dispatchEvent(new w.Event('change',{bubbles:true}));const rows=expected(id);
 assert.deepEqual(plain(m.steps('build',id).map(s=>s.state)),rows);
 for(let i=0;i<rows.length;i++){
  assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(el=>el.textContent),rows[i].map(String));
  assert.equal(host.querySelector('[aria-current=step]')?.textContent,i===0?undefined:['Preprocess both C files','Compile to assembly','Assemble relocatable objects','Link the objects','Load and run'][i-1]);
  assert.equal(next.getAttribute('aria-disabled'),String(i===rows.length-1));assert.equal(prev.getAttribute('aria-disabled'),String(i===0));next.click();
 }
 assert.equal(host.dataset.step,String(rows.length-1));
 for(let i=0;i<rows.length;i++)prev.click();assert.equal(host.dataset.step,'0');
}
// Part 2 lessons link to the build model instead of embedding it; lesson 1.1 has no build aside.
const larger=m.embedded({id:'larger-programs',part:1},{id:'1'});
assert.match(larger,/href="#\/architecture\/build"/);assert.doesNotMatch(larger,/data-machine-model/);
assert.equal(m.embedded({id:'first-program',part:0},{id:'1'}),'');
assert.match(m.embedded({id:'larger-programs',part:2},{id:'1'}),/How these C files become a program/);
for(const id of ['pointer','branch','stride','width'])w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form');form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
form.elements.provider.value='rows.o';form.elements.result.value='12';form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);assert.match(m.progressText(),/5 \/ 16/);
assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:build'),'true');
dom.window.close();console.log('PASS actual recorded sources/artifacts, independent 3-case build states, missing link stop, transfer and all five progress flags');
