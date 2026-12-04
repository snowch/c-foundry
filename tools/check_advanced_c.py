#!/usr/bin/env python3
"""Strict C17 advanced declaration, representation and interface fixtures."""
import argparse, pathlib, shlex, subprocess, tempfile, shutil, sys
ROOT=pathlib.Path(__file__).resolve().parent.parent
FLAGS=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror']
CASES={
'advanced-declarations-1':('row=6 indirect=4 result=6 ok=1\nrow stride equals row size=1\nempty=0 retained=6','{4,5,6}','{8,9,10}','row=10 indirect=8 result=10 ok=1\nrow stride equals row size=1\nempty=0 retained=10'),
'advanced-declarations-2':('before=12 first=2\nafter=16 suffix=14 q=8','*q=8','*q=10','before=12 first=2\nafter=18 suffix=16 q=10'),
'advanced-objects-1':('len=4 bytes=aabc\noverflow=1 retained=1\nempty=0','"abcd"','"wxyz"','len=4 bytes=wwxy\noverflow=1 retained=1\nempty=0'),
'advanced-objects-2':('encoded=1,5 copy_equal=1 zero=0,0\nafter_edit_equal=0','.level=5','.level=3','encoded=1,3 copy_equal=1 zero=0,0\nafter_edit_equal=0'),
'advanced-interfaces-1':('generic=6 i=4 double=2.5\ntoken=row2 value=7','int i=3','int i=5','generic=10 i=6 double=2.5\ntoken=row2 value=7'),
'advanced-interfaces-2':('ok=1 total=3.75\nwrong count=0 retained=3.75\npromoted float total=3.75','1.25,2.5','1.25,3.5','ok=1 total=4.75\nwrong count=0 retained=4.75\npromoted float total=3.75')}
def run(args,check=True):
 return subprocess.run([str(x) for x in args],text=True,capture_output=True,timeout=60,check=check)
def output(args):return run(args).stdout.rstrip('\n')
def require(ok,message):
 if not ok:raise AssertionError(message)
def main():
 p=argparse.ArgumentParser();p.add_argument('--compiler',default='gcc');p.add_argument('--guest',action='store_true');args=p.parse_args()
 cc=shlex.split(args.compiler);print(output(cc+['--version']).splitlines()[0])
 with tempfile.TemporaryDirectory(prefix='advanced-c-') as path:
  d=pathlib.Path(path);src=d/'test.c';exe=d/'test'
  for id,(want,old,new,edited) in CASES.items():
   original=(ROOT/'native/examples'/f'{id}.c').read_text();require(original.count(old)==1,id+' edit anchor')
   for opt in (('-O2',) if args.guest else ('-O0','-O2','-O3')):
    for code,expected in [(original,want),(original.replace(old,new),edited)]:
     src.write_text(code);run(cc+FLAGS+[opt,src,'-o',exe]);require(output([exe])==expected,id+' wrong output')
   print('PASS E1 independent original/edit: '+id)
  negatives={
   'pointer shape':'int main(void){int a[2][3]={{0}};int **p=a;return p!=0;}',
   'pointee const':'int main(void){int a=0;const int *p=&a;*p=1;return a;}',
   'pointer const':'int main(void){int a=0,b=1;int *const p=&a;p=&b;return *p;}',
   'unsupported generic':'int main(void){return _Generic(1L,int:1,double:2);}',
   'opaque type':'#include "sample.h"\nint main(void){return sizeof(Sample);}'}
  lib=ROOT/'native/advanced-c'
  for name,code in negatives.items():
   src.write_text(code);r=run(cc+FLAGS+['-I',lib,'-c',src,'-o',d/'negative.o'],False);require(r.returncode!=0 and r.stderr.strip(),name+' not diagnosed')
   print('PASS E1 compile-only diagnostic: '+name)
  # Controlled allocation-failure adapter, with the exact owned-source function.
  original=(ROOT/'native/examples/advanced-objects-1.c').read_text()
  marker='struct Sample *p=malloc(sizeof *p+n);'
  require(original.count(marker)==1,'allocation anchor')
  isolated=original.split('int main(void){')[0].replace(marker,'struct Sample *p=NULL;')
  src.write_text(isolated+'int main(void){struct Sample old={.n=0}; struct Sample *s=&old; return make_sample(4,&s)!=0 || s!=&old;}\n')
  run(cc+FLAGS+['-O2',src,'-o',exe]);require(output([exe])=='','allocation failure output')
  print('PASS E1 controlled allocation failure retains output')
  run(cc+FLAGS+['-O2','-c',lib/'sample.c','-o',d/'sample.o'])
  run(cc+FLAGS+['-O2','-c',lib/'client.c','-o',d/'client.o'])
  want='values=0,9 invalid=0 overflow=0 retained=1'
  run(cc+[d/'client.o',d/'sample.o','-o',exe]);require(output([exe])==want,'separate object result')
  print('PASS E1 separate translation units and opaque caller')
  ar=shutil.which('ar')
  if ar:
   run([ar,'rcs',d/'libsample.a',d/'sample.o']);run(cc+[d/'client.o',d/'libsample.a','-o',exe]);require(output([exe])==want,'static archive output')
   print('PASS E1 static archive link')
  else:print('Static archive unavailable: ar not found')
  if args.guest:print('Shared-library probe not requested in guest; separate objects and static archive tested')
  elif sys.platform.startswith('linux') or sys.platform=='darwin':
   shared=d/('libsample.dylib' if sys.platform=='darwin' else 'libsample.so')
   flag='-dynamiclib' if sys.platform=='darwin' else '-shared'
   probe=run(cc+FLAGS+['-O2','-fPIC',flag,lib/'sample.c','-o',shared],False)
   if probe.returncode:print('Shared-library probe unavailable: '+probe.stderr.strip())
   else:
    run(cc+[d/'client.o',shared,'-Wl,-rpath,'+str(d),'-o',exe]);require(output([exe])==want,'shared library output')
    print('PASS E1 actual shared-library link and run')
  else:print('Shared-library probe unavailable on this checker platform')
if __name__=='__main__':main()
