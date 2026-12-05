#!/usr/bin/env python3
"""Verify actual original and edited local service comparisons, no guest."""
import argparse,json,shlex,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--compiler',default='gcc');args=p.parse_args()
root=Path(__file__).resolve().parent.parent
cases=json.loads((root/'native/examples/tests.json').read_text())
edits={
 'service-frames-1':('cut=1','cut=3','first_more=1 first_used=3 published=0\nready=1 next_used=33 payload=34 eof=1'),
 'service-frames-2':("'Y'","'Z'",'frame1 consumed=3 value=X\nframe2 consumed=3 value=Z\ninvalid=1 consumed=2 preserved=Z'),
 'service-frames-3':('{8,"Lin",10}','{8,"Lin",11}','00 0a 01 00 00 00 08 0b 03 4c 69 6e\nrow=8,Lin,11'),
 'local-db-service-1':("'Lin', 10","'Lin', 11",'code=0\ncode=1 row=8,Lin,11\ngeneration=1'),
 'local-db-service-2':('cut=1','cut=8','sent_parts=8,35 reply=00 01 00 frames=1 eof=1'),
 'local-db-service-3':("'Lin', 10","'Lin', 11",'clients=2 replies=1,1 same=1 score=11'),
 'local-db-service-4':("'Lin', 10","'Lin', 11",'requests=1 complete_replies=0 generation=1 row=8,Lin,11'),
}
for name,(a,b,want) in edits.items():
    case=cases[name][0];folder=root/'native/examples'/name;source=folder/'main.c';raw=source.read_text()
    assert raw.count(a)==1,(name,a)
    with tempfile.TemporaryDirectory(prefix='f5-comparison-') as work:
        work=Path(work);changed=work/'main.c';changed.write_text(raw.replace(a,b));binary=work/'comparison'
        for variant,expected in ((source,case['expected']),(changed,want)):
            sources=[str(variant) if f.endswith('/main.c') else str(root/'native/examples'/f) for f in case['sources']]
            subprocess.run(shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-I'+str(folder)]+sources+['-o',str(binary)]+case.get('flags',[]),check=True,cwd=root)
            with tempfile.TemporaryDirectory(prefix='f5-disposable-') as run:
                result=subprocess.run([str(binary)],cwd=run,check=True,text=True,capture_output=True,timeout=10)
            assert result.stdout.strip()==expected.strip(),(name,result.stdout,expected)
            print(name,'original' if variant==source else 'edited',result.stdout.strip().replace('\n',' | '))
