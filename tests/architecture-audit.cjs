const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const architectureSource=fs.readFileSync('dist/architecture.js','utf8');
const schedulerSource=fs.readFileSync('dist/scheduler-ui.js','utf8');
function inventory(source=architectureSource,scheduler=schedulerSource){
 const sourceText=source;
 const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,d=w.document,rows=[];
 for(const file of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','execution','machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','multicore-model','multicore-evidence','multicore-ui'])w.eval(file==='scheduler-ui'?scheduler:fs.readFileSync('dist/'+file+'.js','utf8'));
 w.eval(source);w.eval(fs.readFileSync('dist/readings.js','utf8'));
 const machine=w.cMachine;
 function add(route,source,field,text,prerequisites='Read the linked C prerequisite before the model'){
  if(String(text).trim())rows.push({route,source,field,prerequisites,disposition:'add',original:null,replacement:String(text).trim(),rationale:'Reviewed for accurate separation of C semantics, recorded target/ABI, model state, actual native evidence and transfer feedback.'});
 }
 function walk(route,source,root){
  const visit=(node,path)=>{
   if(node.nodeType===w.Node.TEXT_NODE){add(route,source,path,node.textContent);return;}
   if(node.nodeType!==w.Node.ELEMENT_NODE)return;
   for(const a of ['aria-label','aria-live','aria-disabled','aria-current','href','role','name','value','title','placeholder','data-target','data-phase','data-padding'])if(node.hasAttribute(a))add(route,source,path+'@'+a,node.getAttribute(a));
   [...node.childNodes].forEach((n,i)=>visit(n,path+'/'+(n.nodeName.toLowerCase())+'['+i+']'));
  };
  visit(root,'root');
 }
 const holder=d.createElement('div');d.body.append(holder);
 const intro=()=>machine.render();
 holder.innerHTML=intro();walk('/architecture','dist/architecture.js',holder);
 const routes=[],optionalLinks=[];
 for(const id of Object.keys(machine.slices)){
  const s=machine.slices[id],[chapter,topic]=s.anchor.split('/');
  const c=w.COURSE.chapters.find(c=>c.id===chapter),t=c.topics.find(t=>t.id===topic);
  routes.push({id,route:'/architecture/'+id,source:'dist/architecture.js',render:()=>machine.render(id),embedded:false});
  // Chapters 1 and 2 link to the machine model as optional exploration; later chapters embed it.
  if(c.id==='first-program'||c.id==='values')optionalLinks.push({id,route:'/chapter/'+s.anchor,c,t});
  else routes.push({id,route:'/chapter/'+s.anchor,source:id==='tlb'?'dist/architecture.js (embedded TLB)':id==='cache-geometry'?'dist/architecture.js (embedded cache geometry)':'dist/architecture.js (embedded)',render:()=>w.authoredLessons.render(c,t),embedded:true});
 }
 for(const link of optionalLinks){
  holder.innerHTML=w.authoredLessons.render(link.c,link.t);
  assert.equal(holder.querySelector('[data-machine-model]'),null,link.route+' must not embed a machine model');
  const optional=holder.querySelector('.machine-optional-link a[href="#/architecture/'+link.id+'"]');assert.ok(optional,link.route+' optional machine link');
  walk(link.route,'dist/architecture.js (optional link: '+link.id+')',optional.parentElement);
 }
 // Initial states on all routes are captured before any transfer is checked.
 for(const spec of routes){
  holder.innerHTML=spec.render();
  const model=holder.querySelector('[data-machine-model="'+spec.id+'"]');assert.ok(model);
  if(spec.id==='pipeline'){
   const extension=holder.querySelector('[data-scheduler-model]');assert.ok(extension,'Scheduler must appear on both real pipeline routes');
   walk(spec.route,'dist/scheduler-ui.js'+(spec.embedded?' (embedded)':''),extension);
   extension.remove(); // the existing pipeline inventory remains independently scoped
  }
  walk(spec.route,spec.source,spec.embedded?model:holder);
 }
 for(const spec of routes){
  const {id,route,source}=spec,s=machine.slices[id];
  holder.innerHTML=spec.render();const model=holder.querySelector('[data-machine-model="'+spec.id+'"]'),input=model.querySelector('[data-machine-input]');
  const prev=model.querySelector('[data-machine-move="-1"]'),next=model.querySelector('[data-machine-move="1"]');
  for(const [value] of s.inputs){
   input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}));
   for(let index=0;index<machine.steps(id,value).length;index++){
    const field='input='+value+'/step='+index;
    const active=model.querySelector('[aria-current=step]');
    add(route,source,field+'/highlight',active?active.textContent:id==='tlb'||id==='cache-geometry'?'before first access':id==='predictor'?'before outcomes':id==='virtual'?'before translation':id==='pipeline'?'no addition issued':id==='locality'?'before first access':'before first instruction');
    add(route,source,field+'/movement',model.querySelector('[data-machine-flow]').textContent);
    if(id==='stride'){
     add(route,source,field+'/array caption',model.querySelector('[data-machine-array-caption]').textContent);
     for(const cell of model.querySelectorAll('[data-machine-array-cell]')){
      add(route,source,field+'/cell '+cell.dataset.machineArrayCell+'/target',cell.dataset.target);
      add(route,source,field+'/cell '+cell.dataset.machineArrayCell+'/phase',cell.dataset.phase);
     }
    }
    if(id==='width'){
     add(route,source,field+'/input bits',[...model.querySelectorAll('[data-machine-width-bit]')].map(cell=>cell.textContent).join(''));
     add(route,source,field+'/upper bits',model.querySelector('[data-machine-width-extension]').textContent);
     add(route,source,field+'/low bits',model.querySelector('[data-machine-width-low]').textContent);
     add(route,source,field+'/width caption',model.querySelector('[data-machine-width-caption]').textContent);
    }
    if(id==='layout'){
     add(route,source,field+'/layout caption',model.querySelector('[data-layout-caption]').textContent);
     for(const cell of model.querySelectorAll('[data-layout-cell]')){
      add(route,source,field+'/cell '+cell.dataset.layoutCell+'/target',cell.dataset.target);
      add(route,source,field+'/cell '+cell.dataset.layoutCell+'/phase',cell.dataset.phase);
     }
    }
    if(id==='locality'){
     add(route,source,field+'/access order',[...model.querySelectorAll('.machine-instructions li')].map(n=>n.textContent).join(', '));
     add(route,source,field+'/cache caption',model.querySelector('[data-locality-caption]').textContent);
     for(const cell of model.querySelectorAll('[data-locality-cell]')){
      add(route,source,field+'/cell '+cell.dataset.localityCell+'/target',cell.dataset.target);
      add(route,source,field+'/cell '+cell.dataset.localityCell+'/value',cell.querySelector('strong').textContent);
     }
     for(const slot of model.querySelectorAll('[data-locality-slot]'))add(route,source,field+'/slot '+slot.dataset.localitySlot,slot.textContent);
    }
    if(id==='virtual'){
     add(route,source,field+'/mapping caption',model.querySelector('[data-virtual-caption]').textContent);
     for(const row of model.querySelectorAll('[data-virtual-page]'))add(route,source,field+'/page '+row.dataset.virtualPage+'/selected',row.dataset.target);
    }
    if(id==='tlb'){
     add(route,source,field+'/access sequence',model.querySelector('.machine-instructions').textContent);
     add(route,source,field+'/resident entries',model.querySelector('[data-tlb-residents]').textContent);
    }
    if(id==='cache-geometry'){
     add(route,source,field+'/offset sequence',model.querySelector('.machine-instructions').textContent);
     add(route,source,field+'/resident tags',model.querySelector('[data-cache-residents]').textContent);
     add(route,source,field+'/shadow blocks',model.querySelector('[data-cache-shadow]').textContent);
    }
    if(id==='predictor'){
     add(route,source,field+'/outcome sequence',model.querySelector('.machine-instructions').textContent);
     add(route,source,field+'/history table',model.querySelector('[data-predictor-rows]').textContent);
    }
    if(id==='coherence'){
     add(route,source,field+'/addresses',model.querySelector('[data-coherence-addresses]').textContent);
     add(route,source,field+'/line table',model.querySelector('[data-coherence-lines]').textContent);
     add(route,source,field+'/write sequence',model.querySelector('.machine-instructions').textContent);
    }
    if(id==='simd'){
     add(route,source,field+'/lane table',model.querySelector('[data-simd-lanes]').textContent);
     add(route,source,field+'/caption',model.querySelector('[data-simd-caption]').textContent);
     add(route,source,field+'/input',model.querySelector('[data-simd-input]').textContent);
    }
    if(id==='pipeline'){
     add(route,source,field+'/operation schedule',[...model.querySelectorAll('.machine-pipeline tbody tr')].map(row=>row.textContent).join(' · '));
     add(route,source,field+'/caption',model.querySelector('[data-pipeline-caption]').textContent);
     for(const status of model.querySelectorAll('[data-pipeline-status]'))add(route,source,field+'/operation '+status.dataset.pipelineStatus+'/state',status.dataset.status);
    }
    add(route,source,field+'/what',model.querySelector('[data-machine-what]').textContent);
    add(route,source,field+'/why',model.querySelector('[data-machine-why]').textContent);
    [...model.querySelectorAll('[data-machine-value]')].forEach((el,i)=>add(route,source,field+'/'+machine.labels[id][i],el.textContent));
    add(route,source,field+'/progress',model.querySelector('.machine-step').textContent);
    add(route,source,field+'/previous disabled',prev.getAttribute('aria-disabled'));
    add(route,source,field+'/next disabled',next.getAttribute('aria-disabled'));
    next.click();
   }
  }
  const form=model.querySelector('form'),feedback=()=>model.querySelector('.machine-feedback').textContent;
  const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  submit();add(route,source,'feedback/incorrect',feedback());
  for(const [name,value] of id==='tlb'?[['root','1'],['leaf','3'],['offset','4'],['physical','180'],['hits','2'],['faults','1']]:id==='cache-geometry'?[['within','15'],['set','1'],['fit','4'],['conflict','3']]:id==='predictor'?[['one','4'],['two','3'],['final','2']]:id==='pointer'?[['cell','-1'],['result','-1']]:id==='branch'?[['branch','no'],['result','11']]:id==='stride'?[['offset','12'],['result','44']]:id==='width'?[['signed','-1'],['unsigned','255']]:id==='build'?[['provider','rows.o'],['result','12']]:id==='call'?[['callrsp','12280'],['retrsp','12288'],['resume','addq $8, %rsp'],['live','outer only']]:id==='loop'?[['zfback','0'],['nextback','addl %eax, %edx'],['zfexit','1'],['nextexit','movl %edx, %eax']]:id==='layout'?[['stride','12'],['offset','44'],['address','8236'],['result','0']]:id==='coherence'?[['same','2'],['a','3'],['b','2'],['separate','0']]:id==='simd'?[['mask','5'],['tail','3'],['count','3'],['last','5']]:id==='virtual'?[['offset1','31'],['address1','415'],['offset2','0'],['address2','96'],['write','denied']]:id==='pipeline'?[['second','2'],['combine','6'],['ready','8'],['sum','22']]:[['coordinate','a[1][1]'],['offset','16'],['line','1'],['misses','2'],['sum','21']])form.elements[name].value=value;
  submit();add(route,source,'feedback/correct',feedback());
  add(route,source,'progress/after-transfer',model.querySelector('[data-machine-progress]').textContent);
  const storage=w.Storage.prototype.setItem;
  w.Storage.prototype.setItem=function(){throw Error('blocked storage');};
  submit();add(route,source,'feedback/storage failure',feedback());
  w.Storage.prototype.setItem=storage;
  holder.innerHTML=spec.render();add(route,source,'feedback/previously checked',holder.querySelector('[data-machine-model="'+id+'"] .machine-feedback').textContent);
  // A second, independently initialized tab receives the other tab's write.
  const other=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),ow=other.window;
  ow.eval(fs.readFileSync('dist/machine-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/build-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/call-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/loop-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/layout-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/locality-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/pipeline-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/scheduler-model.js','utf8'));ow.eval(fs.readFileSync('dist/scheduler-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/scheduler-ui.js','utf8'));ow.eval(fs.readFileSync('dist/simd-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/coherence-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/predictor-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/cache-geometry-model.js','utf8'));ow.eval(fs.readFileSync('dist/cache-geometry-evidence.js','utf8'));ow.eval(fs.readFileSync('dist/tlb-model.js','utf8'));ow.eval(fs.readFileSync('dist/tlb-evidence.js','utf8'));ow.eval(sourceText);

  const area=ow.document.querySelector('main'),[chapter,topic]=s.anchor.split('/');
  area.innerHTML=spec.embedded?ow.cMachine.embedded({id:chapter},{id:topic}):ow.cMachine.render(id);
  const key='c-foundry:machine-transfers:v1:'+id;
  ow.localStorage.setItem(key,'true');ow.dispatchEvent(new ow.StorageEvent('storage',{key,newValue:'true',storageArea:ow.localStorage}));
  add(route,source,'feedback/storage event',area.querySelector('[data-machine-model="'+id+'"] .machine-feedback').textContent);
  add(route,source,'progress/storage event',area.querySelector('[data-machine-model="'+id+'"] [data-machine-progress]').textContent);
  other.window.close();

 }
 // Collect actual scheduler states, labels and feedback on both routes, not only initial HTML.
 for(const spec of routes.filter(r=>r.id==='pipeline')){
  holder.innerHTML=spec.render();
  const model=holder.querySelector('[data-scheduler-model]'),source='dist/scheduler-ui.js'+(spec.embedded?' (embedded)':'');
  assert.ok(model);
  const input=model.querySelector('[data-scheduler-input]'),next=model.querySelector('[data-scheduler-move="1"]'),prev=model.querySelector('[data-scheduler-move="-1"]');
  for(const value of w.SCHEDULER_MODEL.inputs){
   input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}));
   const run=w.SCHEDULER_MODEL.schedule(value),predict=model.querySelector('[data-scheduler-prediction]');
   const feedback=model.querySelector('[data-scheduler-prediction-feedback]');
   predict.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));add(spec.route,source,value+'/prediction/incorrect',feedback.textContent);
   predict.elements.c.value=run.ops[2].issue;predict.elements.d.value=run.ops[3].retire;
   predict.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));add(spec.route,source,value+'/prediction/correct',feedback.textContent);
   for(let index=0;index<run.snapshots.length;index++){
    const field='input='+value+'/cycle='+index;
    for(const name of ['cycle','what','why','result'])add(spec.route,source,field+'/'+name,model.querySelector('[data-scheduler-'+name+']').textContent);
    add(spec.route,source,field+'/source highlight',model.querySelector('[data-scheduler-source-line][aria-current=step]')?.textContent||'no source line highlighted');
    for(const row of model.querySelectorAll('[data-scheduler-row]')){
     add(spec.route,source,field+'/'+row.dataset.schedulerRow+'/highlight',row.hasAttribute('aria-current')?'issuing':'not issuing');
     [...row.cells].forEach((cell,i)=>add(spec.route,source,field+'/'+row.dataset.schedulerRow+'/cell '+i,cell.textContent));
    }
    add(spec.route,source,field+'/previous disabled',prev.getAttribute('aria-disabled'));
    add(spec.route,source,field+'/next disabled',next.getAttribute('aria-disabled'));
    next.click();
   }
   model.querySelector('[data-scheduler-reset]').click();assert.equal(model.dataset.schedulerStep,'0');
  }
  const form=model.querySelector('[data-scheduler-transfer]'),feedback=model.querySelector('[data-scheduler-feedback]');
  const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  submit();add(spec.route,source,'transfer/incorrect',feedback.textContent);
  for(const [name,value] of [['c','2'],['d','7'],['fifo','9'],['sum','18']])form.elements[name].value=value;
  submit();add(spec.route,source,'transfer/correct',feedback.textContent);
  const storage=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(){throw Error('blocked storage');};
  submit();add(spec.route,source,'transfer/storage failure',feedback.textContent);w.Storage.prototype.setItem=storage;
  holder.innerHTML=spec.render();add(spec.route,source,'transfer/previously checked',holder.querySelector('[data-scheduler-feedback]').textContent);
  // Independently initialized component instances model already-open documents.
  const fresh=()=>{
   const realm=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),fw=realm.window,area=fw.document.querySelector('main');
   fw.eval(fs.readFileSync('dist/scheduler-model.js','utf8'));fw.eval(fs.readFileSync('dist/scheduler-evidence.js','utf8'));fw.eval(scheduler);
   return {realm,fw,area,render:()=>area.innerHTML=fw.cScheduler.render()};
  };
  const tab=fresh(),key='c-foundry:scheduler-transfer:v1',tf=()=>tab.area.querySelector('[data-scheduler-feedback]').textContent;
  tab.render();const tabForm=tab.area.querySelector('[data-scheduler-transfer]');tabForm.elements.c.value='4';
  tab.fw.localStorage.setItem(key,'true');const notice=()=>tab.fw.dispatchEvent(new tab.fw.StorageEvent('storage',{key,newValue:'true',storageArea:tab.fw.localStorage}));notice();
  add(spec.route,source,'transfer/storage event',tf());add(spec.route,source,'transfer/storage event input retained',tabForm.elements.c.value);
  tabForm.dispatchEvent(new tab.fw.Event('submit',{bubbles:true,cancelable:true}));notice();add(spec.route,source,'transfer/storage event with active incorrect feedback',tf());
  for(const [name,value] of [['c','2'],['d','7'],['fifo','9'],['sum','18']])tabForm.elements[name].value=value;
  tabForm.dispatchEvent(new tab.fw.Event('submit',{bubbles:true,cancelable:true}));notice();add(spec.route,source,'transfer/storage event with active correct feedback',tf());
  tab.render();add(spec.route,source,'transfer/route re-entry after event',tf());tab.realm.window.close();
  const silent=fresh();silent.render();silent.fw.localStorage.setItem(key,'true');silent.render();
  add(spec.route,source,'transfer/route re-entry without event',silent.area.querySelector('[data-scheduler-feedback]').textContent);silent.realm.window.close();
 }
 // Actual multicore standalone page and each of the three chapter embeddings.
 holder.innerHTML=machine.render('multicore');walk('/architecture/multicore','dist/multicore-ui.js',holder);
 for(const id of Object.keys(w.cMulticore.specs)){holder.innerHTML=machine.render('multicore',id);assert.equal(holder.querySelectorAll('[data-multicore]').length,1);assert.equal(holder.querySelector('[data-multicore]').dataset.multicore,id);walk('/architecture/multicore/'+id,'dist/multicore-ui.js',holder);}
 for(const [id,spec] of Object.entries(w.cMulticore.specs)){
  const [chapter,topic]=spec.anchor.split('/'),c=w.COURSE.chapters.find(c=>c.id===chapter),t=c.topics.find(t=>t.id===topic);
  for(const embedded of [false,true]){
   const route=embedded?'/chapter/'+spec.anchor:'/architecture/multicore',source='dist/multicore-ui.js'+(embedded?' (embedded)':'');
   holder.innerHTML=embedded?w.authoredLessons.render(c,t):machine.render('multicore');const model=holder.querySelector('[data-multicore="'+id+'"]');assert.ok(model);
   if(embedded)walk(route,source,model);
   const input=model.querySelector('[data-mc-input]'),next=model.querySelector('[data-mc-move="1"]'),prev=model.querySelector('[data-mc-move="-1"]');
   for(const value of Object.keys(spec.inputs)){
    input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}));const trace=spec.trace(value);
    for(let step=0;step<trace.length;step++){
     const field=id+'/'+value+'/'+step;add(route,source,field+'/step',model.querySelector('[data-mc-step-label]').textContent);add(route,source,field+'/why',model.querySelector('[data-mc-why]').textContent);
     [...model.querySelectorAll('tbody tr')].forEach((row,i)=>[...row.cells].forEach((cell,j)=>add(route,source,field+'/row '+i+'/cell '+j,cell.textContent)));
     add(route,source,field+'/previous disabled',prev.getAttribute('aria-disabled'));add(route,source,field+'/next disabled',next.getAttribute('aria-disabled'));next.click();
    }
    model.querySelector('[data-mc-reset]').click();assert.equal(model.dataset.mcStep,'0');
   }
   const form=model.querySelector('[data-mc-transfer]'),feedback=model.querySelector('[data-mc-feedback]'),submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
   submit();add(route,source,id+'/transfer/incorrect',feedback.textContent);for(const [i,[name]] of spec.fields.entries())form.elements[name].value=spec.expected[i];submit();add(route,source,id+'/transfer/correct',feedback.textContent);
   const original=w.Storage.prototype.setItem;w.Storage.prototype.setItem=()=>{throw Error('blocked storage');};submit();add(route,source,id+'/transfer/storage failure',feedback.textContent);w.Storage.prototype.setItem=original;
   holder.innerHTML=embedded?w.authoredLessons.render(c,t):machine.render('multicore');add(route,source,id+'/transfer/restored',holder.querySelector('[data-multicore="'+id+'"] [data-mc-feedback]').textContent);
   const other=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),ow=other.window,area=ow.document.querySelector('main');for(const n of ['multicore-model','multicore-evidence','multicore-ui'])ow.eval(fs.readFileSync('dist/'+n+'.js','utf8'));area.innerHTML=ow.cMulticore.render(id);const key='c-foundry:multicore-transfer:v1:'+id;ow.localStorage.setItem(key,'true');ow.dispatchEvent(new ow.StorageEvent('storage',{key,newValue:'true',storageArea:ow.localStorage}));add(route,source,id+'/transfer/storage event',area.querySelector('[data-mc-feedback]').textContent);other.window.close();
  }
 }
 holder.innerHTML=intro();add('/architecture','dist/architecture.js','progress/after all checks',holder.querySelector('[data-machine-progress]').textContent);
 // Count wording is also exposed before transfer, after each slice, and after both.
 for(let i=0;i<=Object.keys(machine.slices).length;i++)add('/architecture','dist/architecture.js','progress/'+i,i+' / '+Object.keys(machine.slices).length+' machine transfer checks passed (separate from C lesson completion)');
 walk('/course','dist/index.html',d.querySelector('.machine-path-card'));
 walk('/course','dist/index.html',d.querySelector('#course-drawer a[href="#/architecture"]'));
 for(const source of ['native/architecture/pointer.c','native/architecture/branch.c','native/architecture/stride.c','native/architecture/width.c','native/architecture/driver.c','native/architecture/README.md','native/architecture/build-main.c','native/architecture/build-rows.c','native/architecture/build.h','tools/check_machine_build.py','native/architecture/call.h','native/architecture/call-caller.c','native/architecture/call-callee.c','native/architecture/call-driver.c','tools/check_machine_call.py','native/architecture/loop.c','native/architecture/loop-driver.c','tools/check_machine_loop.py','native/architecture/layout.h','native/architecture/layout.c','native/architecture/layout-driver.c','tools/check_machine_layout.py','native/architecture/locality.h','native/architecture/locality.c','native/architecture/locality-driver.c','tools/check_machine_locality.py','native/architecture/pipeline.h','native/architecture/pipeline.c','native/architecture/pipeline-driver.c','tools/check_machine_pipeline.py','tools/check_machine_pilot.py','native/architecture/virtual.c','tools/check_machine_virtual.py','native/architecture/simd.h','native/architecture/simd.c','native/architecture/simd-driver.c','tools/check_machine_simd.py','native/architecture/coherence.c','native/architecture/coherence-driver.c','tools/check_machine_coherence.py','native/architecture/predictor.c','native/architecture/predictor-driver.c','tools/check_machine_predictor.py','native/architecture/cache-geometry.h','native/architecture/cache-geometry.c','native/architecture/cache-geometry-driver.c','tools/check_machine_cache_geometry.py','dist/cache-geometry-model.js','native/architecture/tlb-mapping.c','tools/check_machine_tlb.py','dist/tlb-model.js','docs/architecture-coverage.md','native/architecture/scheduler.h','native/architecture/scheduler.c','native/architecture/scheduler-driver.c','tools/check_machine_scheduler.py','dist/scheduler-model.js','dist/scheduler-ui.js','dist/multicore-model.js','dist/multicore-ui.js','tools/check_machine_multicore.py']){
  fs.readFileSync(source,'utf8').split('\n').forEach((line,i)=>add('/architecture',source,'line '+(i+1),line));
 }
 dom.window.close();
 const ids=rows.map(r=>JSON.stringify([r.route,r.source,r.field]));assert.equal(new Set(ids).size,ids.length,'duplicate inventory field');
 return {issue:13,pilotIssue:50,scope:'Machine spine routes, embedded additions, actual standalone and embedded dynamic DOM states, evidence, native source and guidance',items:rows};
}
const path='docs/course-audit/architecture-pilot.json',data=inventory();
if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');
else {
 const recorded=JSON.parse(fs.readFileSync(path,'utf8'));
 assert.deepEqual(data,recorded,'Machine audit inventory changed: review each changed item before updating ledger');
 // Re-render and execute the actual interactive paths with mutated source.
 for(const [before,after] of [['Correct. Load −2','Unreviewed correct feedback. Load −2'],['Memory int → EAX','Unreviewed data movement'],['The zero flag is 0','Unreviewed branch explanation'],['Transfer previously checked.','Unreviewed restored feedback.'],['Memory at effective address → EAX','Unreviewed stride movement'],['Correct. Index 3 scales','Unreviewed stride transfer. Index 3 scales'],['Sign extension copies bit 7','Unreviewed sign extension'],['Correct. The signed value is −1','Unreviewed signed feedback'],['The header declaration did not provide a function body.','Unreviewed missing-provider explanation.'],['Correct. rows.o defines the function','Unreviewed linking feedback'],['The call pushes its continuation','Unreviewed call explanation'],['Correct. Entry 12296','Unreviewed call feedback'],['Count differs from the index; repeat the body.','Unreviewed loop movement.'],['Correct. Case A compares','Unreviewed loop feedback'],['leaq is arithmetic here, not a memory load.','Unreviewed field address explanation.'],['Correct. Each record is 12 bytes','Unreviewed layout transfer feedback'],['Base + index × record stride + member offset → predicted address','Base + record stride + member offset → predicted address'],['Choose a row and member in Model input.','Unreviewed layout input instructions.'],['A hit finds that line already in its slot','Unreviewed cache mapping rule'],['The model replaces it with line','Unreviewed cache replacement'],['The fourth is a[1][1] at offset 16','Unreviewed locality transfer'],['The next in-order addition is waiting','Unreviewed pipeline stall'],['Their last results are ready at 5 and 6','Unreviewed pipeline transfer'],['No entry maps this virtual page.','Unreviewed absent mapping.'],['The read-only mapping denies the write','Unreviewed permission transfer'],['The selected set misses, but the equal-capacity fully associative LRU shadow hits.','Unreviewed cache classification.'],['The root entry is absent; no leaf can be consulted.','Unreviewed absent root.'],['The write hits the TLB but fails permission','Unreviewed denied TLB hit'],['Correct. Offset 15 remains in block 0','Unreviewed transfer. Offset 15 remains in block 0']]){
  assert.ok(architectureSource.includes(before));
  const changed=inventory(architectureSource.replaceAll(before,after));
  assert.throws(()=>assert.deepEqual(changed,recorded),'actual reconciliation failed to reject changed field '+before);
  // Parts 1-2 models render only on their standalone route; later parts also embed them.
  assert.ok(changed.items.some(r=>(r.route.startsWith('/chapter/')||r.route.startsWith('/architecture/'))&&r.replacement.includes(after)),'dynamic state not collected');
 }
 const contextChanged=inventory(architectureSource.replace('Return to chapter contents','Unreviewed return'));
 assert.throws(()=>assert.deepEqual(contextChanged,recorded));
 assert.ok(contextChanged.items.some(r=>r.route==='/architecture/branch'&&r.replacement==='Unreviewed return'));
 const changed=inventory(architectureSource,schedulerSource.replace('C has a usable result','Unreviewed scheduler ready result'));
 assert.throws(()=>assert.deepEqual(changed,recorded));
 assert.ok(changed.items.some(r=>r.route==='/chapter/execution/5'&&r.replacement.includes('Unreviewed scheduler ready result')));
}
console.log('PASS machine audit inventory: '+data.items.length+' actual authored fields and dynamic states');
