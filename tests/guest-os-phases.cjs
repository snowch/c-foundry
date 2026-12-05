// Keep actual OS contracts separately framed on the emulated CPU. The default
// native checkers still run their complete suites in a single invocation.
const assert=require('node:assert/strict');
const {runTinydbStage}=require('./tinydb-guest-evidence.cjs');

const e24Core=[
 ...['os-readiness-1','os-readiness-2','os-readiness-3','os-ipc-1','os-ipc-2','os-ipc-3'].map(id=>'PASS E2.4 original and literal edit: '+id),
 'PASS E2.4 independent retry failure and boundedness oracle',
 'PASS E2.4 independent framing oracle on both decoder copies',
 'PASS E2.4 independent resource ownership and failed publication oracle'
];
const e3Core=[
 ...['os-loopback-1','os-loopback-2','os-loopback-3'].map(id=>'PASS E3 original and literal edit: '+id),
 'PASS E3 independent endpoint, frame, timeout and acquired-descriptor oracle; five safe wrong-result controls'
];

const plans=[
 {tool:'e24', phases:[
  ['core',e24Core],
  ['run-only-readiness',['PASS E2.4 actual edited Run Only and preserved sources: readiness']],
  ['run-only-ipc',['PASS E2.4 actual edited Run Only and preserved sources: ipc']],
  ['learner-cli-readiness',['PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources: readiness']],
  ['learner-cli-ipc',['PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources: ipc']]
 ]},
 {tool:'loopback', phases:[
  ['core',e3Core],
  ['run-only',['PASS E3 actual edited Run Only and preserved sources']],
  ['learner-cli',['PASS E3 actual edited CLI accepts all documented changes, rejects wrong result, preserves sources']]
 ]}
];

function guestOsPhases(cc){
 assert.ok(['gcc','clang'].includes(cc),'Unknown guest compiler');
 return plans.flatMap(({tool,phases})=>phases.map(([phase,markers])=>({
  label:'os_'+tool+'_'+phase.replaceAll('-','_')+'_'+cc,
  command:'python3 -u tools/check_os_'+tool+'.py --compiler '+cc+' --phase '+phase,
  timeout:420000, fields:{compiler:cc,phase}, markers:[...markers]
 })));
}
function assertPhase(lines,markers){
 assert.deepEqual(lines.filter(line=>line.startsWith('PASS ')),markers,'Exact ordered current OS phase markers required');
}
async function verifyGuestOsPhases(send,frame,report,cc,file='test-results/performance-guest.json',runStage=runTinydbStage){
 for(const {label,command,timeout,fields,markers} of guestOsPhases(cc))
  await runStage(send,frame,report,label,command,timeout,fields,file,lines=>assertPhase(lines,markers));
}
module.exports={guestOsPhases,assertPhase,verifyGuestOsPhases};
