const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {fixtures,verify}=require('./architecture-scheduler-oracle.cjs');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('dist/scheduler-model.js','utf8'),context);
const model=context.SCHEDULER_MODEL;
const run=input=>JSON.parse(JSON.stringify(model.schedule(input)));
assert.deepEqual(Array.from(model.inputs),Object.keys(fixtures));
for(const input of model.inputs)verify(input,run(input));
assert.throws(()=>model.schedule('unknown'));
const mutation=(edit)=>{const actual=run('out-of-order');edit(actual);assert.throws(()=>verify('out-of-order',actual));};
mutation(s=>s.ops[1].issue=3); // early dependent read
mutation(s=>{s.ops[2].issue=6;s.ops[2].ready=9;}); // FIFO mislabeled OoO
mutation(s=>s.ops[2].retire=5); // C retires before B
mutation(s=>s.ops[0].ready=4); // wrong delay
mutation(s=>s.ops[3].value=17); // wrong arithmetic
mutation(s=>s.snapshots[7].result=18);
mutation(s=>s.snapshots[5].states[2].status='retired'); // early architectural publication
console.log('PASS all eight literal issue/ready/retire schedules and independent early/FIFO/retirement/latency/arithmetic/publication controls');
