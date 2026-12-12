#!/usr/bin/env python3
"""Generate a generated required role runner from *exact* source tests. Do not change tracked CI."""
import pathlib,hashlib,sys,subprocess
ROOT=pathlib.Path(sys.argv[1]).resolve()
PILOT=pathlib.Path(__file__).parent.resolve()
T=ROOT/'tests'
pins={'self-hosted-linux.cjs':'f02cd0b06dfc827301fb013305187cca63f110a2942f7d9c9540b7baed30bc67','tinydb-guest-evidence.cjs':'d67491dee3ae20c499162d0564138c24f9f39fb1a8fd8213546a26ec837feba2','guest-project-profile.cjs':'61c1d1e36fe172b41626858ae47504b8d5bd6816f08eaba6f06b57f61acbe5e3','guest-journey-plan.cjs':'f0efe392c41bdfdbae6c3f6606b11e55665c98cab109bab24c6d99623d803105','cache-geometry-guest-evidence.cjs':'108e83ec49bb88629686a275c3f656260d8b57da48fad82f6172cbd9191a2275'}
for file,sha in pins.items():
    assert hashlib.sha256((T/file).read_bytes()).hexdigest() in (sha if isinstance(sha,tuple) else (sha,)), 'wrong original '+file
def lines(a,b):return ''.join((T/'self-hosted-linux.cjs').read_text().splitlines(keepends=True)[a-1:b])
# Source blocks contiguous and unmodified, including actual early starter failure,
# persistence byte oracle, later independent framed checks, and every download.
# Part11 is split four ways for critical-path balance: CP9-11, CP12-13,
# CP14-15 plus the same-guest journal owner, and CP16. The CP12-15 shared loop
# is split by duplicating its *syntax*, not its cases; both loop bodies are unchanged.
LOOP="['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]"
block_a=lines(359,382)
block_b=lines(383,391).replace(LOOP,"['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13]")
block_c=lines(383,394).replace(LOOP,"['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]")
block_d=lines(395,401)
assert LOOP not in block_a+block_b+block_c+block_d and lines(383,383).count(LOOP)==1
assert block_b.count('for(const [module,verify]')==block_c.count('for(const [module,verify]')==1
assert "['versions',verifyCheckpoint14]" not in block_b and "['transaction',verifyCheckpoint12]" not in block_c
assert 'verifyCheckpoint11(' in block_a and 'verifyJournalOwner(' in block_c and 'verifyCheckpoint16(' in block_d
assert 'verifyJournalOwner(' not in block_a+block_b+block_d and 'verifyCheckpoint16(' not in block_a+block_b+block_c
blocks=[lines(266,305),lines(306,358),block_a,block_b,block_c,block_d]
src=lines(1,108)
# Require site/checkout preflight before any browser construction.
src=src.replace('(async()=>{', '(async()=>{\n const started=Date.now(); const preflightIdentity=require('+repr(str(PILOT/'range-runtime.cjs'))+').siteIdentity();',1)
# Keep original real browser/bootstrap, but isolate runner as explicit generated role;
# the original full local runner remains unchanged.
src=src.replace("const kind=process.argv[2],mode=process.argv[3]||'all'", "const kind='c',mode='tinydb-learner'")
src=src.replace(" let failure;"," let failure,pilotFrame;").replace("  const output=()=>frame.evaluate", "  pilotFrame=frame; const output=()=>frame.evaluate")
failure="\n }catch(error){await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/pilot-learner-failure.json',JSON.stringify({failure:String(error.stack||error),blocked,failed,errors,output:pilotFrame?await pilotFrame.evaluate(()=>foundryLinux.getTranscript()).catch(()=>null):null},null,2));throw error;"

src+="\n const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);\n const learnerOnly=true;\n"
src+='const blocks=[\n'+',\n'.join('async()=>{\n'+b+'\n}' for b in blocks)+'];\n'
src+='await require('+repr(str(PILOT/'range-runtime.cjs'))+').run({page,frame,send,blocks,bootstrap:journey.report().stages[0],blocked,failed,errors,started,preflightIdentity});\n'
src+="assert.deepEqual(blocked,[]);assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);"+failure+" }finally{await browser?.close();await new Promise(r=>server.close(r));}\n})().catch(e=>{console.error(e);process.exitCode=1});\n"
p=T/'local-learner-range.generated.cjs'
assert not p.exists() or p.read_text()==src
p.write_text(src)
prof=(T/'guest-project-profile.cjs').read_text()
a='function verifyProfile(raw,modules,phase,{expectedScope=null}={})'
b='function verifyProfile(raw,modules,phase,{expectedScope=null,projects}={})'
c='const expected=expectedRecords(modules,phase);'
d="assert.equal(phase,'learner'); assert.ok(Array.isArray(projects)&&projects.length&&new Set(projects).size===projects.length); const expected=expectedRecords(modules,phase).filter(r=>projects.includes(r.project)); assert.deepEqual([...new Set(expected.map(r=>r.project))],projects);"
assert prof.count(a)==prof.count(c)==1
prof=prof.replace(a,b).replace(c,d)
q=T/'local-learner-range-profile.generated.cjs'
assert not q.exists() or q.read_text()==prof
q.write_text(prof)
for f in (p,q):subprocess.run(['node','--check',str(f)],check=True)
print('PASS exact current source bootstrap and full original learner range extraction')
