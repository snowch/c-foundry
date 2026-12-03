const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),{JSDOM}=require('jsdom');
const base='88964e850be6bf096f764e3b430441177efa9aed',file='docs/course-audit/shared-setup.json';
function inventory({baseline=false,mutation=null}={}){
 function read(path){
  let text=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');
  if(mutation&&mutation[0]===path){assert.ok(text.includes(mutation[1]));text=text.replace(mutation[1],mutation[2]);}return text;
 }
 const html=read('dist/index.html'),dom=new JSDOM(html,{url:'https://example.test/#/setup',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.confirm=()=>true;w.scrollTo=()=>{};w.Worker=class{postMessage(){}terminate(){}};
 for(const name of ['material-symbols','lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app','lab-hub','course-presentation'].filter(name=>!(baseline&&(name==='part10'||name==='part11'))))w.eval(read('dist/'+name+'.js'));
 assert.equal(d.querySelector('#setup-view').hidden,false);
 function add(source,field,value,section){
  value=String(value).trim();if(!value)return;
  const key=JSON.stringify([source,field]);assert.ok(!rows[key],key);rows[key]={source,field,section,value};
 }
 let section='Introduction';
 function walk(node,path,source='dist/index.html'){
  if(node.nodeType===w.Node.TEXT_NODE){add(source,path,node.textContent,section);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  if(node.tagName==='H2')section=node.textContent;
  for(const attr of ['aria-label','title','href','alt','for'])if(node.hasAttribute(attr))add(source,path+'@'+attr,node.getAttribute(attr),section);
  [...node.childNodes].forEach((child,i)=>walk(child,path+'/'+child.nodeName.toLowerCase()+'['+i+']',source));
 }
 walk(d.querySelector('#setup-view'),'#/setup');
 add('dist/index.html','#/setup/document-title',d.title,'Introduction');
 section='Save and resume (Linux backup panel)';
 walk(d.querySelector('.linux-backup'),'#/linux/backup');
 const terminal=new JSDOM(read('dist/linux/index.html')),upload=terminal.window.document.querySelector('#upload');
 assert.ok(upload);
 walk(upload.closest('details'),'guest upload','dist/linux/index.html');
 if(upload.disabled)add('dist/linux/index.html','guest upload initially disabled','disabled',section);
 terminal.window.close();
 const handler=read('dist/linux/terminal.mjs');
 const capacity=handler.match(/file\.size\s*>\s*([^)]+)\)\s*throw Error\('([^']+)'\)/);
 assert.ok(capacity);add('dist/linux/terminal.mjs','upload limit expression',capacity[1],section);add('dist/linux/terminal.mjs','upload over-limit feedback',capacity[2],section);
 const pending=handler.match(/status\('([^']*Uploading files[^']*)'\)/);if(pending)add('dist/linux/terminal.mjs','fresh upload pending feedback',pending[1],section);
 const success=handler.match(/'File uploaded to \/root\.'/);
 if(success)add('dist/linux/terminal.mjs','single upload confirmation',success[0].slice(1,-1),section);
 const batch=handler.match(/'Uploaded to \/root: ' \+ confirmed\.join\(', '\) \+ '\.'/);
 if(batch)add('dist/linux/terminal.mjs','batch upload confirmation','Uploaded to /root: {confirmed filenames}.',section);
 for(const [field, pattern] of [
  ['upload copy failure', /Error\('(Could not upload )' \+ destination \+ '([^']+)'\)/],
  ['upload confirmation timeout', /status\('(Linux is still confirming )' \+ destination \+ '([^']+)'\)/],
 ]){
  const message=handler.match(pattern);
  if(message)add('dist/linux/terminal.mjs',field,message[1]+'{destination}'+message[2],section);
 }

 // Exact authored source guide: paragraphs, headings, each command line.
 const guide=read('docs/browser-linux.md');let current='Introduction',index=0;
 for(const block of guide.split(/\n\s*\n/)){
  if(/^#+ /.test(block)){current=block.trim();index=0;add('docs/browser-linux.md',current+'/heading',block,current);continue;}
  if(block.startsWith('```')){for(const [i,line] of block.split('\n').entries())if(!line.startsWith('```'))add('docs/browser-linux.md',current+'/block-'+index+'/code-'+i,line,current);}
  else add('docs/browser-linux.md',current+'/block-'+index,block.replace(/\n\s*/g,' '),current);
  index++;
 }
 // Guide claims about the backup commands are pinned to the actual runtime.
 for(const id of ['linux-setup','linux-save','linux-restore']){
  const command=d.getElementById(id).textContent;add('dist/browser-linux.js',id,command,'Runtime backup and readiness');
  if(id!=='linux-setup')assert.ok(guide.includes(command),'Guide command does not match '+id);
 }
 const readme=read('README.md').split('## Shared course controls and offline access')[1].split('\n## ')[0];
 for(const [i,line] of readme.split(/\n\s*\n/).entries())add('README.md','offline-guide/'+i,line,'Offline setup');
 dom.window.close();return rows;
}
function rationale(row){
 if(row.source==='dist/browser-linux.js')return 'Keep the actual prepared guest command and archive export/restore operations aligned with the guide.';
 if(row.section.includes('Offline')||row.section.includes('offline')||row.source==='README.md')return 'Distinguish an online first download, verified offline runtime, browser storage limits, external references and separate learner backups.';
 if(row.section.includes('documentation')||row.section.includes('tooling'))return 'Use actual included manuals/pager, precise optional tooling limits and no physical timing or durability claims.';
 if(row.section.includes('Linux')||row.section.includes('Save and resume')||row.section.includes('Save before closing'))return 'Verify actual guest target, installed tools, on-demand launch, explicit source transfer and temporary guest storage/recovery.';
 if(row.section.includes('workspace'))return 'Separate local Wasm compilation, run-local files, learner drafts and explicit persistent workspace file transfer.';
 if(row.section.includes('project')||row.section.includes('Projects'))return 'State bounded model and starter failure scope; no already-complete production database claim.';
 if(row.section.includes('provenance'))return 'Distinguish self-hosted runtime binaries/licences, reproducible source archive and hosted developer validation.';
 return 'Retain a novice browser-only introduction with accurate runtime choice and stable navigation.';
}
const disposition=(old,next)=>old===next?'retain':old===null?'add':next===null?'remove':'revise';
function validate(ledger,expected){
 assert.equal(ledger.baseline,base);const recorded={},seen=new Set();
 for(const row of ledger.items){
  const key=JSON.stringify([row.source,row.field]);assert.ok(!seen.has(key),'duplicate '+key);seen.add(key);
  assert.ok(row.original!==null||row.replacement!==null);
  assert.equal(row.section,row.replacementSection??row.originalSection,'section '+key);
  assert.equal(row.original===null,row.originalSection===null);assert.equal(row.replacement===null,row.replacementSection===null);
  assert.equal(row.disposition,disposition(row.original,row.replacement),'decision '+key);
  assert.equal(row.rationale,rationale(row),'rationale '+key);
  if(row.replacement!==null)recorded[key]={source:row.source,field:row.field,section:row.section,value:row.replacement};
 }
 assert.deepEqual(recorded,expected);
}
const current=inventory();
if(process.argv.includes('--write')){
 const old=inventory({baseline:true}),items=[];
 for(const key of new Set([...Object.keys(old),...Object.keys(current)])){
  const row=current[key]||old[key],original=old[key]?.value??null,replacement=current[key]?.value??null;
  items.push({...row,value:undefined,original,replacement,originalSection:old[key]?.section??null,replacementSection:current[key]?.section??null,disposition:disposition(original,replacement),rationale:rationale(row)});
 }
 fs.writeFileSync(file,JSON.stringify({issue:13,baseline:base,scope:'Actual setup route, Browser Linux setup/provenance guide, README offline guidance, exact runtime backup commands. Narrow actual Linux backup panel and guest upload labels/capacity included; other runtime dialogs and individual Linux route states remain separate.',items},null,2)+'\n');
}else{
 const ledger=JSON.parse(fs.readFileSync(file,'utf8'));validate(ledger,current);
 if(process.argv.includes('--baseline')){
  const old=inventory({baseline:true}),mapping={};for(const row of ledger.items)if(row.original!==null)mapping[JSON.stringify([row.source,row.field])]={source:row.source,field:row.field,section:row.originalSection,value:row.original};
  assert.deepEqual(mapping,old);
 }
 for(const mutation of [
  ['dist/index.html','The complete download is large','Unreviewed download claim'],
  ['dist/index.html','Restore a downloaded work backup','Unreviewed restore label'],
  ['docs/browser-linux.md','The self-hosted image includes the selected course manual pages.','Unreviewed manual availability'],
  ['dist/linux/terminal.mjs','32*1024*1024','33*1024*1024'],
  ['dist/linux/terminal.mjs','Uploading files to Linux…','Uploading files differently…'],
  ['dist/linux/terminal.mjs','Check the destination in Linux.','Unreviewed upload failure.'],
  ['dist/index.html','Check the downloaded archive before ending the old guest.','Unreviewed backup instructions'],
 ])assert.notDeepEqual(inventory({mutation}),current,mutation[1]);
 const changed=ledger.items.findIndex(r=>r.disposition==='revise');assert.ok(changed>=0);
 for(const [key,value,regex] of [['disposition','unreviewed',/decision/],['rationale','placeholder',/rationale/]]){
  const copy=structuredClone(ledger);copy.items[changed][key]=value;assert.throws(()=>validate(copy,current),regex);
 }
 const duplicate=structuredClone(ledger);duplicate.items.push(duplicate.items[changed]);assert.throws(()=>validate(duplicate,current),/duplicate/);
}
console.log('PASS setup route and guide: '+Object.keys(current).length+' reconciled fields, commands and links');
