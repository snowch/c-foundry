// Independent explicit target-layout and complete per-step expectations.
const instructions=['row_value:','leaq (%rsi,%rsi,2), %rax','movl 4(%rdi,%rax,4), %eax','ret','row_active:','leaq (%rsi,%rsi,2), %rax','movzbl 8(%rdi,%rax,4), %eax','ret'];
const cases=[
 ['v0',0,0,4,'0x2004',0,11,1,'0-2'],
 ['v1',1,12,4,'0x2010',3,22,1,'1-2'],
 ['v2',2,24,4,'0x201c',6,33,1,'2-2'],
 ['a0',0,0,8,'0x2008',0,1,5,'0-3'],
 ['a1',1,12,8,'0x2014',3,0,5,'1-3'],
 ['a2',2,24,8,'0x2020',6,1,5,'2-3']
];
function trace(c){const [,index,record,member,address,helper,value,start]=c;
 const fixed=['0x2000',index],offsets=[record,member,address];
 return [
  {active:-1,state:[...fixed,'not assigned by function',...offsets,'not read',instructions[start]]},
  {active:start,state:[...fixed,helper,...offsets,'not read',instructions[start+1]]},
  {active:start+1,state:[...fixed,value,...offsets,value,instructions[start+2]]},
  {active:start+2,state:[...fixed,value,...offsets,value,'caller']}
 ];
}
const ranges=['0','1–3','4–7','8','9–11','12','13–15','16–19','20','21–23','24','25–27','28–31','32','33–35'];
const values=['7','not a field','11','1','not a field','8','not a field','22','0','not a field','9','not a field','33','1','not a field'];
module.exports={instructions,cases,trace,ranges,values};
