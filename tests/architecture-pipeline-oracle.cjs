// Independent explicit schedule fixtures, not the production dependency scheduler.
const inputs=['one','two','one-edit','two-edit'];
const schedules={
 one:{issue:[1,3,5,7,9],ready:[3,5,7,9,11],target:['sum','sum','sum','sum','sum'],totals:[1,3,6,10,15]},
 two:{issue:[1,2,3,4,5,7],ready:[3,4,5,6,7,9],target:['even','odd','even','odd','even','sum'],totals:[1,2,4,6,9,15]},
};
function oracle(input){
 const kind=input.split('-')[0],edit=input.endsWith('-edit'),s=schedules[kind],labels=s.target.map((target,i)=>i===5?'result = even + odd':target+' += '+(i===0&&edit?20:i+1));
 const totals=s.totals.map((v,i)=>v+(edit&&s.target[i]!=='odd'?19:0));
 const rows=labels.map((label,i)=>[label,String(s.issue[i]),String(s.ready[i])]);
 const states=Array.from({length:s.ready.at(-1)+1},(_,cycle)=>{
  const active=s.issue.indexOf(cycle),future=s.issue.findIndex(n=>n>cycle),value=target=>{let v=0;s.target.forEach((t,i)=>{if(t===target&&s.ready[i]<=cycle)v=totals[i]});return v};
  const statuses=s.issue.map((issue,i)=>cycle<s.issue[i]?'waiting':cycle===issue?'issuing':cycle<s.ready[i]?'in flight':'ready');
  return {active,statuses,state:[cycle,kind==='one'?value('sum'):'—',kind==='two'?value('even'):'—',kind==='two'?value('odd'):'—',active<0?'none':labels[active],future<0?'none':labels[future],cycle===s.ready.at(-1)?totals.at(-1):'not ready']};
 });
 return {rows,states};
}
// Expected visible table is independent of the renderer. Both future times are hidden.
const visibleRows=(rows,cycle)=>rows.map(([label,issue,ready])=>[label,cycle>=Number(issue)?issue:'—',cycle>=Number(ready)?ready:'—']);
module.exports={inputs,oracle,visibleRows};
