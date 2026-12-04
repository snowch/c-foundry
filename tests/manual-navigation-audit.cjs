const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{JSDOM}=require('jsdom');
const baseline='4186d11b842713696c7d167b53a0a554022db33c';
const sources=['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','manual-pages','references','concepts','readings'];
const currentSource=fs.readFileSync('dist/manuals.js','utf8'),currentHtml=fs.readFileSync('dist/index.html','utf8'),restoreSource=fs.readFileSync('dist/reading-state.js','utf8');
function inventory(manualSource,html,isBaseline=false,readingSource=restoreSource){
 const dom=new JSDOM(html,{url:'https://example.test/',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 for(const name of sources.filter(name=>!(isBaseline&&(name==="part10"||name==="part11"))))w.eval(isBaseline?execFileSync('git',['show',baseline+':dist/'+name+'.js'],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync('dist/'+name+'.js','utf8'));
 w.eval(manualSource);
 function add(route,source,field,text,kind='authored'){
  if(!String(text).trim())return;
  const id=JSON.stringify([route,source,field]);
  assert.ok(!rows[id],id);
  rows[id]={route,source,field,kind,value:String(text).trim()};
 }
 function walk(route,source,root,path='root'){
  if(root.nodeType===w.Node.TEXT_NODE){add(route,source,path,root.textContent);return;}
  if(root.nodeType!==w.Node.ELEMENT_NODE)return;
  // Imported licensed manual bodies and descriptions are covered by the manual
  // provenance manifest; do not silently treat them as authored course text.
  if(root.matches('.manual-text'))return;
  if(root.matches('#manual-index li>p'))return;
  for(const name of ['aria-label','for','role','title','placeholder','href','value'])if(root.hasAttribute(name))add(route,source,path+'@'+name,root.getAttribute(name));
  [...root.childNodes].forEach((node,i)=>walk(route,source,node,path+'/'+node.nodeName.toLowerCase()+'['+i+']'));
 }
 const header=d.querySelector('#manual-header-link');
 if(header)walk('shared/header','dist/index.html',header,'manualLink');
 const holder=d.createElement('div');
 function render(route,html){holder.innerHTML=html;walk(route,'dist/manuals.js',holder);}
 render('#/manual',w.cManuals.render());
 if(!isBaseline)render('#/manual/3',w.cManuals.render('3'));
 for(const [id,page] of Object.entries(w.C_MANUAL_PAGES)){
  const route='#/manual/'+id;render(route,w.cManuals.render(id));
  add(route,'dist/manual-pages.js','imported-description',page.summary,'imported-summary');
  add(route,'dist/manual-pages.js','imported-entry',id,'imported-reference');
  // Reconcile actual rendered SEE ALSO navigation destinations and their
  // original labels separately from the licensed prose body.
  const citations=holder.querySelector('#SEE_ALSO')?.parentElement.querySelectorAll('a[href^="#/manual/"]')||[];
  for(const [i,link] of [...citations].filter(a=>a.getAttribute('href').split('/').length===3).entries()){
   add(route,'dist/manual-pages.js','see-also/'+i+'/label',link.textContent,'imported-cross-reference');
   add(route,'dist/manual-pages.js','see-also/'+i+'/destination',link.getAttribute('href'),'imported-cross-reference');
  }

 }
 for(const key of Object.keys(w.lessonReferences.catalog)){
  const route='#/reference/'+key;render(route,w.cManuals.reference(key));
 }
 if(!isBaseline)fs.readFileSync('docs/manual-attributes.md','utf8').split('\n').forEach((line,i)=>add('#/reference/manual-attributes','docs/manual-attributes.md','line '+(i+1),line,'authored'));
 render('#/manual/<missing>',w.cManuals.render('missing'));
 render('#/reference/<missing>',w.cManuals.reference('missing'));
 // Exercise the real event handlers and derived result state on both index
 // routes. The original baseline had only the unfiltered index route.
 d.body.append(holder);
 if(!isBaseline){
  w.scrollTo=()=>{};w.requestAnimationFrame=callback=>{callback();return 0;};
  w.eval(readingSource);
 }
 for(const [route,key] of isBaseline?[['#/manual',undefined]]:[['#/manual',undefined],['#/manual/3','3']]){
  w.history.replaceState(null,'',route);
  holder.innerHTML=w.cManuals.render(key);
  const search=holder.querySelector('#manual-search');
  const count=()=>holder.querySelector('#manual-count').textContent;
  const record=(field,source='dist/manuals.js')=>{
   add(route,source,field,count());
   if(!isBaseline){
    const visible=[...holder.querySelectorAll('#manual-index li:not([hidden]) a')].map(el=>el.textContent).join(', ');
    add(route,source,field+'/visible',visible||'(no visible entries)');
   }
  };
  const queries=[['empty',''],['one','printf(3)'],['none','not-included'],['keyword','malloc']];
  if(!isBaseline)queries.push(['dot','printf.3'],['command','man 3 printf'],['case','  PRINTF (3) ']);
  for(const [label,value] of queries){
   search.value=value;search.dispatchEvent(new w.Event('input',{bubbles:true}));
   record('search/'+label);
  }
  if(!isBaseline){
   search.value='';search.dispatchEvent(new w.Event('input',{bubbles:true}));
   const select=holder.querySelector('#manual-section-filter');
   for(const section of ['3','2','7','all']){
    select.value=section;select.dispatchEvent(new w.Event('change',{bubbles:true}));
    record('section/'+section);
   }
   select.value='2';select.dispatchEvent(new w.Event('change',{bubbles:true}));
   search.value='man 2 open';search.dispatchEvent(new w.Event('input',{bubbles:true}));
   const previous=w.history.state;
   holder.innerHTML=w.cManuals.render(key);
   w.history.replaceState(previous,'',route);w.cManuals.restoreIndex();
   add(route,'dist/manuals.js','history/section',holder.querySelector('#manual-section-filter').value);
   add(route,'dist/manuals.js','history/search',holder.querySelector('#manual-search').value);
   record('history/results');
   // Render fresh defaults, then exercise the actual restart restore handler
   // with a snapshot representing controls saved by another release.
   holder.innerHTML=w.cManuals.render(key);
   w.history.replaceState(null,'',route);
   w.sessionStorage.setItem('c-foundry:reading-snapshot',JSON.stringify({
    hash:route,scroll:[0,0],controls:[['manual-section-filter','2',false],['manual-search','man 2 open',false]]
   }));
   w.cFoundryReadingState.restore();
   add(route,'dist/reading-state.js','restored/section',holder.querySelector('#manual-section-filter').value);
   add(route,'dist/reading-state.js','restored/search',holder.querySelector('#manual-search').value);
   record('restored/results','dist/reading-state.js');
  }
 }
 dom.window.close();
 return rows;
}
// Contextual editorial decisions, separate from mechanical DOM-path matching.
const decisions={
 'header-entry':'Expose a direct offline section-3 library link with an accurate accessible name; a fresh visit starts clean.',
 'index-guidance':'Clarify saved-offline prerequisite, actual included sections 2/3/7 and exact function notation without promising arbitrary host manuals.',
 'section-controls':'Name the actual supported section categories; retain all 96 entries with explicit selection.',
 'search-controls':'Retain a clear search label and examples; support exact notation and ordinary description keywords.',
 'result-states':'Make an empty result actionable and count the actual visible entries; distinguish singular/plural and all-section vs section-3 defaults.',
 'history-and-restart':'Reconcile the derived visible index and count with restored filters on Back, same-entry reload and coordinated restart.',
 'individual-scope':'Preserve the Linux/glibc C17/STANDARDS guidance and distinguish musl/inline availability; explain linked included and unlinked SEE ALSO citations.',
 'cross-reference-links':'Link exact included name and section in SEE ALSO; preserve licensed citation text and leave unbundled names unlinked.',
 'attribution':'Preserve the licensed source, copyright and provenance; imported material is not newly authored or rewritten.',
 'attributes-guide':'Distinguish the authored offline paraphrase and source from the imported manual inventory; teach implementation conditions, locale, caller ownership and non-atomic multi-call operations.',
 'reference-guidance':'Preserve offline course-note wrapper and clearly online optional destinations; repeated chapter excerpts are reconciled with their source, not newly reviewed sentences.',
 'missing-page':'Give explicit absent-entry feedback and a route to the included manual search.',
 'index-structure':'Mechanically reconcile index titles, link destinations, generated entry identifiers and structural moves; not a new individual prose review.'
};
function decisionFor(row){
 const text=[row.original,row.replacement].filter(Boolean).join(' ');
 if(row.route==='#/reference/manual-attributes'||/reference\/manual-attributes|attributes\(7\)|Reading ATTRIBUTES/.test(text))return 'attributes-guide';
 if(row.kind==='imported-cross-reference')return 'cross-reference-links';
 if(row.kind.startsWith('imported')||/Sources and licences|Licences and provenance|Original source and copyright notice|Manual source and licence|manuals\/(NOTICE|source)/.test(text))return 'attribution';
 if(row.route==='shared/header')return 'header-entry';
 if(row.route.includes('<missing>'))return 'missing-page';
 if(row.field.startsWith('history/')||row.field.startsWith('restored/'))return 'history-and-restart';
 if(row.field.startsWith('search/')||row.field.startsWith('section/'))return 'result-states';
 if(row.route==='#/manual'||row.route==='#/manual/3'){
  if(/included Linux manual entries work/.test(text))return 'index-guidance';
  if(/manual-section-filter|Manual section|All included sections|C library functions|Linux system calls|Overview and conventions/.test(text))return 'section-controls';
  if(/manual-search|Find a manual page|For example: printf, fgets, allocate/.test(text))return 'search-controls';
  return 'index-structure';
 }
 if(/Included Linux manual|C17 is the teaching baseline|Manual page not included/.test(text))return 'individual-scope';
 if(row.route.startsWith('#/reference/'))return 'reference-guidance';
 return 'individual-scope';
}
const disposition=row=>row.original===null?'add':row.replacement===null?'remove':row.original===row.replacement?'pass':'rewrite';
function verifyDecisions(items){
 for(const row of items){
  assert.equal(row.disposition,disposition(row),'wrong mechanical disposition: '+row.route+' '+row.field);
  assert.equal(row.decision,decisionFor(row),'wrong evidence context: '+row.route+' '+row.field);
  assert.equal(row.rationale,decisions[row.decision],'wrong reviewed rationale: '+row.route+' '+row.field);
 }
 const index=items.find(r=>r.route==='#/manual'&&r.decision==='index-guidance'&&r.replacement?.startsWith('These 96 included Linux manual entries'));
 assert.equal(index.original,'These 96 included Linux manual entries work after you download the course for offline use. Search by function name or a word in its description.');
 assert.equal(index.replacement,'These 96 included Linux manual entries work offline after the course is saved. Section 3 describes C library functions; section 2 covers Linux system calls and section 7 gives general guidance. Search by function name, description, or a notation such as printf(3).');
 assert.equal(index.disposition,'rewrite');
 const scope='Included Linux manual. C17 is the teaching baseline; check STANDARDS for ISO C, POSIX and Linux extensions. These pages describe Linux/glibc; an extension may be unavailable in the inline compiler or Browser Linux’s musl library. In SEE ALSO, the linked manual names are available offline. Unlinked names are citations, not available offline as navigation links; consult an installed manual or an online source for those references.';
 const routes=new Set(items.filter(r=>r.kind==='imported-reference').map(r=>r.route));
 assert.equal(routes.size,96);
 for(const route of routes)assert.ok(items.some(r=>r.route===route&&r.replacement===scope&&r.decision==='individual-scope'),route+' missing reviewed scope');
}
const path='docs/course-audit/shared-manual-navigation.json';
const now=inventory(currentSource,currentHtml);
for(const route of ['#/manual','#/manual/3']){
 const value=field=>Object.values(now).find(row=>row.route===route&&row.field===field)?.value;
 assert.equal(value('restored/section'),'2');
 assert.equal(value('restored/search'),'man 2 open');
 assert.equal(value('restored/results'),'1 entry');
 assert.equal(value('restored/results/visible'),'open(2)');
 assert.equal(value('history/section'),'2');assert.equal(value('history/search'),'man 2 open');assert.equal(value('history/results'),'1 entry');assert.equal(value('history/results/visible'),'open(2)');
}

if(process.argv.includes('--write')){
 const old=inventory(execFileSync('git',['show',baseline+':dist/manuals.js'],{encoding:'utf8'}),execFileSync('git',['show',baseline+':dist/index.html'],{encoding:'utf8'}),true);
 const items=Object.keys({...old,...now}).map(id=>{
  const before=old[id],after=now[id],row=after||before;
  const item={route:row.route,source:row.source,field:row.field,kind:row.kind,prerequisites:'Know the distinction between section numbers, C library functions and host-specific interfaces; links explain the included scope.',original:before?.value??null,replacement:after?.value??null};
  item.disposition=disposition(item);item.decision=decisionFor(item);item.rationale=decisions[item.decision];
  return item;
 });
 verifyDecisions(items);
 const metadata=JSON.stringify({baseline,editorialDecisions:'docs/course-audit/manual-editorial-decisions.md',scope:'Shared header manual link, both manual indexes and runtime search, section and restored-snapshot result states, all included individual manual and course reference routes, absent-page states; imported bodies excluded and preserved by provenance manifest.'},null,2);
 fs.writeFileSync(path,metadata.slice(0,-2)+',\n  "items": [\n'+items.map(row=>'    '+JSON.stringify(row)).join(',\n')+'\n  ]\n}\n');
}else{
 const ledger=JSON.parse(fs.readFileSync(path,'utf8'));
 verifyDecisions(ledger.items);
 const wrong=ledger.items.map((row,i)=>i===0?{...row,rationale:'unreviewed rationale'}:row);
 assert.throws(()=>verifyDecisions(wrong),'Changed editorial decision must fail validation');
 if(process.argv.includes('--baseline')){
  const old=inventory(execFileSync('git',['show',baseline+':dist/manuals.js'],{encoding:'utf8'}),execFileSync('git',['show',baseline+':dist/index.html'],{encoding:'utf8'}),true);
  const recorded=Object.fromEntries(ledger.items.filter(row=>row.original!==null).map(row=>[JSON.stringify([row.route,row.source,row.field]),{route:row.route,source:row.source,field:row.field,kind:row.kind,value:row.original}]));
  assert.deepEqual(old,recorded,'Pinned baseline inventory differs');
 }

 const actual=Object.fromEntries(ledger.items.filter(row=>row.replacement!==null).map(row=>[JSON.stringify([row.route,row.source,row.field]),{route:row.route,source:row.source,field:row.field,kind:row.kind,value:row.replacement}]));
 assert.deepEqual(now,actual,'Unreviewed shared manual/reference field');
 const attributeMutation=inventory(currentSource.replace('Two individually safe calls are not necessarily one indivisible operation.','Unreviewed attributes claim.'),currentHtml);
 assert.throws(()=>assert.deepEqual(attributeMutation,actual),'Changed authored attribute explanation must fail');
 const mutated=inventory(currentSource.replace('No included entries match.','Unreviewed no-results state.'),currentHtml);
 assert.throws(()=>assert.deepEqual(mutated,actual),'Mutation must fail real dynamic reconciliation');
 for(const route of ['#/manual','#/manual/3'])assert.ok(Object.values(mutated).some(row=>row.route===route&&row.field==='search/none'&&row.value.includes('Unreviewed no-results state.')),route+' dynamic state missing');
 const noRefresh=inventory(currentSource,currentHtml,false,restoreSource.replace('window.cManuals?.refreshIndex?.();',''));
 assert.throws(()=>assert.deepEqual(noRefresh,actual),'Removing restore reconciliation must fail');
 for(const route of ['#/manual','#/manual/3'])assert.ok(Object.values(noRefresh).some(row=>row.route===route&&row.field==='restored/results'&&row.value!=='1 entry'),route+' restore mutation missing');
 const noHistory=inventory(currentSource.replace('if(saved?.route===location.hash){','if(false){'),currentHtml);
 assert.throws(()=>assert.deepEqual(noHistory,actual),'Removing history restoration must fail');
 for(const route of ['#/manual','#/manual/3'])assert.ok(Object.values(noHistory).some(row=>row.route===route&&row.field==='history/results'&&row.value!=='1 entry'),route+' history mutation missing');

}
console.log('PASS shared manual/reference audit: '+Object.keys(now).length+' current fields across '+new Set(Object.values(now).map(row=>row.route)).size+' routes/states');
