const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync,spawnSync}=require('node:child_process'),{JSDOM}=require('jsdom');
const context={window:{}};vm.runInNewContext(fs.readFileSync('dist/manual-pages.js','utf8'),context);const pages=context.window.C_MANUAL_PAGES,manifest=JSON.parse(fs.readFileSync('dist/manuals/manifest.json'));
assert.equal(Object.keys(pages).length,96);assert.equal(manifest.length,96);
const renderer=new JSDOM('',{runScripts:'outside-only'}).window;
renderer.C_MANUAL_PAGES={...pages};renderer.eval(fs.readFileSync('dist/manuals.js','utf8'));
const container=renderer.document.createElement('div');
const normalize=text=>text.replace(/\s+/g,' ').trim();
const links=root=>[...root.querySelectorAll('a')].map(a=>[a.textContent,a.getAttribute('href'),a.getAttribute('target'),a.getAttribute('rel')]);
let preCount=0,removedBreaks=0;
for(const record of manifest){
 const page=pages[record.id],source=fs.readFileSync('dist/manuals/source/'+record.id);
 assert.equal(crypto.createHash('sha256').update(source).digest('hex'),record.sha256);assert.match(source.toString(),/Copyright|SPDX-License-Identifier/);
 const document=new JSDOM(page.html).window.document;assert.ok(document.querySelector('#NAME'));assert.ok(document.querySelector('#DESCRIPTION'));
 assert.equal(document.querySelectorAll('script,iframe,img,style,link').length,0);
 for(const link of document.querySelectorAll('a')){if(/^https?:/.test(link.getAttribute('href'))){assert.match(link.textContent,/internet required/);assert.equal(link.target,'_blank');continue;}assert.ok(link.getAttribute('href').startsWith('#/manual/'));const key=link.getAttribute('href').split('/')[2];assert.ok(pages[key],key);}
 assert.ok(fs.readFileSync('native/manuals/'+record.id+'.txt','utf8').length>200);
 // Test the actual browser renderer against the unchanged imported HTML.
 container.innerHTML=renderer.cManuals.render(record.id);
 const raw=document.querySelector('.manual-text'),rendered=container.querySelector('.manual-text');
 assert.equal(normalize(rendered.textContent),normalize(raw.textContent),record.id);
 assert.deepEqual(links(rendered),links(raw),record.id);
 const originals=[...raw.querySelectorAll('pre')],formatted=[...rendered.querySelectorAll('pre')];
 assert.equal(formatted.length,originals.length,record.id);
 for(let i=0;i<originals.length;i++){
  const expected=document.createElement('template');
  expected.innerHTML=originals[i].innerHTML.replace(/^<br>\n/,'').replace(/\n<br>\n/g,'\n');
  assert.equal(formatted[i].textContent,expected.content.textContent,`${record.id} pre ${i}`);
  assert.equal(formatted[i].querySelectorAll('br').length,0,`${record.id} pre ${i}`);
  preCount++;removedBreaks+=originals[i].querySelectorAll('br').length;
 }
 assert.ok([...rendered.querySelectorAll('p.Pp')].every(p=>p.textContent.trim()||[...p.children].some(e=>e.tagName!=='BR')),record.id);
}
// Actual SEE ALSO navigation: mandoc's bold .BR citations now link to
// exact included section numbers without relinking unbundled destinations.
for(const [source,target] of [['printf.3','setlocale.3'],['setlocale.3','localeconv.3']]){
 const doc=new JSDOM(pages[source].html).window.document;
 assert.ok(doc.querySelector('#SEE_ALSO').parentElement.querySelector('a[href="#/manual/'+target+'"]'));
}
const printfDoc=new JSDOM(pages['printf.3'].html).window.document;
assert.ok(!printfDoc.querySelector('#SEE_ALSO').parentElement.querySelector('a[href="#/manual/printf.1"]'));
assert.equal(preCount,491);assert.equal(removedBreaks,870);
// A literal empty line and indentation have meaning; a prose line break is not a spacer.
renderer.C_MANUAL_PAGES['fixture.3']={name:'fixture',section:'3',html:'<div class="manual-text"><pre>first\n\n    second\n<br/>\n    third</pre><p class="Pp">alpha<br/>beta</p></div>'};
container.innerHTML=renderer.cManuals.render('fixture.3');
assert.equal(container.querySelector('pre').textContent,'first\n\n    second\n    third');
assert.equal(container.querySelector('.manual-text p br').parentElement.textContent,'alphabeta');
renderer.close();
for(const [args,pattern] of [[['3','printf'],/RETURN VALUE[\s\S]+negative/],[['3','fgets'],/RETURN VALUE[\s\S]+NULL/],[['-k','allocate'],/malloc\.3/],[['--help'],/man 3 printf/]])assert.match(execFileSync('python3',['tools/man.py',...args],{encoding:'utf8'}),pattern);
assert.notEqual(spawnSync('python3',['tools/man.py','3','no_such_function']).status,0);
console.log('PASS 491 rendered pre blocks, 870 redundant breaks removed, text, links, literal blank lines and indentation preserved');
console.log('PASS 96 offline manual entries, source hashes/licences, local manual cross-references and labelled online citations, CLI section/keyword lookup and absent-page feedback');
