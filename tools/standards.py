#!/usr/bin/env python3
"""Report actual language-mode and exact facility compile/link/run evidence."""
import shutil
import subprocess
import tempfile
from pathlib import Path

BASELINE = '''#include <stdio.h>
int main(void) {
#ifdef __STDC_VERSION__
    printf("__STDC_VERSION__=%ld\\n", (long)__STDC_VERSION__);
#else
    puts("__STDC_VERSION__ not defined");
#endif
    return 0;
}
'''
PROBES = {
    'for-init': 'int main(void) { for (int i=0;i<1;++i) {} return 0; }\n',
    'uint64_t': '#include <stdint.h>\nint main(void) { uint64_t n=UINT64_C(7); return n!=7; }\n',
    'alignment': 'int main(void) { _Alignas(16) int n=7; return n!=7; }\n',
    'atomic_int': '#include <stdatomic.h>\nint main(void) { atomic_int n=7; return atomic_load(&n)!=7; }\n',
    'typeof_unqual': 'int main(void) { typeof_unqual(1) n=1; return n!=1; }\n',
    'nullptr': 'int main(void) { int *p=nullptr; return p!=0; }\n',
    'constexpr': 'int main(void) { constexpr int n=7; return n!=7; }\n',
    'auto-inference': 'int main(void) { auto n=1.5; return n!=1.5; }\n',
}

def stage(command):
    try:
        return subprocess.run(command, capture_output=True, text=True, timeout=15)
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(command, 1, '', 'probe timed out')

def probe(cc, flag, text, work):
    source, obj, binary = (work / name for name in ('probe.c', 'probe.o', 'probe'))
    source.write_text(text)
    options = [cc, '-std=' + flag, '-Wall', '-Wextra', '-pedantic-errors']
    compiled = stage(options + ['-c', str(source), '-o', str(obj)])
    if compiled.returncode:
        return 'fail', 'not-run', 'not-run', '', compiled.stderr.strip()
    linked = stage(options + [str(obj), '-o', str(binary)])
    if linked.returncode:
        return 'pass', 'fail', 'not-run', '', linked.stderr.strip()
    ran = stage([str(binary)])
    diagnostic = ran.stderr.strip()
    if ran.returncode:
        diagnostic = f'program exit status {ran.returncode}' + (f'\n{diagnostic}' if diagnostic else '')
    return ('pass', 'pass', 'pass' if ran.returncode == 0 else 'fail',
            ran.stdout.strip(), diagnostic)

def report(label, result):
    compile_state, link_state, run_state, output, diagnostic = result
    print(f'  {label} compile={compile_state} link={link_state} run={run_state}'
          + (f' output={output}' if output else ''))
    if diagnostic:
        for line in diagnostic.splitlines():
            print('    diagnostic:', line)

compilers = [cc for cc in ('gcc', 'clang') if shutil.which(cc)]
if not compilers:
    raise SystemExit('Install GCC or Clang first.')
required_failed = False
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    for cc in compilers:
        print(subprocess.check_output([cc, '--version'], text=True).splitlines()[0])
        for requested in ('c90', 'c99', 'c11', 'c17', 'c23'):
            selected = None
            for flag in ('c23', 'c2x') if requested == 'c23' else (requested,):
                result = probe(cc, flag, BASELINE, work)
                report(f'requested={requested} flag=-std={flag} baseline', result)
                if result[:3] == ('pass', 'pass', 'pass'):
                    selected = flag
                    break
            if selected is None:
                print(f'  requested={requested} no runnable baseline; feature probes not run')
                required_failed |= requested != 'c23'
                continue
            for name, text in PROBES.items():
                report(f'flag=-std={selected} facility={name}', probe(cc, selected, text, work))
if required_failed:
    raise SystemExit('Required C90-C17 baseline probe failed.')
