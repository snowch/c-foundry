// Actual course and part route renderer: authored text, inherited titles, accessible
// labels, links and dynamic marks. Shared header/drawer are a separate workstream.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{execFileSync}=require('node:child_process');
const base='b98af1d5b2c249cb4b7fef1e92f26cdf245b1f19';
const file='docs/course-audit/shared-course-hubs.json';
const sources=['material-symbols','lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','lab-hub','course-presentation'];
const machineSources=['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','multicore-model','multicore-evidence','multicore-ui','architecture'];
function inventory({baseline=false,mutation=null,full=true}={}){
 const read=path=>{let text=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');if(mutation&&path===mutation[0]){assert.ok(text.includes(mutation[1]));text=text.replace(mutation[1],mutation[2]);}return text;};
 const dom=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/course',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 w.matchMedia=()=>({matches:false,addEventListener(){}});
 for(const source of sources.filter(name=>!(baseline&&(name==="part10"||name==="part11")))){if(!baseline&&source==='course-presentation')for(const machine of machineSources)w.eval(read('dist/'+machine+'.js'));w.eval(read('dist/'+source+'.js'));}
 const parts=w.COURSE.parts.map((title,i)=>({title,number:i+1,chapters:w.COURSE.chapters.filter(c=>c.part===i&&c.status==='ready')}));
 const ids=p=>p.chapters.flatMap(c=>c.topics.map(t=>c.id+'/'+t.id));
 const all=parts.flatMap(ids),route=p=>'#/part/'+p.number;
 function add(route,field,value,kind='interface'){
  value=String(value).trim();if(!value)return;
  const key=JSON.stringify([route,field]);assert.ok(!rows[key],key);rows[key]={route,field,kind,value};
 }
 function walk(route,node,path){
  if(node.nodeType===w.Node.TEXT_NODE){add(route,path,node.textContent);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const attr of ['aria-label','aria-labelledby','aria-describedby','alt','title','href','data-completed'])if(node.hasAttribute(attr))add(route,path+'@'+attr,node.getAttribute(attr),'label/link/state');
  if(node.classList.contains('companion-link')||node.hasAttribute('data-part12-link'))for(const attr of ['target','rel'])if(node.hasAttribute(attr))add(route,path+'@'+attr,node.getAttribute(attr),'label/link/state');
  [...node.childNodes].forEach((child,i)=>walk(route,child,path+'/'+child.nodeName.toLowerCase()+'['+i+']'));
 }
 function go(hash){w.history.replaceState(null,'',hash);w.dispatchEvent(new w.Event('c-foundry:route'));}
 function text(sel){const el=d.querySelector(sel);assert.ok(el,sel);return el.textContent;}
 function resume(hash,sel,label){add(hash,'resume/'+label,text(sel));add(hash,'resume/'+label+'/href',d.querySelector(sel).getAttribute('href'),'link');}
 for(const p of parts)for(const c of p.chapters)w.practiceCompletion.register(w.authoredLessons.practices(c).map(pr=>pr.id));
 go('#/course');walk('#/course',d.querySelector('.course-cover'),'cover');walk('#/course',d.querySelector('.course-outline'),'outline');
 add('#/course','document-title',d.title);
 const art=new JSDOM(read('dist/assets/course-cover.svg'),{contentType:'image/svg+xml'});
 for(const [index,el] of [...art.window.document.querySelectorAll('title,desc,text')].entries())add('#/course','art/'+el.localName+'/'+index,el.textContent,'illustration');
 art.window.close();
 const readme=read('README.md').split('\n').find(line=>line.startsWith('The **Browser Linux** launcher'));
 assert.ok(readme);add('README.md','browser-linux-introduction',readme,'documentation');

 for(const p of parts){
  go(route(p));walk(route(p),d.querySelector('#foundry-lab-page'),'part');add(route(p),'document-title',d.title);
  const canonical=d.querySelector('#foundry-lab-page').innerHTML;go('#/lab/'+p.number);assert.equal(d.querySelector('#foundry-lab-page').innerHTML,canonical);add('#/lab/'+p.number,'alias',d.title+' — identical content and links to '+route(p),'route alias');
 }
 // Exercise all attainable counts in a monotone marking sequence. Each changed
 // count is extracted from the actual renderer, not synthesized from a formula.
 for(const p of (full?parts:parts.slice(0,1))){
  const hash=route(p),lessons=ids(p);go(hash);
  resume(hash,'.lab-primary','fresh');
  // Unfinished resume, completed advance, earlier gap and all-marked review.
  const selected=lessons[1];w.localStorage.setItem('c-foundry:hub:last-lesson',selected);w.refreshFoundryHub();resume(hash,'.lab-primary','unfinished');
  w.lessonCompletion.mark(selected,true);w.refreshFoundryHub();resume(hash,'.lab-primary','advance');
  w.localStorage.setItem('c-foundry:hub:last-lesson',lessons.at(-1));
  w.lessonCompletion.mark(lessons.at(-1),true);w.refreshFoundryHub();resume(hash,'.lab-primary','wrap-to-gap');
  w.lessonCompletion.mark(selected,false);w.lessonCompletion.mark(lessons.at(-1),false);w.localStorage.removeItem('c-foundry:hub:last-lesson');
  for(let count=0;count<=lessons.length;count++){
   if(count)w.lessonCompletion.mark(lessons[count-1],true);
   go(hash);add(hash,'progress/'+count,text('.foundry-lab-intro p:nth-of-type(4)'),'count');
   if(count){
    const c=p.chapters.find(c=>c.id===lessons[count-1].split('/')[0]);
    const index=p.chapters.indexOf(c),chapter=d.querySelectorAll('.part-chapter')[index];
    add(hash,'chapter-progress/'+c.id+'/'+w.lessonCompletion.count(c),chapter.querySelector('.chapter-progress').textContent,'count');
    const marked=chapter.querySelectorAll('.lesson-done');add(hash,'reading-mark/'+lessons[count-1],marked[marked.length-1].textContent,'status');
   }
   go('#/course');add('#/course','part/'+p.number+'/progress/'+count,d.querySelectorAll('.lab-progress')[p.number-1].textContent,'count');
   if(count===lessons.length)add('#/course','part-count/'+p.number,text('#hub-count'),'count');
  }
  go(hash);resume(hash,'.lab-primary','all-marked');
  for(const c of p.chapters)for(const pr of w.authoredLessons.practices(c)){
   w.practiceCompletion.mark(pr.id,true);go(hash);
   const link=[...d.querySelectorAll('.outline-practice a')].find(a=>a.getAttribute('href')===pr.href);
   assert.ok(link,pr.href);add(hash,'practice/'+pr.id+'/marked',link.textContent,'status');
   w.practiceCompletion.mark(pr.id,false);
  }
 }
 go('#/course');resume('#/course','#course-start-link','all-marked');
 for(const id of all)w.lessonCompletion.mark(id,false);
 w.localStorage.setItem('c-foundry:hub:last-lesson',all[1]);w.refreshFoundryHub();resume('#/course','#course-start-link','unfinished');
 w.lessonCompletion.mark(all[1],true);w.refreshFoundryHub();resume('#/course','#course-start-link','advance');
 w.localStorage.setItem('c-foundry:hub:last-lesson',all.at(-1));w.lessonCompletion.mark(all.at(-1),true);w.refreshFoundryHub();resume('#/course','#course-start-link','wrap-to-gap');
 dom.window.close();
 const legacy=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/course',runScripts:'outside-only'}),lw=legacy.window;
 lw.matchMedia=()=>({matches:false,addEventListener(){}});lw.scrollTo=()=>{};
 lw.confirm=()=>true;lw.Worker=class{postMessage(){}terminate(){}};
 lw.localStorage.setItem('c-foundry-v1',JSON.stringify({selected:'hello',drafts:{hello:'// retained draft'},inputs:{hello:'retained'},completed:[]}));
 for(const source of [...sources.slice(0,-2).filter(name=>!(baseline&&(name==="part10"||name==="part11"))),...(!baseline?machineSources:[]),'visuals','execution','browser-linux','app','lab-hub','course-presentation'])lw.eval(read('dist/'+source+'.js'));
 const legacyLink=lw.document.querySelector('#course-start-link');
 add('#/course','resume/legacy-exercise',legacyLink.textContent);add('#/course','resume/legacy-exercise/href',legacyLink.getAttribute('href'),'link');
 legacy.window.close();
 return rows;
}
function rationale(row){
 if(row.route==='README.md')return 'Match the self-hosted 32-bit v86 guest and automatic launcher to the actual runtime and current documentation.';
 if(row.kind==='illustration')return 'Retain the valid C pointer assignment and separate illustrative TinyDB row; the image introduces the journey rather than a complete program.';
 if(row.field.includes('progress')||row.field.includes('count')||row.field.includes('reading-mark')||row.field.includes('practice/'))return 'Marks are self-reported reading or practice completion, not output correctness or mastery; check actual count and distinct status.';
 if(row.route==='#/part/11'&&row.field.startsWith('resume/fresh'))return 'Expose the prerequisite copied-column checkpoint for a fresh Advanced TinyDB learner, without changing ordinary reading resume or review.';
 if(row.field.includes('resume'))return 'Keep the actual lesson destination, including unfinished resume, advancing, earlier gaps and review after all marks.';
 if(row.route==='#/course'&&row.field.startsWith('outline/section[3]/section[3]'))return 'Optional same-origin Part 12 workbook link stays outside required reading progress; check the exact external simulator limitation, prerequisites and new-tab destination.';
 if(row.route==='#/course'&&row.field.startsWith('outline/section[3]'))return 'Optional C companion courses are online external destinations, not core part progress; check titles, suggested preparation, destinations and new-tab labels.';
 if(row.route==='#/course'&&row.field.startsWith('outline'))return 'Use one native card link with part number/title and accessible topic, scope and reading-mark context. Keep prerequisite detail on the destination part page.';
 if(row.route==='#/course'&&row.field.startsWith('cover'))return 'Accurate novice entry, saved offline runtime and documentation guidance; preserve machine path and actual link destinations.';
 if(row.kind==='route alias')return 'Preserve old shareable lab route as the same part hub.';
 return 'Check part scope and prerequisite against the authored curriculum; preserve inherited chapter and lesson titles, actual routes and accessible labels.';
}
const disposition=(original,replacement)=>original===replacement?'retain':original===null?'add':replacement===null?'remove':'revise';
function validateLedger(ledger,expected){
 assert.equal(ledger.baseline,base);
 const recorded={},keys=new Set();
 for(const row of ledger.items){
  assert.ok(row.original!==null||row.replacement!==null,'empty audit row: '+row.field);
  const key=JSON.stringify([row.route,row.field]);assert.ok(!keys.has(key),'duplicate audit row: '+key);keys.add(key);
  assert.equal(row.disposition,disposition(row.original,row.replacement),'incorrect disposition: '+key);
  assert.equal(row.rationale,rationale(row),'incorrect contextual rationale: '+key);
  if(row.replacement!==null)recorded[key]={route:row.route,field:row.field,kind:row.kind,value:row.replacement};
 }
 assert.deepEqual(expected,recorded,'Hub audit changed; review exact fields before updating ledger');
}
const current=inventory();
if(process.argv.includes('--write')){
 const previous=inventory({baseline:true}),items=[];
 for(const key of new Set([...Object.keys(previous),...Object.keys(current)])){
  const row=current[key]||previous[key],original=previous[key]?.value??null,replacement=current[key]?.value??null;
  items.push({...row,value:undefined,original,replacement,disposition:disposition(original,replacement),rationale:rationale(row)});
 }
 fs.writeFileSync(file,JSON.stringify({issue:13,baseline:base,scope:'Landing and eleven core part hubs plus eleven current aliases; optional Part 12 workbook discovery. Shared header/drawer and full runtime dialogs not included. Inherited titles repeated, not separate independent sentence reviews.',items},null,2)+'\n');
}else{
 const ledger=JSON.parse(fs.readFileSync(file,'utf8'));validateLedger(ledger,current);
 // Ledger-only mutations must fail even when the rendered text is unchanged.
 const changed=ledger.items.findIndex(row=>row.route==='#/course'&&row.field.startsWith('cover')&&row.disposition==='revise');
 assert.ok(changed>=0);
 for(const [property,value,message] of [['disposition','unreviewed',/incorrect disposition/],['rationale','placeholder',/incorrect contextual rationale/]]){
  const mutated=structuredClone(ledger);mutated.items[changed][property]=value;
  assert.throws(()=>validateLedger(mutated,current),message);
 }
 const duplicate=structuredClone(ledger);duplicate.items.push(duplicate.items[changed]);assert.throws(()=>validateLedger(duplicate,current),/duplicate audit row/);
 if(process.argv.includes('--baseline')){
  const old=inventory({baseline:true}),recordedOld={};for(const row of ledger.items)if(row.original!==null)recordedOld[JSON.stringify([row.route,row.field])]={route:row.route,field:row.field,kind:row.kind,value:row.original};
  assert.deepEqual(old,recordedOld);
 }
 const sampled=inventory({full:false});
 for(const mutation of [
  ['dist/index.html','Going offline?','Unreviewed offline statement'],
  ['dist/course-presentation.js','https://snowch.github.io/computer-systems/','https://example.test/unreviewed-companion/'],
  ['dist/course-presentation.js','Online · new tab','Unreviewed link destination'],
  ['dist/course-presentation.js','Open optional Part 12 (new tab)','Unreviewed optional track'],
  ['dist/course-presentation.js','Use Browser Linux to observe real POSIX processes','Unreviewed Part 8 scope'],
  ['dist/course-presentation.js','Pointers, allocation, structs and files.','Unreviewed compact summary'],
  ['dist/course-presentation.js','Related computer architecture explorations','Unreviewed architecture label'],
  ['dist/lab-hub.js','reading marks, not mastery','Unreviewed progress context'],
  ['dist/lab-hub.js','lessons marked complete in this part','Unreviewed dynamic count'],
  ['dist/lab-hub.js','label: "Review"','label: "Unreviewed review label"'],
 ])assert.notDeepEqual(inventory({full:false,mutation}),sampled,mutation[1]);
}
console.log('PASS landing, eleven part hubs and aliases: '+Object.keys(current).length+' current fields and dynamic states');
