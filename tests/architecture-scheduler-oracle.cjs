// Independent literal schedules, not a second implementation of the scheduler.
const assert=require('node:assert/strict');
const fixtures={
 'in-order':[[1,5,5],[5,6,6],[6,9,9],[9,10,10]],
 'out-of-order':[[1,5,5],[5,6,6],[2,5,7],[6,7,8]],
 'in-order-edit':[[1,5,5],[5,6,6],[6,9,9],[9,10,10]],
 'out-of-order-edit':[[1,5,5],[5,6,6],[2,5,7],[6,7,8]],
 'in-order-transfer':[[1,3,3],[3,4,4],[4,8,8],[8,9,9]],
 'out-of-order-transfer':[[1,3,3],[3,4,4],[2,6,6],[6,7,7]],
 'in-order-serial':[[1,5,5],[5,6,6],[6,9,9],[9,10,10]],
 'out-of-order-serial':[[1,5,5],[5,6,6],[6,9,9],[9,10,10]]
};
function verify(input,actual){
 const expected=fixtures[input],ids=['A','B','C','D'];
 assert.deepEqual(actual.ops.map(op=>[op.issue,op.ready,op.retire]),expected);
 assert.deepEqual(actual.ops.map(op=>op.id),ids);
 const values=input.endsWith('-edit')?[20,22,9,31]:[7,9,9,18];
 assert.deepEqual(actual.ops.map(op=>op.value),values);
 assert.equal(actual.snapshots.length,expected[3][2]+1);
 for(const [cycle,snapshot] of actual.snapshots.entries()){
  assert.equal(snapshot.cycle,cycle);
  const issue=expected.findIndex(x=>x[0]===cycle),retire=expected.findIndex(x=>x[2]===cycle);
  assert.equal(snapshot.issue,issue<0?null:ids[issue]);
  assert.equal(snapshot.retire,retire<0?null:ids[retire]);
  assert.deepEqual(snapshot.newlyReady,ids.filter((_,i)=>expected[i][1]===cycle));
  assert.deepEqual(snapshot.states.map(row=>row.issue),expected.map(x=>x[0]<=cycle?x[0]:null));
  assert.deepEqual(snapshot.states.map(row=>row.ready),expected.map(x=>x[1]<=cycle?x[1]:null));
  assert.deepEqual(snapshot.states.map(row=>row.retire),expected.map(x=>x[2]<=cycle?x[2]:null));
  assert.deepEqual(snapshot.states.map((row,i)=>row.value),expected.map((x,i)=>x[1]<=cycle?values[i]:null));
  const deps=[[],[0],input.endsWith('-serial')?[1]:[],[1,2]];
  assert.deepEqual(snapshot.states.map(row=>row.status),expected.map((row,i)=>{
   if(cycle>=row[2])return 'retired';
   if(cycle>=row[1])return 'ready, waiting to retire';
   if(cycle===row[0])return 'issuing';
   if(cycle>row[0])return 'in flight';
   return deps[i].every(j=>expected[j][1]<=cycle)?'operands ready, unissued':'waiting for operands';
  }));
  assert.equal(snapshot.result,cycle===expected[3][2]?values[3]:null);
 }
}
module.exports={fixtures,verify};
