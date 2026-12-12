const assert=require('node:assert/strict');
const {createGuestJourney}=require('./guest-journey-plan.cjs');
const {verifyGuestOsChecks}=require('./guest-os-phases.cjs');
const {readFileSync}=require('node:fs');
const path=require('node:path');
(async()=>{
 const full=createGuestJourney('c'),architecture=createGuestJourney('c','architecture'),tinydb=createGuestJourney('c','tinydb');
 assert.deepEqual(full.expected,['bootstrap','simd-foundations','performance','os','architecture','tinydb','manual','archive']);
 assert.deepEqual(architecture.expected,['bootstrap','simd-foundations','performance','os','architecture','manual']);
 assert.deepEqual(tinydb.expected,['bootstrap','tinydb','archive']);
 // Every full journey stage remains required. The bootstrap is deliberately
 // repeated, all other stages execute exactly once across the hosted modes.
 const hostedModes=['simd','performance','os-gcc','os-clang','machine','tinydb-learner','tinydb-reference'];
 const hosted=hostedModes.map(mode=>createGuestJourney('c',mode).expected);
 assert.deepEqual(hosted,[['bootstrap','simd-foundations'],['bootstrap','performance'],['bootstrap','os'],['bootstrap','os'],
  ['bootstrap','architecture','manual'],['bootstrap','tinydb','archive'],['bootstrap','tinydb-reference']]);
 const covered=[...full.expected,'tinydb-reference'];
 const counts=Object.fromEntries(covered.map(stage=>[stage,hosted.flat().filter(s=>s===stage).length]));
 // The os stage runs once per compiler job; each runs only its own compiler (checked below).
 assert.deepEqual(counts,{bootstrap:7,'simd-foundations':1,performance:1,os:2,architecture:1,tinydb:1,'tinydb-reference':1,manual:1,archive:1});
 assert.deepEqual([...new Set(hosted.flat())].sort(),covered.sort());
 assert.deepEqual(createGuestJourney('go').expected,['bootstrap','archive']);
 for(const args of [['c','smoke'],['go','tinydb'],['go','os'],['invalid','all'],['c','constructor']])assert.throws(()=>createGuestJourney(...args),/Unknown guest journey/);
 const stages=['bootstrap','simd-foundations','performance','os','architecture','tinydb','tinydb-reference','manual','archive'];
 assert.deepEqual(createGuestJourney('c','simd').expected,['bootstrap','simd-foundations']);
 for(const mode of ['all','architecture',...hostedModes]){
  const calls=[],journey=createGuestJourney('c',mode,()=>123);
  for(const stage of stages)await journey.run(stage,async()=>calls.push(stage));
  journey.verify();
  assert.deepEqual(calls,journey.expected);
  assert.deepEqual(journey.report().completed,journey.expected);
  assert.ok(journey.report().stages.every(s=>s.status==='success'&&s.elapsedMs===0));
 }
 // Execute the actual performance/OS runner callback source with a recording
 // guest transport, using the real stage selector. This fixture checks runtime
 // selection/command dispatch (not guest execution); the OS host tests check
 // actual marker outputs, and hosted jobs still execute every real command.
 const runner=readFileSync(path.join(__dirname,'self-hosted-linux.cjs'),'utf8');
 const start=runner.indexOf("await journey.run('performance',async()=>{");
 const end=runner.indexOf("await journey.run('architecture',async()=>{",start);
 assert.ok(start>=0&&end>start);
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const runSelected=new AsyncFunction('journey','mode','send','frame','runTinydbStage','verifyGuestOsChecks','console',runner.slice(start,end));
 const performanceLabels=['performance_gcc','performance_d2_gcc','advanced_c_gcc',
  'performance_clang','performance_d2_clang','advanced_c_clang','restored_object_pilot_controls'];
 const osLabels=['gcc','clang'].flatMap(cc=>[
  'os_processes','os_fd_io','os_mapping','os_e24_core','os_e24_run_only_readiness',
  'os_e24_run_only_ipc','os_e24_learner_cli_readiness','os_e24_learner_cli_ipc',
  'os_loopback_core','os_loopback_run_only','os_loopback_learner_cli'].map(label=>label+'_'+cc));
 for(const mode of ['all','architecture','tinydb',...hostedModes]){
  const journey=createGuestJourney('c',mode);
  const dispatched=[];
  const record=async(_send,_frame,_report,label,_command,_timeout,_fields,file,verify)=>{
   assert.equal(typeof verify,'function');
   dispatched.push([label,file]);
  };
  for(const stage of stages.slice(0,2))await journey.run(stage,async()=>{});
  await runSelected(journey,mode,null,null,record,
   (send,frame,report,cc)=>verifyGuestOsChecks(send,frame,report,cc,undefined,record),{log(){}});
  for(const stage of stages.slice(4))await journey.run(stage,async()=>{});
  journey.verify();
  const perf=['all','architecture','performance'].includes(mode);
  const osCompilers=['all','architecture','os'].includes(mode)?['gcc','clang']:mode==='os-gcc'?['gcc']:mode==='os-clang'?['clang']:[];
  assert.deepEqual(dispatched,[
   ...(perf?performanceLabels.map(label=>[label,'test-results/performance-guest.json']):[]),
   ...osLabels.filter(label=>osCompilers.includes(label.split('_').at(-1))).map(label=>[label,'test-results/os-guest.json'])
  ]);
 }
 // Each individual hosted shard rejects incomplete or failed actual callbacks.
 for(const mode of hostedModes){
  const empty=createGuestJourney('c',mode);
  empty.begin('bootstrap');empty.complete();
  assert.throws(()=>empty.verify(),/Missing guest stage/);
  const broken=createGuestJourney('c',mode);
  broken.begin('bootstrap');broken.complete();
  await assert.rejects(broken.run(broken.expected[1],async()=>{throw Error('intentional shard failure');}),/intentional shard failure/);
  assert.throws(()=>broken.verify(),/Missing guest stage/);
 }
 const missed=createGuestJourney('c','architecture');missed.begin('bootstrap');missed.complete();
 assert.throws(()=>missed.verify(),/Missing guest stage/);
 await assert.rejects(missed.run('manual',async()=>{}),/Unexpected/);
 await assert.rejects(missed.run('typo',async()=>{}),/Unknown guest stage/);
 const failed=createGuestJourney('c','tinydb');
 await assert.rejects(failed.run('bootstrap',async()=>{throw Error('intentional failure');}),/intentional failure/);
 assert.equal(failed.report().stages[0].status,'failure');assert.deepEqual(failed.report().completed,[]);
 assert.throws(()=>failed.verify(),/Missing guest stage/);
 console.log('PASS full guest stage coverage, actual performance/OS callback dispatch fixture, independent shard selection, exact completion, unknown/missing/out-of-order/failing stage controls');
})().catch(error=>{console.error(error);process.exitCode=1});
