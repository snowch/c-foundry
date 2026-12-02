/* Synthetic 8-bit virtual address / two-entry TLB, not a physical CPU. */
(function(root){
 'use strict';
 const pages = Object.freeze({
  0: Object.freeze({
   1: Object.freeze({frame:9,writable:true}),
   2: Object.freeze({frame:3,writable:false}),
   3: Object.freeze({frame:7,writable:true})
  }),
  1: Object.freeze({3:Object.freeze({frame:11,writable:false})})
 });
 function decode(address){
  if(!Number.isInteger(address)||address<0||address>255)throw new RangeError('Use an integer virtual byte address from 0 to 255.');
  return {address,rootIndex:Math.floor(address/64),leafIndex:Math.floor(address/16)%4,offset:address%16,vpn:Math.floor(address/16)};
 }
 function walk(accesses){
  const tlb=[],counts={hits:0,misses:0,faults:0,translated:0},steps=[];
  for(const [operation,address] of accesses){
   if(operation!=='read'&&operation!=='write')throw new RangeError('Use read or write.');
   const decoded=decode(address);
   const at=tlb.findIndex(entry=>entry.vpn===decoded.vpn);
   const hit=at>=0;
   if(hit)++counts.hits;else ++counts.misses;
   let mapping=null,fault=null,physical=null,evicted=null;
   if(hit)mapping=tlb[at];
   else{
    const leaf=pages[decoded.rootIndex];
    if(!leaf)fault='absent root';
    else if(!Object.hasOwn(leaf,decoded.leafIndex))fault='nonpresent leaf';
    else mapping=leaf[decoded.leafIndex];
   }
   if(mapping&&operation==='write'&&!mapping.writable)fault='protection';
   if(fault)++counts.faults;
   else{
    physical=mapping.frame*16+decoded.offset;
    ++counts.translated;
    // Only a successful access refreshes or fills the teaching TLB.
    if(hit)tlb.splice(at,1);
    tlb.unshift({vpn:decoded.vpn,frame:mapping.frame,writable:mapping.writable});
    if(tlb.length>2)evicted=tlb.pop().vpn;
   }
   steps.push({...decoded,operation,tlbResult:hit?'hit':'miss',walked:!hit,
    mappingFrame:mapping?.frame??null,permission:mapping?(mapping.writable?'read/write':'read only'):'none',
    fault,physical,evicted,residents:tlb.map(entry=>({...entry})),counts:{...counts}});
  }
  return {steps,counts:{...counts}};
 }
 const api=Object.freeze({decode,walk});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FoundryTlbModel=api;
})(typeof globalThis==='object'?globalThis:this);
