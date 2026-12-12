// Exact coverage for the independent real-guest journeys. The local default
// retains the historical full sequential journey. Hosted shards repeat only
// the actual source-transfer/compiler bootstrap in separate disposable guests.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');

const plans=Object.freeze({
 c:Object.freeze({
  all:Object.freeze(['bootstrap','simd-foundations','performance','os','architecture','tinydb','manual','archive']),
  // Retain the former all-architecture diagnostic command for local use.
  architecture:Object.freeze(['bootstrap','simd-foundations','performance','os','architecture','manual']),
  tinydb:Object.freeze(['bootstrap','tinydb','archive']),
  'tinydb-learner':Object.freeze(['bootstrap','tinydb','archive']),
  'tinydb-reference':Object.freeze(['bootstrap','tinydb-reference']),
  simd:Object.freeze(['bootstrap','simd-foundations']),
  performance:Object.freeze(['bootstrap','performance']),
  os:Object.freeze(['bootstrap','os']),
  // Hosted CI runs each compiler's eleven POSIX commands in its own guest.
  'os-gcc':Object.freeze(['bootstrap','os']),
  'os-clang':Object.freeze(['bootstrap','os']),
  machine:Object.freeze(['bootstrap','architecture','manual'])
 }),
 go:Object.freeze({all:Object.freeze(['bootstrap','archive'])})
});

function createGuestJourney(kind,mode='all',now=()=>performance.now()){
 const plan=plans[kind]?.[mode];
 assert.ok(Array.isArray(plan),'Unknown guest journey: '+kind+'/'+mode);
 const completed=[],stages=[];
 let active=null;
 function begin(name){
  assert.equal(active,null,'Guest stage already running');
  assert.equal(name,plan[completed.length],'Unexpected or repeated guest stage');
  active={name,started:now()};
 }
 function finish(status,error){
  assert.ok(active,'No active guest stage');
  const record={name:active.name,status,elapsedMs:Math.round(now()-active.started)};
  if(error)record.error=String(error.message||error);
  stages.push(record);
  if(status==='success')completed.push(active.name);
  active=null;
  console.log('Guest journey stage: '+JSON.stringify(record));
 }
 return {
  expected:[...plan],
  begin,
  complete(){finish('success');},
  async run(name,task){
   // A typo must not silently omit a required journey.
   assert.ok(Object.values(plans[kind]).some(stages=>stages.includes(name)),'Unknown guest stage: '+name);
   if(!plan.includes(name))return;
   begin(name);
   try{await task();finish('success');}
   catch(error){finish('failure',error);throw error;}
  },
  verify(){assert.equal(active,null,'Guest stage did not finish');assert.deepEqual(completed,plan,'Missing guest stage');},
  report(error){
   if(active)finish('failure',error||Error('Guest stage incomplete'));
   return {kind,mode,expected:[...plan],completed:[...completed],stages:[...stages],...(error?{failure:String(error.message||error)}:{})};
  }
 };
}
module.exports={createGuestJourney};
