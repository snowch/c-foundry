#!/usr/bin/env python3
"""Generate a generated required role runner from *exact* source tests. Do not change tracked CI."""
import pathlib,hashlib,sys,subprocess
ROOT=pathlib.Path(sys.argv[1]).resolve()
PILOT=pathlib.Path(__file__).parent.resolve()
T=ROOT/'tests'
pins={'self-hosted-linux.cjs':'41bb6478b893ed1bd8e380fa9bd8c6d39cfa7bda98396bac346f358c3884ab47','tinydb-guest-evidence.cjs':'0be82362870244b9a65dd1f4f5d9fd9c4384470242bb7b7e4095c09df021c10e','guest-project-profile.cjs':'61c1d1e36fe172b41626858ae47504b8d5bd6816f08eaba6f06b57f61acbe5e3','guest-journey-plan.cjs':'835c890575ed0cd804d5028dba9a482d03ce114332f09ad6a79f5020e600e2b2','cache-geometry-guest-evidence.cjs':'108e83ec49bb88629686a275c3f656260d8b57da48fad82f6172cbd9191a2275'}
for file,sha in pins.items():
    assert hashlib.sha256((T/file).read_bytes()).hexdigest() in (sha if isinstance(sha,tuple) else (sha,)), 'wrong original '+file
def lines(a,b):return ''.join((T/'self-hosted-linux.cjs').read_text().splitlines(keepends=True)[a-1:b])
# Source blocks contiguous and unmodified, including actual early starter failure,
# persistence byte oracle, later independent framed checks, and every download.
# Part11 is split for critical-path balance, so split CP12/13 vs CP14/15 shared loop:
# duplicate *syntax*, not cases. Both loop bodies unchanged.
block_a=lines(359,382)+lines(383,391).replace("['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]","['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13]")
block_b=lines(383,401).replace("['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]","['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]")
assert block_a.count('for(const [module,verify]')==block_b.count('for(const [module,verify]')==1
assert "['versions',verifyCheckpoint14]" not in block_a and "['transaction',verifyCheckpoint12]" not in block_b
blocks=[lines(266,305),lines(306,358),block_a,block_b]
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
