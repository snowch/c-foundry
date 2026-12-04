// One local compiler worker for inline lessons and the command workspace.
(()=>{
 const base=new URL('.',document.currentScript.src),choices=[5,15,30,60],key='c-foundry:runner-idle',introKey='c-foundry:runner-intro:1';
 let minutes=30,ack=false;try{const value=Number(localStorage.getItem(key));if(choices.includes(value))minutes=value;ack=localStorage.getItem(introKey)==='1';}catch{}
 let lastRunMs=null,worker,pending,expiry,lastUsed=0,boots=0,phase='Stopped',origin,initialised=false;
 const button=document.querySelector('#code-runner-open'),summary=document.querySelector('#runner-summary');
 const availability=document.createElement('p');availability.className='lab-header-announcement';availability.setAttribute('role','status');document.body.append(availability);
 const dialog=document.createElement('dialog');dialog.id='code-runner-dialog';dialog.setAttribute('aria-labelledby','runner-title');
 dialog.innerHTML=`<div class="runner-heading"><h2 id="runner-title">Code runner</h2><button type="button" data-close>Close</button></div><p data-state role="status">Click Run in a lesson to start the code runner automatically.</p><dl class="runner-measures"><div><dt><abbr title="WebAssembly">WASM</abbr> memory allocated</dt><dd data-memory>0.0 MiB</dd></div><div><dt>Last compile and run</dt><dd data-timing>No completed run</dd></div></dl><p class="runner-measure-note">The runner does not report its WASM allocation while active. Other browser memory is excluded. Time includes compilation and execution (including startup).</p><label class="runner-timeout" for="runner-idle">Keep ready between runs<select id="runner-idle" aria-describedby="runner-idle-help">${choices.map(n=>`<option value="${n}">${n} minutes</option>`).join('')}</select></label><p class="runner-setting-note" id="runner-idle-help">Frees memory after this time without a run. Saved in this browser.</p><div class="runner-actions"><button type="button" data-start>Start code runner</button><button type="button" data-stop hidden>Free memory</button></div><p class="runner-setting-note">Stopping keeps your code, results and saved workspace files. Browser Linux has separate controls. Its guest files must be exported before stopping or reloading it.</p>`;document.body.append(dialog);
 // Runner settings are a dismissible, nonmodal panel. Keep introductions and recovery modal.
function mountRunnerPanel(button,dialog){
 dialog.classList.add('code-runner-panel');
 button.setAttribute('aria-controls',dialog.id);button.setAttribute('aria-expanded','false');
 const fit=()=>{
  if(!dialog.open)return;
  const anchor=button.getBoundingClientRect(),height=window.visualViewport?.height??innerHeight;
  // The header may scroll offscreen while settings are open. Keep the panel
  // reachable at the viewport edge, re-anchoring when the header returns.
  dialog.style.top=Math.max(8,Math.min(anchor.bottom+8,height-dialog.offsetHeight-8))+'px';
  dialog.style.left=Math.max(8,Math.min(anchor.right-dialog.offsetWidth,innerWidth-dialog.offsetWidth-8))+'px';
 };
 let returnFocus=button;
 const reveal=target=>{
  const r=target.getBoundingClientRect(),height=window.visualViewport?.height??innerHeight;
  if(r.top<0||r.bottom>height||r.left<0||r.right>innerWidth)target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 };
 const close=(restore=false)=>{
  if(dialog.open)dialog.close();
  button.setAttribute('aria-expanded','false');
  if(restore){
   let target=returnFocus?.isConnected?returnFocus:button;
   target.focus({preventScroll:true});
   if(document.activeElement!==target){target=button;target.focus({preventScroll:true});}
   // Close/Escape from inside the panel must return visible keyboard focus.
   // Outside dismissal does not change the learner's scroll position.
   reveal(target);
  }
 };
 const open=()=>{if(dialog.open)return;returnFocus=document.activeElement===document.body||document.activeElement.closest('dialog:not([open])')?button:document.activeElement;dialog.show();button.setAttribute('aria-expanded','true');fit();dialog.querySelector('[data-close]').focus({preventScroll:true});};
 dialog.addEventListener('close',()=>{if(!dialog.open)button.setAttribute('aria-expanded','false');});
 document.addEventListener('pointerdown',event=>{if(dialog.open&&!dialog.contains(event.target)&&!button.contains(event.target))close();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open&&!document.querySelector('dialog:modal')){event.preventDefault();close(dialog.contains(document.activeElement));}});
 addEventListener('resize',fit);addEventListener('scroll',fit,{passive:true});
 // The in-app router uses history.pushState, which does not fire hashchange.
 // It owns destination heading focus; closing settings must not restore focus.
 addEventListener('c-foundry:route',()=>close());addEventListener('hashchange',()=>close());
 if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(dialog);
 return {open,close,reveal,toggle:()=>dialog.open?close(true):open()};
}
const panel=mountRunnerPanel(button,dialog);
const intro=document.createElement('dialog');intro.id='runner-intro';intro.setAttribute('aria-labelledby','runner-intro-title');intro.innerHTML='<h2 id="runner-intro-title">Code runs on your device</h2><p>The C compiler and your program use this device’s CPU and memory. The runner stays ready between lessons and the C workspace to avoid loading the compiler again.</p><p data-time></p><p>Use <strong>Code runner</strong> in the header to change the time or free memory sooner. Your code, results and saved workspace files are kept.</p><button class="primary" type="button" data-back>Continue run</button><button type="button" data-settings>Runner settings</button>';document.body.append(intro);
 const recovery=mountRuntimeRecovery({save:()=>window.cFoundryReadingState.save(),beforeOpen(){
  const active=document.activeElement,fromPanel=dialog.open&&dialog.contains(active),focus=intro.open?origin:fromPanel?button:active;
  if(intro.open)intro.close('cancel');
  panel.close();
  // Recovery is modal. If it replaces settings, make its eventual focus
  // destination visible even when the page was scrolled past the header.
  if(fromPanel)panel.reveal(button);
  return focus;
 },runLabel:'Run code'});
 function state(value){
  phase=value;summary.textContent=value;
  // The worker, not the program's exit code, determines global availability.
  // Free memory, cancellation and idle release terminate this worker.
  const status=value==='Ready'?'ready':value==='Could not start'?'unavailable':worker?'busy':'neutral';
  const label={ready:'ready',unavailable:'unavailable',busy:'busy',neutral:'not initialised'}[status];
  if(button.dataset.runnerStatus!==status){
   button.dataset.runnerStatus=status;
   button.setAttribute('aria-label','Code runner: '+label);button.title='Code runner: '+label;
   // The native modal makes the outside live region inert while open;
   // keep its text synchronized so it cannot report a stale state on close.
   availability.textContent='Code runner: '+label;
  }
  dialog.querySelector('[data-state]').textContent=value==='Stopped'?'Click Run in a lesson to start the code runner automatically.':value;
  const start=dialog.querySelector('[data-start]'),stop=dialog.querySelector('[data-stop]');
  const next=worker?stop:start,previous=worker?start:stop;
  // Make the replacement available before hiding the focused action. Otherwise
  // native focus can fall back to the body; don't move focus in any other case.
  next.hidden=false;stop.textContent=pending?(pending.preparing?'Stop startup':'Stop run'):'Free memory';
  if(dialog.open&&document.activeElement===previous)next.focus();
  previous.hidden=true;
  dialog.querySelector('[data-memory]').textContent=!worker?'0.0 MiB':'Unavailable';dialog.querySelector('[data-timing]').textContent=lastRunMs==null?'No completed run':(lastRunMs/1000).toFixed(1)+' s';
 }
 function touch(){lastUsed=Date.now();clearTimeout(expiry);if(worker&&!pending)expiry=setTimeout(checkIdle,minutes*60000);}
 function checkIdle(){if(worker&&!pending&&Date.now()-lastUsed>=minutes*60000)stop('Stopped after inactivity');else if(worker&&!pending)expiry=setTimeout(checkIdle,Math.max(10,minutes*60000-(Date.now()-lastUsed)));}
 function releaseWorker(){worker?.terminate();worker=null;initialised=false;}
 function stop(message='Stopped'){
  const job=pending;pending=null;clearTimeout(expiry);clearTimeout(job?.timer);releaseWorker();state(message);job?.emit({type:'cancelled',message});
 }
 function failure(data){const job=pending;pending=null;clearTimeout(expiry);clearTimeout(job?.timer);releaseWorker();state('Could not start');job?.emit(data);recovery.open();}
 function create(){if(worker)return;const instance=new Worker(new URL('compiler/worker.js',base));worker=instance;boots++;
  instance.onerror=event=>{event.preventDefault();if(worker===instance)failure({type:'error',runtimeLoad:true,message:event.message||'The compiler worker could not start.'});};
  instance.onmessage=({data})=>{const job=pending;if(worker!==instance||!job)return;
   if(data.type==='output'){job.emit(data);return;}
   if(data.type==='stage'){
    // Compiling/running is reported only after the actual worker runtime has
    // initialised. A validation error before loading is not evidence of this.
    if(data.stage==='compiling'||data.stage==='running')initialised=true;
    state({loading:'Starting',compiling:'Compiling',running:'Running'}[data.stage]||'Working');if(data.stage==='running'){clearTimeout(job.timer);job.timer=setTimeout(()=>stop('Program stopped after five seconds.'),5000);}job.emit(data);return;
   }
   if(data.runtimeLoad){failure(data);return;}
   if(data.type==='done'&&(data.exitCode??0)===0&&!job.preparing&&job.inline)lastRunMs=performance.now()-job.started;pending=null;clearTimeout(job.timer);
   if(data.type==='ready'||data.type==='done')initialised=true;
   if(initialised){state('Ready');touch();}
   else {releaseWorker();state('Stopped');}
   job.emit(data);
  };
 }
 function begin(client,data,emit){
  if(pending){emit({type:'error',message:'Another compile or command is running. Wait for it to finish, or stop it in Code runner.'});return;}
  clearTimeout(expiry);
  // Own the request before constructing or posting to a worker: the browser
  // can synchronously refuse either operation without an onerror event.
  pending={client,emit,inline:!data.kind,preparing:data.type==='prepare',started:performance.now(),timer:setTimeout(()=>stop('Build stopped after two minutes. Check your connection and retry.'),120000)};
  try{create();state('Starting');worker.postMessage(data);}
  catch(error){failure({type:'error',runtimeLoad:true,message:error?.message||'The compiler worker could not start.'});}
 }
 function acknowledge(){ack=true;try{localStorage.setItem(introKey,'1');}catch{}}
 function execute(client,data,emit){if(!worker&&!ack){origin=document.activeElement;intro.querySelector('[data-time]').textContent=`It stops after ${minutes} minutes without a run.`;intro.returnValue='';intro.showModal();intro.addEventListener('close',()=>{if(intro.returnValue==='cancel'){emit({type:'cancelled',message:'Run cancelled.'});return;}acknowledge();begin(client,data,emit);},{once:true});return;}begin(client,data,emit);}
 function createWorker(){let disposed=false;const client={onmessage:null,onerror:null,postMessage(data){if(!disposed)execute(client,data,reply=>{if(!disposed)client.onmessage?.({data:reply});});},terminate(){if(pending?.client===client)stop('Run stopped. Your code and previous results are kept.');disposed=true;}};return client;}
 button.onclick=()=>{origin=button;panel.toggle();};dialog.querySelector('[data-close]').onclick=()=>panel.close(true);
 dialog.querySelector('[data-start]').onclick=()=>{acknowledge();begin(null,{type:'prepare'},()=>{});};dialog.querySelector('[data-stop]').onclick=()=>stop();
 dialog.querySelector('#runner-idle').value=String(minutes);dialog.querySelector('#runner-idle').onchange=event=>{minutes=Number(event.target.value);try{localStorage.setItem(key,String(minutes));dialog.querySelector('#runner-idle-help').textContent='Frees memory after this time without a run. Saved in this browser.';}catch{dialog.querySelector('#runner-idle-help').textContent='Applies to this tab. The browser could not save this setting.';}if(worker&&!pending)checkIdle();};
 intro.addEventListener('cancel',event=>{event.preventDefault();intro.close('cancel');origin?.focus();});intro.querySelector('[data-back]').onclick=()=>intro.close('run');intro.querySelector('[data-settings]').onclick=()=>{intro.close('run');panel.open();};
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkIdle();});addEventListener('pagehide',()=>stop());
 const theme=document.querySelector('#theme');function label(){theme.textContent=document.documentElement.dataset.theme==='dark'?'Light theme':'Dark theme';}label();theme.onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('c-foundry-theme',document.documentElement.dataset.theme);}catch{}label();};
 state('Stopped');
 window.cFoundryRunner={createWorker,stop,recovery,get busy(){return !!pending||intro.open;},get boots(){return boots;},get state(){return phase;}};
})();
