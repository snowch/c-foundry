import pathlib,hashlib,json,tarfile,zipfile,sys
p=pathlib.Path(sys.argv[1]);ZIP_SHA=sys.argv[2].removeprefix('sha256:')
sha=lambda data:hashlib.sha256(data).hexdigest()
with p.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==ZIP_SHA
with zipfile.ZipFile(p) as z:
 assert set(z.namelist())=={'site.tar','site-bundle.json'}
 r=json.loads(z.read('site-bundle.json'));assert r['scope']=='exact-current-site' and r['commit']=='1ddfd405ad73c67124773b62ab621124b25cd73f' and r['run']=='b5eb031508a0fef074d8b2fe07f1b806';assert r['tar_bytes']==500561920 and r['tar_sha']=='ed7981ff3db5e9e81c7ef9a241d704cb3a96cb13dcb4b3698a9eec993876521d'
 assert z.getinfo('site.tar').file_size==r['tar_bytes']
 with z.open('site.tar') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==r['tar_sha']
 assets={}; manifests={}
 with z.open('site.tar') as f,tarfile.open(fileobj=f,mode='r|') as t:
  for m in t:
   n=m.name;pa=pathlib.PurePosixPath(n);assert m.isfile() and not pa.is_absolute() and '..' not in pa.parts and n==pa.as_posix() and n not in assets
   data=t.extractfile(m).read();assert len(data)==m.size
   assets[n]=(m.size,sha(data));
   if n.endswith('release.json'):manifests[n]=data
 release=json.loads(manifests['release.json']);assert release['schema']==1 and release['commit']==r['commit']; prefix=f"releases/{release['id']}/"
 assert manifests['release.json']==manifests[prefix+'release.json'];expected={'release.json',prefix+'release.json','sw.js'};total=0
 for a in release['files']:
  n=a['path'];assert n not in expected and not n.startswith('releases/')
  for k in [n,prefix+n]:assert assets[k]==(a['bytes'],a['sha256']);expected.add(k)
  total+=a['bytes']
 assert expected==assets.keys() and total==release['bytes']
 site=sha((assets['release.json'][1]+assets['sw.js'][1]).encode());assert site==r['site']=='65532d5ab90764c63564212f997cfc222566242703bafaf4a47efb157d3c09b0'
 assert assets['assets/c-foundry-browser.tar.gz'][1]=='744037fd0a8f851695fa57d9ad3f55270a116c8c3807acc9c3160d6c797f13a9'
 print('PASS independently streamed actual hosted site',r['tar_bytes'],'bytes, assets',len(assets),'release assets',len(release['files']),'site',site,'sha',r['tar_sha'],'pack_ms',r['pack_ms'])
