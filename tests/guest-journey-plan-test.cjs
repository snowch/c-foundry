const assert=require('node:assert/strict');
const {createGuestJourney}=require('./guest-journey-plan.cjs');
(async()=>{
 const full=createGuestJourney('c'),architecture=createGuestJourney('c','architecture'),tinydb=createGuestJourney('c','tinydb');
 assert.deepEqual(full.expected,['bootstrap','simd-foundations','performance','architecture','tinydb','manual','archive']);
 assert.deepEqual(architecture.expected,['bootstrap','simd-foundations','performance','architecture','manual']);
 assert.deepEqual(tinydb.expected,['bootstrap','tinydb','archive']);
 assert.deepEqual([...new Set([...architecture.expected,...tinydb.expected])].sort(),[...full.expected].sort());
 assert.deepEqual(architecture.expected.filter(s=>tinydb.expected.includes(s)),['bootstrap']);
 assert.deepEqual(createGuestJourney('go').expected,['bootstrap','archive']);
 for(const args of [['c','smoke'],['go','tinydb'],['invalid','all'],['c','constructor']])assert.throws(()=>createGuestJourney(...args),/Unknown guest journey/);
 const stages=['bootstrap','simd-foundations','performance','architecture','tinydb','manual','archive'];
 assert.deepEqual(createGuestJourney('c','simd').expected,['bootstrap','simd-foundations']);
 for(const mode of ['all','architecture','tinydb','simd']){
  const calls=[],journey=createGuestJourney('c',mode,()=>123);
  for(const stage of stages)await journey.run(stage,async()=>calls.push(stage));
  journey.verify();
  assert.deepEqual(calls,journey.expected);
  assert.deepEqual(journey.report().completed,journey.expected);
  assert.ok(journey.report().stages.every(s=>s.status==='success'&&s.elapsedMs===0));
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
