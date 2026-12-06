const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/chapter/portable-c/1',runScripts:'outside-only'}),w=dom.window;
w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
for(const name of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'])w.eval(fs.readFileSync('dist/'+name+'.js','utf8'));
const $=q=>w.document.querySelector(q),go=path=>{w.history.pushState(null,'','#'+path);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
assert.equal(w.COURSE.parts[6],'Writing portable C');assert.equal(w.COURSE.chapters.filter(c=>c.part===6).reduce((n,c)=>n+c.topics.length,0),33);
for(const id of ['1','2','3','4','5','6','7','8','9']){go('/chapter/portable-c/'+id);assert($('.topic-content'));const lesson=w.authoredLessons.content['portable-c'].topics[id];assert.equal(!!$('#inline-editor-host .coding-panel'),!!lesson.browser);assert($('.native-example [data-copy-command]'));$('input[name="topic-check"][value="'+lesson.answer+'"]').click();$('[data-topic-check]').click();assert.match($('#topic-feedback').textContent,/Correct/);}
go('/chapter/portable-c/4');assert(!$('.topic-content').textContent.includes('target=WASI'));assert.match($('.topic-content').textContent,/ByteSink/);
go('/chapter/hardening-tinydb/5');assert.equal($('#preview-content .chapter-practice'),null);assert.match($('.topic-content').textContent,/Windows/);assert.match($('.topic-content').textContent,/rename/);assert.equal(w.lessonCompletion.total().available,289);$('[data-lesson-complete]').click();assert.equal($('#drawer-nav a[href="#/chapter/hardening-tinydb/5"]').dataset.completed,'true');
go('/chapter/hardening-tinydb/practice');assert($('.practice-content [data-copy-command="make check-portability"]'));assert($('.practice-content a[href$="native/portability/README.md"]'));
const workflow=fs.readFileSync('.github/workflows/pages.yml','utf8');for(const name of ['linux-gcc','linux-clang','macos-clang','windows-msvc'])assert(workflow.includes('id: '+name));assert(workflow.includes('needs: [test-and-package, native, portable-exchange]'));assert(workflow.includes('--incoming .build/portability/incoming'));
assert(fs.readFileSync('native/chapters/hardening-tinydb/README.md','utf8').includes('make check-portability'));
for(const topic of [2,3,4,5])for(const file of ['portable.h','codec.c']){
  const canonical=fs.readFileSync('native/portability/'+file,'utf8');
  assert.equal(w.authoredLessons.content['hardening-tinydb'].topics[String(topic)].files[file],canonical);
  assert.equal(fs.readFileSync('native/examples/hardening-tinydb-'+topic+'/'+file,'utf8'),canonical);
}

console.log('PASS practical portability syllabus, nine portable C lessons, questions, audit command/files, completion and cross-host producer/consumer workflow');dom.window.close();
