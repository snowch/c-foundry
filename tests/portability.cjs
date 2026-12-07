const fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test/#/chapter/portable-c/1',runScripts:'outside-only'}),w=dom.window;
w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
for(const name of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'])w.eval(fs.readFileSync('dist/'+name+'.js','utf8'));
const $=q=>w.document.querySelector(q),go=path=>{w.history.pushState(null,'','#'+path);w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
assert.equal(w.COURSE.parts[6],'Writing portable C');
const part=w.COURSE.chapters.filter(c=>c.part===6),range=n=>Array.from({length:n},(_,i)=>String(i+1));
const legacy=[['standards-evolution',31,3],['c-guarantees',32,10],['portable-c',33,9],['hardening-tinydb',34,5],['advanced-declarations',35,2],['advanced-objects',36,2],['advanced-interfaces',37,2]];
const library=['building-libraries',38,8];
assert.deepEqual(JSON.parse(JSON.stringify(part.map(c=>[c.id,c.number,c.topics.map(t=>t.id)]))),[...legacy,library].map(([id,number,n])=>[id,number,range(n)]));
assert.equal(part.slice(0,-1).reduce((n,c)=>n+c.topics.length,0),33);
assert.equal(part.at(-1).topics.length,8);assert.equal(part.reduce((n,c)=>n+c.topics.length,0),41);
// Exact original Part 7 metadata and native recipe inventory from accepted #165
// (16439c734ff9aee103813aca0c03eb5f20774796). Adding the library chapter must
// not merely replace one of the original 33 routes or weaken a legacy recipe.
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
assert.equal(digest(part.slice(0,-1)),'ea26b4e8277cbc505f1931ec54ef7c427d79641740dc148d8a925e010924ba8b');
const recipes=JSON.parse(fs.readFileSync('native/examples/tests.json','utf8'));
assert.equal(digest(legacy.flatMap(([id,,n])=>range(n).map(t=>[id+'-'+t,recipes[id+'-'+t]]))),'716c6fe900eda4f21a9815214e08c51b3e2dd17ad1739b229ed90d1018849e52');
const libraryRecipes=[
 ['Public headers, private objects, and separate compilation','value=9 rejected=1 retained=1',['main.c','sample.c']],
 ['Static archives, symbols, and link order','value=12 rejected=1 retained=1',['main.c','sample.c']],
 ['Shared objects, position-independent code, and exports','value=15 rejected=1 retained=1',['main.c','sample.c','version.c']],
 ['API, ABI, and compatible private changes','abi=1 value=9',['main.c','sample.c','version.c','sample_v2.c']],
 ['Loading a known local library and refusing errors','loaded ABI 1',['main.c','sample.c','version.c']],
 ['Incremental Make builds and staged pkg-config consumption','abi=1 value=18',['main.c','sample.c','version.c']],
 ['Versioned distribution and installed consumers','abi=1 value=21',['main.c','sample.c','version.c']],
 ['Package your TinyDB table and query modules','id=8 name=Lin score=10\nmissing retained=1',['main.c','tinydbkit.c']]
];
const servedRecipes=JSON.parse(fs.readFileSync('dist/assets/native-example-cases.json','utf8'));
assert.deepEqual(Object.keys(recipes).filter(id=>id.startsWith('building-libraries-')).sort(),range(8).map(n=>'building-libraries-'+n));
for(const [i,[name,expected,sources]] of libraryRecipes.entries()){
 const n=String(i+1),id='building-libraries-'+n,recipe=[{name,input:'',expected,sources:sources.map(file=>id+'/'+file)}];
 assert.deepEqual(recipes[id],recipe);assert.deepEqual(servedRecipes[id],recipe);
 const lesson=w.authoredLessons.content['building-libraries'].topics[n];
 assert.equal(lesson.runtime,'native');assert.equal(lesson.browser,undefined);assert.equal(lesson.expected,expected);
 for(const file of sources){assert.equal(typeof lesson.files[file],'string');assert.equal(lesson.files[file],fs.readFileSync('native/examples/'+id+'/'+file,'utf8'));}
 go('/chapter/building-libraries/'+n);assert.equal($('#preview-content h1').textContent,name);
 assert.equal($('#inline-editor-host .coding-panel'),null);assert.equal($('[data-native-pilot]'),null);
 const link=$('.native-example a[data-linux-command]');assert.ok(link,id+' missing workspace recipe');
 assert.equal(link.getAttribute('data-linux-command'),'make example EXAMPLE='+id+' RUN_ONLY=1');
 assert.match($('.native-example .execution-panel').textContent,/multi-file library uses the mutable Browser Linux workspace/);
}
for(const id of ['1','2','3','4','5','6','7','8','9']){go('/chapter/portable-c/'+id);assert($('.topic-content'));const lesson=w.authoredLessons.content['portable-c'].topics[id];assert.equal(!!$('#inline-editor-host .coding-panel'),!!lesson.browser);assert($('.native-example [data-copy-command]'));$('input[name="topic-check"][value="'+lesson.answer+'"]').click();$('[data-topic-check]').click();assert.match($('#topic-feedback').textContent,/Correct/);}
go('/chapter/portable-c/4');assert(!$('.topic-content').textContent.includes('target=WASI'));assert.match($('.topic-content').textContent,/ByteSink/);
go('/chapter/hardening-tinydb/5');assert.equal($('#preview-content .chapter-practice'),null);assert.match($('.topic-content').textContent,/Windows/);assert.match($('.topic-content').textContent,/rename/);assert.equal(w.lessonCompletion.total().available,320);$('[data-lesson-complete]').click();assert.equal($('#drawer-nav a[href="#/chapter/hardening-tinydb/5"]').dataset.completed,'true');
go('/chapter/hardening-tinydb/practice');assert($('.practice-content [data-copy-command="make check-portability"]'));assert($('.practice-content a[href$="native/portability/README.md"]'));
const workflow=fs.readFileSync('.github/workflows/pages.yml','utf8');for(const name of ['linux-gcc','linux-clang','macos-clang','windows-msvc'])assert(workflow.includes('id: '+name));assert(workflow.includes('needs: [test-and-package, native, portable-exchange]'));assert(workflow.includes('--incoming .build/portability/incoming'));
assert(fs.readFileSync('native/chapters/hardening-tinydb/README.md','utf8').includes('make check-portability'));
for(const topic of [2,3,4,5])for(const file of ['portable.h','codec.c']){
  const canonical=fs.readFileSync('native/portability/'+file,'utf8');
  assert.equal(w.authoredLessons.content['hardening-tinydb'].topics[String(topic)].files[file],canonical);
  assert.equal(fs.readFileSync('native/examples/hardening-tinydb-'+topic+'/'+file,'utf8'),canonical);
}

console.log('PASS exact original 33 Part 7 readings/recipes plus eight separate library routes and module recipes (41 total), nine portable C lessons, questions, audit command/files, completion and cross-host producer/consumer workflow');dom.window.close();
