// Actual harmless host sha256sum + shell PTY and independent malformed transcript
// controls. Test instrumentation only; not Browser Linux guest qualification.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),
 {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process');
const evidence=require('./native-guest-transcript.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'native-checksum-frame-'));
try{
 const batch=[],expected=[];
 for(let i=0;i<24;i++){
  const name='native-'+String(i).padStart(2,'0')+'.c',data=Buffer.from('actual checksum fixture '+i+'\n');
  fs.writeFileSync(path.join(root,name),data);batch.push(name);expected.push({path:name,sha256:createHash('sha256').update(data).digest('hex')});
 }
 const frame=evidence.checksumFrame(batch,96,root);
 assert.ok(!frame.command.includes(frame.begin)&&!frame.command.includes(frame.end));
 // Real host pty prints actual echoed input and checksums from a shell.
 const pty=spawnSync('script',['-q','-c','sh','/dev/null'],{input:frame.command+'\nexit\n',encoding:'utf8',timeout:10000,maxBuffer:1048576});
 assert.equal(pty.status,0,pty.stderr);
 const rows=evidence.verifyChecksums(pty.stdout,frame,expected);
 assert.equal(rows.length,24);assert.ok(pty.stdout.includes('sha256sum'));
 const exact=evidence.frameEvidence(pty.stdout,frame);assert.deepEqual(evidence.replayFrame(exact,frame),rows);assert.ok(pty.stdout.includes(exact.raw));
 for(const changed of [{...exact,raw:'foreign\n'+exact.raw},{...exact,raw:exact.raw+'foreign\n'},{...exact,raw:exact.raw+exact.raw},{...exact,raw:exact.raw.slice(0,-1)},{...exact,begin:'foreign'},{...exact,end:'foreign'}])assert.throws(()=>evidence.replayFrame(changed,frame));
 console.log('PASS actual host terminal PTY echoed command, non-echoable framed 24 real SHA-256 rows, exact digest/path order');
 // Previous matcher could accept a line-wrapped echoed end marker before a
 // single complete hash. This exact class is independently reproduced.
 const legacy='NATIVE_ADVANCED_ORIGINAL_96';
 const oldPartial='foundry:~# cd /root/work/c-foundry && sha256sum ... && echo \r\r\n'+legacy+'\r\n'+rows[0].slice(0,32);
 assert.ok(oldPartial.includes('\n'+legacy+'\r\n'));
 assert.throws(()=>evidence.verifyChecksums(oldPartial,frame,expected));
 const newEcho='foundry:~# '+frame.command.replaceAll(' ', '\r\r\n')+'\r\n'+rows[0].slice(0,32);
 assert.ok(!newEcho.replaceAll('\r','').split('\n').includes(frame.end));
 assert.throws(()=>evidence.verifyChecksums(newEcho,frame,expected));
 const raw=(lines=rows)=>[frame.begin,...lines,frame.end].join('\r\n')+'\r\n';
 const malformed=[
  raw(rows.slice(0,-1)),raw([...rows,rows[0]]),raw([rows[0],...rows.slice(0,-1)]),
  raw([rows[1],rows[0],...rows.slice(2)]),raw(['x'+rows[0].slice(1),...rows.slice(1)]),
  raw([rows[0].replace(/^./,x=>x==='0'?'1':'0'),...rows.slice(1)]),raw([rows[0].replace('  ',' '),...rows.slice(1)]),
  raw([rows[0].replace(expected[0].path,'foreign.c'),...rows.slice(1)]),
  raw(['',...rows]),raw([...rows,'']),raw().replace(frame.begin,frame.begin+'\r\n'+frame.begin),
  raw()+frame.end+'\r\n',raw().replace(frame.end,'partial end'),raw().replace(frame.begin,'partial begin'),
  [frame.end,...rows,frame.begin].join('\r\n'),raw().replace(frame.end,'x'+frame.end),
  raw().replace(frame.end,frame.end+'x'),raw([rows[0].slice(0,8)+'\r'+rows[0].slice(8),...rows.slice(1)]),raw().replace(frame.end,frame.end.slice(0,8)+'\r'+frame.end.slice(8)),raw().slice(0,-2)
 ];
 for(const text of malformed)assert.throws(()=>evidence.verifyChecksums(text,frame,expected));
 const final=evidence.checksumFrame(batch.slice(0,2),192,root);
 assert.deepEqual(evidence.verifyChecksums([final.begin,...rows.slice(0,2),final.end].join('\r\n')+'\r\n',final,expected.slice(0,2)),rows.slice(0,2));
 // Capacity log uses the same non-echoable frames; independently actual host
 // read-only text command, no fabricated compiler output or guest assertion.
 const capacity=evidence.makeFrame('NATIVE_CAPACITY_LOG','WORKER',"printf '%s\\n' 'actual harmless host line'");
 const shell=spawnSync('script',['-q','-c','sh','/dev/null'],{input:capacity.command+'\nexit\n',encoding:'utf8',timeout:10000,maxBuffer:1048576});
 assert.equal(shell.status,0);assert.deepEqual(evidence.frameLines(shell.stdout,capacity),['actual harmless host line']);
 assert.ok(!capacity.command.includes(capacity.begin)&&!capacity.command.includes(capacity.end));
 assert.throws(()=>evidence.frameLines(capacity.command,capacity));
 console.log('PASS 28 independent partial echo/missing/duplicate/reordered/malformed/mismatched checksum/raw frame controls and actual final-short/capacity PTY framing; no guest success simulated');
}finally{fs.rmSync(root,{recursive:true,force:true});}
