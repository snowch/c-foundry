const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,d=w.document;
for(const file of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','references','concepts','machine-evidence','architecture','readings'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const machine=w.cMachine,rows=[];
function add(route,source,field,text,prerequisites='Read the linked C prerequisite before the model'){
 if(text.trim())rows.push({route,source,field,prerequisites,disposition:'add',original:null,replacement:text.trim(),rationale:'Reviewed for accurate separation of C semantics, recorded target/ABI, model state, actual native evidence and transfer feedback.'});
}
function inventory(route,source,root){
 const walk=(node,path)=>{
  if(node.nodeType===w.Node.TEXT_NODE){add(route,source,path,node.textContent);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const a of ['aria-label','aria-live','aria-disabled','href','role','name','value','title','placeholder'])if(node.hasAttribute(a))add(route,source,path+'@'+a,node.getAttribute(a));
  [...node.childNodes].forEach((n,i)=>walk(n,path+'/'+(n.nodeName.toLowerCase())+'['+i+']'));
 };
 walk(root,'root');
}
const markup=(route,html)=>{const container=d.createElement('div');container.innerHTML=html;inventory(route,'dist/architecture.js',container);};
markup('/architecture',machine.render());
for(const id of ['pointer','branch']){
 const route='/architecture/'+id,s=machine.slices[id];
 markup(route,machine.render(id));
 const [chapter,topic]=s.anchor.split('/');
 const c=w.COURSE.chapters.find(c=>c.id===chapter),t=c.topics.find(t=>t.id===topic),container=d.createElement('div');
 container.innerHTML=w.authoredLessons.render(c,t);
 const model=container.querySelector('[data-machine-model]');assert.ok(model);
 inventory('/chapter/'+s.anchor,'dist/architecture.js (embedded)',model);
 for(const [value] of s.inputs)for(const [index,step] of machine.steps(id,value).entries()){
  const field='input='+value+'/step='+index;
  add(route,'dist/architecture.js',field+'/highlight',String(step.active));
  add(route,'dist/architecture.js',field+'/movement',machine.flow[id][index]);
  add(route,'dist/architecture.js',field+'/what',step.what);add(route,'dist/architecture.js',field+'/why',step.why);
  step.state.forEach((state,i)=>add(route,'dist/architecture.js',field+'/'+machine.labels[id][i],String(state)));
  add(route,'dist/architecture.js',field+'/progress',index===0?'Before first instruction · step 0 of 4':'Instruction step '+index+' of 4');
  add(route,'dist/architecture.js',field+'/previous disabled',String(index===0));add(route,'dist/architecture.js',field+'/next disabled',String(index===4));
 }
 for(const [field,text] of [['correct',s.transfer.correct],['incorrect',s.transfer.incorrect],['storage failure','The check passed in this session; progress could not be saved.']])add(route,'dist/architecture.js','feedback/'+field,text);
}
for(let i=0;i<=2;i++)add('/architecture','dist/architecture.js','progress/'+i,i+' / 2 machine transfer checks passed (separate from C lesson completion)');
inventory('/course','dist/index.html',d.querySelector('.machine-path-card'));
inventory('/course','dist/index.html',d.querySelector('#course-drawer a[href="#/architecture"]'));
for(const source of ['native/architecture/pointer.c','native/architecture/branch.c','native/architecture/driver.c','native/architecture/README.md','tools/check_machine_pilot.py','docs/architecture-coverage.md']){
 fs.readFileSync(source,'utf8').split('\n').forEach((line,i)=>add('/architecture',source,'line '+(i+1),line));
}
const path='docs/course-audit/architecture-pilot.json',data={issue:50,scope:'New machine routes, embedded additions, static and dynamic text, evidence, native source and guidance',items:rows};
if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');
else{assert.deepEqual(data,JSON.parse(fs.readFileSync(path,'utf8')),'Machine audit inventory changed: review each changed item before updating ledger');
 const original=machine.slices.pointer.transfer.correct;machine.slices.pointer.transfer.correct='changed feedback';assert.notEqual(machine.slices.pointer.transfer.correct,original);assert.ok(rows.some(r=>r.replacement===original));assert.ok(!rows.some(r=>r.replacement==='changed feedback'));}
console.log('PASS machine audit inventory: '+rows.length+' authored fields and dynamic states');
dom.window.close();
