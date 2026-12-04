const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/chapter/first-program',runScripts:'outside-only'}),w=dom.window;let worker;
w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;w.Worker=class{constructor(){worker=this;}postMessage(data){this.request=data;}terminate(){}emit(data){this.onmessage({data});}};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
for(const f of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'])w.eval(fs.readFileSync('dist/'+f+'.js','utf8'));
const $=id=>w.document.getElementById(id),go=route=>{w.history.pushState(null,'','#'+route);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
const chapters=w.COURSE.chapters.filter(c=>c.part===0);assert.equal(chapters.length,5);assert.ok(chapters.every(c=>c.part===0));assert.equal(w.LESSONS.filter(l=>l.isExample&&chapters.some(c=>c.id===l.chapterId)).length,26);assert.equal(w.LESSONS.filter(l=>!l.isExample).length,17);
const originalPanel=w.document.querySelector('.coding-panel');
const fixtures=JSON.parse(fs.readFileSync('native/examples/tests.json','utf8'));assert.equal(Object.keys(fixtures).length,263);
for(const c of chapters){
 go('/chapter/'+c.id);assert.match($('preview-content').textContent,/What you will learn/);assert.ok(!$('preview-content').textContent.includes('Preview page.'));
 for(const t of c.topics){
  const content=w.PART_ONE[c.id].topics[t.id];go('/chapter/'+c.id+'/'+t.id);assert.ok($('preview-content').querySelector('.topic-content'));assert.equal($('editor').value,content.code);assert.equal(w.document.querySelector('#inline-editor-host .coding-panel'),originalPanel);assert.equal(w.document.querySelectorAll('#editor').length,1);
  assert.ok(content.answer>=0&&content.answer<content.choices.length);
  w.document.querySelector('[data-topic-check]').click();assert.equal($('topic-feedback').textContent,'Choose an answer first.');
  w.document.querySelector(`input[name="topic-check"][value="${(content.answer+1)%content.choices.length}"]`).click();w.document.querySelector('[data-topic-check]').click();assert.match($('topic-feedback').textContent,/Not quite/);
  w.document.querySelector(`input[name="topic-check"][value="${content.answer}"]`).click();w.document.querySelector('[data-topic-check]').click();assert.match($('topic-feedback').textContent,/Correct/);assert.ok($('topic-feedback').textContent.includes(content.why));
  assert.equal(fs.readFileSync('native/examples/'+c.id+'-'+t.id+'.c','utf8'),content.code);assert.equal(fixtures[c.id+'-'+t.id][0].expected,content.expected);
  assert.ok(!w.document.querySelector('a[href^="#/lesson/example-"]'));assert.equal($('editor').value,content.code);assert.equal($('stdin').value,content.input);assert.equal(w.document.querySelector('#lab-view .worked-example').hidden,true);assert.match($('assessment-note').textContent,/does not add to practice progress/);
  $('run-button').click();assert.equal(worker.request.code,content.code);assert.equal(worker.request.input,content.input);assert.equal(worker.request.tests,undefined);worker.emit({type:'done',results:[{name:'Example',actual:content.expected,expected:content.expected,pass:true}],diagnostics:''});assert.equal(JSON.parse(w.localStorage.getItem('c-foundry-v1')).completed.length,0);
  assert.equal(w.location.hash,`#/chapter/${c.id}/${t.id}`);
 }
}
// Inline drafts, input, and DOM event bindings survive route changes and old bookmarks.
go('/chapter/control-flow/1');$('editor').value='// kept inline draft';$('editor').dispatchEvent(new w.Event('input'));$('stdin').value='kept input';$('stdin').dispatchEvent(new w.Event('input'));go('/course');assert.equal(w.document.querySelector('#practice-editor-host .coding-panel'),originalPanel);go('/lesson/example-control-flow-1');assert.equal(w.location.hash,'#/chapter/control-flow/1');assert.equal($('editor').value,'// kept inline draft');assert.equal($('stdin').value,'kept input');
$('reset-button').click();assert.equal(w.location.hash,'#/chapter/control-flow/1');assert.ok($('lab-view').hidden);assert.equal($('editor').value,w.PART_ONE['control-flow'].topics['1'].code);
$('run-button').click();go('/course');assert.equal(w.location.hash,'#/chapter/control-flow/1');assert.ok($('editor').readOnly);worker.emit({type:'error',message:'syntax error',diagnostics:'expected semicolon'});assert.ok(!$('output').classList.contains('error'));assert.match($('run-diagnostics').textContent,/expected semicolon/);assert.match($('output-context').textContent,/Previous successful output/);assert.equal($('editor').readOnly,false);
$('run-button').click();$('stop-button').click();assert.match($('engine-status').textContent,/Stopped/);assert.match($('output-context').textContent,/stopped|cancelled/);assert.equal(w.location.hash,'#/chapter/control-flow/1');assert.equal($('editor').readOnly,false);
go('/lesson/hello');$('next-button').click();assert.equal(w.location.hash,'#/chapter/values/1');go('/lesson/functions');$('next-button').click();assert.equal(w.location.hash,'#/lesson/loops');$('next-button').click();assert.equal(w.location.hash,'#/chapter/arrays-strings/1');
go('/course');assert.equal(w.document.querySelectorAll('.course-part li').length,61);assert.equal(w.document.querySelectorAll('.course-part')[0].textContent.includes('planned topics'),false);go('/chapter/searching');assert.match($('preview-content').textContent,/What you will learn/);
console.log('PASS all 26 authored topics, quiz feedback, native parity, inline run/error/stop/reset, drafts and legacy links, ungraded progress, chapter order, and authored later chapters');dom.window.close();
