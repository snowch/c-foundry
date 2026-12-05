#!/usr/bin/env python3
"""Maintainer pristine-source audit: separate callers and selected reference/sample edits."""
import argparse
import json
from pathlib import Path
import shlex
import shutil
import sys
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
IDS = ('list-extract', 'queue-move', 'probe-lookup')
parser = argparse.ArgumentParser()
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--sanitize', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1']
if args.sanitize:
    flags += ['-fno-omit-frame-pointer','-fsanitize=address,undefined']
text = (ROOT/'dist/lessons.js').read_text()
lessons = {l['id']: l for l in json.loads(text.split('window.LESSONS = ',1)[1].split(';\n\nwindow.SECTIONS',1)[0])}
fixtures = json.loads((ROOT/'native/exercises/tests.json').read_text())
# An alternative learner edit, not a copy of the authored reference.
edits = {
'list-extract': '''Node *detach_first(Node **head, int target) {
    Node *previous = NULL, *at = *head;
    while (at && at->value != target) { previous = at; at = at->next; }
    if (!at) return NULL;
    if (previous) previous->next = at->next;
    else *head = at->next;
    at->next = NULL;
    return at;
}
''',
'queue-move': '''bool move_front(Ring *source, Ring *destination, int *moved) {
    if (!source->count || destination->count >= CAPACITY) return false;
    Ring s = *source, d = *destination;
    int item = s.values[s.head];
    s.head = (s.head + 1) % CAPACITY;
    s.count--;
    d.values[(d.head + d.count) % CAPACITY] = item;
    d.count++;
    *source = s; *destination = d; *moved = item;
    return true;
}
''',
'probe-lookup': '''bool probe_lookup(const Slot table[CAPACITY], unsigned key,
                  unsigned *index, unsigned *probes) {
    unsigned at = key % CAPACITY;
    *probes = 0;
    while (*probes < CAPACITY) {
        ++*probes;
        if (table[at].state == EMPTY) break;
        if (table[at].state == LIVE && table[at].key == key) {
            *index = at; return true;
        }
        at = (at + 1) % CAPACITY;
    }
    return false;
}
'''
}
def run(cmd, **kwargs):
    return subprocess.run(cmd, text=True, capture_output=True, timeout=10, **kwargs)
def compile_ok(cmd):
    r=run(cmd)
    assert r.returncode==0, (cmd,r.stdout,r.stderr)
def alternative(id, source):
    start=source.index({'list-extract':'Node *detach_first','queue-move':'bool move_front','probe-lookup':'bool probe_lookup'}[id])
    end=source.index('\n}',start)+3
    return source[:start]+edits[id]+source[end:]
def replace_once(source, old, new):
    assert source.count(old)==1,old
    return source.replace(old,new,1)
def variants(id,ref):
    if id=='list-extract':
        return {
            'retained detached link':replace_once(ref,'        detached->next = NULL;','        /* wrong: retained link */'),
            'remove all matching nodes':replace_once(ref,'        detached->next = NULL;', '''        detached->next = NULL;
        while (*link) {
            if ((*link)->value == target) {
                Node *extra = *link; *link = extra->next; extra->next = NULL;
            } else link = &(*link)->next;
        }'''),
        }
    if id=='queue-move':
        return {
            'pop before checking full destination':replace_once(ref,'    if (source->count == 0 || destination->count == CAPACITY) return false;', '''    if (source->count == 0) return false;
    if (destination->count == CAPACITY) {
        source->head = (source->head + 1) % CAPACITY;
        --source->count; return false;
    }'''),
            'write wrong wrapped tail':replace_once(ref,'(destination->head + destination->count) % CAPACITY','(destination->head + destination->count + 1) % CAPACITY'),
        }
    return {
        'stop on tombstone':replace_once(ref,'if (table[at].state == EMPTY) return false;','if (table[at].state != LIVE) return false;'),
        'accept stale key':replace_once(ref,'table[at].state == LIVE && table[at].key == key','table[at].key == key'),
        'overwrite failed output':replace_once(ref,'    *probes = 0;\n    unsigned home','    *probes = 0; *index = 0;\n    unsigned home'),
        'one probe beyond bound':replace_once(ref,'step < CAPACITY;','step < CAPACITY + 1;'),
    }

with tempfile.TemporaryDirectory(prefix='collection-check-') as temp:
    work=Path(temp)
    # Exercise the real ordinary learner CLI in a disposable copy of its
    # registry and selected file; never substitute a reference in the working
    # course tree or overwrite a learner's source.
    learner=work/'learner'
    (learner/'tools').mkdir(parents=True)
    (learner/'native/exercises').mkdir(parents=True)
    shutil.copy2(ROOT/'tools/lab.py',learner/'tools/lab.py')
    shutil.copy2(ROOT/'native/course.json',learner/'native/course.json')
    shutil.copy2(ROOT/'native/exercises/tests.json',learner/'native/exercises/tests.json')
    for id in IDS:
        lesson=lessons[id];starter=(ROOT/'native/exercises'/f'{id}.c').read_text()
        assert starter==lesson['code'] and fixtures[id]==lesson['tests'],id+' source/fixture parity'
        ref=lesson['solution'];driver=ROOT/'native/collection-transfer-checks'/f'{id}.c'
        candidates={'starter':starter,'reference':ref,'independent learner edit':alternative(id,starter),**variants(id,ref)}
        for name in ('starter','independent learner edit'):
            (learner/'native/exercises'/f'{id}.c').write_text(candidates[name])
            command=[sys.executable,str(learner/'tools/lab.py'),'--exercise',id,'--compiler',args.compiler]
            if args.sanitize:command.append('--sanitize')
            observed=run(command)
            assert (observed.returncode==0)==(name=='independent learner edit'),(id,name,observed.stdout,observed.stderr)
            assert ('TRY AGAIN' in observed.stdout)==(name=='starter'),(id,name,observed.stdout)
            print(f'PASS ordinary learner CLI {id} {name}')
        for name,source in candidates.items():
            selected=work/'selected.c';selected.write_text(source)
            executable=work/'practice';object_file=work/'selected.o';caller=work/'caller'
            compile_ok(cc+flags+[str(selected),'-o',str(executable)])
            results=[]
            for case in fixtures[id]:
                r=run([str(executable)],input=case['input'])
                results.append(r.returncode==0 and r.stdout.strip()==case['expected'].strip())
            # Independent driver links the selected actual implementation, not
            # the solution's editable console harness or its printed labels.
            compile_ok(cc+flags+['-Dmain=learner_main','-c',str(selected),'-o',str(object_file)])
            compile_ok(cc+flags+[str(driver),str(object_file),'-o',str(caller)])
            observed=run([str(caller)])
            positive=name in ('reference','independent learner edit')
            if positive:
                assert all(results) and observed.returncode==0,(id,name,results,observed.stdout,observed.stderr)
                print(f'PASS {id} {name}: {len(results)} literal cases; {observed.stdout.strip()}')
            else:
                assert not all(results) and observed.returncode!=0,(id,name,results,observed.stdout)
                print(f'PASS rejected {id} {name}: {sum(results)}/{len(results)} console cases, independent caller rejected')
