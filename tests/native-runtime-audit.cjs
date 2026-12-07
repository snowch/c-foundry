// Standalone #160 native-only source and controlled handler audit.
// Does not import pending P0/G/P2, simulate guest success, or claim actual
// browser/guest or assistive-device qualification. Exact current base UX.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const file='docs/course-audit/native-runtime.json';
require('./native-standalone-coverage.cjs');
const scopes={
 'native-pilot':{route:'63 exact in-lesson native editor routes, including scoped four local-db-service private companion paths',evidence:['tests/native-pilot-runtime-fixtures.cjs','tests/native-companion-runtime-fixtures.cjs','tests/native-exchange.cjs','tests/native-example-worker.py','tests/native-companion-worker.py','tests/native-lesson-guest.cjs','tests/native-companion-guest.cjs']},
 'native-rollout':{route:'os-mapping/1–2, threads/1–3, coordination/1–3 exact selected source/header routes',evidence:['tests/native-rollout-runtime-fixtures.cjs','tests/native-rollout-worker.py','tests/native-rollout-guest.cjs']}
};
const regions=[
 ['native-pilot','dist/readings.js','  const pilotEdits=','  function helpLab'],
 ['native-rollout','dist/readings.js','    const tryChange =','    const diagram ='],
 ['native-pilot','dist/browser-linux.js','  function start(','  const sourceKey'],
 ['native-pilot','dist/browser-linux.js','  // Shared browser draft ownership.','  const sourceTools'],
 ['native-pilot','dist/browser-linux.js','  // Pilot lesson results remain','  function tsanPage'],
 ['native-pilot','dist/linux/terminal.mjs','let transcript=', 'const notify='],
 ['native-pilot','dist/linux/terminal.mjs',"  for(const kind of ['9p-create'",'  term.onData'],
 ['native-pilot','dist/linux/terminal.mjs','// Native worked examples use the same v86 file exchange','boot();'],
 ['native-pilot','dist/linux/native-exchange.mjs'],
 ['native-pilot','tools/local-linux/native_example_worker.py'],
 ['native-pilot','tools/local-linux/native_companion.py'],
 ['native-pilot','tools/local-linux/init'],
];
// Retain prior exact native field/state families. The authored source rows
// use the original bounded expression grammar, not a count of user claims.
const emission=/(textContent|innerHTML|innerText|\bstatus\s*\(|\b(?:error|toast|outputContext|archiveStatus|reportDelay|reportDraftSave|state|stop|confirm|prompt|notify|print|echo|printf)\s*\(|\b(?:raise|throw)\s|new Error|message\s*:|\b(?:aria-|title\s*=|placeholder\s*=|role\s*=)|\.(?:hidden|disabled|readOnly|inert|open|focus|showModal|returnValue|dataset|value|checked)\b|setAttribute|removeAttribute|toggleAttribute|postMessage|\b(?:ready|pending|uploading|restoreUploadFailed|pagerReady|pagerClosing|findBusy|downloading|cancelling|restarting)\s*[:=]|\b(?:labels|notes|stagedAvailability|stagedStatus|offlineAction|offlineBadge|offlineAvailability|version|status|phase|diagnostics|warning)\s*[:=]|\bstatus\s+\=|\b(?:LAB_READY|LAB_EXCHANGE_FAILED|__FOUNDRY_EXPORT__)\b|<button|const (?:markup|panel)|['"`])/;
const expected={
 'native-pilot':'source-load-failed source-retry-ready draft-saved session-draft preparing boot-failed retry-boot request-sent stale-progress-rejected building running invalid-result-rejected shared-draft-after-run parent-watchdog-retry private-cancelling unconfirmed-retry-ready stale-result-ignored contradictory-build-rejected contradictory-run-rejected cancelled-retry-ready compiler-failed stop-kept stop-ended companion-ready companion-cancel-before-submit companion-original companion-cancelling companion-cancel-kept companion-cold companion-progress companion-reference companion-cancel-unconfirmed companion-warm companion-late-unaccepted companion-accepting companion-candidate-mismatch companion-candidate-missing companion-candidate-final-mismatch',
 'native-rollout':'header-sync-source-failed header-loaded header-draft header-current-request header-retry header-starter-request header-cancel-kept'
};
function slice(text,start,end){
 const a=start===undefined?0:text.indexOf(start);assert.ok(a>=0,'Missing source boundary '+start);
 const b=end===undefined?text.length:text.indexOf(end,a+(start??'').length);assert.ok(b>a,'Missing source boundary '+end);
 return {text:text.slice(a,b),line:text.slice(0,a).split('\n').length};
}
function sourceRows(reader=read){
 const rows=[],digests=[],keys=new Set();
 for(const [scope,path,start,end] of regions){
  const r=slice(reader(path),start,end);
  digests.push({scope,path,start:start??null,end:end??null,sha256:sha(r.text)});
  r.text.split('\n').forEach((line,i)=>{
   if(!line.trim()||/^\s*(?:\/\/|#\s|\/\*)/.test(line)||!emission.test(line))return;
   const field='line '+(r.line+i),key=JSON.stringify([scope,path,field]);assert.ok(!keys.has(key),key);keys.add(key);
   rows.push({scope,path,field,value:line.trim()});
  });
 }
 return {digests,rows};
}
async function controlled(){
 const values=[],keys=new Set();
 const add=(scope,state,field,value)=>{
  assert.ok(scopes[scope]&&value!==undefined);const key=JSON.stringify([scope,state,field]);assert.ok(!keys.has(key),key);keys.add(key);
  values.push({scope,state,field,value});
 };
 await require('./native-pilot-runtime-fixtures.cjs')(read,add);
 await require('./native-rollout-runtime-fixtures.cjs')(read,add);
 await require('./native-companion-runtime-fixtures.cjs')(read,add);
 for(const [scope,names] of Object.entries(expected)){
  const states=new Set(values.filter(r=>r.scope===scope).map(r=>r.state));
  assert.deepEqual([...states].sort(),names.split(' ').sort(),'missing exact native state family '+scope);
  for(const state of states){const fields=values.filter(r=>r.scope===scope&&r.state===state);assert.ok(fields.length>=5,'missing actual controlled field group');}
 }
 return values;
}
async function main(){
 const source=sourceRows(),actual={scope:'Standalone #160 exact native authored source and controlled handler inventory; not an actual guest result',scopes,source,controlled:await controlled()};
 if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(actual,null,2)+'\n');
 const prior=JSON.parse(read(file));assert.deepEqual(prior,actual,'Native runtime inventory changed; review exact source/state differences');
 const omitted=structuredClone(prior);omitted.controlled.pop();assert.throws(()=>assert.deepEqual(omitted,actual));
 const altered=structuredClone(prior);altered.source.rows[0].value+=' changed';assert.throws(()=>assert.deepEqual(altered,actual));
 for(const def of regions){
  const [scope,path,start,end]=def,original=read(path),r=slice(original,start,end);
  const changed=original.replace(r.text,r.text+'\n/* independent source boundary mutation */\n');
  assert.notEqual(sha(slice(changed,start,end).text),sha(r.text));
 }
 for(const evidence of Object.values(scopes).flatMap(x=>x.evidence))assert.ok(fs.existsSync(evidence),'missing native evidence '+evidence);
 console.log('PASS native-only runtime inventory',source.rows.length,'authored expressions',actual.controlled.length,'actual controlled fields',regions.length,'source regions; omission/mutation controls; no guest result');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
