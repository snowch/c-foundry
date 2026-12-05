const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/course',runScripts:'outside-only'}),w=dom.window;
w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
w.localStorage.setItem('c-foundry:lesson-done:v1:pointers/1','true');
for(const file of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'])w.eval(fs.readFileSync('dist/'+file+'.js','utf8'));
const $=s=>w.document.querySelector(s),go=route=>{w.history.pushState(null,'','#'+route);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
assert.equal(w.COURSE.chapters.filter(c=>c.status==='ready').length,78);assert.equal(w.lessonCompletion.total().available,312);assert.equal(w.lessonCompletion.total().done,1);
const manifest=JSON.parse(fs.readFileSync('native/examples/tests.json','utf8'));assert.equal(Object.keys(manifest).length,312);assert.equal(w.LESSONS.filter(l=>l.isExample).length,Object.values(w.authoredLessons.content).flatMap(c=>Object.values(c.topics)).filter(t=>t.runtime!=='native'||t.browser).length);
let newTopics=0,browser=0,native=0,marked=0;
for(const chapter of w.COURSE.chapters.filter(c=>c.part>=2)){
 go('/chapter/'+chapter.id);assert.ok(!$('#preview-content').textContent.includes('Preview page'));assert.ok($('#preview-content').textContent.includes(chapter.project.replace(/\.$/,'')));assert.ok($('#preview-content a[href="#/chapter/'+chapter.id+'/practice"]'));
 const content=w.authoredLessons.content[chapter.id];assert.ok(content.practicePlan.tasks.length>=1);
 for(const topic of chapter.topics){
  const t=content.topics[topic.id],id=chapter.id+'-'+topic.id;newTopics++;
  go('/chapter/'+chapter.id+'/'+topic.id);assert.equal($('#preview-content h1').textContent,topic.title);assert.ok($('[data-lesson-complete]'));assert.equal($('#chapter-jump').value,`/chapter/${chapter.id}/${topic.id}`);
  assert.equal(manifest[id][0].expected,t.expected);assert.ok(t.explanation.length>150);assert.ok(t.walkthrough.length>50);assert.ok(t.pitfall.length>30);assert.ok(t.tryit.length>40);assert.ok(!t.code.includes('TODO'));
  $('input[name="topic-check"][value="'+t.answer+'"]').click();$('[data-topic-check]').click();assert.match($('#topic-feedback').textContent,/Correct/);
  assert.equal($('[data-lesson-complete]').checked,false);
  if(t.runtime==='native'){
   assert.ok(fs.existsSync('native/examples/'+id+'/README.md'));for(const source of manifest[id][0].sources)assert.ok(fs.existsSync('native/examples/'+source));
   assert.deepEqual(Array.from(manifest[id][0].flags||[]),Array.from(t.flags||[]));
   const panel=$('.native-example .execution-panel');assert.ok(panel.textContent.includes(t.command||`make example EXAMPLE=${id}`));
  }else assert.equal(fs.readFileSync('native/examples/'+id+'.c','utf8'),t.code);
  if(t.runtime==='native'&&!t.browser){native++;assert.equal($('#inline-editor-host'),null);}
  else{browser++;assert.equal($('#editor').value,t.code);assert.ok($('#inline-editor-host .coding-panel'));}
  if(topic.id===chapter.topics[0].id||topic.id===chapter.topics.at(-1).id){$('[data-lesson-complete]').click();marked++;assert.equal($('#drawer-nav .drawer-topics a[href="#/chapter/'+chapter.id+'/'+topic.id+'"]').dataset.completed,'true');}
 }
}
for(const topic of [2,3,4])for(const file of ['queue.h','queue.c']){
 const canonical=fs.readFileSync('native/examples/coordination-2/'+file,'utf8');
 assert.equal(w.authoredLessons.content['concurrent-storage'].topics[String(topic)].files[file],canonical);
 assert.equal(fs.readFileSync('native/examples/concurrent-storage-'+topic+'/'+file,'utf8'),canonical);
}
for(const topic of [1,3])for(const file of ['queue.h','queue.c']){
 const canonical=fs.readFileSync('native/examples/coordination-2/'+file,'utf8');
 assert.equal(w.authoredLessons.content['multi-client'].topics[String(topic)].files[file],canonical);
 assert.equal(fs.readFileSync('native/examples/multi-client-'+topic+'/'+file,'utf8'),canonical);
}
for(const topic of [1,2,3])for(const file of ['version.h','version.c']){
 const canonical=fs.readFileSync('native/examples/snapshots-1/'+file,'utf8');
 assert.equal(w.authoredLessons.content['snapshots'].topics[String(topic)].files[file],canonical);
 assert.equal(fs.readFileSync('native/examples/snapshots-'+topic+'/'+file,'utf8'),canonical);
}
assert.equal(newTopics,259);assert.equal(browser+native,259);assert.equal(w.lessonCompletion.total().done,marked+1);
go('/chapter/persistence/5');const artifact=$('a[download]');assert.equal(artifact.getAttribute('href'),'assets/tinydb-sample.tdb');const sample=fs.readFileSync('dist/'+artifact.getAttribute('href'));assert.equal(sample.length,88);assert.equal(sample.subarray(0,4).toString(),'TDB1');assert.equal(sample[6],2);assert.equal(sample.readUInt32LE(8),1);assert.equal(sample.readUInt32LE(48),2);
go('/chapter/concurrent-storage/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/simd-lanes/1');
go('/chapter/simd-dispatch/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/perf-method/1');
go('/chapter/perf-locality/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/perf-counters/1');
go('/chapter/perf-intensity/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/columnar-pipeline/1');
go('/chapter/reliability/3');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/reliability/practice');go('/chapter/reliability/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/service-frames/1');go('/chapter/local-db-service/4');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/chapter/local-db-service/practice');go('/chapter/local-db-service/practice');assert.equal($('.page-navigation a:last-child').getAttribute('href'),'#/course');assert.ok($('.practice-content'));
go('/course');assert.equal(w.document.querySelectorAll('.course-part li').length,78);assert.ok(!$('#course-cards').textContent.includes('planned topics'));assert.match($('#course-cards [data-chapter-progress="reliability"]').textContent,/2\/3 done/);
console.log('PASS remaining 259 authored routes, questions, inline/native examples, source/command parity, all chapter workshops, expanded completion tracking and downloadable database fixture');dom.window.close();
