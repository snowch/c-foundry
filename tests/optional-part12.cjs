// Focused optional workbook check. No CUDA or device claim.
// The HTML textarea is the canonical editable source; compile its exact bytes.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync,spawnSync}=require('node:child_process'),{JSDOM}=require('jsdom');
const doc=new JSDOM(fs.readFileSync('dist/part12.html','utf8')).window.document;
const sections=[...doc.querySelectorAll('.part12-chapter')].map(e=>e.id);
assert.deepEqual(sections,['execution','transfer','filter','group','join','evidence']);
for(const link of doc.querySelectorAll('.part12-nav a'))assert.ok(doc.getElementById(link.hash.slice(1)));
assert.equal(doc.querySelectorAll('.part12-editor').length,4);
for(const editor of doc.querySelectorAll('.part12-editor')){
 assert.equal(editor.querySelector('textarea').labels.length,1);
 assert.ok(editor.querySelector('[data-export]')&&editor.querySelector('[data-reset]'));
}
const src=name=>doc.querySelector('[data-filename="'+name+'.c"] textarea').value;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'part12-reference-'));
let cases=0;
const cc=process.env.CC||'cc';
function run(name,code,expect,nonzero=false){
 const file=path.join(dir,name+'.c'),exe=path.join(dir,name);fs.writeFileSync(file,code,'utf8');
 execFileSync(cc,['-std=c17','-O2','-Wall','-Wextra','-Werror','-pedantic',file,'-o',exe],{stdio:'pipe',timeout:30000});
 const result=spawnSync(exe,[],{encoding:'utf8',timeout:5000});
 assert.equal(result.error,undefined);assert.equal(result.signal,null);
 if(nonzero)assert.notEqual(result.status,0);else {assert.equal(result.status,0);assert.equal(result.stdout,expect);}
 ++cases;
}
function replace(source,from,to){assert.ok(source.includes(from),from);return source.replace(from,to);}
try {
 const v=src('gpu-vector');
 run('v',v,'vector: 6 10 8 5 9\ncount=5 sum=38\n');
 run('v3',replace(v,'n = 5','n = 3'),'vector: 6 10 8\ncount=3 sum=24\n');
 run('v0',replace(v,'n = 5','n = 0'),'vector:\ncount=0 sum=0\n');
 run('v6',replace(v,'n = 5','n = 6'),null,true);
 run('sub',replace(v,'a[i] + b[i]','a[i] - b[i]'),'vector: -2 8 -6 5 -3\ncount=5 sum=2\n');
 const f=src('gpu-filter'),originalFilter='IDs: 30 50 60 80 90\nmasks: 5 10 1\ncount=5 sum=425 min=80 max=90 present=1\n';
 run('f',f,originalFilter);
 run('fedit',replace(f,'lo = 80, hi = 90','lo = 79, hi = 85'),'IDs: 60 70 80 90\nmasks: 0 14 1\ncount=4 sum=324 min=79 max=85 present=1\n');
 run('fnomatch',replace(f,'lo = 80, hi = 90','lo = 1, hi = 1'),'IDs:\nmasks: 0 0 0\ncount=0 sum=0 min=0 max=0 present=0\n');
 run('fzero',replace(f,'lo = 80, hi = 90','lo = 0, hi = 0'),'IDs: 20\nmasks: 8 0 0\ncount=1 sum=0 min=0 max=0 present=1\n');
 run('fwrong',replace(f,'s < lo || s > hi','s <= lo || s > hi'),'IDs: 30 50 80\nmasks: 5 8 0\ncount=3 sum=265 min=85 max=90 present=1\n');
 // Independent fourth live-batch oracles from the actual reported counterexample
 // and a distinct full 16-row fixture, including bits 0, 1, 3 and a no-match.
 const ids9='30, 10, 50, 20, 40, 60, 70, 80, 90',scores9='90, 20, 90, 0, 100, 80, 79, 85, 80';
 const extend=(ids,scores)=>replace(replace(f,ids9,ids9+', '+ids),scores9,scores9+', '+scores);
 const f13=extend('100, 110, 120, 130','0, 0, 0, 88');
 const f13expected='IDs: 30 50 60 80 90 130\nmasks: 5 10 1 1\ncount=6 sum=513 min=80 max=90 present=1\n';
 run('f13',f13,f13expected);
 run('f13none',replace(f13,'lo = 80, hi = 90','lo = 1, hi = 1'),'IDs:\nmasks: 0 0 0 0\ncount=0 sum=0 min=0 max=0 present=0\n');
 const f16=extend('100, 110, 120, 130, 140, 150, 160','80, 91, 79, 88, 90, 0, 85');
 run('f16',f16,'IDs: 30 50 60 80 90 100 130 140 160\nmasks: 5 10 3 11\ncount=9 sum=768 min=80 max=90 present=1\n');
 run('f17',extend('100, 110, 120, 130, 140, 150, 160, 170','80, 91, 79, 88, 90, 0, 85, 80'),null,true);
 // Reintroduce the old fixed-three print loop. This still compiles and
 // exits normally, but the independently expected thirteenth-row mask fails.
 const stale=replace(f13,'batch < (n + 3) / 4','batch < 3');
 assert.throws(()=>run('f13stale',stale,f13expected),e=>e instanceof assert.AssertionError
   && e.actual==='IDs: 30 50 60 80 90 130\nmasks: 5 10 1\ncount=6 sum=513 min=80 max=90 present=1\n'
   && e.expected===f13expected);
 console.log('PASS compiled old fixed-three-mask mutation rejected by the independent 13-row result oracle');

 const g=src('gpu-groups');
 const gl='low IDs: 10 20\ncount=2 sum=20 min=0 max=20 present=1\n',gm='middle IDs: 70\ncount=1 sum=79 min=79 max=79 present=1\n',gh='high IDs: 30 50 40 60 80 90\ncount=6 sum=525 min=80 max=100 present=1\n';
 run('g',g,gl+gm+gh);
 run('gnew',replace(g,'90, 20, 90','90, 88, 90'),'low IDs: 20\ncount=1 sum=0 min=0 max=0 present=1\n'+gm+'high IDs: 30 10 50 40 60 80 90\ncount=7 sum=613 min=80 max=100 present=1\n');
 const g6=replace(replace(g,'30, 10, 50, 20, 40, 60, 70, 80, 90','72, 3, 19, 45, 9, 80'),'90, 20, 90, 0, 100, 80, 79, 85, 80','49, 50, 79, 80, 0, 100');
 run('g6',g6,'low IDs: 72 9\ncount=2 sum=49 min=0 max=49 present=1\nmiddle IDs: 3 19\ncount=2 sum=129 min=50 max=79 present=1\nhigh IDs: 45 80\ncount=2 sum=180 min=80 max=100 present=1\n');
 run('gwrong',replace(g6,'0, 50, 80','0, 51, 80'),'low IDs: 72 9\ncount=2 sum=49 min=0 max=49 present=1\nmiddle IDs: 19\ncount=1 sum=79 min=79 max=79 present=1\nhigh IDs: 45 80\ncount=2 sum=180 min=80 max=100 present=1\n');
 const j=src('gpu-join'),pairs='20 44 0\n30 7 90\n30 12 90\n40 2 100\n50 7 90\n50 12 90\n60 400 80\n70 300 79\n90 400 80\n';
 run('j',j,pairs+'pairs=9\n');
 run('jnew',replace(j,'20,0,90,100','88,0,90,100'),'10 9 88\n'+pairs+'pairs=10\n');
 let j3=j;for(const [from,to] of [['10,20,30,40,50,60,70,80,90','3,7,20'],['20,0,90,100,90,80,79,85,80','100,0,0'],['2,7,9,12,44,300,400','2,5,20'],['100,90,88,90,0,79,80','0,100,0']])j3=replace(j3,from,to);
 run('j3',j3,'3 5 100\n7 2 0\n7 20 0\n20 2 0\n20 20 0\npairs=5\n');
 run('jwrong',replace(j3,'ls[i] == rs[j]','ls[i] == rs[j] && ls[i] != 0'),'3 5 100\npairs=1\n');
 run('jbadorder',replace(j3,'3,7,20','7,3,20'),null,true);
 console.log('PASS optional Part 12 exact editable C17 bytes: '+cases+' original, changed, empty/no-match, boundary, malformed-input and wrong-result cases ('+cc+'); no GPU execution');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
