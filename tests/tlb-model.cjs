const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const model=require('../dist/tlb-model.js');
function addresses(m){
 for(const [address,rootIndex,leafIndex,offset,vpn] of [
  [0,0,0,0,0],[0x0f,0,0,15,0],[0x10,0,1,0,1],[0x3f,0,3,15,3],
  [0x40,1,0,0,4],[0x74,1,3,4,7],[0x80,2,0,0,8],[255,3,3,15,15]
 ])assert.deepEqual(m.decode(address),{address,rootIndex,leafIndex,offset,vpn});
 for(const bad of [-1,256,1.5,'15',NaN])assert.throws(()=>m.decode(bad),/integer virtual byte address/);
 assert.throws(()=>m.walk([['execute',0x13]]),/read or write/);
}
function worked(m){
 const r=m.walk([['read',0x13],['write',0x1f],['read',0x20],['write',0x2a],['read',0x40],['read',0x80],['read',0x31],['read',0x13]]);
 const actual=r.steps.map(s=>[s.tlbResult,s.walked,s.physical,s.fault,s.evicted,s.residents.map(e=>e.vpn)]);
 assert.deepEqual(actual,[
  ['miss',true,0x93,null,null,[1]],['hit',false,0x9f,null,null,[1]],
  ['miss',true,0x30,null,null,[2,1]],['hit',false,null,'protection',null,[2,1]],
  ['miss',true,null,'nonpresent leaf',null,[2,1]],['miss',true,null,'absent root',null,[2,1]],
  ['miss',true,0x71,null,1,[3,2]],['miss',true,0x93,null,2,[1,3]]
 ]);
 assert.deepEqual(r.counts,{hits:2,misses:6,faults:3,translated:5});
}
function recency(m){
 const r=m.walk([['read',0x13],['read',0x20],['read',0x13],['read',0x31],['read',0x13]]);
 assert.deepEqual(r.steps.map(s=>[s.tlbResult,s.evicted,s.residents.map(e=>e.vpn)]),[
  ['miss',null,[1]],['miss',null,[2,1]],['hit',null,[1,2]],['miss',2,[3,1]],['hit',null,[1,3]]
 ]);
 const denied=m.walk([['read',0x20],['read',0x13],['write',0x2a],['read',0x31]]);
 assert.deepEqual(denied.steps[2].residents.map(e=>e.vpn),[1,2]);
 assert.equal(denied.steps[3].evicted,2);
}
function transfer(m){
 let r=m.walk([['write',0x74],['read',0x74],['write',0x74],['read',0x70],['read',0x7f]]);
 assert.deepEqual(r.steps.map(s=>[s.tlbResult,s.physical,s.fault,s.residents.length]),[
  ['miss',null,'protection',0],['miss',0xb4,null,1],['hit',null,'protection',1],['hit',0xb0,null,1],['hit',0xbf,null,1]
 ]);
 assert.deepEqual(r.counts,{hits:3,misses:2,faults:2,translated:3});
 // A separate invocation is an explicitly empty teaching TLB.
 assert.equal(m.walk([['read',0x74]]).steps[0].tlbResult,'miss');
}
function check(m){addresses(m);worked(m);recency(m);transfer(m);}
check(model);
const source=fs.readFileSync(require.resolve('../dist/tlb-model.js'),'utf8');
for(const [label,a,b,oracle] of [
 ['swapped root extraction','rootIndex:Math.floor(address/64)','rootIndex:Math.floor(address/16)%4',addresses],
 ['incorrect offset','offset:address%16','offset:address%15',addresses],
 ['ignore permission on TLB hit',"if(mapping&&operation==='write'&&!mapping.writable)","if(mapping&&!hit&&operation==='write'&&!mapping.writable)",worked],
 ['FIFO instead of LRU','if(hit)tlb.splice(at,1);\n    tlb.unshift({vpn:decoded.vpn,frame:mapping.frame,writable:mapping.writable});','if(!hit)tlb.unshift({vpn:decoded.vpn,frame:mapping.frame,writable:mapping.writable});',recency],
 ['refresh denied hit','if(fault)++counts.faults;','if(fault){++counts.faults;if(hit)tlb.unshift(...tlb.splice(at,1));}',recency],
 ['fill denied walk','if(fault)++counts.faults;', 'if(fault){++counts.faults;if(mapping&&!hit)tlb.unshift({vpn:decoded.vpn,frame:mapping.frame,writable:mapping.writable});}',transfer]
]){
 assert.equal(source.split(a).length,2,label);const context={module:{exports:{}}};vm.runInNewContext(source.replace(a,b),context);
 const clone=fn=>(...args)=>JSON.parse(JSON.stringify(fn(...args)));
 const mutant=Object.fromEntries(Object.entries(context.module.exports).map(([k,v])=>[k,clone(v)]));
 assert.throws(()=>oracle(mutant),{name:'AssertionError'},label);console.log('PASS negative control:',label);
}
console.log('PASS literal two-level translation, TLB hit/fault, permissions, LRU and independent transfer');
