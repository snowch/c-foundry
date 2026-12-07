import pathlib,sys,zipfile,tarfile,io,hashlib,json,datetime,collections,re
R=pathlib.Path(__file__).parent
BASE='/dev/shm/learner-part-sharding/source-main.tar.gz'
SHA=lambda b:hashlib.sha256(b).hexdigest()
MODULES=['table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators','transaction','coordinator','versions','journal','service']
root='native/projects/tinydb/'
nonce=SHA(b'learner-range-v1\n47720500767\n1\n94d2387aa5e3f929d53f0d1be94bd2c319010367\n1ddfd405ad73c67124773b62ab621124b25cd73f')[:32]
source='1ddfd405ad73c67124773b62ab621124b25cd73f'
def tarfiles(path):
 d={};all_names=set()
 with tarfile.open(path,'r:gz') as t:
  for m in t:
   n=m.name;assert n not in all_names and (n=='c-foundry' or n.startswith('c-foundry/')) and '..' not in pathlib.PurePosixPath(n).parts
   all_names.add(n)
   if m.isdir():continue
   assert m.isfile()
   d[n.removeprefix('c-foundry/')]=t.extractfile(m).read()
 return d
canonical=tarfiles(BASE);assert len(canonical)==1465
assert SHA(pathlib.Path(BASE).read_bytes())=='744037fd0a8f851695fa57d9ad3f55270a116c8c3807acc9c3160d6c797f13a9'
def expected(prefix):
 f=canonical.copy()
 if prefix<0:return f
 f['native/demos/counter.c']='#include <stdio.h>\n/* café 漢字 $(touch /tmp/SHOULD_NOT_EXIST) */\nint main(void) { puts("C self-hosted source!"); return 0; }\n'.encode()
 for mod in MODULES[:prefix]:
  f[root+mod+'.c']=f[root+'.reference/'+('column-portable' if mod=='column' else mod)+'.c']+('\n/* '+('checkpoint' if mod=='table' else mod)+' verification edit */\n').encode()
 return f
def state(f):return SHA(''.join(k+'\n'+SHA(v)+'\n' for k,v in sorted(f.items())).encode())
def read_json(p):return json.loads(p.read_bytes())
def check_archive(dir,rc):
 prefix=rc['prefix'];p=dir/f'prefix-{prefix}.tar.gz';actual=tarfiles(p);e=expected(prefix)
 assert actual.keys()==e.keys(),(prefix,actual.keys()^e.keys())
 assert actual==e,(prefix,[k for k in e if e[k]!=actual[k]][:7]);assert rc['archive']==SHA(p.read_bytes());assert rc['state']==state(e);print(f'actual archive CP{prefix} {len(actual)} files state {rc["state"][:16]} raw {rc["archive"][:16]} size {p.stat().st_size}')
def identity(r):
 assert r['run']==nonce and r['commit']==source and re.fullmatch('[0-9a-f]{64}',r['site']);return r['site']
def unpack_zip(path,dest,expected_digest):
 assert SHA(path.read_bytes())==expected_digest.removeprefix('sha256:')
 dest.mkdir()
 with zipfile.ZipFile(path) as z:
  entries=z.infolist();assert len(set(i.filename for i in entries))==len(entries)
  for i in entries:
   a=pathlib.PurePosixPath(i.filename);assert not a.is_absolute() and '..' not in a.parts
   if i.is_dir():continue
   p=dest/a;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(i))
def audit_prep(dir):
 r=read_json(dir/'receipt.json');site=identity(r);assert r['role']=='prepare';assert [m['prefix'] for m in r['archives']]==[3,8,13]
 for m in r['archives']:check_archive(dir,m)
 for n in [0,3,8,13]:
  name='initial_starter' if n==0 else f'state_export_{n}'
  x=read_json(dir/(name+'.json'))['stages'][0];assert x['exitCode']==0 and ('PILOT_STATE '+state(expected(n))) in x['capture']['lines'];assert x['capture']['raw'].endswith(x['end']+'0\r\n') or x['capture']['raw'].endswith(x['end']+'0\n')
 print('prep current identity',site,nonce,'wallMs',r['wallMs'],'stage counts',len(r['stages']),'archive export times',[(m['prefix'],m['elapsedMs']) for m in r['archives']])
 return r
plans={'part5':(0,3,9,27),'part6':(3,8,17,122),'part11a':(8,13,20,240),'part11b':(13,16,14,216)}
def audit_lane(dir,prep):
 r=read_json(dir/'receipt.json');assert identity(r)==identity(prep);p=r['lane'];a,b,inv,tus=plans[p];assert r['role']=='lane';assert r['terminal']['prefix']==b;check_archive(dir,r['terminal']);
 if a:
  m=next(x for x in prep['archives'] if x['prefix']==a);assert r['predecessor']=={k:m[k] for k in ['prefix','state','archive']};x=read_json(dir/'actual_restored_predecessor.json')['stages'][0];assert ('PILOT_STATE '+state(expected(a))) in x['capture']['lines']; assert x['exitCode']==0
 else:assert r['predecessor'] is None
 pth=dir/'actual-profile.jsonl';assert SHA(pth.read_bytes())==r['rawSha'];records=[json.loads(x) for x in pth.read_text().splitlines()];assert len(records)==inv and sum(len(v['inputs']) for v in records)==tus
 m=expected(b)
 for f in (dir/'module-downloads').iterdir():assert f.read_bytes()==m[root+f.name]
 assert sorted(p.name for p in (dir/'module-downloads').iterdir())==sorted(k+'.c' for k in MODULES[a:b]); print('lane',p,'fresh',inv,tus,'wall ms',r['wallMs'],'restore ms',r['restoreMs'],'learner ms',r['learnerMs'],'compile-link ms',r['totals']['compileLinkMs'])
 return r
if __name__=='__main__':
 if sys.argv[1]=='extract':unpack_zip(pathlib.Path(sys.argv[2]),pathlib.Path(sys.argv[3]),sys.argv[4])
 elif sys.argv[1]=='prepare':audit_prep(R/'proof/prepare')
 elif sys.argv[1]=='lane':audit_lane(R/'proof'/sys.argv[2],audit_prep(R/'proof/prepare'))
 else:raise ValueError(sys.argv)
