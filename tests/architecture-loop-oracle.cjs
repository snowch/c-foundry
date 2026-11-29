// Independent explicit expected traces for the four recorded bounded inputs.
const instructions=['testl %edi, %edi','jle .L4','movl $0, %eax','movl $0, %edx','.L3:','addl %eax, %edx','addl $1, %eax','cmpl %eax, %edi','jne .L3','.L1:','movl %edx, %eax','ret','.L4:','movl $0, %edx','jmp .L1'];
const na='not yet assigned',nf='not yet set';
const body={
 1:[[0,0,1],[1,0,0],[1,0,1],[1,0,1]],
 3:[[0,0,1],[1,0,0],[1,0,0],[1,0,0],[1,1,0],[2,1,0],[2,1,0],[2,1,0],[2,3,0],[3,3,0],[3,3,1],[3,3,1]],
 4:[[0,0,1],[1,0,0],[1,0,0],[1,0,0],[1,1,0],[2,1,0],[2,1,0],[2,1,0],[2,3,0],[3,3,0],[3,3,0],[3,3,0],[3,6,0],[4,6,0],[4,6,1],[4,6,1]]
};
function trace(n){
 let active,values;
 if(n===0){active=[-1,0,1,13,14,10,11];values=[[na,na,nf],[na,na,1],[na,na,1],[na,0,1],[na,0,1],[0,0,1],[0,0,1]];}
 else{
  const total={1:0,3:3,4:6}[n];active=[-1,0,1,2,3,...Array.from({length:n},()=>[5,6,7,8]).flat(),10,11];
  values=[[na,na,nf],[na,na,0],[na,na,0],[0,na,0],[0,0,0],...body[n],[total,total,1],[total,total,1]];
 }
 return active.map((a,i)=>({active:a,state:[n,...values[i],i===active.length-1?'caller':instructions[active[i+1]]]}));
}
module.exports={instructions,trace};
