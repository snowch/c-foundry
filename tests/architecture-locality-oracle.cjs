// Explicit independent source-order fixture; no production cache algorithm.
const cells=[
 ['a[0][0]',0,'0x3000',0,0],['a[0][1]',4,'0x3004',0,0],['a[0][2]',8,'0x3008',0,0],['a[0][3]',12,'0x300c',0,0],
 ['a[1][0]',16,'0x3010',1,1],['a[1][1]',20,'0x3014',1,1],['a[1][2]',24,'0x3018',1,1],['a[1][3]',28,'0x301c',1,1],
 ['a[2][0]',32,'0x3020',2,0],['a[2][1]',36,'0x3024',2,0],['a[2][2]',40,'0x3028',2,0],['a[2][3]',44,'0x302c',2,0]
];
const patterns={
 rows:{
  order:[0,1,2,3,4,5,6,7,8,9,10,11],
  results:['miss','hit','hit','hit','miss','hit','hit','hit','miss','hit','hit','hit'],
  sums:[1,3,6,10,15,21,28,36,45,55,66,78],
  slots:[[0,null],[0,null],[0,null],[0,null],[0,1],[0,1],[0,1],[0,1],[2,1],[2,1],[2,1],[2,1]]
 },
 columns:{
  order:[0,4,8,1,5,9,2,6,10,3,7,11],
  results:['miss','miss','miss','miss','hit','miss','miss','hit','miss','miss','hit','miss'],
  sums:[1,6,15,17,23,33,36,43,54,58,66,78],
  slots:[[0,null],[0,1],[2,1],[0,1],[0,1],[2,1],[0,1],[0,1],[2,1],[0,1],[0,1],[2,1]]
 }
};
const inputs=['rows','columns','rows-edit','columns-edit'];
const slotText=line=>line===null?'empty':'line '+line;
function oracle(input){
 const edited=input.endsWith('-edit'),p=patterns[input.split('-')[0]];
 return [{active:-1,cell:null,slots:[null,null],state:['not accessed','—','—','—','—','not accessed',0,0,0,'empty','empty']},
  ...p.order.map((cell,i)=>{const hits=p.results.slice(0,i+1).filter(r=>r==='hit').length;return {
   active:i,cell,slots:p.slots[i],state:[...cells[cell],p.results[i],hits,i+1-hits,p.sums[i]+(edited?19:0),...p.slots[i].map(slotText)]};})];
}
module.exports={cells,patterns,inputs,oracle};
