const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const {captureStage,framedCommand}=require('./cache-geometry-guest-evidence.cjs');
function assertTlbGuest(stage){
 assert.ok(stage&&!stage.error,stage?.error||'Missing complete current mapping evidence');
 assert.equal(stage.exitCode,0,'Current guest mapping checker exited nonzero');
 let level,pageSize;
 const rows=[];
 for(const line of stage.lines){
  if(line==='-O0'||line==='-O2')level=line;
  if(line.startsWith('page bytes=')){
   const match=/^page bytes=(\d+) first=(\d+) last=(\d+)$/.exec(line);
   assert.ok(match,'Expected actual observed page and byte values');
   const [page,first,last]=match.slice(1).map(Number);
   assert.ok(page>=2);assert.ok(pageSize===undefined||pageSize===page,'Consistent actual page observation');pageSize=page;
   rows.push([level,first,last]);level=undefined;
  }
 }
 assert.deepEqual(rows,['-O0','-O2'].flatMap(flag=>[17,23,0,255].map(first=>[flag,first,29])),'Current mapping invocation must report all literal byte results at both levels');
 assert.equal(stage.lines.filter(line=>line==='PASS safe native mapping original, literal edited and byte boundaries').length,1,'Actual supported guest must complete the literal edited check');
 return pageSize;
}
async function runTlbGuest(send,frame,report,{file='test-results/tlb-mapping-guest.json',timeout=240000}={}){
 for(const compiler of ['gcc','clang']){
  const {begin,end,command}=framedCommand('TLB_'+compiler,randomBytes(16).toString('hex'),'cd /root/work/c-foundry && python3 tools/check_machine_tlb.py --compiler '+compiler);
  const stage={compiler,begin,end,timeout,capture:null,observedPageSize:null,elapsedMs:null,transcriptTail:null};report.push(stage);
  const started=Date.now();let failure;
  try{
   await send(command);const h=await frame.waitForFunction(captureStage,{begin,end},{timeout,polling:250});stage.capture=await h.jsonValue();await h.dispose();
   stage.observedPageSize=assertTlbGuest(stage.capture);console.log('PASS actual guest '+compiler+' safe mapping, observed page '+stage.observedPageSize+' bytes and exact original/edited/boundary values');
  }catch(error){failure=error;stage.failure=error.message;throw error;}
  finally{
   stage.elapsedMs=Date.now()-started;
   try{stage.transcriptTail=await frame.evaluate(()=>foundryLinux.getTranscript().slice(-16384));}
   catch(error){stage.transcriptTail='Guest transcript unavailable: '+error.message;if(!failure)throw error;}
   finally{
    try{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify({stages:report},null,2));}
    catch(error){if(!failure)throw error;console.error('Unable to record mapping guest evidence:',error);}
    if(failure)console.error('Mapping guest tail:',JSON.stringify(stage.transcriptTail));
   }
  }
 }
}
module.exports={assertTlbGuest,runTlbGuest};
