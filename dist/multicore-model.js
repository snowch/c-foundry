// Deterministic teaching models, not CPU traces, topology probes or timings.
(()=>{
 const contexts={serial:{cores:1,slots:1},resident:{cores:1,slots:2},separate:{cores:2,slots:1},'resident-ready':{cores:1,slots:2,readyB:true},'separate-ready':{cores:2,slots:1,readyB:true},'third-ready':{cores:1,slots:2,third:true}};
 function contextTrace(id){
  const config=contexts[id];if(!config)throw Error('Unknown context experiment');
  const jobs=[{id:'A',input:1},{id:'B',input:2,independent:!!config.readyB},...(config.third?[{id:'C',input:3,independent:true}]:[])].map(j=>({...j,core:null,ready:null,result:null}));
  const snapshots=[],snapshot=(tick,issue)=>({tick,issue:[...issue],jobs:jobs.map(j=>({...j})),completed:jobs.filter(j=>j.result!==null).length});
  snapshots.push(snapshot(0,Array(config.cores).fill('—')));
  for(let tick=1;jobs.some(j=>j.result===null);tick++){
   if(tick>32)throw Error('Unbounded context model');
   // Admission at start, stable A/B/C order, one issue per core per tick.
   for(let core=0;core<config.cores;core++){
    while(jobs.filter(j=>j.core===core&&j.result===null).length<config.slots){
     const next=jobs.find(j=>j.core===null);if(!next)break;next.core=core;
    }
   }
   const issue=Array(config.cores).fill('idle');
   for(let core=0;core<config.cores;core++){
    const j=jobs.find(j=>j.core===core&&j.result===null&&(j.independent||j.ready===null||j.ready<=tick));if(!j)continue;
    if(!j.independent&&j.ready===null){j.ready=tick+3;issue[core]=j.id+' load';}
    else{j.result=j.input*2;issue[core]=j.id+' compute';}
   }
   snapshots.push(snapshot(tick,issue));
  }
  return snapshots;
 }
 const buffers={pending:['Ax','By','Ay','Bx','Ad','Bd'],drained:['Ax','By','Ad','Bd','Ay','Bx'],staggered:['Ax','By','Ad','Bx','Ay','Bd']};
 function bufferTrace(id){
  const actions=buffers[id];if(!actions)throw Error('Unknown buffer experiment');
  let x=0,y=0,a=null,b=null,readA=null,readB=null;const snapshots=[];
  const snapshot=(action)=>({action,x,y,a,b,readA,readB});snapshots.push(snapshot('Before issue'));
  for(const op of actions){let label;
   switch(op){case 'Ax':a=1;label='A queues x=1';break;case 'By':b=1;label='B queues y=1';break;
   case 'Ad':x=a;a=null;label='A drains x';break;case 'Bd':y=b;b=null;label='B drains y';break;
   case 'Ay':readA=y;label='A reads shared y';break;case 'Bx':readB=x;label='B reads shared x';break;default:throw Error('Unknown model action');}
   snapshots.push(snapshot(label));
  }return snapshots;
 }
 const placements={producer:[[0,'P'],[0,'Q'],[1,'P'],[1,'Q']],owner:[[0,'P'],[1,'Q'],[0,'P'],[1,'Q']],crossed:[[1,'P'],[0,'Q'],[0,'P'],[1,'Q']]};
 function placementTrace(id){
  const actions=placements[id];if(!actions)throw Error('Unknown placement experiment');
  let local=0,remote=0,P=null,Q=null;const snapshots=[{action:'Before first touch',P,Q,local,remote,access:'—'}];
  for(const [node,page] of actions){const first=(page==='P'?P:Q)===null;if(first){if(page==='P')P=node;else Q=node;}
   const home=page==='P'?P:Q,access=home===node?'local':'remote';if(access==='local')local++;else remote++;
   snapshots.push({action:'Node '+node+' touches '+page+(first?' (first)':''),P,Q,local,remote,access});
  }return snapshots;
 }
 window.MULTICORE_MODEL={contexts,contextTrace,buffers,bufferTrace,placements,placementTrace};
})();
