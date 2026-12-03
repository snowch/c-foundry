#!/usr/bin/env python3
"""Independent literal reference results; report actual compiler/target decisions."""
import argparse
import pathlib
import shlex
import subprocess
import tempfile
import sys

parser = argparse.ArgumentParser()
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--guest', action='store_true', help='Use O2 for non-compiler chapters in the emulated guest; compiler chapters still use all three levels.')
args = parser.parse_args()
cc = shlex.split(args.compiler)
root = pathlib.Path(__file__).resolve().parent.parent
examples = root / 'native/examples'
# These literal results are intentionally independent of the JS lesson manifest.
cases = {
    'simd-lanes-1': ('1,0,10,8,6', [('2, 0, 3', '1, 0, 3')], '0,0,10,8,6'),
    'simd-lanes-2': ('n=0 full=0 tail=0:\nn=1 full=0 tail=1: 1\nn=2 full=0 tail=2: 1 0\nn=3 full=0 tail=3: 1 0 10\nn=4 full=1 tail=0: 1 0 10 8\nn=5 full=1 tail=1: 1 0 10 8 6', [('width = 4', 'width = 2')], 'n=0 full=0 tail=0:\nn=1 full=0 tail=1: 1\nn=2 full=1 tail=0: 1 0\nn=3 full=1 tail=1: 1 0 10\nn=4 full=2 tail=0: 1 0 10 8\nn=5 full=2 tail=1: 1 0 10 8 6'),
    'simd-compiler-1': ('first=2 last=65', [('b[i] = 2', 'b[i] = 5')], 'first=5 last=68'),
    'simd-compiler-2': ('ordinary: 4 7 10\ndisjoint: 4 7 10\nin-place: 4 7 10', [('input[] = {1,', 'input[] = {10,')], 'ordinary: 13 7 10\ndisjoint: 13 7 10\nin-place: 13 7 10'),
    'simd-memory-1': ('batch at 0: 2 4 6 8\ntail 4: 10\nstride=1 distance=3', [('width = 4', 'width = 2')], 'batch at 0: 2 4\nbatch at 2: 6 8\ntail 4: 10\nstride=1 distance=3'),
    'simd-memory-2': ('n=0:\nn=1:\nn=2: 1\nn=3: 1\nn=4: mask=0xa 1 3\nn=5: mask=0xa 1 3 4', [('limit = 80', 'limit = 81')], 'n=0:\nn=1:\nn=2:\nn=3:\nn=4: mask=0x8 3\nn=5: mask=0x8 3'),
    'simd-reductions-1': ('empty=1 sum=0 unchanged=1\nsum=8589934591 min=1 max=4294967295', [('UINT32_MAX, 1, UINT32_MAX','UINT32_MAX, 2, UINT32_MAX')], 'empty=1 sum=0 unchanged=1\nsum=8589934592 min=2 max=4294967295'),
    'simd-reductions-2': ('left=0 right=1', [('16777216.0f','8.0f')], 'left=1 right=1'),
}
def edit(source, pairs):
    for old, new in pairs:
        assert old in source, old
        source = source.replace(old, new)
    return source

def run(source, level, directory):
    path = directory / 'example.c'
    binary = directory / 'example'
    path.write_text(source)
    subprocess.run(cc + ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror',level,str(path),'-o',str(binary)], check=True)
    return subprocess.check_output([str(binary)], text=True, timeout=5).strip()

# Keep the actual add_arrays definition intact. Add output in the caller
# for an independent observation of every element, not only its endpoints.
def full_array_output(source):
    assert source.count('    return 0;') == 1
    return source.replace('    return 0;',
        '    for (size_t i = 0; i < 64; ++i)\n'
        '        printf("%s%" PRIu32, i ? "," : "values=", out[i]);\n'
        '    puts("");\n    return 0;')

def full_array_expected(endpoint, values):
    return endpoint + '\nvalues=' + ','.join(str(x) for x in values)

def check_compiler_arrays(directory):
    source = (examples/'simd-compiler-1.c').read_text()
    original, edits, edited = cases['simd-compiler-1']
    correct = 'out[i] = (uint32_t)((uint64_t)a[i] + b[i]);'
    wrong = 'out[i] = i == 17 ? 0 : (uint32_t)((uint64_t)a[i] + b[i]);'
    assert source.count(correct) == 1
    # Explicit nonuniform fixture, including modular wrap and an odd tail.
    prefix, _ = source.split('int main(void)', 1)
    novel = prefix + """int main(void) {
    const uint32_t a[] = {0, UINT32_MAX, 17, UINT32_C(2147483648), 42, 1, 123, 999, 4000};
    const uint32_t b[] = {9, 2, 99, UINT32_C(2147483648), UINT32_MAX, 5, 7, 1, 17};
    uint32_t out[9];
    add_arrays(out, a, b, 9);
    for (size_t i = 0; i < 9; ++i)
        printf("%s%" PRIu32, i ? "," : "", out[i]);
    puts("");
    return 0;
}
"""
    for level in ('-O0', '-O2', '-O3'):
        for label, code, endpoint, values in [
            ('original', source, original, list(range(2, 66))),
            ('edited', edit(source, edits), edited, list(range(5, 69))),
        ]:
            expected = full_array_expected(endpoint, values)
            assert run(full_array_output(code), level, directory) == expected, (level, label)
            # The reported endpoints remain unchanged but index 17 is corrupt.
            mutated = run(full_array_output(code.replace(correct, wrong)), level, directory)
            assert mutated.splitlines()[0] == endpoint, (level, label, 'endpoints')
            corrupted = values.copy()
            corrupted[17] = 0
            assert mutated == full_array_expected(endpoint, corrupted), (level, label, 'mutation')
            assert mutated != expected, (level, label, 'interior control')
            print('Interior control:', level, label, 'index=17 expected=' + str(values[17]), 'observed=0 endpoints unchanged')
        assert run(novel, level, directory) == '9,1,116,0,41,6,130,1000,4017', (level, 'nonuniform')
    print('PASS SIMD full-array original, edit, nonuniform and interior control')

def check_edited_listing_bridge():
    # This is the exact helper invoked in the lesson's temporary-copy guide.
    starter = examples/'simd-compiler-1.c'
    original = starter.read_bytes()
    transcript = subprocess.check_output([sys.executable, str(root/'tools/inspect_simd_compiler_edit.py'), '--compiler', args.compiler], text=True, cwd=root)
    for label, value, endpoint in [('original', 2, 'first=2 last=65'), ('edited', 5, 'first=5 last=68')]:
        assert label + ' result: ' + endpoint in transcript
        assert 'Caller initialization: b[i] = ' + str(value) + ';' in transcript
        assembly = transcript.split('BEGIN ' + label + ' assembly\n', 1)[1].split('END ' + label + ' assembly', 1)[0]
        assert 'add_arrays' in assembly and 'main' in assembly, label
        assert any(line.startswith('Source copy: ') and line.endswith('/' + label + '.c') for line in transcript.splitlines()), label
        assert any(line.startswith('Listing command: ') and '/' + label + '.c' in line and '/' + label + '.s' in line for line in transcript.splitlines()), label
    assert starter.read_bytes() == original
    assert 'Starter unchanged; temporary copies removed.' in transcript
    print(transcript, end='')
    print('PASS SIMD documented original and edited listing bridge')

version = subprocess.check_output(cc+['--version'], text=True).splitlines()[0]
print('Compiler:', version)
print('Target:', subprocess.check_output(cc+['-dumpmachine'], text=True).strip())
print('Mode:', 'guest: O2 + O0/O2/O3 compiler chapters' if args.guest else 'native: O0/O2/O3 all examples')
with tempfile.TemporaryDirectory() as temp:
    directory = pathlib.Path(temp)
    for name, (expected, edits, edited) in cases.items():
        source = (examples/(name+'.c')).read_text()
        levels=('-O2',) if args.guest and not name.startswith('simd-compiler-') else ('-O0','-O2','-O3')
        for level in levels:
            assert run(source, level, directory)==expected,(name,level,'original')
            assert run(edit(source, edits), level, directory)==edited,(name,level,'edit')
        print('PASS SIMD original and literal edit:', name)
    check_compiler_arrays(directory)
    check_edited_listing_bridge()
    # Independent prefix oracle for every selected positive width.
    lanes=(examples/'simd-lanes-2.c').read_text()
    values=['1','0','10','8','6']
    for width in (1,3,8):
        expected='\n'.join('n=%d full=%d tail=%d:'%(n,n//width,n%width)
                           +(' '+' '.join(values[:n]) if n else '') for n in range(6))
        assert run(edit(lanes,[('width = 4','width = '+str(width))]),'-O2',directory)==expected,width
    assert run(edit(lanes,[('b[i+k]','b[0]')]),'-O2',directory)!=cases['simd-lanes-2'][0]
    assert run(edit(lanes,[('for (; i < n; ++i)','for (; i + 1 < n; ++i)')]),'-O2',directory)!=cases['simd-lanes-2'][0]
    # Keep a narrow unsigned accumulation defined while demonstrating lost high bits.
    reduction=(examples/'simd-reductions-1.c').read_text()
    assert run(edit(reduction,[('*sum += (uint64_t)a[i]','*sum = (uint32_t)(*sum + a[i])')]),'-O2',directory)!=cases['simd-reductions-1'][0]
    print('PASS SIMD selected widths, wrong lane, leftover and narrow sum')
    # Whole second batch and odd tail expose index-base mistakes independently.
    source=(examples/'simd-memory-2.c').read_text()
    novel=edit(source,[('0, 80, 79, 100, 80','0, 80, 79, 100, 80, 1, 90, 5, 80'),('n <= 5','n <= 9')])
    expected='n=9: mask=0xa 1 3 mask=0x5 4 6 8'
    assert run(novel,'-O2',directory).splitlines()[-1]==expected
    for pairs in [[('>= limit','> limit')],[('printf(" %zu", i+k)','printf(" %u", k)')],[('for (; i < n; ++i)','for (; i + 1 < n; ++i)')]]:
        assert run(edit(novel,pairs),'-O2',directory).splitlines()[-1]!=expected, pairs
    print('PASS SIMD independent equality, index-base and tail negative controls')
    for name in ('simd-compiler-1','simd-compiler-2'):
        for level in ('-O0','-O2','-O3'):
            # Do not assert a vector width or that the compiler must vectorize.
            flags= ['-Rpass=loop-vectorize','-Rpass-missed=loop-vectorize'] if 'clang' in version.lower() else ['-fopt-info-vec-all']
            assembly=directory/'listing.s'
            proc=subprocess.run(cc+['-std=c17',level,*flags,'-S',str(examples/(name+'.c')),'-o',str(assembly)],text=True,capture_output=True,check=True)
            listing=assembly.read_text()
            functions=('add_arrays',) if name.endswith('1') else ('ordinary','disjoint')
            assert all(fn in listing for fn in functions), (name,level)
            print('LISTING',name,level,'bytes='+str(len(listing.encode())))
            print(proc.stderr if proc.stderr.strip() else '(no loop diagnostics)')
            for line in listing.splitlines():
                if any(fn+':' in line or '_'+fn+':' in line for fn in functions) or any(op in line for op in ('paddd','vpaddd','add\tv','movdqu','movdqa','xmm','ymm','zmm')):
                    print(line)
print('PASS SIMD compiler reports and listings observed; no universal vectorization or speed claim')
