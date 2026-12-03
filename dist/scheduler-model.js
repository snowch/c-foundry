// Explicit bounded teaching machine: issue and retirement are not C statements
// or a trace of actual execution. Exposed separately from the existing add model.
(function(root){
 'use strict';
 const ids=['A','B','C','D'];
 const settings=Object.freeze({
  'in-order':{policy:'in-order',first:7,a:4,c:3,serial:false},
  'out-of-order':{policy:'out-of-order',first:7,a:4,c:3,serial:false},
  'in-order-edit':{policy:'in-order',first:20,a:4,c:3,serial:false},
  'out-of-order-edit':{policy:'out-of-order',first:20,a:4,c:3,serial:false},
  'in-order-transfer':{policy:'in-order',first:7,a:2,c:4,serial:false},
  'out-of-order-transfer':{policy:'out-of-order',first:7,a:2,c:4,serial:false},
  'in-order-serial':{policy:'in-order',first:7,a:4,c:3,serial:true},
  'out-of-order-serial':{policy:'out-of-order',first:7,a:4,c:3,serial:true}
 });
 const u32=n=>n>>>0;
 function schedule(input){
  const setting=settings[input] && {...settings[input]};
  if(!setting)throw new Error('Unknown scheduling experiment');
  const {policy,first,a,c,serial}=setting;
  const ops=[
   {id:'A',text:'A = values[0]',delay:a,deps:[],value:first},
   {id:'B',text:'B = A + 2',delay:1,deps:['A'],value:u32(first+2)},
   {id:'C',text:serial?'C = values[1] (wait for B in this model)':'C = values[1]',delay:c,deps:serial?['B']:[],value:9},
   {id:'D',text:'D = B + C',delay:1,deps:['B','C'],value:u32(u32(first+2)+9)}
  ];
  // Each operation issues once, becomes ready at the start of issue+delay,
  // and retires in program order at most once per cycle at the end.
  for(const op of ops)Object.assign(op,{issue:null,ready:null,retire:null});
  const snapshots=[];
  function snapshot(cycle,issue,retire){
   const states=ops.map(op=>{
    const status=op.retire!==null&&op.retire<=cycle?'retired':
      op.ready!==null&&op.ready<=cycle?'ready, waiting to retire':
      op.issue===cycle?'issuing':
      op.issue!==null?'in flight':
      op.deps.every(id=>{const p=ops[ids.indexOf(id)];return p.ready!==null&&p.ready<=cycle;})?'operands ready, unissued':'waiting for operands';
    return {id:op.id,text:op.text,status,issue:op.issue,ready:op.ready!==null&&op.ready<=cycle?op.ready:null,
      retire:op.retire,value:op.ready!==null&&op.ready<=cycle?op.value:null};
   });
   snapshots.push({cycle,issue:issue?.id??null,retire:retire?.id??null,
     newlyReady:ops.filter(op=>op.ready===cycle).map(op=>op.id),states,
     result:ops[3].retire!==null?ops[3].value:null});
  }
  snapshot(0,null,null);
  for(let cycle=1;cycle<=64;cycle++){
   const unissued=ops.filter(op=>op.issue===null);
   const ready=op=>op.deps.every(id=>{
    const dep=ops[ids.indexOf(id)];return dep.ready!==null&&dep.ready<=cycle;
   });
   const issue=policy==='in-order'?(unissued[0]&&ready(unissued[0])?unissued[0]:null):unissued.find(ready);
   if(issue){issue.issue=cycle;issue.ready=cycle+issue.delay;}
   const firstUnretired=ops.find(op=>op.retire===null);
   let retire=null;
   if(firstUnretired&&firstUnretired.ready!==null&&firstUnretired.ready<=cycle){
    retire=firstUnretired;retire.retire=cycle;
   }
   snapshot(cycle,issue,retire);
   if(ops[3].retire!==null)return {input,setting,ops,snapshots};
  }
  throw new Error('Bounded scheduler did not retire all operations');
 }
 root.SCHEDULER_MODEL=Object.freeze({inputs:Object.freeze(Object.keys(settings)),schedule});
})(typeof window==='object'?window:globalThis);
