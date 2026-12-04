const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{execFileSync}=require('node:child_process');
const base='8e786b2bf848e457ce72aa38e1b66ba3b0f184b7',file='docs/course-audit/shared-tsan.json';
function inventory({baseline=false,mutation=null}={}){
 function read(path){let s=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');if(mutation&&mutation[0]===path){assert.ok(s.includes(mutation[1]));s=s.replace(mutation[1],mutation[2]);}return s;}
 const dom=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/tools/threadsanitizer',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};
 function add(source,field,value,kind='text'){value=String(value).trim();if(!value)return;const key=JSON.stringify([source,field]);assert.ok(!rows[key],key);rows[key]={source,field,kind,value};}
 function walk(node,path){
  if(node.nodeType===w.Node.TEXT_NODE){add('dist/browser-linux.js',path,node.textContent);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const a of ['aria-label','aria-labelledby','href','target','rel','role','title','tabindex'])if(node.hasAttribute(a))add('dist/browser-linux.js',path+'@'+a,node.getAttribute(a),'attribute');
  if(node.tagName==='PRE'){for(const [i,line] of node.textContent.split('\n').entries())add('dist/browser-linux.js',path+'/command/'+i,line,'command');return;}
  [...node.childNodes].forEach((n,i)=>walk(n,path+'/'+n.nodeName.toLowerCase()+'['+i+']'));
 }
 for(const name of ['material-symbols','lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app','lab-hub','course-presentation'].filter(name=>!(baseline&&(name==='part10'||name==='part11'))))w.eval(read('dist/'+name+'.js'));
 assert.equal(d.querySelector('#preview-view').hidden,false);
 const root=d.querySelector('#preview-content');walk(root,'#/tools/threadsanitizer');
 add('dist/browser-linux.js','document title',d.title);
 assert.equal(root.querySelector('[data-lesson-complete], [data-project-complete], .coding-panel'),null);
 add('dist/browser-linux.js','completion controls','none','state');
 for(const link of root.querySelectorAll('a[href^="#/chapter/"]')){
  const [, , id,topic]=link.hash.split('/'),chapter=w.COURSE.chapters.find(c=>c.id===id);assert.ok(chapter?.topics.some(t=>t.id===topic),link.hash);
 }
 const prediction=root.querySelector('details'),answer=prediction?.querySelector('details');
 if(prediction&&answer){
  add('dist/browser-linux.js','prediction when loaded',prediction.open,'state');add('dist/browser-linux.js','answer when loaded',answer.open,'state');
  prediction.querySelector('summary').click();add('dist/browser-linux.js','prediction after disclosure',prediction.open,'state');
  answer.querySelector('summary').click();add('dist/browser-linux.js','answer after disclosure',answer.open,'state');
  answer.querySelector('summary').click();add('dist/browser-linux.js','answer after close',answer.open,'state');
 }
 const fixture=w.authoredLessons.content.threads.topics['3'];add('dist/part8.js','linked original expected output',fixture.expected,'fixture');
 const text=read('native/examples/threads-3/main.c');assert.equal(fixture.code,text);
 for(const [i,line] of text.split('\n').entries())add('native/examples/threads-3/main.c','line '+(i+1),line,'C source');
 const guide=read('docs/browser-linux.md').split('\n').find(line=>line.startsWith('[ThreadSanitizer]'));assert.ok(guide);add('docs/browser-linux.md','optional toolchain guide',guide,'guide');
 const make=read('Makefile').match(/^tsan:\n\t[^\n]+/m);assert.ok(make);add('Makefile','tsan developer target',make[0],'command');
 dom.window.close();return rows;
}
function rationale(r){
 if(r.source==='native/examples/threads-3/main.c'||r.kind==='fixture')return 'Verify the actual synchronized lost-update fixture, ordering and exact observed results; do not remove locks or claim a numerical result is a race.';
 if(r.kind==='command'||r.kind==='guide')return 'Check the actual optional native command, supported-toolchain limits, separate output and no required guest sanitizer.';
 if(r.kind==='state')return 'Keep prediction and answer voluntary and separate from reading marks or grading.';
 return 'Explain the detector, C data race versus logical update, evidence limits and actual stable prerequisite/documentation routes.';
}
const disposition=(old,next)=>old===next?'retain':old===null?'add':next===null?'remove':'revise';
function validate(ledger,current){assert.equal(ledger.baseline,base);const seen=new Set(),found={};for(const r of ledger.items){const k=JSON.stringify([r.source,r.field]);assert.ok(!seen.has(k),k);seen.add(k);assert.ok(r.original!==null||r.replacement!==null);assert.equal(r.disposition,disposition(r.original,r.replacement),k);assert.equal(r.rationale,rationale(r),k);if(r.replacement!==null)found[k]={source:r.source,field:r.field,kind:r.kind,value:r.replacement};}assert.deepEqual(found,current);}
const current=inventory();
if(process.argv.includes('--write')){const old=inventory({baseline:true}),items=[];for(const k of new Set([...Object.keys(old),...Object.keys(current)])){const r=current[k]||old[k],original=old[k]?.value??null,replacement=current[k]?.value??null;items.push({...r,value:undefined,original,replacement,disposition:disposition(original,replacement),rationale:rationale(r)});}fs.writeFileSync(file,JSON.stringify({issue:13,baseline:base,scope:'Actual optional ThreadSanitizer route, disclosures, links, source command, guide and existing synchronized fixture; no other runtime state or mastery certification.',items},null,2)+'\n');}
const ledger=JSON.parse(fs.readFileSync(file,'utf8'));validate(ledger,current);
if(process.argv.includes('--baseline')){const old=inventory({baseline:true}),recorded={};for(const r of ledger.items)if(r.original!==null)recorded[JSON.stringify([r.source,r.field])]={source:r.source,field:r.field,kind:r.kind,value:r.original};assert.deepEqual(recorded,old);}
for(const mutation of [['dist/browser-linux.js','at least one non-atomic','Unreviewed race definition'],['dist/browser-linux.js','separate=2 whole=4 expected=4','Unreviewed prediction answer'],['dist/browser-linux.js','does not currently provide a working TSan runtime','Unreviewed runtime availability'],['dist/browser-linux.js','-fsanitize=thread -pthread native/examples/threads-3/main.c','Unreviewed command'],['dist/browser-linux.js','online, internet required, new tab','Unreviewed external label']])assert.notDeepEqual(inventory({mutation}),current,mutation[1]);
const copy=structuredClone(ledger);copy.items[0].rationale='unreviewed';assert.throws(()=>validate(copy,current));console.log('PASS TSan reading audit: '+Object.keys(current).length+' current fields, '+ledger.items.length+' exact baseline delta rows and source/metadata mutations');
