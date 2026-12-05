// Reconcile the active course navigation with actual route, mark and outline state.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{execFileSync}=require('node:child_process');
const base='41ee6a890217e29f510f7bc10ba837b93011a5ce',file='docs/course-audit/shared-navigation.json';
const sources=['material-symbols','lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','lab-hub','course-presentation'];
const machineSources=['machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence','locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','multicore-model','multicore-evidence','multicore-ui','architecture'];
function inventory({baseline=false,mutation=null,short=false}={}){
 const read=path=>{let s=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');if(mutation&&path===mutation[0]){assert.ok(s.includes(mutation[1]));s=s.replace(mutation[1],mutation[2]);}return s;};
 const dom=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/course',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};
 function add(route,field,value,kind='text'){value=String(value).trim();if(!value)return;const key=JSON.stringify([route,field]);assert.ok(!rows[key],key);rows[key]={route,field,kind,value};}
 function walk(route,node,path){
  assert.ok(node,path);
  if(node.nodeType===w.Node.TEXT_NODE){add(route,path,node.textContent);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const a of ['aria-label','aria-labelledby','aria-describedby','aria-current','aria-hidden','aria-controls','aria-expanded','aria-haspopup','role','title','href','data-completed','data-outline-chapter','value','for',...(!baseline?['data-outline-part','name']:[])])if(node.hasAttribute(a))add(route,path+'@'+a,node.getAttribute(a),'attribute');
  for(const a of ['hidden','open','selected'])if(node.hasAttribute(a))add(route,path+'@'+a,'true','attribute');
  [...node.childNodes].forEach((child,i)=>walk(route,child,path+'/'+child.nodeName.toLowerCase()+'['+i+']'));
 }
 const q=s=>{const n=d.querySelector(s);assert.ok(n,s);return n;};
 walk('fallback',q('.topbar'),'header');walk('fallback',q('#course-drawer'),'legacy drawer shell');
 for(const name of sources.filter(name=>!(baseline&&(name==="part10"||name==="part11")))){if(!baseline&&name==='course-presentation')for(const machine of machineSources)w.eval(read('dist/'+machine+'.js'));w.eval(read('dist/'+name+'.js'));}
 const parts=w.COURSE.parts.map((title,i)=>({title,i,chapters:w.COURSE.chapters.filter(c=>c.part===i&&c.status==='ready')}));
 const lessons=p=>p.chapters.flatMap(c=>c.topics.map(t=>c.id+'/'+t.id));
 for(const p of parts)for(const c of p.chapters)w.practiceCompletion.register(w.authoredLessons.practices(c).map(p=>p.id));
 const go=hash=>{w.history.replaceState(null,'',hash);w.dispatchEvent(new w.Event('c-foundry:route'));};
 const open=()=>{if(q('#course-contents').hidden)q('#course-menu-button').click();};
 const modern=!!d.querySelector('.outline-part');
 const partNode=i=>q('[data-outline-part="'+(i+1)+'"]');
 const partSummary=i=>partNode(i).querySelector(':scope > summary');
 const browse=i=>{
  if(!modern){const s=q('#outline-part');s.value=String(i);s.dispatchEvent(new w.Event('change'));return;}
  // JSDOM does not implement native details name exclusivity. Model the
  // resulting disclosure state; real interaction is asserted in Chromium.
  for(const node of d.querySelectorAll('.outline-part'))node.open=node===partNode(i);
  partSummary(i).focus();
 };
 const focusValue=()=>d.activeElement.getAttribute('href')||d.activeElement.id||
   (d.activeElement.matches('.outline-part > summary')?'part '+d.activeElement.parentElement.dataset.outlinePart:d.activeElement.tagName);
 const link=href=>[...d.querySelectorAll(modern?'#course-contents .outline-chapter-body > ol > li > a[href]':'#course-contents a[href]')].find(a=>a.getAttribute('href')===href);
 const chapter=c=>[...d.querySelectorAll('#course-contents .outline-chapter')].find(el=>el.querySelector('.outline-chapter-overview').hash==='#/chapter/'+c.id);
 function routeFields(hash){
  go(hash);walk(hash,q('.brand'),'brand');walk(hash,q('#course-breadcrumbs'),'breadcrumbs');
  walk(hash,q('#course-row-progress'),'progress');
  const current=d.querySelector('#course-contents [aria-current="page"]');
  if(current)walk(hash,current,'current outline link');
 }
 routeFields('#/course');walk('active shell',q('.topbar'),'header');walk('active shell',q('#course-menu-button'),'contents control');walk('active shell',q('.github-star'),'source link');
 open();walk('active shell',q('#course-menu-button'),'open control');add('active shell','open panel',!q('#course-contents').hidden,'state');
 (modern?q('.outline-part > summary'):q('#outline-part')).dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));add('active shell','escape returns focus',d.activeElement.id,'state');add('active shell','escape closes',q('#course-contents').hidden,'state');
 if(modern){
  if(!baseline){
   open();const input=q('#contents-search'),clear=q('#contents-search-clear'),results=q('#contents-results'),browse=q('.course-part-list');
   const searchState=label=>{
    const route='contents search '+label;
    walk(route,q('.contents-search-row'),'controls');walk(route,q('#contents-search-status'),'status');walk(route,results,'results');
    add(route,'input placeholder',input.placeholder,'attribute');add(route,'input maximum length',input.maxLength,'attribute');
    add(route,'query',input.value||'(empty)','state');add(route,'browse hidden',browse.hidden,'state');
    add(route,'clear disabled',clear.disabled,'state');add(route,'focus',focusValue(),'state');
    add(route,'full index URL',q('#contents-full-link').getAttribute('href'),'state');add(route,'location',w.location.hash,'state');
    add(route,'result count',results.querySelectorAll('.contents-result').length,'count');
   };
   searchState('empty');
   for(const term of ['pointer stride','predicate mask','recovery','printf documentation','mmap munmap','framing byte decoder','compiler ISA ABI','popcount live mask','shuffle scatter collision','AVX512F masked tail','scalable vector length SVE','LTO','working set prefetch','flame graph','learner owned TinyDB benchmark','poll readiness','socketpair shutdown','loopback listener','column range composition','aggregate row oracle','typed join equality','staged rollback','single writer tickets','snapshot worker split','reclamation horizon','verified journal replay','stream frame length','commit reply delivery','local TinyDB service stream framing','Detach one matching list node','Move one item between bounded rings','Find a key past a tombstone','Choose the next active task','Publish a canonical prerequisite order','c','no-such-concept-zzzz','pointer stride pointer stride','one two three four five six seven eight nine ten eleven twelve thirteen']){
    input.value=term;input.focus();input.dispatchEvent(new w.Event('input',{bubbles:true}));searchState(term);
   }
   input.value='pointer stride '.repeat(150);input.dispatchEvent(new w.Event('input',{bubbles:true}));searchState('oversized input');
   clear.click();searchState('cleared');
   input.value='pointer stride';input.dispatchEvent(new w.Event('input',{bubbles:true}));input.focus();
   input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));searchState('first result focus');
   go('#/course/contents/1/first-program?'+new URLSearchParams({q:'pointer stride'}));searchState('shared owner URL');
   go('#/course/contents/1/first-program?'+new URLSearchParams({q:'pointer stride '.repeat(150)}));searchState('oversized owner URL');
   clear.click();searchState('cleared owner URL');
   go('#/course');
  }
  for(const p of parts)walk('active shell',partSummary(p.i),'part summary/'+(p.i+1));
  walk('active shell',q('.outline-workspaces'),'independent workspaces');
 if(!baseline)walk('learning paths',q('#course-contents .learning-paths'),'drawer paths');
 }
 for(const p of short?parts.slice(0,1):parts){
  const hash='#/part/'+(p.i+1);routeFields(hash);routeFields('#/lab/'+(p.i+1));
  go(hash);open();walk(hash,modern?partNode(p.i):q('#course-contents'),'outline');
  go('#/course');open();browse(p.i);
  walk(hash,modern?partSummary(p.i):q('.outline-toolbar'),modern?'browsed part summary':'browsed toolbar');
  add(hash,'browse focus',modern?focusValue():d.activeElement.id,'state');
  for(const c of p.chapters){
   routeFields('#/chapter/'+c.id);
   if(!short)for(const t of c.topics)routeFields('#/chapter/'+c.id+'/'+t.id);
   for(const pr of w.authoredLessons.practices(c))routeFields(pr.href);
  }
  // Read all part/chapter count states and actual marked link labels from the renderer.
  go(hash);open();
  for(const [i,id] of lessons(p).entries()){
   w.lessonCompletion.mark(id,true);
   add(hash,'part marked count/'+(i+1),q('#course-row-progress').textContent,'count');
   if(modern)add(hash,'part disclosure count/'+(i+1),partSummary(p.i).querySelector('small').textContent,'count');
   const c=p.chapters.find(c=>c.id===id.split('/')[0]);add(hash,'chapter count/'+c.id+'/'+w.lessonCompletion.count(c),chapter(c).querySelector('summary small').textContent,'count');
   walk(hash,link('#/chapter/'+id),'marked lesson/'+id);
  }
  for(const c of p.chapters)for(const pr of w.authoredLessons.practices(c)){w.practiceCompletion.mark(pr.id,true);walk(hash,link(pr.href),'marked practice/'+pr.id);w.practiceCompletion.mark(pr.id,false);}
  for(const id of lessons(p))w.lessonCompletion.mark(id,false);
 }
 // Course total counts, not just the part-scoped counts.
 go('#/course');for(const [i,id] of (short?lessons(parts[0]):parts.flatMap(lessons)).entries()){w.lessonCompletion.mark(id,true);add('#/course','marked count/'+(i+1),q('#course-row-progress').textContent,'count');}
 for(const id of parts.flatMap(lessons))w.lessonCompletion.mark(id,false);
 // Actual asynchronous completion updates used to discard the browsed chapter and keyboard focus.
 go('#/part/1');open();browse(1);
 const p=parts[1],c=p.chapters[1],id=c.id+'/'+c.topics[0].id,href='#/chapter/'+id;
 function openTarget(){for(const el of d.querySelectorAll('.outline-chapter'))el.open=el===chapter(c);q('.outline-workspaces').open=true;link(href).focus();}
 function state(label){
  if(modern)add('live mark update',label+'/open part',[...d.querySelectorAll('.outline-part[open]')].map(x=>x.dataset.outlinePart).join(',')||'none','state');
  add('live mark update',label+'/open chapter',[...d.querySelectorAll(modern?'.outline-part[open] .outline-chapter[open]':'.outline-chapter[open]')].map(x=>x.querySelector('.outline-chapter-overview').hash).join(',')||'none','state');
  add('live mark update',label+'/workspaces',q('.outline-workspaces').open,'state');
  add('live mark update',label+'/focus',focusValue(),'state');
 }
 openTarget();state('before reading');w.lessonCompletion.mark(id,true);state('after reading');
 openTarget();const pr=w.authoredLessons.practices(c)[0];assert.ok(pr);w.practiceCompletion.mark(pr.id,true);state('after practice');
 for(const el of d.querySelectorAll('.outline-chapter'))el.open=false;
 (modern?partSummary(1):q('#outline-part')).focus();w.lessonCompletion.mark(id,false);state('all chapters closed');
 if(modern){partNode(1).open=false;w.lessonCompletion.mark(id,true);state('all parts closed');}

 dom.window.close();
 // Use actual app route dispatch for generic routes whose breadcrumb comes from the visible heading.
 const live=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/course',runScripts:'outside-only'}),lw=live.window,ld=lw.document;
 lw.matchMedia=()=>({matches:false,addEventListener(){}});lw.scrollTo=()=>{};lw.confirm=()=>true;lw.Worker=class{postMessage(){}terminate(){}};
 for(const name of [...sources.slice(0,-2).filter(name=>!(baseline&&(name==="part10"||name==="part11"))),'manual-pages','manuals','machine-evidence','build-evidence','call-evidence','loop-evidence','layout-evidence',...(baseline?[]:['locality-evidence','pipeline-evidence','scheduler-model','scheduler-evidence','scheduler-ui','simd-evidence','coherence-evidence','predictor-evidence','cache-geometry-model','cache-geometry-evidence','tlb-model','tlb-evidence','multicore-model','multicore-evidence','multicore-ui']),'architecture','visuals','execution','browser-linux','app','lab-hub','course-presentation'])lw.eval(read('dist/'+name+'.js'));
 const generic=['#/course','#/setup','#/workspace','#/linux','#/linux/first-program/'+encodeURIComponent('man 3 printf'),'#/capstone','#/tools/threadsanitizer','#/big-o','#/manual','#/manual/3','#/manual/missing','#/reference/missing','#/architecture',...Object.keys(lw.cMachine.slices).map(id=>'#/architecture/'+id),...(!baseline?['#/architecture/multicore']:[]),'#/not-a-route'];
 if(!baseline)generic.push(...[...ld.querySelectorAll('#capstone-view .capstone-checkpoint h2[id]')].map(h=>'#/capstone/'+h.id));
 if(!short)generic.push(...Object.keys(lw.C_MANUAL_PAGES).map(id=>'#/manual/'+id),...Object.keys(lw.lessonReferences.catalog).map(id=>'#/reference/'+id));
 for(const hash of generic){
  lw.history.replaceState(null,'',hash);lw.dispatchEvent(new lw.Event('hashchange'));walk(hash+' generic route',ld.querySelector('#course-breadcrumbs'),'breadcrumbs');
  if(!baseline&&(hash.startsWith('#/architecture')||hash.startsWith('#/capstone'))){
   ld.querySelector('#course-menu-button').click();const paths=ld.querySelector('#course-contents .learning-paths');
   // All names and destinations are inventoried once; route-specific audit
   // records the actual disclosure/current state instead of duplicating prose.
   const scope=hash+' learning path';
   for(const detail of paths.querySelectorAll('[data-learning-path]'))add(scope,'path '+detail.dataset.learningPath+' open',detail.open,'state');
   for(const group of paths.querySelectorAll('[data-path-group]'))add(scope,'group '+group.dataset.pathGroup+' open',group.open,'state');
   const active=paths.querySelector('[aria-current="page"]');assert.ok(active,hash);walk(scope,active,'current named destination');
  }
 }
 // The inactive legacy drawer is still rendered by the base app. Record its actual static navigation and per-chapter active rows.
 walk('fallback',ld.querySelector('#course-drawer'),'rendered drawer');
 for(const c of (short?parts[0].chapters:lw.COURSE.chapters)){
  const hash='#/chapter/'+c.id;lw.history.replaceState(null,'',hash);lw.dispatchEvent(new lw.Event('hashchange'));
  const active=ld.querySelector('#drawer-nav .drawer-chapter:has([aria-current="location"])');if(active)walk(hash+' fallback',active,'active legacy chapter');
 }
 live.window.close();return rows;
}
function rationale(row){
 if(row.route.startsWith('contents search'))return 'Inventory actual bounded local concept search, result/prerequisite destinations, shareable owner location and focus without inferring completion or mastery.';
 if(row.route==='fallback'||row.route.endsWith(' fallback'))return 'Retain the base app fallback separately from the active course-contents adapter; do not represent an inactive drawer as the current UI.';
 if(row.route==='live mark update')return 'Completion changes must preserve the browsed part, outline chapter, workspace disclosure and equivalent keyboard focus; marks remain separate from mastery.';
 if(row.field.includes('progress')||row.field.includes('count')||row.field.includes('marked')||row.field.includes('current outline link'))return 'Use actual independent lesson/practice marks and chapter/part/course counts; preserve the destination and accessible status without implying mastery.';
 if(row.field.includes('breadcrumb')||row.field.includes('brand'))return 'Represent the actual location and stable route hierarchy, with current page and accessible home links.';
 return 'Check the authored title, navigation destination, control name, expanded state or focus against the actual course contents and keyboard path.';
}
const disposition=(old,next)=>old===next?'retain':old===null?'add':next===null?'remove':'revise';
function validate(ledger,expected){assert.equal(ledger.baseline,base);const recorded={},seen=new Set();for(const r of ledger.items){const k=JSON.stringify([r.route,r.field]);assert.ok(!seen.has(k),k);seen.add(k);assert.ok(r.original!==null||r.replacement!==null,k);assert.equal(r.disposition,disposition(r.original,r.replacement),k);assert.equal(r.rationale,rationale(r),k);if(r.replacement!==null)recorded[k]={route:r.route,field:r.field,kind:r.kind,value:r.replacement};}assert.deepEqual(recorded,expected);}
const current=inventory();
if(process.argv.includes('--write')){const old=inventory({baseline:true}),items=[];for(const k of new Set([...Object.keys(old),...Object.keys(current)])){const r=current[k]||old[k],original=old[k]?.value??null,replacement=current[k]?.value??null;items.push({...r,value:undefined,original,replacement,disposition:disposition(original,replacement),rationale:rationale(r)});}fs.writeFileSync(file,JSON.stringify({issue:13,baseline:base,scope:'Active header, breadcrumbs and outline links, every chapter and reading and practice, actual marks, disclosure/focus and bounded owner-index concept search states; inactive fallback drawer separately. Shared runner/status/dialog states remain pending.',items},null,2)+'\n');}
const ledger=JSON.parse(fs.readFileSync(file,'utf8'));validate(ledger,current);
const before=inventory({short:true});
for(const mutation of [['dist/course-presentation.js','Part overview','Unreviewed navigation'],['dist/course-presentation.js','" lessons marked complete";','" Unreviewed count";'],['dist/course-presentation.js',"practice?'Practice marked complete':'Lesson marked complete'","practice?'Unreviewed status':'Lesson marked complete'"],['dist/course-presentation.js','()=>outline());','()=>outline(true));'],['dist/course-presentation.js','pointer stride byte offset array index','removed synonym'],['dist/course-presentation.js','MAX_SEARCH_CHARS=120','MAX_SEARCH_CHARS=119'],['dist/course-presentation.js','MAX_SEARCH_RESULTS=20','MAX_SEARCH_RESULTS=19']]){
 const after=inventory({short:true,mutation});assert.ok(JSON.stringify(before)!==JSON.stringify(after),mutation[1]);
 for(const [k,row] of Object.entries(before))if(JSON.stringify(row)!==JSON.stringify(after[k]))assert.notDeepEqual(current[k],after[k],k);
}
const copy=structuredClone(ledger);copy.items[0].rationale='unreviewed';assert.throws(()=>validate(copy,current));copy.items[0]=ledger.items[0];copy.items[0]={...copy.items[0],disposition:'revise'};assert.throws(()=>validate(copy,current));
console.log('PASS shared navigation: '+Object.keys(current).length+' current fields, '+ledger.items.length+' exact delta rows; marks, current routes, disclosure, focus and mutation checks');
