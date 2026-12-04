const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
function setup(mutateApp=source=>source){
 const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/chapter/first-program/1',runScripts:'outside-only'}),w=dom.window,d=w.document;
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;
 w.Worker=class{postMessage(){}terminate(){}};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 for(const name of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','manual-pages','references','concepts','manuals','readings','visuals','execution','browser-linux','app']){
  const source=fs.readFileSync('dist/'+name+'.js','utf8');w.eval(name==='app'?mutateApp(source):source);
 }
 return {dom,w,d};
}
const {dom,w,d}=setup();
const $=selector=>d.querySelector(selector),go=path=>{w.history.pushState(null,'','#'+path);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
const key='// manual navigation retains C edits';
$('#editor').value=key;$('#editor').dispatchEvent(new w.Event('input'));
$('#manual-header-link').click();assert.equal(w.location.hash,'#/manual/3');
const visible=()=>[...d.querySelectorAll('#manual-index li:not([hidden])')].map(el=>el.dataset.manualKey);
const count=()=>$('#manual-count').textContent;
const select=value=>{$('#manual-section-filter').value=value;$('#manual-section-filter').dispatchEvent(new w.Event('change',{bubbles:true}));};
const search=value=>{$('#manual-search').value=value;$('#manual-search').dispatchEvent(new w.Event('input',{bubbles:true}));};
assert.equal($('#manual-section-filter').value,'3');assert.equal(count(),'81 entries');assert.ok(visible().every(key=>key.endsWith('.3')));
for(const term of ['printf(3)','printf.3','man 3 printf','  PRINTF (3) ']){search(term);assert.deepEqual(visible(),['printf.3']);assert.equal(count(),'1 entry');}
search('malloc');assert.ok(visible().includes('malloc.3'));
search('not-an-included-function');assert.equal(visible().length,0);assert.match(count(),/No included entries match/);
search('');select('2');assert.equal(count(),'12 entries');assert.ok(visible().every(key=>key.endsWith('.2')));
select('7');assert.equal(count(),'3 entries');select('all');assert.equal(count(),'96 entries');
search('man 2 open');assert.deepEqual(visible(),['open.2']);
go('/manual/printf.3');assert.match($('.manual-reader h1').textContent,/printf\(3\)/);
go('/manual');assert.equal($('#manual-section-filter').value,'all');assert.equal(count(),'96 entries');
go('/manual/missing');assert.match($('#preview-content').textContent,/Manual page not included/);
go('/chapter/first-program/1');assert.equal($('#editor').value,key);assert.equal($('[data-lesson-complete]').checked,false);
$('[data-lesson-complete]').click();
$('#manual-header-link').click();select('2');search('man 2 open');assert.deepEqual(visible(),['open.2']);
const savedFilter=w.history.state;
go('/manual/open.2');
w.history.replaceState(savedFilter,'','#/manual/3');w.dispatchEvent(new w.HashChangeEvent('hashchange'));
assert.equal($('#manual-section-filter').value,'2');assert.equal($('#manual-search').value,'man 2 open');assert.deepEqual(visible(),['open.2']);
go('/chapter/first-program/1');
function checkCompleted(){assert.equal($('#editor').value,key);assert.equal($('[data-lesson-complete]').checked,true);}
checkCompleted();
// Run an isolated actual router-source mutation which clears completion on
// manual navigation. The same supported completion/draft oracle rejects it.
const mutated=setup(source=>{
 const anchor="cManuals.restoreIndex?.();showView('preview');";
 assert.ok(source.includes(anchor));
 return source.replace(anchor,"cManuals.restoreIndex?.();lessonCompletion.mark('first-program/1',false);showView('preview');");
});
const m=selector=>mutated.d.querySelector(selector);
m('#editor').value=key;m('#editor').dispatchEvent(new mutated.w.Event('input'));
m('[data-lesson-complete]').click();m('#manual-header-link').click();
mutated.w.history.pushState(null,'','#/chapter/first-program/1');mutated.w.dispatchEvent(new mutated.w.HashChangeEvent('hashchange'));
assert.equal(m('#editor').value,key);
assert.throws(()=>assert.equal(m('[data-lesson-complete]').checked,true),'Completion-clearing router mutation must fail');
mutated.dom.window.close();


console.log('PASS manual section navigation, exact notation, ordinary keyword search, actionable no-result state, all 96 stable routes and preserved draft');
dom.window.close();
