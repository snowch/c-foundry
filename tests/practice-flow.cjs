const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
function setup({saved={},fail=''}={}){
 const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/chapter/first-program/6',runScripts:'outside-only'}),w=dom.window;let worker,starts=0;
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.Worker=class{constructor(){worker=this;starts++;}postMessage(request){this.request=request;}terminate(){}emit(data){this.onmessage({data});}};
 for(const [key,value]of Object.entries(saved))w.localStorage.setItem(key,value);
 if(fail){const put=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key.startsWith(fail))throw Error('full');return put.call(this,key,value);};}
 for(const f of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'])w.eval(fs.readFileSync('dist/'+f+'.js','utf8'));
 const $=s=>w.document.querySelector(s),go=route=>{w.history.pushState(null,'','#'+route);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
 return {dom,w,$,go,worker:()=>worker,starts:()=>starts};
}
const t=setup(),{w,$,go}=t;
$('#editor').value='// retained reading draft';$('#editor').dispatchEvent(new w.Event('input'));assert.equal(w.lessonCompletion.isDone('first-program/6'),false);
assert.equal($('#preview-content .chapter-practice'),null);assert.equal($('[data-complete-and-practice]'),null);assert.ok($('#preview-content>.lesson-completion'));
$('[data-lesson-complete]').click();$('#preview-content .page-navigation a:last-child').click();assert.equal(w.location.hash,'#/lesson/hello');assert.equal(w.lessonCompletion.isDone('first-program/6'),true);assert.equal($('#practice-reading-complete').checked,true);assert.equal($('#practice-complete').checked,false);assert.equal(t.starts(),0);
$('#editor').value='// retained practice draft';$('#editor').dispatchEvent(new w.Event('input'));$('#practice-complete').click();assert.equal(w.practiceCompletion.isDone('hello'),true);assert.match($('#drawer-nav a[href="#/lesson/hello"]').textContent,/Practice complete/);
$('#next-button').click();assert.equal(w.location.hash,'#/chapter/values/1');go('/lesson/hello');assert.equal($('#editor').value,'// retained practice draft');assert.equal($('#practice-complete').checked,true);$('#practice-return').click();assert.equal(w.location.hash,'#/chapter/first-program/6');assert.equal($('#editor').value,'// retained reading draft');assert.match($('#preview-content .page-navigation a:last-child').textContent,/Practice/);
for(const chapter of w.COURSE.chapters)for(let index=0;index<chapter.labs.length;index++){
 const id=chapter.labs[index];go('/lesson/'+id);assert.equal($('#previous-button').disabled,false);assert.equal($('#next-button').disabled,false);
 const previous=index?'/lesson/'+chapter.labs[index-1]:'/chapter/'+chapter.id+'/'+chapter.topics.at(-1).id;
 const nextStep=w.authoredLessons.practices(chapter)[index+1];const next=nextStep?nextStep.href.slice(1):'/chapter/'+w.COURSE.chapters[chapter.number].id+'/'+w.COURSE.chapters[chapter.number].topics[0].id;
 $('#previous-button').click();assert.equal(w.location.hash,'#'+previous);go('/lesson/'+id);$('#next-button').click();assert.equal(w.location.hash,'#'+next);
}
go('/chapter/values/5');$('#preview-content a[href="#/lesson/numbers"]').click();assert.equal(w.lessonCompletion.isDone('values/5'),false);assert.equal($('#practice-reading-complete').checked,false);
$('#check-button').click();assert.equal($('#next-button').disabled,true);t.worker().emit({type:'done',diagnostics:'',results:[{name:'case',actual:'ok',expected:'ok',pass:true}]});assert.equal(w.practiceCompletion.isDone('numbers'),false);assert.equal(w.lessonCompletion.isDone('values/5'),false);
$('#practice-reading-complete').click();$('#practice-complete').click();assert.equal(w.lessonCompletion.isDone('values/5'),true);assert.equal(w.practiceCompletion.isDone('numbers'),true);
const saved=Object.fromEntries(Object.keys(w.localStorage).map(key=>[key,w.localStorage.getItem(key)]));const restored=setup({saved});restored.go('/lesson/numbers');assert.equal(restored.$('#practice-complete').checked,true);assert.equal(restored.$('#practice-reading-complete').checked,true);restored.dom.window.close();
w.localStorage.setItem('c-foundry:practice-done:v1:numbers','false');w.dispatchEvent(new w.StorageEvent('storage',{key:'c-foundry:practice-done:v1:numbers',storageArea:w.localStorage}));assert.equal($('#practice-complete').checked,false);assert.equal(w.lessonCompletion.isDone('values/5'),true);assert.equal(w.practiceCompletion.total().available,88);assert.equal(w.lessonCompletion.total().available,320);
let projects=0;const projectRoutes=[];
for(const chapter of w.COURSE.chapters){
 const steps=w.authoredLessons.practices(chapter),project=steps.find(p=>p.project);if(!project)continue;
 go('/chapter/'+chapter.id+'/'+chapter.topics.at(-1).id);assert.equal($('#preview-content .chapter-practice'),null);
 assert.equal($('#preview-content .page-navigation a:last-child').getAttribute('href'),steps[0].href);
 go(project.href.slice(1));assert.equal($('#preview-content h1').textContent,project.title);assert.ok($('.practice-content'));assert.equal($('[data-lesson-complete]'),null);
 projectRoutes.push([chapter.id,project.id,project.href,project.title]);
 const source=w.authoredLessons.projectExample(chapter),browser=!!w.authoredLessons.content[chapter.id].practicePlan&&w.authoredLessons.canRun(w.authoredLessons.content[chapter.id].topics[source.id]);
 assert.equal(!!$('#inline-editor-host .coding-panel'),browser);
 const previous=steps.at(-2)?.href||'#/chapter/'+chapter.id+'/'+chapter.topics.at(-1).id;
 assert.equal($('#preview-content .page-navigation a:first-child').getAttribute('href'),previous);
 const nextChapter=w.COURSE.chapters[chapter.number];const next=nextChapter?'#/chapter/'+nextChapter.id+'/'+nextChapter.topics[0].id:'#/course';
 assert.equal($('#preview-content .page-navigation a:last-child').getAttribute('href'),next);
 assert.equal($('[data-project-complete]').checked,false);$('[data-project-complete]').click();go('/course');go(project.href.slice(1));assert.equal($('[data-project-complete]').checked,true);projects++;
}
assert.equal(projects,71);
function verifyProjectRoutes(rows){
 assert.equal(rows.length,71);assert.equal(new Set(rows.map(row=>row[1])).size,71);
 // Reviewed accepted #165 has exactly 70 project identities, routes and
 // titles in this order. The extra project must not replace any old project.
 const previous=rows.filter(row=>row[0]!=='building-libraries');assert.equal(previous.length,70);
 assert.equal(createHash('sha256').update(JSON.stringify(previous)).digest('hex'),'428d6d81e590a3dec23a0e25efd293dca0481159ef521f3c403e53522e1c8ac7');
 const current=rows.filter(row=>row[0]==='building-libraries');assert.deepEqual(current,[['building-libraries','project-building-libraries','#/chapter/building-libraries/practice','Build and distribute a reusable TinyDB table/query library with an independent caller']]);
 assert.equal(rows[rows.findIndex(row=>row[0]==='advanced-interfaces')+1][0],'building-libraries');
}
verifyProjectRoutes(projectRoutes);
assert.throws(()=>verifyProjectRoutes(projectRoutes.filter(row=>row[0]!=='advanced-interfaces')));
assert.throws(()=>verifyProjectRoutes(projectRoutes.filter(row=>row[0]!=='building-libraries')));
// Browser Linux keeps a stable return to the project, including after a direct reload.
go('/chapter/larger-programs/practice');const launch=$('[data-linux-command]');assert.ok(launch.getAttribute('href').endsWith('/practice'));launch.click();assert.equal($('#linux-return').getAttribute('href'),'#/chapter/larger-programs/practice');$('#linux-return').click();assert.ok($('[data-project-complete]'));
go('/linux/larger-programs/'+encodeURIComponent('make project PROJECT=record-store')+'/practice');assert.equal($('#linux-return').getAttribute('href'),'#/chapter/larger-programs/practice');
// Retain a draft stored by the previous workshop route, and keep the new
// workshop draft shared with its current example without moving or resetting work.
function snapshotStorage(window) {
 return Object.fromEntries(Object.keys(window.localStorage).map(key=>[key,window.localStorage.getItem(key)]));
}
function verifyChangedWorkshop(chapter, previousTopic, currentTopic) {
 const oldId='example-'+chapter+'-'+previousTopic, currentId='example-'+chapter+'-'+currentTopic;
 const oldDraft='// previous workshop draft', newDraft='// current workshop draft';
 const oldInput='old input', newInput='new input';
 const previousRoute='/chapter/'+chapter+'/'+previousTopic;
 const currentRoute='/chapter/'+chapter+'/'+currentTopic;
 const projectRoute='/chapter/'+chapter+'/practice';
 const seed={
  'c-foundry-v1':JSON.stringify({selected:oldId,drafts:{[oldId]:oldDraft},inputs:{[oldId]:oldInput}}),
  ['c-foundry:lesson-done:v1:'+chapter+'/'+previousTopic]:'true',
  ['c-foundry:practice-done:v1:project-'+chapter]:'true'
 };
 const upgrade=setup({saved:seed});
 upgrade.go(projectRoute);
 const starter=upgrade.w.LESSONS.find(l=>l.id===currentId).code;
 assert.equal(upgrade.$('#editor').value,starter);
 assert.equal(upgrade.$('[data-project-complete]').checked,true);
 assert.match(upgrade.$('.practice-content').textContent,new RegExp('lesson '+currentTopic));
 assert.match(upgrade.$('.practice-content').textContent,new RegExp('draft remains available in lesson '+previousTopic));
 upgrade.$('#editor').value=newDraft;
 upgrade.$('#editor').dispatchEvent(new upgrade.w.Event('input'));
 upgrade.$('#stdin').value=newInput;
 upgrade.$('#stdin').dispatchEvent(new upgrade.w.Event('input'));
 upgrade.go(currentRoute);
 assert.equal(upgrade.$('#editor').value,newDraft);
 assert.equal(upgrade.$('#stdin').value,newInput);
 upgrade.go(previousRoute);
 assert.equal(upgrade.$('#editor').value,oldDraft);
 assert.equal(upgrade.$('#stdin').value,oldInput);
 assert.equal(upgrade.$('[data-lesson-complete]').checked,true);
 upgrade.go(projectRoute);
 assert.equal(upgrade.$('#editor').value,newDraft);
 const persisted=snapshotStorage(upgrade.w);
 upgrade.dom.window.close();
 const reloaded=setup({saved:persisted});
 reloaded.go(projectRoute);
 assert.equal(reloaded.$('#editor').value,newDraft);
 assert.equal(reloaded.$('#stdin').value,newInput);
 assert.equal(reloaded.$('[data-project-complete]').checked,true);
 reloaded.go(currentRoute);
 assert.equal(reloaded.$('#editor').value,newDraft);
 reloaded.go(previousRoute);
 assert.equal(reloaded.$('#editor').value,oldDraft);
 assert.equal(reloaded.$('#stdin').value,oldInput);
 assert.equal(reloaded.$('[data-lesson-complete]').checked,true);
 reloaded.dom.window.close();
}
verifyChangedWorkshop('lists','5','3');
verifyChangedWorkshop('queues','5','2');
t.dom.window.close();
const failed=setup({fail:'c-foundry:practice-done:'});failed.go('/lesson/hello');failed.$('#practice-complete').click();assert.match(failed.$('#practice-completion-note').textContent,/session only/);assert.throws(()=>failed.w.cFoundryApp.saveForRestart(),/completion/);failed.dom.window.close();
const readingFailed=setup({fail:'c-foundry:lesson-done:'});readingFailed.$('[data-lesson-complete]').click();readingFailed.$('#preview-content .page-navigation a:last-child').click();assert.equal(readingFailed.w.location.hash,'#/lesson/hello');assert.match(readingFailed.$('#practice-reading-note').textContent,/session only/);readingFailed.dom.window.close();
console.log('PASS reading→practice→next lesson across all 17 exercises, exact original 70 projects plus new library project (71), return/drafts, explicit independent marks, storage/reload/tab reconciliation, output-check separation and save-failure feedback');
