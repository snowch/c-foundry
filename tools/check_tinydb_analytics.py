#!/usr/bin/env python3
"""Checkpoint 10 acceptance with isolated edited modules and independent mutations."""
import argparse
import re
import shutil
import shlex
import subprocess
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--sanitize', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
project = root / 'native/projects/tinydb'
names = ('table', 'query', 'persistence', 'pager', 'index', 'planner', 'recovery', 'app', 'column', 'analytics')
starters = {n: (project / (n+'.c')).read_bytes() for n in names}
edited = {n: '/* isolated learner edit */\n' + (project / '.reference' / (n+'.c')).read_text() for n in names}
flags = ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1']
if args.sanitize:
    flags += ['-fsanitize=address,undefined','-fno-omit-frame-pointer']
with tempfile.TemporaryDirectory(prefix='c-foundry-analytics-') as tmp:
    work = Path(tmp)
    for path in project.glob('*.h'):
        shutil.copy2(path,work/path.name)
    for name in ('analytics-tests.c','analytics-column-observer.c'):
        shutil.copy2(project/name,work/name)
    def put(n, source):
        (work/(n+'.c')).write_text(source)
    for n, source in edited.items():
        put(n,source)
    def run(portable=False, strict=True):
        sources = [n+'.c' if n!='column' else 'analytics-column-observer.c' for n in names]
        subprocess.run(shlex.split(args.compiler)+flags+(['-DDB_COLUMN_REQUIRE_REFERENCE_PATH'] if strict else [])+
                       (['-DDB_COLUMN_FORCE_PORTABLE'] if portable else [])+
                       ['-I',str(work)]+sources+['analytics-tests.c','-o','test'],cwd=work,check=True,timeout=60)
        return subprocess.run([str(work/'test')],cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
    def passed(result):
        assert result.returncode==0 and 'PASS TinyDB checkpoint 10' in result.stdout,result.stdout
    def rejected(result):
        assert result.returncode!=0 and 'FAIL line ' in result.stdout,result.stdout
    first = run()
    passed(first)
    packed_target = 'analytics packed SUM:' in first.stdout
    print(first.stdout.strip())
    passed(run(portable=True))
    if packed_target:
        # Compile the actual analytics translation unit, not column.c. An
        # observed route alone cannot establish packed machine arithmetic.
        subprocess.run(shlex.split(args.compiler)+
                       ['-std=c17','-O1','-Wall','-Wextra','-Wpedantic','-Werror',
                        '-DDB_COLUMN_REQUIRE_REFERENCE_PATH','-I',str(work),
                        '-S','analytics.c','-o','analytics.s'],
                       cwd=work,check=True,timeout=60)
        listing = (work/'analytics.s').read_text()
        instructions = re.findall(r'^\s+(v?(?:pand[dq]?|andps|paddd|psrldq|pshufd))\b', listing, re.M)
        assert sum(op.endswith('paddd') for op in instructions) >= 2, instructions
        assert any('pand' in op or 'andps' in op for op in instructions), instructions
        assert any(op.endswith(('psrldq','pshufd')) for op in instructions), instructions
        print('PASS actual analytics SUM instruction listing:', ' '.join(instructions))
    else:
        print('Portable target: native analytics packed SUM not compiled; no ISA claim')
    for n in ('table','query','app','column','analytics'):
        put(n,starters[n].decode())
        rejected(run())
        put(n,edited[n])
        print('PASS unfinished selected learner module:',n)
    source=edited['analytics']
    controls=(
        ('exclusive upper edge','snapshot, hi + 1, mode','snapshot, hi, mode'),
        ('omitted tail','size_t lanes = snapshot->count - base;','size_t lanes = snapshot->count - base;\n        if (lanes < DB_COLUMN_LANES) break;'),
        ('lost batch base','size_t index = base + lane;','size_t index = lane;'),
        ('reordered IDs','snapshot->ids[index];','snapshot->ids[snapshot->count-1-index];'),
        ('wrong sum','result.sum += score;','result.sum += score+1;'),
        ('wrong minimum','score < result.min','score > result.min'),
        ('wrong maximum','score > result.max','score < result.max'),
        ('wrong has_rows','result.has_rows = true;','result.has_rows = false;'),
        ('wrong empty extrema','DbAnalyticsResult result = {0};','DbAnalyticsResult result = {.min=101};'),
        ('ignores upper collaborator','lower.masks[batch] & ~above.masks[batch]','lower.masks[batch]'),
        ('missing upper call','if (hi < 100) {','if (hi < 0) {'),
        ('ignored mode','snapshot, lo, mode, &lower','snapshot, lo, DB_COLUMN_PORTABLE, &lower'),
        ('stale snapshot','DbColumnSnapshot snapshot = {0};\n    DbStatus status = db_column_snapshot(&app->table, &snapshot);',
         'static DbColumnSnapshot snapshot;\n    static int saved; DbStatus status=DB_OK;\n    if (!saved) { status=db_column_snapshot(&app->table,&snapshot); saved=1; }'),
        ('partial publication on upper failure','if (status != DB_OK) return status;\n    }','if (status != DB_OK) { *out=(DbAnalyticsResult){0}; return status; }\n    }'),
        ('input mutation','*out = result;','((DbColumnSnapshot *)snapshot)->scores[0]=0;\n    *out = result;'),
    )
    for label,a,b in controls:
        assert source.count(a)==1,label
        put('analytics',source.replace(a,b,1))
        rejected(run(portable=True))
        print('PASS rejected analytics control:',label)
    if packed_target:
        native_controls=(
            ('disabled packed stage', 'packed = mode == DB_COLUMN_AUTO',
             'packed = false && mode == DB_COLUMN_AUTO'),
            ('wrong packed subtotal', 'return (unsigned)_mm_cvtsi128_si32(values);',
             'return (unsigned)_mm_cvtsi128_si32(values) + 1u;'),
            ('wrong packed lane mask', 'mask & 4u ? -1 : 0',
             'mask & 2u ? -1 : 0'),
            ('omitted scalar tail sum', 'if (!packed) result.sum += score;',
             'if (!packed && lanes == DB_COLUMN_LANES) result.sum += score;'),
            ('duplicate packed and scalar addition', 'if (!packed) result.sum += score;',
             'result.sum += score;'),
        )
        for label,a,b in native_controls:
            assert source.count(a)==1,label
            put('analytics',source.replace(a,b,1))
            rejected(run())
            print('PASS rejected native analytics control:',label)
    put('analytics',source)
    passed(run())
    passed(run(portable=True))
    pure=(project/'.reference/column-portable.c').read_text()
    put('column',pure)
    passed(run(strict=False))
    print('PASS pure portable learner collaborator without force macro')
# Real learner command with all ten modules in a disposable source tree.
with tempfile.TemporaryDirectory(prefix='c-foundry-analytics-learner-') as tmp:
    work=Path(tmp)
    shutil.copy2(root/'Makefile',work/'Makefile')
    (work/'tools').mkdir()
    for name in ('project.py','project_profile.py'):
        shutil.copy2(root/'tools'/name,work/'tools'/name)
    folder=work/'native/projects/tinydb'
    shutil.copytree(project,folder)
    for n,source in edited.items():
        if n!='analytics':
            (folder/(n+'.c')).write_text(pure if n=='column' else source)
    cmd=['make','project','PROJECT=tinydb-analytics','CC='+args.compiler]+(['SANITIZE=1'] if args.sanitize else [])
    initial=subprocess.run(cmd,cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
    rejected(initial)
    (folder/'analytics.c').write_text(edited['analytics'])
    result=subprocess.run(cmd,cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
    passed(result)
    assert (folder/'analytics.c').read_text()==edited['analytics']
    assert all((project/(n+'.c')).read_bytes()==starters[n] for n in names)
    print(result.stdout.strip())
print('PASS isolated edited learner, composed collaborator, row oracle and wrong-result controls')
