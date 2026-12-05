#!/usr/bin/env python3
"""Verify every F3 authored original and edited prediction against actual linked references."""
import argparse,json,pathlib,shlex,subprocess,tempfile
p=argparse.ArgumentParser(description=__doc__);p.add_argument("--compiler",default="gcc");args=p.parse_args()
r=pathlib.Path(__file__).resolve().parent.parent
cases=json.loads((r/'native/examples/tests.json').read_text())
edits={
'typed-transactions-1':('{DB_TXN_INSERT,42,"Bo",88}','{DB_TXN_INSERT,42,"Bo",89}','old generation=0 ids=30,10,50\nfresh generation=1 ids=30,50,42 last_score=89'),
'typed-transactions-2':('{DB_TXN_INSERT,10,"Bo",88}','{DB_TXN_INSERT,42,"Bo",88}','duplicate=0 success=1 generation=1 score30=91 count=4 output=1'),
'typed-transactions-3':('db_insert(&a.table,10,"Lin",80)','db_insert(&a.table,10,"Lin",79)','generation=0 sum=90 sorted=30\ngeneration=1 sum=179 sorted=30,42'),
'bounded-coordinator-1':('{DB_TXN_INSERT,42,"Bo",88}','{DB_TXN_INSERT,42,"Bo",89}','ticket=1 success=1 old=0/170 fresh=1/180'),
'bounded-coordinator-2':('offers=5','offers=3','admitted=3 full=0 final_generation=3'),
'bounded-coordinator-3':('limit=2','limit=3','admitted=3 exhausted=0 stale_rejected=1 generation=3'),
'snapshot-workers-1':('hi=90','hi=100','generation=0 cut=4 two_jobs=1 masks=5,11,1 ids=30,50,40,60,80,90 count=6 sum=525 min=80 max=100'),
'snapshot-workers-2':('count=7','count=8','rows=8 cut=4 two_jobs=1 selected=4 sum=345 oracle=1')}
for name,(a,b,want) in edits.items():
  c=cases[name][0]; folder=r/'native/examples'/name; source=folder/'main.c'; raw=source.read_text(); assert raw.count(a)==1,(name,a)
  with tempfile.TemporaryDirectory() as work:
    p=pathlib.Path(work); changed=p/'main.c'
    # Quotes in authored source resolve relative to the original example directory.
    changed.write_text(raw.replace(a,b)); out=p/'program'
    for variant in (source,changed):
      ss=[str(variant) if x.endswith('/main.c') else str(r/'native/examples'/x) for x in c['sources']]
      subprocess.run(shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-I'+str(folder),*ss,'-o',str(out),*c.get('flags',[])],check=True,cwd=r)
      result=subprocess.check_output([str(out)],text=True)
      if variant==source: assert result.strip()==c['expected'].strip(),(name,result)
      else: assert want==result.strip(),(name,want,result)
      print(name, 'original' if variant==source else 'edited',result.strip().replace('\n',' | '))
