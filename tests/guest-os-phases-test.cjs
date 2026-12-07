// Verify actual host stdout of the historical full commands and separated
// contracts, plus fail-closed marker checks and exact guest invocation order.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {guestOsPhases,assertPhase,verifyGuestOsPhases,verifyGuestOsChecks}=require('./guest-os-phases.cjs');

function check(args){
 const r=spawnSync('python3',['-u',...args],{encoding:'utf8',timeout:120000});
 assert.equal(r.error,undefined);
 assert.equal(r.status,0,r.stderr);
 assert.equal(r.stderr,'');
 return r.stdout.trim().split('\n');
}
(async()=>{
 const compilers=process.argv.slice(2);
 for(const cc of compilers.length?compilers:['gcc']){
  const phases=guestOsPhases(cc);
  const required=[
   ['e24','core'],['e24','run-only-readiness'],['e24','run-only-ipc'],
   ['e24','learner-cli-readiness'],['e24','learner-cli-ipc'],
   ['loopback','core'],['loopback','run-only'],['loopback','learner-cli']
  ];
  assert.deepEqual(phases.map(p=>p.command),required.map(([tool,phase])=>'python3 -u tools/check_os_'+tool+'.py --compiler '+cc+' --phase '+phase));
  assert.deepEqual(phases.map(p=>p.label),required.map(([tool,phase])=>'os_'+tool+'_'+phase.replaceAll('-','_')+'_'+cc));
  assert.deepEqual(phases.map(p=>p.timeout),required.map(([tool,phase])=>cc==='clang'&&tool==='loopback'&&phase==='core'?600000:420000));
  assert.deepEqual(phases.map(p=>p.fields),required.map(([,phase])=>({compiler:cc,phase})));
  assert.equal(new Set(phases.map(p=>p.label)).size,required.length);
  const actual=phases.map(p=>{
   const output=check(p.command.split(' ').slice(2));
   assertPhase(output,p.markers);
   assert.throws(()=>assertPhase(output.slice(1),p.markers),/Exact ordered/);
   assert.throws(()=>assertPhase([...output,output[0]],p.markers),/Exact ordered/);
   assert.throws(()=>assertPhase(['PASS wrong result',...output.slice(1)],p.markers),/Exact ordered/);
   if(output.length>1)assert.throws(()=>assertPhase([...output].reverse(),p.markers),/Exact ordered/);
   return output;
  });
  // The old aggregate CLI marker was emitted after both Run Only and edited
  // accept/reject/source checks. Expand it only after every exact phase passes.
  const e24Full=check(['tools/check_os_e24.py','--compiler',cc]);
  assert.deepEqual(e24Full,[...actual[0],
   'PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources']);
  assert.deepEqual(actual.slice(1,5).flat(),[
   'PASS E2.4 actual edited Run Only and preserved sources: readiness',
   'PASS E2.4 actual edited Run Only and preserved sources: ipc',
   'PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources: readiness',
   'PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources: ipc'
  ]);
  const e3Full=check(['tools/check_os_loopback.py','--compiler',cc]);
  assert.deepEqual(e3Full,[...actual[5],...actual[7]]);
  assert.deepEqual(actual[6],['PASS E3 actual edited Run Only and preserved sources']);
  const seen=[];
  await verifyGuestOsPhases(null,null,{},cc,'unused',async(_send,_frame,_report,label,command,timeout,fields,_file,verify)=>{
   const expected=phases[seen.length];
   assert.deepEqual({label,command,timeout,fields},{label:expected.label,command:expected.command,timeout:expected.timeout,fields:expected.fields});
   verify(actual[seen.length]);seen.push(label);
  });
  assert.deepEqual(seen,phases.map(p=>p.label));
  let failed=0;
  await assert.rejects(verifyGuestOsPhases(null,null,{},cc,'unused',async(_send,_frame,_report,_label,_command,_timeout,_fields,_file,verify)=>{
   failed++;verify([]);
  }),/Exact ordered/);
  assert.equal(failed,1,'No later phase after failed evidence');
  // Exercise the same complete sequence used by the actual selected OS
  // stage. Host checker stdout is real; only the guest transport is replaced.
  const core=[
   {label:'os_processes_'+cc, command:'python3 -u tools/check_os_processes.py --compiler '+cc,timeout:180000,fields:{compiler:cc}},
   {label:'os_fd_io_'+cc, command:'python3 -u tools/check_os_fd_io.py --compiler '+cc,timeout:240000,fields:{compiler:cc}},
   {label:'os_mapping_'+cc, command:'python3 -u tools/check_os_mapping.py --compiler '+cc,timeout:240000,fields:{compiler:cc}}
  ];
  const all=[...core,...phases];
  const outputs=[...core.map(p=>check(p.command.split(' ').slice(2))),...actual];
  const allSeen=[];
  await verifyGuestOsChecks(null,null,{},cc,undefined,async(_send,_frame,_report,label,command,timeout,fields,file,verify)=>{
   const expected=all[allSeen.length],lines=outputs[allSeen.length];
   assert.deepEqual({label,command,timeout,fields},{label:expected.label,command:expected.command,timeout:expected.timeout,fields:expected.fields});
   assert.equal(file,'test-results/os-guest.json');
   verify(lines);
   // Every required original/edit, wrong-result, Run Only and CLI marker
   // must still reject omission, duplication and unrelated evidence.
   for(const marker of lines.filter(line=>line.startsWith('PASS '))){
    assert.throws(()=>verify(lines.filter(line=>line!==marker)));
    assert.throws(()=>verify([...lines,marker]));
   }
   assert.throws(()=>verify(['PASS unrelated result']));
   allSeen.push(label);
  });
  assert.deepEqual(allSeen,all.map(p=>p.label));
  assert.equal(new Set(allSeen).size,11);
  for(const failAt of [0,2,3,10]){
   let invoked=0;
   await assert.rejects(verifyGuestOsChecks(null,null,{},cc,undefined,async(_send,_frame,_report,_label,_command,_timeout,_fields,_file,verify)=>{
    const index=invoked++;
    verify(index===failAt?[]:outputs[index]);
   }));
   assert.equal(invoked,failAt+1,'No later OS contract after failed evidence');
  }
  await assert.rejects(verifyGuestOsChecks(null,null,{},'unknown'),/Unknown guest compiler/);
  for(const tool of ['e24','loopback']){
   for(const flags of [['--phase','unknown'],['--phase','core','--learner-edited']]){
    const r=spawnSync('python3',['tools/check_os_'+tool+'.py','--compiler',cc,...flags],{encoding:'utf8'});
    assert.equal(r.status,2);
    assert.equal(r.stdout,'');
   }
  }
  console.log('PASS '+cc+' all eleven actual checker outputs, original full and separate OS core, Run Only and learner CLI phase evidence; missing/duplicate/wrong/out-of-order and fail-closed controls');
 }
})().catch(error=>{console.error(error);process.exitCode=1});
