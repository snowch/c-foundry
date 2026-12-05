const assert = require('node:assert/strict');
(async()=>{
 const {parseExport,downloadExport}=await import('../dist/linux/file-download.mjs');
 const request=parseExport('__FOUNDRY_EXPORT__:export-AbC123xy:3:c-foundry-work.tar.gz');
 assert.deepEqual(request,{name:'export-AbC123xy',bytes:3,filename:'c-foundry-work.tar.gz'});
 let clicks=0;
 const create=(bytes,name)=>{assert.equal(bytes.length,3);assert.equal(name,'c-foundry-work.tar.gz');clicks++;};
 const active=()=>true;
 for(const read of [async()=>undefined,async()=>new Uint8Array([1,2]),async()=>{throw Error('Could not read file');}]){
  await assert.rejects(downloadExport(request,read,create,active));
  assert.equal(clicks,0);
 }
 const bytes=new Uint8Array([1,2,3]);
 await assert.rejects(downloadExport(request,async()=>bytes,()=>{throw Error('Download unavailable');},active));
 let complete;
 const pending=downloadExport(request,()=>new Promise(resolve=>{complete=resolve;}),create,()=>false);
 complete(bytes);assert.equal(await pending,false);assert.equal(clicks,0);
 assert.equal(await downloadExport(request,async()=>bytes,create,active),true);
 assert.equal(clicks,1);
 console.log('PASS local export reader rejects missing/partial/failed read and unavailable request, ignores detached session completion, reports only successful request');
})().catch(error=>{console.error(error);process.exitCode=1;});
