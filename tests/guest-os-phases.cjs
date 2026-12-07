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
  timeout:cc==='clang'&&tool==='loopback'&&phase==='core'?600000:420000, fields:{compiler:cc,phase}, markers:[...markers]
 })));
}
function assertPhase(lines,markers){
 assert.deepEqual(lines.filter(line=>line.startsWith('PASS ')),markers,'Exact ordered current OS phase markers required');
}
async function verifyGuestOsPhases(send,frame,report,cc,file='test-results/os-guest.json',runStage=runTinydbStage){
 for(const {label,command,timeout,fields,markers} of guestOsPhases(cc))
  await runStage(send,frame,report,label,command,timeout,fields,file,lines=>assertPhase(lines,markers));
}
// All eleven previously required POSIX commands per compiler remain in
// their original order, with the same guest command, timeout and evidence
// assertion. These checkers use independent temporary workspaces.
async function verifyGuestOsChecks(send,frame,report,cc,file='test-results/os-guest.json',runStage=runTinydbStage){
 assert.ok(['gcc','clang'].includes(cc),'Unknown guest compiler');
 await runStage(send,frame,report,'os_processes_'+cc,'python3 -u tools/check_os_processes.py --compiler '+cc,180000,{compiler:cc},file,lines=>{
     for(const marker of ['PASS E2 independent original/edit: os-processes-1','PASS E2 independent original/edit: os-processes-2','PASS E2 controlled fork/exec failure and truncated pipe rejection','PASS E2 signal child rejection and removed WIFEXITED guard: os-processes-1','PASS E2 signal child rejection and removed WIFEXITED guard: os-processes-2'])assert.equal(lines.filter(line=>line===marker).length,1);
 });
 await runStage(send,frame,report,'os_fd_io_'+cc,'python3 -u tools/check_os_fd_io.py --compiler '+cc,240000,{compiler:cc},file,lines=>{
     for(const marker of ['PASS E2.2 actual pipe original/edit, short reads, EOF and invalid descriptor','PASS E2.2 scripted write original/edit and literal accepted bytes','PASS E2.2 five safe wrong-offset/interruption/partial/status/zero mutations rejected','PASS E2.2 actual short-positive truncated frame and wrong-read-advance rejection','PASS E2.2 exact symbolic success/EIO/EAGAIN result and wrong-error rejection'])assert.equal(lines.filter(line=>line===marker).length,1);
 });
 await runStage(send,frame,report,'os_mapping_'+cc,'python3 -u tools/check_os_mapping.py --compiler '+cc,240000,{compiler:cc},file,lines=>{
     for(const marker of ['PASS E2.3 shared mapping original/edit and bounded rejections','PASS E2.3 actual mapping and synchronization failures','PASS E2.3 private original/edit and shared discriminator','PASS E2.3 actual learner CLI accepts both edits, rejects wrong bytes, preserves sources'])assert.equal(lines.filter(line=>line===marker).length,1);
 });
 await verifyGuestOsPhases(send,frame,report,cc,file,runStage);
}
module.exports={guestOsPhases,assertPhase,verifyGuestOsPhases,verifyGuestOsChecks};
