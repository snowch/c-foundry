// Test instrumentation only: exact read-only terminal output framing.
// Full markers do not occur in the echoed command, so an input echo cannot
// satisfy completion. No retry, partial hash acceptance or source mutation.
const assert=require('node:assert/strict');
const segment=x=>typeof x==='string'&&/^[A-Z0-9_]+$/.test(x);
function makeFrame(prefix,token,body){
 assert.ok(segment(prefix)&&segment(token)&&typeof body==='string'&&!body.includes('\n'));
 const begin=prefix+'_BEGIN_'+token,end=prefix+'_END_'+token;
 const command="printf '\\n%s%s\\n' '"+prefix+"_' 'BEGIN_"+token+"' && "+body+
  " && printf '%s%s\\n' '"+prefix+"_' 'END_"+token+"'";
 assert.ok(!command.includes(begin)&&!command.includes(end),'complete frame signs must not be echoed literally');
 return {begin,end,command};
}
const safePath=x=>typeof x==='string'&&/^[A-Za-z0-9_./-]+$/.test(x)&&!x.startsWith('-')&&!x.includes('..');
function checksumFrame(batch,offset,root='/root/work/c-foundry'){
 assert.ok(Array.isArray(batch)&&batch.length>=1&&batch.length<=24&&new Set(batch).size===batch.length&&batch.every(safePath));
 assert.ok(Number.isSafeInteger(offset)&&offset>=0&&root.startsWith('/')&&safePath(root));
 return makeFrame('NATIVE_ADVANCED_ORIGINAL',String(offset),'cd '+root+' && sha256sum '+batch.join(' '));
}
function frameLines(transcript,{begin,end}){
 assert.equal(typeof transcript,'string');
 const lines=transcript.replaceAll('\r\n','\n').split('\n');
 const starts=[],ends=[];
 for(const [i,line] of lines.entries()){
  if(line===begin)starts.push(i);
  if(line===end)ends.push(i);
 }
 assert.ok(starts.length===1&&ends.length===1&&starts[0]<ends[0]&&ends[0]<lines.length-1,
  'actual terminal frame missing, duplicate, incomplete or reordered');
 return lines.slice(starts[0]+1,ends[0]);
}
function verifyChecksums(transcript,frame,expected){
 assert.ok(Array.isArray(expected)&&expected.length>=1&&expected.length<=24&&
  new Set(expected.map(x=>x.path)).size===expected.length&&expected.every(x=>safePath(x.path)&&/^[0-9a-f]{64}$/.test(x.sha256)));
 const rows=frameLines(transcript,frame);
 assert.equal(rows.length,expected.length,'actual checksum frame missing/extra rows');
 const seen=new Set();
 for(const [i,line] of rows.entries()){
  const match=/^([0-9a-f]{64})  ([A-Za-z0-9_./-]+)$/.exec(line);
  assert.ok(match&&!seen.has(match[2]),'actual checksum row malformed or duplicate');
  seen.add(match[2]);
  assert.equal(match[2],expected[i].path,'actual checksum path/ordering changed');
  assert.equal(match[1],expected[i].sha256,expected[i].path+' original mutable guest source changed');
 }
 return rows;
}
module.exports={makeFrame,checksumFrame,frameLines,verifyChecksums};
