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
IDS = ('task-choice', 'ready-order')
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
'task-choice': '''bool choose_task(const Task tasks[], unsigned count, Task *out) {
    const Task *winner = NULL;
    for (unsigned i=0; i<count; ++i) {
        const Task *candidate = &tasks[i];
        if (candidate->active &&
            (!winner || candidate->priority < winner->priority ||
             (candidate->priority == winner->priority && candidate->sequence < winner->sequence)))
            winner = candidate;
    }
    if (!winner) return false;
    *out = *winner;
    return true;
}
''',
'ready-order': '''bool ready_order(unsigned n, const Graph *graph, unsigned out[MAX_VERTICES]) {
    bool placed[MAX_VERTICES] = {false};
    unsigned pending[MAX_VERTICES];
    for (unsigned i=0; i<n; ++i) {
        unsigned chosen=n;
        for (unsigned v=0; v<n; ++v) {
            if (placed[v]) continue;
            bool ready=true;
            for (unsigned u=0; u<n; ++u)
                if (!placed[u] && graph->edge[u][v]) ready=false;
            if (ready) { chosen=v; break; }
        }
        if (chosen==n) return false;
        placed[chosen]=true;
        pending[i]=chosen;
    }
    for (unsigned i=0; i<n; ++i) out[i]=pending[i];
    return true;
}
'''
}
def run(cmd, **kwargs):
    return subprocess.run(cmd, text=True, capture_output=True, timeout=10, **kwargs)
def compile_ok(cmd):
    r=run(cmd)
    assert r.returncode==0, (cmd,r.stdout,r.stderr)
def alternative(id, source):
    start=source.index({'task-choice':'bool choose_task','ready-order':'bool ready_order'}[id])
    end=source.index('\n}',start)+3
    return source[:start]+edits[id]+source[end:]
def replace_once(source, old, new):
    assert source.count(old)==1,old
    return source.replace(old,new,1)
def variants(id,ref):
    if id=='task-choice':
        return {
            'include cancelled':replace_once(ref,'        if (!tasks[i].active) continue;',''),
            'reverse priority':replace_once(ref,'tasks[i].priority < tasks[best].priority','tasks[i].priority > tasks[best].priority'),
            'physical order tie':replace_once(ref,' ||\n            (tasks[i].priority == tasks[best].priority &&\n             tasks[i].sequence < tasks[best].sequence)',''),
            'overwrite rejection':replace_once(ref,'if (best == count) return false;','if (best == count) { *out = (Task){0}; return false; }'),
        }
    return {
        'largest ready tie':replace_once(ref,'{ next = v; break; }','{ next = v; }'),
        'ignore edges':replace_once(ref,'if (graph->edge[u][v]) ++indegree[v];','if (graph->edge[u][v]) indegree[v] += 0;'),
        'partial publication':replace_once(ref,'        order[pos] = next;','        order[pos] = next; out[pos] = next;'),
    }

with tempfile.TemporaryDirectory(prefix='tree-graph-check-') as temp:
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
        ref=lesson['solution'];driver=ROOT/'native/tree-graph-transfer-checks'/f'{id}.c'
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
