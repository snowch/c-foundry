#!/usr/bin/env python3
"""Compare the checked-in arithmetic reference with arbitrary-precision boundary results."""
import argparse
import json
import random
import shlex
import subprocess
from pathlib import Path

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--sanitize',action='store_true')
args=parser.parse_args()
lessons=json.loads((root/'dist/lessons.js').read_text().split('window.SECTIONS = ',1)[0].removeprefix('window.LESSONS = ').strip().removesuffix(';'))
reference=next(l for l in lessons if l['id']=='arithmetic')['solution']
build=root/'.build/numeric-checks'/Path(shlex.split(args.compiler)[0]).name
build.mkdir(parents=True,exist_ok=True)
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
if args.sanitize:flags+=['-fsanitize=address,undefined','-fno-omit-frame-pointer']
def compile_run(name,source,input=''):
    path=build/(name+'.c');binary=build/name;path.write_text(source)
    subprocess.run(shlex.split(args.compiler)+flags+[str(path),'-o',str(binary),'-lm'],check=True)
    return subprocess.run([str(binary)],input=input,text=True,capture_output=True,check=True,timeout=15).stdout

low,high=-(2**31),2**31-1
values=[low,low+1,-65536,-46341,-46340,-2,-1,0,1,2,46340,46341,65536,high-1,high]
cases=[(op,a,b) for op in '+-*/%' for a in values for b in values]
rng=random.Random(17)
for _ in range(250):
    a,b=rng.randint(low,high),rng.randint(low,high)
    cases.extend((op,a,b) for op in '+-*/%')
cases.extend(('n',value,0) for value in values)
cases.append(('?',1,2))
def expected(op,a,b):
    if op=='?':return False,997
    if op in '/%' and b==0:return False,997
    if op=='+':value=a+b
    elif op=='-':value=a-b
    elif op=='*':value=a*b
    elif op=='n':value=-a
    else:
        quotient=abs(a)//abs(b)
        if (a<0)!=(b<0):quotient=-quotient
        # C remainder is invalid too when the quotient cannot fit.
        if not low<=quotient<=high:return False,997
        value=quotient if op=='/' else a-quotient*b
    return (True,value) if low<=value<=high else (False,997)
driver=r'''
_Static_assert(INT_MAX==2147483647&&INT_MIN==(-2147483647-1),"32-bit fixture target required");
int main(void){char operation;int a,b;while(scanf(" %c%d%d",&operation,&a,&b)==3){
    int out=997;bool ok=operation=='n'?checked_negate(a,&out):calculate(operation,a,b,&out);
    printf("%d %d\n",ok,out);
}return ferror(stdin)?1:0;}
'''
output=compile_run('arithmetic',reference.split('int main(void)',1)[0]+driver,''.join(f'{op} {a} {b}\n' for op,a,b in cases))
lines=output.splitlines();assert len(lines)==len(cases)
for case,line in zip(cases,lines):
    accepted,value=map(int,line.split());want=expected(*case)
    assert (bool(accepted),value)==want,(case,line,want)
print(f'PASS {len(cases)} arbitrary-precision numeric oracle cases: sign quadrants, endpoints, random pairs, division/remainder, negation, and rejection preservation')

part=json.loads((root/'dist/part7.js').read_text().split(' = ',1)[1].strip().removesuffix(';'))['c-guarantees']['topics']
def lesson_source(topic):
    return part[str(topic)]['code'].split('int main(void)',1)[0]

def compare(name, topic, driver, rows, oracle):
    output=compile_run(name,lesson_source(topic)+driver,''.join(' '.join(map(str,row))+'\n' for row in rows))
    lines=output.splitlines()
    assert len(lines)==len(rows),(name,len(lines),len(rows))
    for row,line in zip(rows,lines):
        assert tuple(map(int,line.split()))==oracle(*row),(name,row,line,oracle(*row))
    print(f'PASS {name}: {len(rows)} independent cases')

compare('lesson-arithmetic',6,r'''
int main(void){char op;int a,b;while(scanf(" %c%d%d",&op,&a,&b)==3){
    int out=997;bool ok=op=='+'?checked_add(a,b,&out):op=='-'?checked_subtract(a,b,&out):checked_multiply(a,b,&out);
    printf("%d %d\n",ok,out);
}return ferror(stdin)?1:0;}
''',[row for row in cases if row[0] in '+-*'],expected)

def divrem_expected(op,a,b):
    ok,value=expected(op,a,b)
    if op=='n':return ok,77,88,value if ok else 99
    return ok,value if ok else 77,expected('%',a,b)[1] if ok else 88,99

compare('lesson-divrem',7,r'''
int main(void){char op;int a,b;while(scanf(" %c%d%d",&op,&a,&b)==3){
    int q=77,r=88,n=99;bool ok=op=='n'?checked_negate(a,&n):checked_divrem(a,b,&q,&r);
    printf("%d %d %d %d\n",ok,q,r,n);
}return ferror(stdin)?1:0;}
''',[row for row in cases if row[0] in '/n'],divrem_expected)

compare('lesson-narrow',5,r'''
_Static_assert(CHAR_BIT==8&&SCHAR_MIN==-128&&SCHAR_MAX==127,"eight-bit fixture");
int main(void){int a;while(scanf("%d",&a)==1){
    signed char out=7;bool ok=to_signed_char(a,&out);
    printf("%d %d\n",ok,(int)out);
}return ferror(stdin)?1:0;}
''',[(a,) for a in [low,high,*range(-260,261)]],
    lambda a:(-128<=a<=127,a if -128<=a<=127 else 7))

compare('lesson-comparison',4,r'''
int main(void){int a;unsigned b;size_t count;while(scanf("%d%u%zu",&a,&b,&count)==3){
    printf("%d %d\n",mathematical_less(a,b),valid_index(a,count));
}return ferror(stdin)?1:0;}
''',[(a,b,c) for a in values for b in [0,1,3,2**32-1] for c in [0,1,3,2**32-1]],
    lambda a,b,c:(a<b,0<=a<c))

finite_driver=r'''
int main(void){
    const char *bad[]={"nan","inf","-inf","1e9999","1e-9999","","1.25x","1.25 "," ","+"};
    for(size_t i=0;i<sizeof bad/sizeof bad[0];++i){double out=7.0;if(parse_finite(bad[i],&out)||out!=7.0)return 1;}
    double out=0.0;if(!parse_finite("-1.25",&out)||out!=-1.25)return 1;
    if(!parse_finite("  +0x1.8p+1",&out)||out!=3.0)return 1;
    puts("PASS finite parser: categories, range errors, malformed input, and output preservation");return 0;
}
'''
print(compile_run('finite-input',part['9']['code'].split('int main(void)',1)[0]+finite_driver).strip())
tolerance_driver=r'''
int main(void){
    if(!nearly_equal(0.0,0.075,0.1,0.0)||!nearly_equal(0.075,0.15,0.1,0.0)||nearly_equal(0.0,0.15,0.1,0.0))return 1;
    if(nearly_equal(NAN,0.0,0.1,0.0)||nearly_equal(INFINITY,INFINITY,0.1,0.0)||nearly_equal(0.0,0.0,-1.0,0.0)||nearly_equal(2.0,2.0,0.1,0.0))return 1;
    if(!nearly_equal(0.0,0.001,0.002,0.0)||nearly_equal(0.0,0.001,0.0,0.1)||
       !nearly_equal(0.9,1.0,0.0,0.11)||nearly_equal(0.9,1.0,0.0,0.09)||
       nearly_equal(0.0,0.0,0.1,-0.1))return 1;
    puts("PASS tolerance policy: nontransitivity, nonfinite rejection, and explicit domain");return 0;
}
'''
print(compile_run('tolerance',part['8']['code'].split('int main(void)',1)[0]+tolerance_driver).strip())

for topic,name,before,after,want in [
    (8,'stored-increment','one=1.0','one=2.0','sum=0.30000000000000004 exact=0 close=1\nrounded_big=9007199254740994 small_increment_lost=0 lost=2 spacing=2\n'),
    (9,'finite-infinity','parse_finite("nan",','parse_finite("inf",','nan_self_equal=0 nan_classified=1 infinity_classified=1\nnan_rejected=1 preserved=1\nfinite_accepted=1 value=-1.25\n'),
    (10,'stored-subnormal','lost=scalbn(source,-1)','lost=scalbn(source,0)','below_min_is_subnormal=1 smallest_positive=1\nscaled_to_zero=0 finite_subnormal=1 lost_is_subnormal=1\n'),
]:
    code=part[str(topic)]['code']
    assert code.count(before)==1,(name,before)
    assert compile_run(name,code.replace(before,after))==want,name
    print(f'PASS {name}: edited native source')
