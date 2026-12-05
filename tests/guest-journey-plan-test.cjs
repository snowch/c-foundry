const assert=require('node:assert/strict');
const {createGuestJourney}=require('./guest-journey-plan.cjs');
(async()=>{
 const full=createGuestJourney('c'),architecture=createGuestJourney('c','architecture'),tinydb=createGuestJourney('c','tinydb');
 assert.deepEqual(full.expected,['bootstrap','simd-foundations','performance','architecture','tinydb','manual','archive']);
 assert.deepEqual(architecture.expected,['bootstrap','simd-foundations','performance','architecture','manual']);
 assert.deepEqual(tinydb.expected,['bootstrap','tinydb','archive']);
 // Every full journey stage remains required. The bootstrap is deliberately
 // repeated, all other stages execute exactly once across the hosted modes.
 const hostedModes=['simd','performance','machine','tinydb-learner','tinydb-reference'];
 const hosted=hostedModes.map(mode=>createGuestJourney('c',mode).expected);
 assert.deepEqual(hosted,[['bootstrap','simd-foundations'],['bootstrap','performance'],
  ['bootstrap','architecture','manual'],['bootstrap','tinydb','archive'],['bootstrap','tinydb-reference']]);
 const covered=[...full.expected,'tinydb-reference'];
 const counts=Object.fromEntries(covered.map(stage=>[stage,hosted.flat().filter(s=>s===stage).length]));
 assert.deepEqual(counts,{bootstrap:5,'simd-foundations':1,performance:1,architecture:1,tinydb:1,'tinydb-reference':1,manual:1,archive:1});
 assert.deepEqual([...new Set(hosted.flat())].sort(),covered.sort());
 assert.deepEqual(createGuestJourney('go').expected,['bootstrap','archive']);
 for(const args of [['c','smoke'],['go','tinydb'],['invalid','all'],['c','constructor']])assert.throws(()=>createGuestJourney(...args),/Unknown guest journey/);
 const stages=['bootstrap','simd-foundations','performance','architecture','tinydb','tinydb-reference','manual','archive'];
 assert.deepEqual(createGuestJourney('c','simd').expected,['bootstrap','simd-foundations']);
 for(const mode of ['all','architecture',...hostedModes]){
  const calls=[],journey=createGuestJourney('c',mode,()=>123);
  for(const stage of stages)await journey.run(stage,async()=>calls.push(stage));
  journey.verify();
  assert.deepEqual(calls,journey.expected);
  assert.deepEqual(journey.report().completed,journey.expected);
  assert.ok(journey.report().stages.every(s=>s.status==='success'&&s.elapsedMs===0));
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
 console.log('PASS full guest stage coverage, independent shard selection, exact completion, unknown/missing/out-of-order/failing stage controls');
})().catch(error=>{console.error(error);process.exitCode=1});
