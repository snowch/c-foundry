/* Self-hosted Linux terminal with a guest-only file-transfer bridge. */
(() => {
 const localBase=new URL('.',document.currentScript?.src||location.href);
  const $=id=>document.getElementById(id),escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const HOST=new URL('linux/index.html',localBase).href;
  const SETUP='cd /root/work/c-foundry && gcc --version | head -1';
  const SAVE='cd ~/work && tar czf ~/c-foundry-work.tar.gz c-foundry && export_file ~/c-foundry-work.tar.gz';
  const RESTORE='mkdir -p ~/work && tar xzf ~/c-foundry-work.tar.gz -C ~/work && cd ~/work/c-foundry';
  let lastSelection={chapterId:'',command:''};
  let ready=false,pending=null,expanded=false,previousOverflow='',focusInert=[],nativePending=null,bootFailed=false;
  let frame=null,sourceIndex,sourceLoading,currentSource="",currentText="",sourceSelection=0,sourceImport=0,sourceContext={chapter:null,command:"make counter"};
  const sourceDrafts=new Map(),unsavedSources=new Set();
  function commands(chapter){
    const result=new Set([chapter.command,...(chapter.id==='first-program'?['man 3 printf']:[])]),data=authoredLessons.content[chapter.id];
    if(chapter.id==='recovery')result.add('make project PROJECT=tinydb-recovery');
    if(chapter.id==='ship')result.add('make project PROJECT=tinydb-app');
    if(chapter.id==='richer-queries')result.add('make project PROJECT=tinydb-column');
    if(['columnar-pipeline','columnar-aggregates'].includes(chapter.id))result.add('make project PROJECT=tinydb-analytics');
    if(['typed-selection','typed-joins'].includes(chapter.id))result.add('make project PROJECT=tinydb-operators');
    if(chapter.id==='typed-transactions')result.add('make project PROJECT=tinydb-transaction');
    if(['service-frames','local-db-service'].includes(chapter.id))result.add('make project PROJECT=tinydb-service');
    if(['bounded-coordinator','snapshot-workers'].includes(chapter.id))result.add('make project PROJECT=tinydb-coordinator');
    if(chapter.id==='retained-versions')result.add('make project PROJECT=tinydb-versions');
    if(['journal-replay','verified-checkpoint'].includes(chapter.id)){result.add('make project PROJECT=tinydb-journal');result.add('make project PROJECT=tinydb-journal-owner');}
    for(const topic of chapter.topics){const t=data.topics[topic.id];const command=t.command||`make example EXAMPLE=${chapter.id}-${topic.id}`;result.add(command);result.add(command+' RUN_ONLY=1');if(t.lab)result.add(t.lab.command);}
    if(data.nativePractice)result.add(`make project PROJECT=${data.nativePractice.id}`);
    if(data.practicePlan)result.add(data.practicePlan.command||`make example EXAMPLE=${data.practicePlan.example}`);
    return result;
  }
  function show(chapterId='',command='',returnPractice=false){
    if(!chapterId&&!command){chapterId=lastSelection.chapterId;command=lastSelection.command;returnPractice=lastSelection.returnPractice;}
    const chapter=chapterId?COURSE.chapters.find(c=>c.id===chapterId):null;
    if(chapterId&&!chapter||command&&(!chapter||!commands(chapter).has(command)))return false;
    lastSelection={chapterId,command,returnPractice};
    const help=command==='man 3 printf';$('linux-view').classList.toggle('linux-help-mode',help);
    document.querySelector('#linux-view>h1').textContent=help?'Practise finding help with man':'Browser Linux';
    let guide=$('linux-help-guide');if(!guide){guide=document.createElement('section');guide.id='linux-help-guide';guide.innerHTML='<h2>Find a rule, then use it in your code</h2><p>Open the printf manual below. In the terminal’s Find in manual field, enter <strong>RETURN VALUE</strong> and choose <strong>Find</strong>. Read what success and failure return.</p><button id="linux-help-open">Open printf · man 3 printf</button><p>Use <strong>Next page</strong>, <strong>Previous page</strong> or swipe inside the manual. <strong>Close manual · q</strong> returns to the shell without stopping Linux.</p><p>After closing the manual, enter <code>man -k printf</code> in <strong>Command</strong> and choose <strong>Run</strong>. Find the entry in section 3, the section for C library functions.</p><a class="primary-link" href="#/chapter/first-program/6">Back to the prediction and C program →</a>';
      document.querySelector('#linux-view .linux-steps').before(guide);$('linux-help-open').onclick=()=>copy('linux-command');}
    guide.hidden=!help;
    const nextContext={chapter,command:command||chapter?.command||'make counter'};
    const changed=nextContext.chapter!==sourceContext.chapter||nextContext.command!==sourceContext.command;
    sourceContext=nextContext;
    if(sourceIndex&&changed)chooseSource();
    $('linux-context').textContent=chapter?`Chapter ${chapter.number}: ${chapter.title}`:'A complete Linux toolchain, running in your browser';
    $('linux-command').textContent=command||chapter?.command||'make counter';
    const topic=command==='man 3 printf'?chapter?.topics.find(t=>t.id==='6'):chapter?.topics.find(topic=>{const t=authoredLessons.content[chapter.id].topics[topic.id];return (t.command||`make example EXAMPLE=${chapter.id}-${topic.id}`)===command.replace(/ RUN_ONLY=1$/,'')||t.lab?.command===command;});
    const project=returnPractice&&chapter?authoredLessons.practices(chapter).find(p=>p.project):null;
    $('linux-return').href=project?project.href:chapter?'#/chapter/'+chapter.id+(topic?'/'+topic.id:''):'#/course';
    $('linux-return').textContent=project?'← Return to practice: '+project.title:chapter?'← Return to '+(topic?.title||chapter.title):'← Complete course';
    return true;
  }
  function start(focus=true){
    if(frame){if(focus)frame.focus();return;}
    bootFailed=false;
    const width=$('linux-terminal').clientWidth||Math.max(240,innerWidth-64),cols=Math.max(18,Math.min(100,Math.floor((width-96)/10)));
    const url=new URL(HOST);if(!focus)url.hash='lesson';
    frame=document.createElement('iframe');frame.title='C Foundry self-hosted Linux terminal';frame.src=url.href;frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads allow-forms');frame.setAttribute('allow','fullscreen; clipboard-read; clipboard-write');frame.allowFullscreen=true;
    const focusBar=document.createElement('div');focusBar.className='linux-focus-bar';focusBar.innerHTML='<strong>Browser Linux</strong><button type="button" id="linux-exit-expanded">Exit full screen</button>';
    $('linux-terminal').replaceChildren(focusBar,frame);$('linux-exit-expanded').onclick=()=>setExpanded(false);$('linux-start').hidden=true;$('linux-stop').hidden=false;$('linux-fullscreen').hidden=false;
    if(focus)frame.focus();
    $('linux-session-status').textContent='Starting the self-hosted Linux guest. The course files are prepared automatically. Wait for Linux is ready.';
  }
  function stop(){if(!frame)return;if(!confirm('Stop Browser Linux? Export a work backup first. Unsaved terminal files will be lost.'))return;setExpanded(false);$('linux-terminal').replaceChildren();frame=null;ready=false;pending=null;bootFailed=false;finishNative(Error('Linux session ended before a result. Your browser draft is kept.'));$('linux-start').hidden=false;$('linux-stop').hidden=true;$('linux-fullscreen').hidden=true;$('linux-session-status').textContent='Terminal stopped. Start a new session and import your work backup to continue.';$('linux-feedback').textContent='Linux session ended. Pending work requests are cancelled; check any completed downloads.';$('linux-start').focus();}
  function sendPending(){if(!ready||!frame||!pending)return;frame.contentWindow.postMessage({channel:'foundry-linux',...pending},location.origin);pending=null;}
  function queue(packet){if(nativePending){$('linux-feedback').textContent='Wait for the current lesson run to finish.';return false;}if(pending){$('linux-feedback').textContent='Linux is starting for the requested command. Wait for it to be ready.';return false;}pending=packet;start();sendPending();return true;}
  function copy(id){
    if(id==='linux-source-apply'){if(!currentSource)return;queue({type:'apply',path:'/root/work/c-foundry/'+currentSource,source:currentText,command:'cd /root/work/c-foundry && '+sourceContext.command,id:Date.now()});}
    else {if(id==='linux-restore'&&!confirm('Restore the uploaded work archive? Export current guest work first if you want to keep it.'))return;queue({type:'command',command:(id==='linux-command'?'cd /root/work/c-foundry && ':'')+$(id).textContent});}
  }
  addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame?.contentWindow||event.data?.channel!=='foundry-linux')return;const d=event.data;if(d.type==='exit-expanded'){setExpanded(false);return;}if(d.type==='focus-exit'&&expanded){$('linux-exit-expanded').focus();return;}if(d.type==='ready'){ready=true;bootFailed=false;sendPending();sendNative();}if(d.type==='pager'){if($('linux-help-open'))$('linux-help-open').disabled=d.active;}if(d.type==='status'){$('linux-session-status').textContent=d.message;if(nativePending&&!ready)nativePending.progress(d.message);}if(d.type==='submitted')$('linux-feedback').textContent='Sent '+d.path+' to Linux. Inspect the terminal output.';if(d.type==='native-progress'&&nativePending?.id===d.id&&!nativePending.accepting&&(!nativePending.cancelling||['user-cancelling','cancelling'].includes(d.stage)))nativePending.progress(d.stage);if(d.type==='native-candidate'&&nativePending?.id===d.id)decideNativeCandidate(d.result);if(d.type==='native-result'&&nativePending?.id===d.id)receiveNativeResult(d.result);if(d.type==='error'){if(typeof d.id==='string'&&/^[a-f0-9]{32}$/.test(d.id)){if(nativePending?.id===d.id)finishNative(Error(d.message));return;}if(!ready)bootFailed=true;if(nativePending&&(!ready||d.id===nativePending.id))finishNative(Error(d.message));pending=null;$('linux-feedback').textContent=d.message;}});
  const sourceKey=path=>'c-foundry-linux-source:'+path;
  const validSourcePath=path=>/^native\/[A-Za-z0-9_./-]+\.[ch]$/.test(path)&&!path.split('/').includes('..');
  const status=message=>$('linux-source-status').textContent=message;
  const hasSource=path=>!!sourceIndex&&validSourcePath(path)&&Object.hasOwn(sourceIndex.files,path);
  const projectSources={
    'record-store':'native/projects/record-store/store.c',
    'binary-record':'native/projects/binary-record/record.c',
    'tinydb':'native/projects/tinydb/table.c',
    'tinydb-query':'native/projects/tinydb/query.c',
    'tinydb-persistence':'native/projects/tinydb/persistence.c',
    'tinydb-pager':'native/projects/tinydb/pager.c',
    'tinydb-index':'native/projects/tinydb/index.c',
    'tinydb-planner':'native/projects/tinydb/planner.c',
    'tinydb-recovery':'native/projects/tinydb/recovery.c',
    'tinydb-app':'native/projects/tinydb/app.c',
    'tinydb-column':'native/projects/tinydb/column.c',
    'tinydb-analytics':'native/projects/tinydb/analytics.c',
    'tinydb-operators':'native/projects/tinydb/operators.c',
    'tinydb-transaction':'native/projects/tinydb/transaction.c',
    'tinydb-coordinator':'native/projects/tinydb/coordinator.c',
    'tinydb-service':'native/projects/tinydb/service.c',
    'tinydb-versions':'native/projects/tinydb/versions.c',
    'tinydb-journal':'native/projects/tinydb/journal.c',
    'tinydb-journal-owner':'native/projects/tinydb/coordinator.c'
  };
  function defaultSource(){
    const {chapter,command}=sourceContext;
    if(command==='python3 tools/library_lab.py --learner --compiler gcc')return 'native/libraries/tinydb/tinydbkit.c';
    const project=command.match(/^make project PROJECT=([a-z0-9-]+)(?:\s|$)/);
    if(project)return projectSources[project[1]]||'';
    const debug=command.match(/^make debug-(?:lab|gdb|check) LAB=([a-z0-9-]+)(?:\s|$)/);
    if(debug)return 'native/debugging/'+debug[1]+'/main.c';
    const example=command.match(/^make example EXAMPLE=([a-z0-9-]+)(?:\s|$)/);
    const id=example?.[1]||(command==='man 3 printf'?'first-program-6':command===chapter?.command?chapter.id+'-'+chapter.topics[0].id:null);
    if(id){const main='native/examples/'+id+'/main.c',flat='native/examples/'+id+'.c';return hasSource(main)?main:hasSource(flat)?flat:'';}
    if(command==='make counter')return 'native/demos/counter.c';
    return '';
  }
  function enableSourceControls(active){
    $('linux-source-code').disabled=!active;
    for(const id of ['linux-source-download','linux-source-reset','linux-source-import'])$(id).disabled=!active;
    for(const id of ['linux-source-apply','linux-source-export'])document.querySelector('[data-linux-copy="'+id+'"]').disabled=!active;
  }
  function clearSource(message){
    sourceSelection++;currentSource='';currentText='';$('linux-source-file').value='';
    $('linux-source-code').value='';$('linux-source-apply').textContent='';$('linux-source-export').textContent='';
    $('linux-source-file').disabled=!sourceIndex;enableSourceControls(false);status(message);
  }
  function showSource(path){
    if(!hasSource(path)){clearSource('Choose a source file for the selected command. No default source is available.');return;}
    sourceSelection++;currentSource=path;$('linux-source-file').value=path;
    let draft=sourceDrafts.get(path),readFailed=false;
    if(draft===undefined)try{draft=localStorage.getItem(sourceKey(path))??undefined;}catch(_){readFailed=true;}
    currentText=draft??sourceIndex.files[path];$('linux-source-code').value=currentText;
    const name=path.replaceAll('/','__');
    $('linux-source-export').textContent='export_file ~/work/c-foundry/'+path;
    $('linux-source-apply').textContent='cp ~/'+name+' ~/work/c-foundry/'+path+' && cd ~/work/c-foundry && '+sourceContext.command;
    $('linux-source-file').disabled=false;enableSourceControls(true);
    status(unsavedSources.has(path)?'Draft is kept in this session only. Download the file to keep it.':readFailed?'Could not read the saved browser draft. Showing the original; download any new edits.':draft===undefined?'Original source displayed. Edits are saved as a browser draft when storage is available.':'Browser draft restored. Choose Run edited source in Linux to apply it and run the displayed command.');
  }
  function chooseSource(){const path=defaultSource();if(hasSource(path))showSource(path);else clearSource('Choose a source file for the selected command. No default source is available.');}
  function saveDraft(path,text){
    if(path===currentSource)currentText=text;sourceDrafts.set(path,text);
    try{localStorage.setItem(sourceKey(path),text);unsavedSources.delete(path);return true;}
    catch(_){unsavedSources.add(path);return false;}
  }
  async function loadSources(){
    if(sourceIndex){if(currentSource)showSource(currentSource);else chooseSource();return;}
    if(sourceLoading)return sourceLoading;
    $('linux-source-retry').hidden=true;status('Loading the course source files…');
    sourceLoading=(async()=>{
      // Assign the shared promise before fetch executes, even if a platform
      // throws synchronously. The finally block can then reliably clear it.
      await Promise.resolve();
      try{
      const response=await fetch(document.querySelector('meta[name="gpu-release"]')?new URL('assets/browser-linux-sources.json',localBase):'assets/browser-linux-sources.json');
      if(!response.ok)throw Error('Source request failed');
      const value=await response.json();
      if(value.format!==1||!value.files||typeof value.files!=='object'||Array.isArray(value.files))throw Error('Invalid source index');
      const entries=Object.entries(value.files);
      if(!entries.length||entries.some(([path,text])=>!validSourcePath(path)||typeof text!=='string'))throw Error('Invalid source index');
      sourceIndex=value;
      $('linux-source-file').innerHTML='<option value="">Choose a source file</option>'+entries.map(([path])=>'<option value="'+escape(path)+'">'+escape(path)+'</option>').join('');
      chooseSource();
    }catch(_){clearSource('Could not load the source editor. Choose Retry source loading, or edit the imported bundle using nano.');$('linux-source-retry').hidden=false;}
    finally{sourceLoading=null;}})();
    await sourceLoading;
  }
  // Shared browser draft ownership. The lesson never writes over guest project
  // files: only its isolated build receives the chosen draft.
  async function pilotSource(path){
    if(!sourceIndex)await loadSources();
    if(!hasSource(path))throw Error('Course source could not be loaded. Retry source loading.');
    let draft=sourceDrafts.get(path),readFailed=false;
    if(draft===undefined)try{draft=localStorage.getItem(sourceKey(path))??undefined;}catch(_){readFailed=true;}
    return {original:sourceIndex.files[path],draft:draft??sourceIndex.files[path],readFailed,sessionOnly:unsavedSources.has(path)};
  }
  function pilotSave(path,text){
    const saved=saveDraft(path,text);
    if(currentSource===path){$('linux-source-code').value=text;status(saved?'Draft saved here. Choose Run edited source in Linux to apply it and run the displayed command.':'Storage unavailable. This draft stays in this session only; download it to keep it.');}
    return saved;
  }
  function finishNative(error,result){
    if(!nativePending)return;
    const request=nativePending;nativePending=null;clearTimeout(request.bootTimer);clearTimeout(request.responseTimer);
    if(error)request.reject(error);else request.resolve(result);
  }
  function companionRequest(packet){
    return /^local-db-service-[1-4]$/.test(packet?.example)&&packet.file==='main.c'&&['starter','current'].includes(packet.mode)&&
      (packet.action===undefined?'run':packet.action)==='run'&&(packet.compiler===undefined?'gcc':packet.compiler)==='gcc';
  }
  function cancelPrivateRun(example){
    if(!nativePending||nativePending.packet.example!==example||!companionRequest(nativePending.packet)||nativePending.cancelling||nativePending.accepting)return;
    const request=nativePending;request.cancelling=true;request.progress('user-cancelling');
    if(!request.sent){
      finishNative(null,{id:request.id,status:'cancelled',message:'Private run cancelled before source submission. Your guest and draft are kept.'});
    }else frame?.contentWindow.postMessage({channel:'foundry-linux',type:'native-cancel',id:request.id},location.origin);
  }
  function unacceptedNativeResult(request,result,message){
    const raw={};for(const name of ['build','run'])if(rawCapture(result?.[name]))raw[name]=result[name];
    return {id:request.id,status:'failed',message,...raw};
  }
  function validCompanionCandidate(request,result){
    if(!request.plan||!advancedSourceReceipt(request.plan,result))return false;
    if(Object.hasOwn(result,'companion')){
      const c=result.companion;
      if(!c||Object.keys(c).sort().join(',')!=='cacheHits,physicalCompanionCompiles,referenceVerified,selectedFresh,strategy'||c.selectedFresh!==true)return false;
      if(c.strategy==='cold'){
        if(request.packet.mode!=='starter'||result.status!=='ran'||c.cacheHits!==0||c.physicalCompanionCompiles!==16||c.referenceVerified!==true)return false;
      }else if(c.strategy!=='warm'||c.cacheHits!==16||c.physicalCompanionCompiles!==0||c.referenceVerified!==false)return false;
    }
    return result.status==='ran'?completeCapture(result.build)&&captureState(result.run)==='complete':
      result.status==='build-failed'&&!result.run&&captureState(result.build)==='complete'&&result.build.exit!==0;
  }
  function decideNativeCandidate(result){
    const request=nativePending;if(!request||!companionRequest(request.packet)||!request.sent||request.candidateSeen)return;
    request.candidateSeen=true;
    // The same owning parent event linearizes acceptance versus explicit
    // Cancel. The source plan already binds the actual submitted bytes.
    let decision='reject';
    if(!request.cancelling&&validPilotResult(result,request.packet,request.id)){
      decision=validCompanionCandidate(request,result)?'accept':'observe';
      request.candidate=JSON.stringify(result);request.decision=decision;
      if(decision==='accept'){
        request.accepting=true;request.progress('companion-accepting');
      }
    }
    if(nativePending===request)frame?.contentWindow.postMessage({channel:'foundry-linux',type:'native-decision',id:request.id,decision},location.origin);
  }
  function receiveNativeResult(result){
    const request=nativePending;if(!request)return;
    if(!companionRequest(request.packet)){finishNative(validPilotResult(result,request.packet,request.id)?null:Error('Linux returned an invalid result. Retry the run.'),result);return;}
    if(!validPilotResult(result,request.packet,request.id)){finishNative(Error('Linux returned an invalid result. Retry the run.'));return;}
    // A final result must either match the exact parent-observed candidate,
    // or be explicit failure/cancellation evidence. A late completed result
    // cannot bypass cancellation or the parent source-ownership decision.
    if(request.cancelling&&result.status!=='cancelled'){
      result=unacceptedNativeResult(request,result,'Cancellation was requested before result acceptance. Any completed raw capture is unaccepted; cancellation was not confirmed. Your guest and draft are kept.');
    }else if(!['failed','cancelled'].includes(result.status)&&
             (!['accept','observe'].includes(request.decision)||request.candidate!==JSON.stringify(result))){
      result=unacceptedNativeResult(request,result,'Linux returned a result without the owning lesson acceptance decision. Its raw capture is unassociated; your guest and draft are kept.');
    }
    finishNative(null,result);
  }
  function sendNative(){
    if(!ready||!frame||!nativePending||nativePending.sent)return;
    nativePending.sent=true;clearTimeout(nativePending.bootTimer);
    const id=nativePending.id;
    // Independent parent watchdog: also recover if the ready iframe loses
    // the request or its terminal-side exchange handler stops responding.
    nativePending.responseTimer=setTimeout(()=>{
      if(nativePending?.id!==id)return;
      frame?.contentWindow.postMessage({channel:'foundry-linux',type:'native-abandon',id},location.origin);
      finishNative(Error('Linux did not confirm the private request. Your draft and mutable workspace are kept. Retry Run.'));
    },companionRequest(nativePending.packet)?(nativePending.packet.mode==='starter'?1050000:540000):420000);
    frame.contentWindow.postMessage({channel:'foundry-linux',type:'native-run',id:nativePending.id,...nativePending.packet},location.origin);
  }
  function runPilot(packet,progress,plannedId,acceptPlan){
    if(nativePending||pending)return Promise.reject(Error('Another Linux request is in progress. Wait for its result.'));
    if(bootFailed&&!ready&&frame){$('linux-terminal').replaceChildren();frame=null;$('linux-stop').hidden=true;$('linux-fullscreen').hidden=true;$('linux-start').hidden=false;}
    const id=plannedId===undefined?crypto.randomUUID().replaceAll('-',''):plannedId;
    if(typeof id!=='string'||!/^([0-9a-f]{32})$/.test(id))return Promise.reject(Error('Invalid private request identity.'));
    return new Promise((resolve,reject)=>{
      nativePending={id,packet,progress,resolve,reject,sent:false,plan:acceptPlan};
      nativePending.bootTimer=setTimeout(()=>{if(nativePending?.id===id&&!ready){bootFailed=true;finishNative(Error('Linux did not become ready. Retry Run; your draft is kept.'));}},300000);
      progress(ready?'preparing':'Preparing Browser Linux on your device…');
      start(false);sendNative();
    });
  }
  const sourceTools = $('linux-source-tools');
  sourceTools.querySelector(':scope > p').innerHTML =
    'Select a source file and edit it. Check whether your draft was saved. Download session-only edits before leaving. ' +
    'Tab and Shift+Tab move focus out of the editor. Use spaces for indentation. Choose ' +
    '<strong>Run edited source in Linux</strong> to replace the selected guest file with the editor draft and run the displayed command. ' +
    'Check that the selected file belongs to that command, then inspect the terminal output for the actual result.';
  const sourceRetry = document.createElement('button');
  sourceRetry.id = 'linux-source-retry';
  sourceRetry.type = 'button';
  sourceRetry.hidden = true;
  sourceRetry.textContent = 'Retry source loading';
  $('linux-source-status').after(sourceRetry);

  sourceTools.ontoggle=()=>{if(sourceTools.open)loadSources();};
  sourceRetry.onclick=loadSources;
  $('linux-source-file').onchange=event=>showSource(event.target.value);
  $('linux-source-code').oninput=()=>{if(!currentSource)return;sourceImport++;status(saveDraft(currentSource,$('linux-source-code').value)?'Draft saved here. Choose Run edited source in Linux to apply it and run the displayed command.':'Storage unavailable. This draft stays in this session only; download it to keep it.');};
  $('linux-source-download').onclick=()=>{if(!currentSource)return;const url=URL.createObjectURL(new Blob([currentText],{type:'text/x-c'})),a=document.createElement('a');a.href=url;a.download=currentSource.replaceAll('/','__');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('linux-source-import').onclick=()=>{if(currentSource)$('linux-source-import-file').click();};
  $('linux-source-import-file').onchange=async event=>{
    const file=event.target.files[0],target=currentSource,selection=sourceSelection;
    event.target.value='';
    if(!file||!target)return;
    const request=++sourceImport;
    try{
      if(!/\.(c|h|txt)$/i.test(file.name))throw Error('Choose a .c, .h or .txt source file.');
      if(file.size>1048576)throw Error('Choose a C source file up to 1 MB.');
      const bytes=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read that file.'));reader.readAsArrayBuffer(file);});
      if(request!==sourceImport)return;
      let text;try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch(_){throw Error('Choose a valid UTF-8 text file.');}
      if(currentSource!==target||sourceSelection!==selection)throw Error('Source selection changed. Select the intended path and import again.');
      $('linux-source-code').value=text;
      const saved=saveDraft(target,text);
      status(saved?'Imported draft for '+target+' and saved it in this browser. Guest file unchanged.':'Storage unavailable. Imported draft for '+target+' stays in this session only; download it to keep it. Guest file unchanged.');
    }catch(error){if(request===sourceImport)status(error.message+(unsavedSources.has(currentSource)?' Current draft stays in this session only; download it to keep it.':''));}
  };
  $('linux-source-reset').onclick=()=>{
    if(!currentSource)return;
    if(!confirm('Restore this original source file? Its draft edits will be replaced.')){status('Reset cancelled. Draft and guest unchanged.'+(unsavedSources.has(currentSource)?' Download the session-only draft to keep it.':''));return;}
    try{localStorage.removeItem(sourceKey(currentSource));}
    catch(_){status('Could not reset the browser draft. Previous editor text kept; guest unchanged.'+(unsavedSources.has(currentSource)?' Download the session-only draft to keep it.':''));return;}
    sourceDrafts.delete(currentSource);unsavedSources.delete(currentSource);showSource(currentSource);
    status('Original source restored in the editor; browser draft removed. Guest file unchanged.');
  };
  $('linux-setup').textContent=SETUP;$('linux-save').textContent=SAVE;$('linux-restore').textContent=RESTORE;
  $('linux-start').onclick=start;$('linux-stop').onclick=stop;
  function setExpanded(active){
    if(active&&!frame)return;
    if(active===expanded)return;expanded=active;
    const panel=$('linux-terminal');panel.classList.toggle('is-expanded',active);$('linux-fullscreen').setAttribute('aria-expanded',String(active));
    if(active){focusInert=[];for(let node=panel;node.parentElement&&node!==document.body;node=node.parentElement){for(const sibling of node.parentElement.children)if(sibling!==node){focusInert.push([sibling,sibling.inert]);sibling.inert=true;}}previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Browser Linux full screen');$('linux-exit-expanded').focus();}
    else{for(const [node,inert] of focusInert)node.inert=inert;focusInert=[];document.body.style.overflow=previousOverflow;panel.removeAttribute('role');panel.removeAttribute('aria-modal');panel.removeAttribute('aria-label');$('linux-fullscreen').focus();}
    frame?.contentWindow.postMessage({channel:'foundry-linux',type:'expanded',active},location.origin);
  }
  $('linux-fullscreen').onclick=()=>setExpanded(!expanded);
  addEventListener('keydown',event=>{if(expanded&&event.key==='Escape'){event.preventDefault();setExpanded(false);}else if(expanded&&event.key==='Tab'&&event.shiftKey&&event.target.id==='linux-exit-expanded'){event.preventDefault();frame.contentWindow.postMessage({channel:'foundry-linux',type:'focus-last'},location.origin);}});
  addEventListener('c-foundry:route',()=>{if(!location.hash.startsWith('#/linux'))setExpanded(false);});

  document.querySelectorAll('[data-linux-copy]').forEach(button=>button.onclick=()=>copy(button.dataset.linuxCopy));
  window.addEventListener('beforeunload',event=>{if(frame||unsavedSources.size){event.preventDefault();event.returnValue='';}});
  // Pilot lesson results remain in this page session; source drafts retain the
  // same path-keyed ownership as the terminal source editor.
  const pilotSessions=new Map();
  const targets={
    'files-bytes-1':{line:/fseek\(file,\s*[^,]+,\s*SEEK_SET\)/,edit:/fseek\(file,\s*([^,]+),/},
    'typed-transactions-2':{line:/DB_TXN_INSERT,[^,]+,/,edit:/DB_TXN_INSERT,([^,]+),/},
    'reliability-1':{line:/WORKERS\s*=\s*[^,]+,/,edit:/WORKERS\s*=\s*([^,]+),/},
    'os-mapping-1':{edit:/edit\(fd,\s*length,\s*1,\s*'([^']+)'\)/},
    'os-mapping-2':{edit:/view\[1\]\s*=\s*'([^']+)'/},
    'threads-1':{edit:/jobs\[i\]\s*=\s*\(Job\)\{i\s*\+\s*([^,]+),/},
    'threads-2':{edit:/Job\s+job\s*=\s*\{([^,]+),/},
    'threads-3':{edit:/int\s+increment\s*=\s*([^;]+);/},
    'coordination-1':{edit:/payload\s*=\s*([^;]+);/},
    'coordination-2':{file:'queue.h',edit:/WORK_CAP\s*=\s*([^}]+?)\s*}/},
    'coordination-3':{edit:/WORKERS\s*=\s*([^}]+?)\s*}/}
  };
  const ne2=window.nativeNE2||{},advanced=window.nativeAdvancedRoutes||{};
  let advancedRegistry=null,advancedLoading=null;
  // The registry receives actual immutable release assets, not route data
  // that could supply its own expected manifest or source bytes.
  async function loadAdvancedRegistry(){
    if(advancedRegistry)return advancedRegistry;
    if(advancedLoading)return advancedLoading;
    advancedLoading=(async()=>{
      await Promise.resolve();
      try{
        if(!sourceIndex)await loadSources();
        if(!sourceIndex||!window.nativeNE3NE7Adapter)throw Error('Native lesson registry inputs unavailable.');
        const path=document.querySelector('meta[name="gpu-release"]')?new URL('assets/native-example-cases.json',localBase):'assets/native-example-cases.json';
        const response=await fetch(path);
        if(!response.ok)throw Error('Native lesson manifest unavailable.');
        const manifest=await response.json();
        const registry=await window.nativeNE3NE7Adapter.createRegistry({manifest,sourceIndex});
        if(Object.keys(registry.routes).length!==43||Object.keys(advanced).length!==43||
           Object.keys(advanced).some(id=>registry.routes[id]?.file!==advanced[id].file))throw Error('Native lesson route inventory mismatch.');
        advancedRegistry=registry;return registry;
      }catch(error){throw Error('Could not verify the native lesson source and manifest. Retry source loading. '+error.message);}
      finally{advancedLoading=null;}
    })();
    return advancedLoading;
  }
  Object.assign(targets,Object.fromEntries(Object.entries(advanced).map(([id,r])=>[id,{file:r.file}])));
  Object.assign(targets,Object.fromEntries(Object.entries(ne2).map(([id,r])=>[id,{edit:r.anchors['main.c'],files:r.files}])));
  const pilotProgress={'initializing-worker':'Linux shell is ready. Waiting for the worked-example runner to initialize…',compiler:'Identifying the selected compiler…',checking:'Checking the retained checkpoint bytes…',preparing:'Preparing the private course files…',building:'Building the full example with GCC…',running:'Running the native program…',waiting:'Linux is still confirming this private run…',cancelling:'Linux did not confirm the private run. Requesting cancellation without stopping your guest…','user-cancelling':'Cancelling this private run without stopping your Linux guest…','companion-cold':'First starter run verifies the course components and original compiler result. This can take several minutes…','companion-warm':'Checking reusable course components against the current compiler and files…','companion-check':'Checking course component inputs and compiler identity…','companion-selected':'Compiling the selected source afresh with GCC…','companion-link':'Linking a fresh native executable…','companion-starter-run':'Running the private starter before verification…','companion-reference':'Verifying the starter against the full original GCC build. This can take several minutes…','companion-reference-run':'Running the original compiler reference for comparison…','companion-original':'Building the full example from source with GCC. No prior compiled components used…','companion-accepting':'Accepting the verified private result…'};
  function locatePilot(panel,id){
    const editor=panel.querySelector('textarea'),text=editor.value,file=pilotSessions.get(id)?.file||'main.c';
    if(advanced[id]){
      const state=pilotSessions.get(id),step=(panel.querySelector('[data-native-step]')?.value||'primary:0').split(':');
      const loc=advancedRegistry?.locate(id,state.path,text,Number(step[1]),step[0]),note=panel.querySelector('[data-native-line]');
      if(!loc){note.textContent='The original edit anchor was changed or is unavailable. Your draft is kept; find the relevant expression in your source.';return;}
      note.textContent='Edit on line '+loc.line+'. Focus the source editor to make the change. Find the edit keeps the keyboard closed.';
      editor.setSelectionRange(loc.start,loc.end);
      const style=getComputedStyle(editor),lineHeight=parseFloat(style.lineHeight)||23,column=loc.start-text.lastIndexOf('\n',loc.start-1)-1;
      editor.scrollTop=Math.max(0,(loc.line-3)*lineHeight);editor.scrollLeft=Math.max(0,(column-10)*(parseFloat(style.fontSize)||16)*0.6);
      return;
    }
    const pattern=ne2[id]?.anchors[file]||targets[id].edit,match=pattern.exec(text);
    const note=panel.querySelector('[data-native-line]');
    if(!match){note.textContent='The original edit pattern was changed. Your draft is kept; find the relevant expression in your source.';return;}
    const start=match.index+match[0].indexOf(match[1]),end=start+match[1].length,line=text.slice(0,start).split('\n').length,column=start-text.lastIndexOf('\n',start-1)-1;
    note.textContent='Edit on line '+line+'.'+(ne2[id]?' Focus the source editor to make the change. Find the edit keeps the keyboard closed.':'');
    // Selection without focus does not invoke the software keyboard.
    editor.setSelectionRange(start,end);
    const style=getComputedStyle(editor),lineHeight=parseFloat(style.lineHeight)||23;
    editor.scrollTop=Math.max(0,(line-3)*lineHeight);
    editor.scrollLeft=Math.max(0,(column-10)*(parseFloat(style.fontSize)||16)*0.6);
  }
  function knownSeekSource(source,original){return typeof original==='string'&&(source===original||source===original.replace('fseek(file, 0, SEEK_SET)','fseek(file, -1, SEEK_SET)'));}
  function pilotSummary(id,run,known,result){
    if(id==='files-bytes-1'){
      const actual=run.stderr.split('\n').find(line=>line.startsWith('fseek:')||line.startsWith('fseek failed'));
      const line=run.stdout.split('\n').find(value=>value.trim());
      const preview=value=>value.length>140?value.slice(0,140)+'…':value;
      return actual?(known?'fseek reported: ':'stderr reports: ')+preview(actual):line?'Read from stream: '+preview(line):'No text read from the stream.';
    }
    if(id==='typed-transactions-2'){
      const m=/\bduplicate=(\d+) success=(\d+) generation=(\d+) score30=(-?\d+) count=(\d+) output=(\d+)\b/.exec(run.stdout);
      if(m)return 'Duplicate: '+m[1]+' · committed: '+m[2]+' · Ada: '+m[4]+' · rows: '+m[5];
    }
    if(id==='reliability-1'){
      const controlled=/\bcontrolled_requests=(\d+) controlled_busy=(\d+)\b/.exec(run.stdout);
      const workload=/\brequests=(\d+) busy_bounded=(\d+)\b/.exec(run.stdout);
      const measured=/\bobserved_busy_attempts=(\d+)\b/.exec(run.stderr);
      if(controlled&&workload&&measured)return 'Completed updates: '+workload[1]+' · forced busy attempts: '+controlled[2]+' · observed busy attempts (this schedule): '+measured[1];
    }
    if(id==='os-mapping-1'){
      const m=/^bytes=(.{4}) zero_rejected=(\d+) end_rejected=(\d+) oversize_rejected=(\d+) sync_ok=(\d+)$/m.exec(run.stdout);
      if(m)return 'File bytes: '+m[1]+' · zero-length rejected: '+m[2]+' · end rejected: '+m[3]+' · oversize rejected: '+m[4]+' · sync flag: '+m[5];
    }
    if(id==='os-mapping-2'){
      const m=/^private=(.{4}) file=(.{4})$/m.exec(run.stdout);
      if(m)return 'Mapped bytes: '+m[1]+' · file bytes: '+m[2];
    }
    if(id==='threads-1'){
      const rows=[...run.stdout.matchAll(/^job=(\d+) input=(-?\d+) result=(-?\d+)$/gm)];
      const total=/^joined=(\d+) sum=(-?\d+)$/m.exec(run.stdout);
      if(rows.length===4&&total)return 'Inputs: '+rows.map(row=>row[2]).join(', ')+' · results: '+rows.map(row=>row[3]).join(', ')+' · joined: '+total[1]+' · sum: '+total[2];
    }
    if(id==='threads-2'){
      const m=/^input=(-?\d+) result=(-?\d+)$/m.exec(run.stdout);
      if(m)return 'Input: '+m[1]+' · result: '+m[2];
    }
    if(id==='threads-3'){
      const m=/^separate=(-?\d+) whole=(-?\d+) expected=(-?\d+)$/m.exec(run.stdout);
      if(m)return 'Separate read/write: '+m[1]+' · whole-operation lock: '+m[2]+' · expected: '+m[3];
    }
    if(id==='coordination-1'){
      const m=/^wait_entered=(\d+) result=(-?\d+)$/m.exec(run.stdout);
      if(m)return 'Wait entered: '+m[1]+' · result: '+m[2];
    }
    if(id==='coordination-2'){
      const ids=/^ids=([\d,-]{1,160})$/m.exec(run.stdout);
      const m=/^capacity=(\d+) received=(\d+) fifo=(\d+) sum=(-?\d+)$/m.exec(run.stdout);
      const shutdown=/^closed_offer_rejected=(\d+) drained=(\d+) empty_preserved=(\d+)$/m.exec(run.stdout);
      if(ids&&m&&shutdown)return 'Capacity: '+m[1]+' · received: '+m[2]+' · FIFO flag: '+m[3]+' · sum: '+m[4]+' · IDs: '+ids[1]+' · closed offer rejected: '+shutdown[1]+' · drained: '+shutdown[2]+' · empty preserved: '+shutdown[3];
    }
    if(id==='coordination-3'){
      const m=/^completed=(\d+)$/m.exec(run.stdout);
      if(m)return 'Completed workers: '+m[1];
    }
    return ne2Summary(id,result);
  }
  // Complete means own explicit flags and an exact completed exit status;
  // bounded raw text is retained even when the capture metadata is incomplete.
  function rawCapture(x){
    return !!x&&typeof x==='object'&&['stdout','stderr'].every(key=>Object.hasOwn(x,key)&&typeof x[key]==='string'&&x[key].length<=65536);
  }
  function captureState(x){
    if(!rawCapture(x)||!Object.hasOwn(x,'exit')||!['timedOut','cancelled','stdoutTruncated','stderrTruncated'].every(key=>Object.hasOwn(x,key)&&typeof x[key]==='boolean'))return 'malformed';
    if(x.timedOut||x.cancelled){
      if(x.exit!==null||x.timedOut&&x.cancelled)return 'malformed';
      return x.cancelled?'cancelled':'timeout';
    }
    if(!Number.isInteger(x.exit))return 'malformed';
    return x.stdoutTruncated||x.stderrTruncated?'truncated':'complete';
  }
  function completeCapture(x){return captureState(x)==='complete'&&x.exit===0;}
  function exactOutput(pattern,stdout){
    const match=pattern.exec(stdout);
    // JS $ also matches before a final newline. Compare full matched bytes
    // so leading/trailing/additional output is never silently ignored.
    return match&&match[0]===stdout?match:null;
  }
  function ne2Summary(id,result){
    const raw='No lesson-specific summary can be derived from this output. Inspect the streams below.';
    if(result?.status!=='ran'||!completeCapture(result.build)||!completeCapture(result.run)||result.run.stderr!=='')return raw;
    const out=result.run.stdout;
    if(id==='persistence-3'){const m=exactOutput(/^pages=(\d+) byte7=(\d+) missing=([01])\n?$/,out);if(m)return 'Pages: '+m[1]+' · byte 7: '+m[2]+' · missing flag: '+m[3];}
    if(id==='persistence-4'){const m=exactOutput(/^gap_rejected=([01]) after_gap=(\d+) valid=([01]) pages=(\d+) marker=(\d+)\n?$/,out);if(m)return 'Gap rejected: '+m[1]+' · pages after gap: '+m[2]+' · valid: '+m[3]+' · pages: '+m[4]+' · marker: '+m[5];}
    if(id==='persistence-6'){const m=exactOutput(/^rejected=([01]) reason=(ok|short header|bad header|short row|bad row|duplicate row|trailing byte|I\/O error) retained=([01]) count=1\n(-?\d+) \| ([^|\n]+) \| (-?\d+)\n?$/,out);if(m)return 'Rejected: '+m[1]+' · reason: '+m[2]+' · retained: '+m[3]+' · rows: 1';}
    if(id==='recovery-4'){const m=exactOutput(/^sync_calls_succeeded readback=([01]) value=(\d+)\n?$/,out);if(m)return 'Sync calls reported success · readback: '+m[1]+' · value: '+m[2];}
    if(id==='concurrent-storage-1'){const m=exactOutput(/^joined_result=(-?\d+)\n?$/,out);if(m)return 'Joined result: '+m[1];}
    if(id==='concurrent-storage-2'){
      const m=exactOutput(/^capacity=(\d+) caller=(-?\d+) closed_rejected=([01])\ncopied=(-?\d+) original_admitted=([01])\nremaining_ids=((?:-?\d+(?:,-?\d+)*)?)\ndrained=(\d+) closed_empty_preserved=([01])\n?$/,out);
      if(m)return 'Capacity: '+m[1]+' · caller: '+m[2]+' · copied: '+m[4]+' · remaining IDs: '+(m[6]||'(none)')+' · drained: '+m[7]+' · closed rejection: '+m[3]+' · original admitted: '+m[5]+' · empty preserved: '+m[8];
    }
    if(id==='concurrent-storage-3'){
      const m=exactOutput(/^acks=((?:\d+:(?:ok|reject):-?\d+(?:,\d+:(?:ok|reject):-?\d+)*)?)\nreject_id=(\d+) writer_state=(-?\d+) processed=(\d+) applied=(\d+) ack_ok=([01])\nacks=((?:\d+:(?:ok|reject):-?\d+(?:,\d+:(?:ok|reject):-?\d+)*)?)\nreject_id=(\d+) writer_state=(-?\d+) processed=(\d+) applied=(\d+) ack_ok=([01])\n?$/,out);
      if(m){
        const rows=[m.slice(1,7),m.slice(7,13)];
        // Every acknowledgement is recognized, and printed counts must
        // agree with the recognized rows before summarizing the two services.
        if(rows.every(row=>{const a=row[0]?row[0].split(','):[];return a.length===Number(row[3])&&a.filter(item=>item.split(':')[1]==='ok').length===Number(row[4]);}))
          return rows.map(row=>'Reject ID '+row[1]+': writer '+row[2]+', processed '+row[3]+', applied '+row[4]+', ack flag '+row[5]).join(' · ');
      }
    }
    if(id==='concurrent-storage-4'){const m=exactOutput(/^(\d+) start-drain-join cycles passed\n?$/,out);if(m)return 'Completed start-drain-join cycles: '+m[1];}
    if(id==='maintenance-2'){const m=exactOutput(/^checkpoint=(\d+) applied_lsn=(\d+) wal_bytes=(\d+) wal_truncated=([01])\n?$/,out);if(m)return 'Checkpoint: '+m[1]+' · LSN: '+m[2]+' · WAL bytes: '+m[3]+' · truncated flag: '+m[4];}
    return raw;
  }
  function ne2ResultState(result){
    const build=captureState(result.build),run=captureState(result.run);
    if(result.status==='build-failed'){
      if(!['complete','timeout','truncated'].includes(build)||result.run||['complete','truncated'].includes(build)&&result.build.exit===0)return 'malformed';
      return build==='complete'?'build-failed':build;
    }
    if(result.status==='run-timeout'){
      return ['complete','truncated'].includes(build)&&result.build.exit===0&&run==='timeout'?'timeout':'malformed';
    }
    if(result.status==='ran'){
      if(build==='malformed'||run==='malformed'||build==='cancelled'||run==='cancelled'||build==='timeout'||run==='timeout'||result.build.exit!==0)return 'malformed';
      return build==='truncated'||run==='truncated'?'truncated':'complete';
    }
    return result.status==='failed'||result.status==='cancelled'?result.status:'malformed';
  }
  function pilotResult(panel,id,slot,record,source,original,state){
    const card=panel.querySelector('[data-native-result="'+slot+'"]');
    card.replaceChildren();
    const add=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;card.append(node);return node;};
    const unassociated=!!(advanced[id]&&record?.inspection&&record.inspection.identityBound!==true&&record.inspection.reason!=='worker-failure');
    const requestFailure=!!(advanced[id]&&record&&!unassociated&&['failed','cancelled'].includes(record.result?.status));
    add('h4',unassociated?'Unassociated raw response':requestFailure?'Private request failure':slot==='starter'?'Starter':'Edited / current source');
    if(!record){add('p','Not run yet.');return;}
    if(!unassociated&&!requestFailure&&slot==='current'&&(record.drafts?Object.entries(record.drafts).some(([name,value])=>state.fileSources?.[name]?.draft!==value):record.source!==source))add('p','Earlier draft result — run the current source again to compare.');
    const {result}=record;
    if(id==='concurrent-storage-1'&&result.compiler)add('p','Compiler: '+result.compiler.name+' — '+result.compiler.version);
    if((ne2[id]||advanced[id]&&record.inspection?.identityBound===true)&&result.id&&result.executedSourceSha256)add('p','Run '+result.id.slice(0,12)+' · '+result.file+' · source SHA-256 '+result.executedSourceSha256);
    const streams=(label,data)=>{
      const details=document.createElement('details');details.open=true;
      const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
      for(const key of ['stdout','stderr']){
        const title=document.createElement('h5');title.textContent=key+(data[key+'Truncated']===true?' (first 64 KiB)':(ne2[id]||advanced[id])&&typeof data[key+'Truncated']!=='boolean'?' (capture completeness unknown)':'');details.append(title);
        const pre=document.createElement('pre');pre.textContent=data[key]||'(empty)';details.append(pre);
      }
      card.append(details);
    };
    if(ne2[id]||advanced[id]){
      const kind=ne2ResultState(result);
      if(unassociated){
        add('p','The native response did not match the submitted source identity. No lesson-specific association can be made.');
        if(rawCapture(result.build)){add('p','Unassociated compiler exit: '+(Number.isInteger(result.build.exit)?result.build.exit:'unavailable'));streams('Raw compiler output',result.build);}
        if(rawCapture(result.run)){add('p','Unassociated program exit: '+(Number.isInteger(result.run.exit)?result.run.exit:'unavailable'));streams('Raw program output',result.run);}
        return;
      }
      if(kind==='failed'||kind==='cancelled'){
        add('p',(kind==='cancelled'?'Cancelled: ':'Run could not complete: ')+result.message);
        if(rawCapture(result.build)){
          if(requestFailure)add('p','Raw compiler exit: '+(Number.isInteger(result.build.exit)?result.build.exit:'unavailable'));
          streams('Raw compiler output',result.build);
        }
        if(rawCapture(result.run)){
          if(requestFailure)add('p','Raw program exit: '+(Number.isInteger(result.run.exit)?result.run.exit:'unavailable'));
          streams('Raw program output',result.run);
        }
        return;
      }
      if(kind==='build-failed'){
        add('p','Build failed (compiler exit '+result.build.exit+'). Program did not run.');
        streams('Compiler diagnostics',result.build);return;
      }
      if(kind!=='complete'){
        const reason=kind==='truncated'?'Captured output was truncated; no complete lesson summary.':kind==='timeout'?'Build or program timed out; no completed lesson summary.':'Malformed or contradictory run receipt; no lesson summary.';
        add('p',reason);
        if(id==='maintenance-2')add('p','Retained history not updated from this incomplete capture.');
        if(rawCapture(result.build)){add('p','Compiler exit: '+(Number.isInteger(result.build.exit)?result.build.exit:'unavailable'));streams('Raw compiler output',result.build);}
        if(rawCapture(result.run)){add('p','Program exit: '+(Number.isInteger(result.run.exit)?result.run.exit:'unavailable'));streams('Raw program output',result.run);}
        return;
      }
      if(advanced[id]){
        const inspection=record.inspection,stale=slot==='current'&&record.source!==source;
        const reason=stale?'stale-source':inspection?.reason;
        if(!stale&&reason==='summary'&&typeof inspection.summary==='string')add('p',inspection.summary);
        else{
          const context=reason==='guest-project-provenance-unavailable'?'Raw reference-linked worked example. The actual private project/companion provenance is not independently qualified; this is not a learner checkpoint.':
            reason==='raw-only-route'?'Raw actual native output. Compare the streams with your prediction and the lesson fields.':
            stale?'Earlier draft output; run the current source again.':'No lesson-specific summary can be derived from this actual output. Inspect the streams below.';
          add('p',context);
        }
      }else add('p',pilotSummary(id,result.run,false,result));
      add('p','Program exit '+result.run.exit+(result.run.exit===0?' · completed':' · nonzero program exit'));
      streams('Actual program output',result.run);
      if(result.build.stdout||result.build.stderr)streams('Compiler output',result.build);
      return;
    }
    if(result.status==='failed'||result.status==='cancelled'){add('p',(result.status==='cancelled'?'Cancelled: ':'Run could not complete: ')+result.message);return;}
    if(result.status==='build-failed'){
      add('p',result.build.timedOut?'Build timed out. Program did not run.':'Build failed (compiler exit '+result.build.exit+'). Program did not run.');
      streams('Compiler diagnostics',result.build);return;
    }
    if(result.status==='run-timeout'){add('p','Program timed out; no completed exit status.');streams('Partial program output',result.run);return;}
    if(result.status!=='ran'){add('p','Unrecognized run response. Retry the run.');return;}
    const run=result.run,known=id==='files-bytes-1'&&knownSeekSource(record.source,original),expected=known&&record.source!==original&&run.exit===1&&/(?:^|\n)fseek(?::| failed)/.test(run.stderr);
    add('p',pilotSummary(id,run,known));add('p','Program exit '+run.exit+(expected?' · observed seek-error path':run.exit===0?' · completed':' · nonzero program exit'));
    streams('Actual program output',run);
    if(result.build.stdout||result.build.stderr)streams('Compiler output',result.build);
  }
  function validPilotResult(r,packet={},id){
    if(!r||typeof r!=='object')return false;
    const capture=x=>x&&typeof x.stdout==='string'&&typeof x.stderr==='string'&&typeof x.timedOut==='boolean'&&typeof x.stdoutTruncated==='boolean'&&typeof x.stderrTruncated==='boolean'&&((x.timedOut&&x.exit===null)||(!x.timedOut&&Number.isInteger(x.exit)))&&!x.cancelled;
    if(packet.action==='verify-checkpoint'){
      if(r.status==='failed'||r.status==='cancelled')return r.id===id&&typeof r.message==='string';
      return checkerReceiptBound(r,packet,id);
    }
    if(advanced[packet.example]){
      // Wrong transport nonce is never rendered. A same-nonce receipt with
      // contradictory source/route metadata can preserve bounded raw streams,
      // but independent inspection below must not associate it with the lesson.
      if(r.id!==id)return false;
      if(r.status==='failed'||r.status==='cancelled')return typeof r.message==='string'&&(!r.build||rawCapture(r.build))&&(!r.run||rawCapture(r.run));
      if(!rawCapture(r.build))return false;
      return r.status==='build-failed'&&!r.run||['ran','run-timeout'].includes(r.status)&&rawCapture(r.run);
    }
    if(ne2[packet.example]){
      if(r.id!==id)return false;
      if(r.status==='failed'||r.status==='cancelled')return typeof r.message==='string'&&(!r.build||rawCapture(r.build))&&(!r.run||rawCapture(r.run));
      if(r.example!==packet.example||r.file!==packet.file||r.mode!==packet.mode||r.compilerName!==(packet.compiler===undefined?'gcc':packet.compiler)||!Array.isArray(r.sourceFiles)||!rawCapture(r.build))return false;
      return r.status==='build-failed'&&!r.run||['ran','run-timeout'].includes(r.status)&&rawCapture(r.run);
    }
    if(r.status==='failed'||r.status==='cancelled')return typeof r.message==='string';
    if(r.status==='build-failed')return capture(r.build)&&(r.build.timedOut||r.build.exit!==0)&&!r.run;
    if(!capture(r.build)||r.build.exit!==0||r.build.timedOut||!capture(r.run))return false;
    return r.status==='ran'&&!r.run.timedOut||r.status==='run-timeout'&&r.run.timedOut;
  }
  function checkerReceiptBound(r,packet,id){
    if(!r||typeof r!=='object'||typeof id!=='string'||!/^([0-9a-f]{32})$/.test(id)||r.id!==id||!['check-completed','check-timeout','check-cancelled'].includes(r.status)||
       typeof packet.receiptId!=='string'||!/^([0-9a-f]{32})$/.test(packet.receiptId)||r.receiptId!==packet.receiptId||r.id===r.receiptId||
       !Number.isInteger(packet.expectedValue)||packet.expectedValue<0||packet.expectedValue>0xffffffff||r.expectedValue!==packet.expectedValue||
       ![0,7].includes(packet.expectedWalBytes)||r.expectedWalBytes!==packet.expectedWalBytes||!rawCapture(r.check)||
       !Array.isArray(packet.files)||packet.files.length!==2||!r.fileDigests||typeof r.fileDigests!=='object'||Object.keys(r.fileDigests).sort().join(',')!=='checkpoint.db,wal.log')return false;
    return new Set(packet.files.map(f=>f?.name)).size===2&&packet.files.every(f=>f&&['checkpoint.db','wal.log'].includes(f.name)&&typeof f.sha256==='string'&&/^([0-9a-f]{64})$/.test(f.sha256)&&Object.hasOwn(r.fileDigests,f.name)&&r.fileDigests[f.name]===f.sha256);
  }
  function checkerPresentation(record){
    const result=record.check?.result,binding=record.check?.binding;
    if(!result)return null;
    if(!binding||!checkerReceiptBound(result,binding,binding.requestId)||binding.receiptId!==record.id||
       !Array.isArray(record.files)||record.files.filter(f=>f?.name==='checkpoint.db'||f?.name==='wal.log').length!==2||
       binding.files.some(f=>record.files.filter(saved=>saved?.name===f.name&&saved.sha256===f.sha256).length!==1))
      return {label:'Malformed checker ownership receipt; no verified prediction.',binding:null,stale:true};
    const stale=record.value!==String(binding.expectedValue)||record.wal!==String(binding.expectedWalBytes);
    const c=result.check,kind=captureState(c),exit=Number.isInteger(c.exit)?'Checker exit '+c.exit:'Checker exit unavailable';
    let label;
    if(kind==='malformed'||result.status==='check-timeout'&&kind!=='timeout'||result.status==='check-cancelled'&&kind!=='cancelled'||result.status==='check-completed'&&['timeout','cancelled'].includes(kind))label='Malformed or contradictory checker receipt; no verified prediction.';
    else if(kind==='cancelled')label='Checker cancelled; no verified prediction.';
    else if(kind==='timeout')label='Checker timed out; no completed exit status.';
    else if(kind==='truncated')label=exit+' · incomplete truncated checker output; no verified prediction.';
    else if(c.exit!==0)label=exit+' · mismatch or checker failure';
    else{
      const expected='PASS independent checkpoint bytes and WAL length: value='+binding.expectedValue+' LSN=3 WAL='+binding.expectedWalBytes+'\n';
      label=completeCapture(c)&&result.status==='check-completed'&&c.stdout===expected&&c.stderr===''?
        (stale?'Prior checker exit 0 · current predictions not verified':'Checker exit 0 · passed for submitted predictions'):
        exit+' · unrecognized checker output; no verified prediction.';
    }
    if(stale&&!label.startsWith('Prior '))label='Prior prediction result — '+label+' Current predictions not verified.';
    return {label,binding,stale};
  }
  const artifactNames=['checkpoint.db','wal.log','checkpoint.tmp'];
  const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const sourceHash=text=>sha256(new TextEncoder().encode(text));
  function artifactData(file){
    if(!file||!artifactNames.includes(file.name)||!Number.isInteger(file.bytes)||file.bytes<0||file.bytes>65536||typeof file.base64!=='string'||file.base64.length>87384||!/^([0-9a-f]{64})$/.test(file.sha256))throw Error('Invalid retained file receipt.');
    const data=Uint8Array.from(atob(file.base64),x=>x.charCodeAt(0));
    if(data.length!==file.bytes)throw Error('Retained file length mismatch.');
    return data;
  }
  function advancedSourceReceipt(plan,result){
    if(!plan||!result||!Object.keys(plan).every(key=>Object.hasOwn(result,key)&&result[key]===plan[key])||
       !Object.hasOwn(result,'sourceFiles')||!Array.isArray(result.sourceFiles)||result.sourceFiles.length!==1||!Object.hasOwn(result.sourceFiles,0))return false;
    const file=result.sourceFiles[0],keys=['file','sourcePath','submittedSourceSha256','executedSourceSha256'];
    return !!file&&typeof file==='object'&&!Array.isArray(file)&&Object.keys(file).length===keys.length&&
      keys.every(key=>Object.hasOwn(file,key)&&file[key]===plan[key]);
  }
  async function inspectAdvancedReceipt(registry,plan,result,active){
    // The selected-file top-level identity cannot override a contradictory
    // sourceFiles envelope. Preserve raw streams but never associate a
    // summary or source provenance label with malformed/foreign metadata.
    if(result?.status==='failed'||result?.status==='cancelled'){
      const claimsSource=Object.hasOwn(result,'sourceFiles')||!!plan&&Object.keys(plan).some(key=>key!=='id'&&Object.hasOwn(result,key));
      const contradiction=!plan||Object.keys(plan).some(key=>Object.hasOwn(result,key)&&result[key]!==plan[key])||
        claimsSource&&!advancedSourceReceipt(plan,result);
      // A real early failure may have only the request nonce/message and
      // raw captures. Present it as request failure, never a source result.
      // Present-but-contradictory or partial identity is unassociated.
      return Object.freeze({reason:contradiction?'identity-mismatch':'worker-failure',summary:null,identityBound:false});
    }
    if(!advancedSourceReceipt(plan,result))return Object.freeze({reason:'identity-mismatch',summary:null,identityBound:false});
    const inspected=await registry.inspectGuest(plan,result,active);
    return Object.freeze({...inspected,identityBound:!['identity-mismatch','unmatched-plan'].includes(inspected.reason)});
  }
  function reconcileAdvancedInspection(inspection,routeActive,sourceChanged){
    // Context staleness can only downgrade a positively bound identity.
    // Never turn an unassociated/malformed receipt or request failure into
    // an earlier-draft/current-source claim after asynchronous refresh.
    if(!inspection||inspection.identityBound!==true)return inspection;
    if(!routeActive)return Object.freeze({...inspection,reason:'stale-route',summary:null});
    if(sourceChanged)return Object.freeze({...inspection,reason:'stale-source',summary:null});
    return inspection;
  }
  async function verifyNativeIdentity(id,state,mode,compiler,selected,originals,drafts,result){
    if(!ne2[id]||['failed','cancelled'].includes(result.status))return;
    const names=ne2[id].files||['main.c'];
    if(result.sourceFiles.length!==names.length||new Set(result.sourceFiles.map(f=>f.file)).size!==names.length)throw Error('Linux returned different source-file ownership.');
    for(const name of names){
      const file=result.sourceFiles.find(f=>f.file===name),text=mode==='starter'?originals[name]:drafts[name];
      const digest=await sourceHash(text);
      if(!file||file.sourcePath!=='native/examples/'+id+'/'+name||file.executedSourceSha256!==digest||file.submittedSourceSha256!==(mode==='starter'?null:digest))throw Error('Linux returned a different source revision.');
      if(name===selected&&['sourcePath','executedSourceSha256','submittedSourceSha256'].some(key=>file[key]!==result[key]))throw Error('Linux returned a different selected source revision.');
    }
    if(id==='concurrent-storage-1'&&(!result.compiler||result.compiler.name!==compiler||typeof result.compiler.version!=='string'||!result.compiler.version.trim()||result.compiler.version.length>240))throw Error('Linux did not identify the actual selected compiler.');
    if(id==='maintenance-2'&&result.status==='ran'&&ne2ResultState(result)==='complete'){
      const a=result.artifacts;
      if(!a||!Array.isArray(a.files)||!Array.isArray(a.absent)||!Array.isArray(a.unavailable)||a.files.length>3)throw Error('Linux returned an invalid retained file set.');
      const all=[...a.files.map(f=>f.name),...a.absent,...a.unavailable];
      if(all.length!==artifactNames.length||new Set(all).size!==artifactNames.length||all.some(name=>!artifactNames.includes(name)))throw Error('Linux returned a contradictory retained file set.');
      for(const file of a.files)if(await sha256(artifactData(file))!==file.sha256)throw Error('Retained file digest mismatch.');
    }
  }
  function rememberArtifacts(state,result){
    if(result.status!=='ran'||ne2ResultState(result)!=='complete'||!result.artifacts)return;
    const a=result.artifacts;
    state.history??=[];
    if(state.history.some(r=>r.id===result.id))throw Error('Retained run ID was repeated.');
    state.history.unshift({id:result.id,mode:result.mode,sha:result.executedSourceSha256,files:Object.freeze(a.files.map(f=>Object.freeze({...f}))),absent:Object.freeze([...a.absent]),unavailable:Object.freeze([...a.unavailable]),value:'',wal:'',view:false,check:null});
    if(state.history.length>4){state.history.pop();state.evicted=(state.evicted||0)+1;}
    // Comparison cards retain program streams, not duplicate artifact bytes.
    delete result.artifacts;
  }
  function renderArtifactHistory(panel,state){
    const host=panel.querySelector('[data-native-artifact-history]');if(!host)return;
    host.replaceChildren();
    const add=(root,tag,text)=>{const node=document.createElement(tag);node.textContent=text;root.append(node);return node;};
    add(host,'h3','Retained run files');
    add(host,'p','Up to four completed runs in this page session; each fixed file is limited to 64 KiB. Download a copy before reload. Verify uses the same live guest’s matching run identity; after a guest restart, previous copies remain viewable/downloadable in this page session but are not owned by the new guest. These private snapshots are not your Linux project or its archive.');
    if(state.evicted)add(host,'p',state.evicted+' earlier run(s) evicted from this bounded history.');
    if(!state.history?.length){add(host,'p','No retained run yet.');return;}
    for(const record of state.history){
      const card=add(host,'section','');card.className='native-retained';card.dataset.nativeReceipt=record.id;
      add(card,'h4',(record.mode==='starter'?'Starter':'Current')+' run '+record.id.slice(0,12));
      add(card,'p','Source SHA-256 '+record.sha);
      const details=add(card,'details','');details.open=record.view;details.ontoggle=()=>{record.view=details.open;};
      const title=add(details,'summary','View files');title.dataset.nativeView='';
      for(const file of record.files){
        add(details,'h5',file.name+' · '+file.bytes+' bytes');add(details,'p','SHA-256 '+file.sha256);
        const bytes=artifactData(file),preview=Array.from(bytes.slice(0,256),b=>b.toString(16).padStart(2,'0')).join(' ');
        add(details,'pre',preview||'(empty file)');if(bytes.length>256)add(details,'p','First 256 bytes shown; download the complete file.');
        const download=add(details,'button','Download '+file.name);download.type='button';
        download.onclick=()=>{const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),link=document.createElement('a');link.href=url;link.download=record.id+'-'+file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
      }
      for(const name of record.absent)add(details,'p',name+': absent after this actual run.');
      for(const name of record.unavailable)add(details,'p',name+': not retained (unsupported, changed or over quota).');
      const valueLabel=add(card,'label','Your predicted checkpoint value');valueLabel.htmlFor='predict-value-'+record.id;
      const value=add(card,'input','');value.id=valueLabel.htmlFor;value.type='number';value.min='0';value.max='4294967295';value.step='1';value.value=record.value;value.disabled=state.busy;
      const walLabel=add(card,'label','Your predicted WAL byte length');walLabel.htmlFor='predict-wal-'+record.id;
      const wal=add(card,'select','');wal.id=walLabel.htmlFor;for(const [key,label] of [['','Choose length'],['0','0 bytes'],['7','7 bytes']]){const o=add(wal,'option',label);o.value=key;}wal.value=record.wal;wal.disabled=state.busy;
      const files=record.files.filter(f=>f.name==='checkpoint.db'||f.name==='wal.log');
      const verify=add(card,'button','Verify checkpoint');verify.type='button';verify.dataset.nativeVerify='';verify.disabled=state.busy||files.length!==2;
      if(files.length!==2)add(card,'p','Both actual retained checkpoint files are required for verification.');
      const status=add(card,'p','');status.setAttribute('role','status');
      const checkOutput=add(card,'section','');checkOutput.dataset.nativeCheckerOutput='';
      const updateCheckPresentation=()=>{
        checkOutput.replaceChildren();
        const presentation=checkerPresentation(record);
        status.textContent=record.inputError||record.check?.message||'Enter your own predictions before checking.';
        if(!presentation)return;
        if(presentation.stale)status.textContent=(record.inputError?record.inputError+' ':'')+'Predictions changed or ownership invalid. Current predictions are not verified; run Verify checkpoint again.';
        if(presentation.binding)add(checkOutput,'p','Submitted prediction for run '+record.id.slice(0,12)+': value '+presentation.binding.expectedValue+', WAL '+presentation.binding.expectedWalBytes+' bytes.');
        add(checkOutput,'p',presentation.label);
        const c=record.check.result.check;
        if(rawCapture(c)){
          for(const key of ['stdout','stderr']){
            add(checkOutput,'h5','Checker '+key+(c[key+'Truncated']===true?' (first 64 KiB; truncated)':typeof c[key+'Truncated']!=='boolean'?' (capture completeness unknown)':''));
            add(checkOutput,'pre',c[key]||'(empty '+key+')');
          }
        }
      };
      value.oninput=()=>{record.value=value.value;record.inputError='';updateCheckPresentation();};
      wal.onchange=()=>{record.wal=wal.value;record.inputError='';updateCheckPresentation();};
      updateCheckPresentation();
      verify.onclick=async()=>{
        if(state.busy)return;
        const n=Number(record.value),w=Number(record.wal);
        if(!/^\d+$/.test(record.value)||!Number.isInteger(n)||n<0||n>0xffffffff||!['0','7'].includes(record.wal)){record.inputError='Enter a uint32 prediction and choose 0 or 7 WAL bytes.';updateCheckPresentation();return;}
        record.inputError='';value.blur();wal.blur();verify.focus({preventScroll:true});state.busy=true;record.check={message:'Preparing independent checker…'};renderPilot('maintenance-2',state);
        try{
          const packet={action:'verify-checkpoint',example:'maintenance-2',file:'main.c',mode:'verify',source:null,receiptId:record.id,expectedValue:n,expectedWalBytes:w,files};
          const result=await runPilot(packet,stage=>{record.check={message:pilotProgress[stage]||stage};renderPilot('maintenance-2',state);});
          // The actual result ID was matched against nativePending.id before
          // resolution; retain the submitted prediction and immutable digests.
          record.check=['check-completed','check-timeout','check-cancelled'].includes(result.status)?{message:'Actual independent checker on this retained copy.',result,binding:{requestId:result.id,receiptId:packet.receiptId,expectedValue:n,expectedWalBytes:w,files:files.map(f=>({name:f.name,sha256:f.sha256}))}}:{message:result.message};
        }catch(error){record.check={message:'Verification could not complete: '+error.message};}
        finally{state.busy=false;renderPilot('maintenance-2',state);if(document.activeElement===document.body)pilotPanel('maintenance-2')?.querySelector('[data-native-receipt="'+record.id+'"] [data-native-verify]')?.focus({preventScroll:true});}
      };
    }
  }
  function pilotPanel(id){return document.querySelector('[data-native-pilot="'+id+'"]');}
  function renderPilot(id,state){
    const panel=pilotPanel(id);if(!panel)return;
    panel.querySelector('[data-native-status]').textContent=state.status;
    panel.querySelectorAll('[data-native-run]').forEach(button=>button.disabled=state.busy||!state.loaded);
    const cancel=panel.querySelector('[data-native-cancel]');if(cancel){const owned=state.busy&&nativePending?.packet.example===id&&companionRequest(nativePending.packet);cancel.hidden=!owned;cancel.disabled=!owned||!!nativePending?.cancelling||!!nativePending?.accepting;}
    const filePicker=panel.querySelector('[data-native-file]');if(filePicker){filePicker.value=state.file;filePicker.disabled=state.busy||state.loading;panel.querySelector('label[for="native-pilot-source"]').textContent='Editable '+state.file;panel.querySelector('[data-native-file-title]').textContent=state.file;}
    const compilerPicker=panel.querySelector('[data-native-compiler]');if(compilerPicker){compilerPicker.value=state.compiler;compilerPicker.disabled=state.busy;}
    const stepPicker=panel.querySelector('[data-native-step]');if(stepPicker){stepPicker.value=state.step||'primary:0';stepPicker.disabled=!state.loaded||state.busy;}
    const records=ne2[id]?.compiler?(state.compilerResults[state.compiler]||{}):state;
    const editor=panel.querySelector('textarea');
    editor.disabled=!state.loaded;editor.readOnly=state.busy;
    panel.querySelector('[data-native-locate]').disabled=!state.loaded;
    panel.querySelector('[data-native-download]').disabled=!state.loaded;
    panel.querySelector('[data-native-source-retry]').hidden=state.loaded||state.loading;
    panel.querySelector('[data-native-draft]').textContent=state.draftStatus||'';
    pilotResult(panel,id,'starter',records.starter,state.source,state.original,state);
    pilotResult(panel,id,'current',records.current,state.source,state.original,state);
    renderArtifactHistory(panel,state);
    const note=panel.querySelector('[data-native-call-diagnostic]'),record=state.current?.source===state.source?state.current:state.source===state.original?state.starter:null;
    const actual=id==='files-bytes-1'&&record?.result?.status==='ran'&&record.result.run.stderr.split('\n').find(line=>/^fseek(?::| failed)/.test(line));
    const match=targets[id].line?.exec(state.source||'');
    const known=knownSeekSource(state.source,state.original);
    note.hidden=!actual||!match;note.textContent=actual&&match?(known?'Line ':'Related expression (not a traced call), line ')+(state.source.slice(0,match.index).split('\n').length)+', '+match[0]+': '+actual:'';
  }
  function adoptPilotSource(id,state,source){
    const changed=state.source!==source.draft;
    state.original=source.original;state.source=source.draft;state.loaded=true;if(state.fileSources)state.fileSources[state.file]=source;
    state.draftStatus=source.readFailed?'Saved draft could not be read. Showing original source.':source.sessionOnly?'Storage unavailable. Download this session-only draft before leaving.':source.draft===source.original?'Original source. Draft edits save in this browser.':'Saved browser draft restored.';
    const live=pilotPanel(id);
    if(live){const editor=live.querySelector('textarea');if(changed||editor.value!==state.source){editor.value=state.source;locatePilot(live,id);}}
  }
  async function loadPilot(id,state,panel){
    state.loading=true;state.status='Loading the course source…';renderPilot(id,state);
    try{
      const source=await pilotSource(state.path);
      if(advanced[id]){
        const registry=await loadAdvancedRegistry();
        if(registry.routes[id]?.sourcePath!==state.path)throw Error('Selected source does not match the verified lesson registry.');
      }
      if(state.fileSources)for(const name of ne2[id].files){if(name!==state.file)state.fileSources[name]=await pilotSource('native/examples/'+id+'/'+name);}
      adoptPilotSource(id,state,source);
      if(!state.busy)state.status='Ready to run. The first run prepares Browser Linux.';
    }catch(error){state.loaded=false;state.status=error.message;}
    finally{state.loading=false;renderPilot(id,state);}
  }
  function mountPilot(){
    const panel=document.querySelector('[data-native-pilot]');if(!panel)return;
    const id=panel.dataset.nativePilot;if(!Object.hasOwn(targets,id))return;
    let state=pilotSessions.get(id);
    if(!state){state={path:'native/examples/'+id+'/'+(targets[id].file||'main.c'),file:targets[id].file||'main.c',status:'Loading the course source…',loading:false,loaded:false,busy:false,...(ne2[id]?.compiler?{compiler:'gcc',compilerResults:{}}:{}),...(ne2[id]?.files?{fileSources:{}}:{}),...(advanced[id]?{step:'primary:0'}:{})};pilotSessions.set(id,state);}
    const editor=panel.querySelector('textarea');
    if(state.loaded){editor.value=state.source;const step=panel.querySelector('[data-native-step]');if(step)step.value=state.step;locatePilot(panel,id);}
    editor.oninput=()=>{
      state.source=editor.value;if(state.fileSources?.[state.file])state.fileSources[state.file]={...state.fileSources[state.file],draft:state.source};
      state.draftStatus=pilotSave(state.path,state.source)?'Draft saved in this browser.':'Storage unavailable. Download this session-only draft before leaving.';
      renderPilot(id,state);
    };
    const filePicker=panel.querySelector('[data-native-file]');if(filePicker)filePicker.onchange=()=>{if(state.busy||state.loading)return;state.file=filePicker.value;state.path='native/examples/'+id+'/'+state.file;state.loaded=false;loadPilot(id,state,panel);};
    const compilerPicker=panel.querySelector('[data-native-compiler]');if(compilerPicker)compilerPicker.onchange=()=>{if(state.busy)return;state.compiler=compilerPicker.value;renderPilot(id,state);};
    const stepPicker=panel.querySelector('[data-native-step]');if(stepPicker)stepPicker.onchange=()=>{if(!state.loaded||state.busy)return;state.step=stepPicker.value;locatePilot(panel,id);};
    panel.querySelector('[data-native-locate]').onclick=()=>locatePilot(panel,id);
    panel.querySelector('[data-native-download]').onclick=()=>{
      const url=URL.createObjectURL(new Blob([state.source],{type:'text/x-c'})),a=document.createElement('a');a.href=url;a.download=state.path.replaceAll('/','__');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    panel.querySelector('[data-native-source-retry]').onclick=()=>loadPilot(id,state,panel);
    const cancel=panel.querySelector('[data-native-cancel]');if(cancel)cancel.onclick=()=>cancelPrivateRun(id);
    panel.querySelectorAll('[data-native-run]').forEach(button=>button.onclick=async()=>{
      if(state.busy||!state.loaded)return;
      editor.blur();button.focus({preventScroll:true});
      const mode=button.dataset.nativeRun,source=mode==='starter'?state.original:state.source,selected=state.file,compiler=state.compiler||'gcc';
      const slot=(ne2[id]||advanced[id])?(mode==='starter'?'starter':'current'):(mode==='starter'||source===state.original?'starter':'current');
      const records=ne2[id]?.compiler?(state.compilerResults[compiler]??={}):state;
      let drafts={[selected]:source},originals={[selected]:state.original};
      state.busy=true;state.status='Preparing Browser Linux…';renderPilot(id,state);
      try{
        if(state.fileSources)for(const name of ne2[id].files){const saved=name===selected?{original:state.original,draft:state.source}:await pilotSource('native/examples/'+id+'/'+name);state.fileSources[name]=saved;originals[name]=saved.original;drafts[name]=mode==='starter'?saved.original:saved.draft;}
        let plan=null,requestId;
        if(advanced[id]){
          requestId=crypto.randomUUID().replaceAll('-','');
          plan=await advancedRegistry.plan({id:requestId,example:id,sourcePath:state.path,mode,source:mode==='starter'?null:source,compilerName:'gcc'});
          if(!plan)throw Error('Could not bind the verified lesson request.');
        }
        const result=await runPilot({example:id,file:selected,mode,source:mode==='starter'?null:source,...(ne2[id]||advanced[id]?{compiler}:{}),...(state.fileSources&&mode==='current'?{drafts}:{} )},stage=>{const component=/^companion-part-([1-9]|1[0-6])$/.exec(stage);state.status=component?'Preparing original course component '+component[1]+' of 16…':stage==='building'&&(ne2[id]||advanced[id])?'Building the full example with '+compiler.toUpperCase()+'…':pilotProgress[stage]||stage;renderPilot(id,state);},requestId,plan);
        await verifyNativeIdentity(id,state,mode,compiler,selected,originals,drafts,result);
        let inspection=null;
        if(advanced[id]){
          const refreshed=await pilotSource(state.path);
          // Recheck the exact current route and source across the async digest
          // boundary, including a draft changed from the shared Linux editor.
          const active={get example(){return pilotPanel(id)?id:null;},get sourcePath(){return state.path;},get source(){return refreshed.draft;}};
          inspection=await inspectAdvancedReceipt(advancedRegistry,plan,result,active);
          const latest=await pilotSource(state.path);
          inspection=reconcileAdvancedInspection(inspection,!!pilotPanel(id),mode==='current'&&latest.draft!==refreshed.draft);
        }
        if(ne2[id]?.artifacts)rememberArtifacts(state,result);
        records[slot]={source,result,inspection,...(state.fileSources&&mode==='current'?{drafts}:{} )};
        state.status=advanced[id]&&inspection&&inspection.identityBound!==true&&inspection.reason!=='worker-failure'?'Linux response could not be associated with the submitted lesson. Inspect bounded raw output.':(ne2[id]||advanced[id])&&['malformed','truncated'].includes(ne2ResultState(result))?'Native run returned incomplete or unrecognized capture. Inspect the raw output below.':result.status==='ran'?'Native run finished. Inspect the actual result below.':result.status==='build-failed'?'Build did not complete. Repair the source and run again.':result.status==='run-timeout'?'Program timed out. Change the source and retry.':result.status==='cancelled'?'The private run was cancelled. Your guest and draft are kept; retry Run.':'Run failed. Inspect the result and retry.';
      }catch(error){state.status='Run could not complete: '+error.message;records[slot]={source,result:{status:'failed',message:error.message}};}
      finally{
        // The learner may have edited the same shared draft in the Linux
        // source editor while this isolated run was in flight. Preserve the
        // actual run snapshot and reload the current source before unlocking.
        try{const updated=await pilotSource(state.path);if(updated.draft!==state.source)adoptPilotSource(id,state,updated);if(state.fileSources)for(const name of ne2[id].files)if(name!==state.file)state.fileSources[name]=await pilotSource('native/examples/'+id+'/'+name);}catch(error){state.draftStatus='Could not refresh the shared draft: '+error.message;}
        state.busy=false;renderPilot(id,state);
        // Disabled Run buttons may have lost keyboard focus. Return only if
        // the learner has not moved to another actionable element or lesson.
        if(panel.isConnected&&document.activeElement===document.body)button.focus({preventScroll:true});
      }
    });
    renderPilot(id,state);
    if(!state.busy&&!state.loading)loadPilot(id,state,panel);
  }
  function fitPilotRunControls(){
    const panel=document.querySelector('[data-native-pilot]');
    if(!panel)return;
    const editing=document.activeElement===panel.querySelector('textarea');
    panel.style.setProperty('--native-viewport-top',editing?Math.max(0,window.visualViewport?.offsetTop||0)+'px':'0px');
  }
  window.visualViewport?.addEventListener('scroll',fitPilotRunControls);
  window.visualViewport?.addEventListener('resize',fitPilotRunControls);
  addEventListener('focusin',fitPilotRunControls);
  addEventListener('c-foundry:route',mountPilot);
  function tsanPage(){return `<a href="#/chapter/concurrent-storage/4">← Shutdown, cancellation, and concurrency testing</a><p class="eyebrow">Optional reading · no lab to complete</p><h1 tabindex="-1">What ThreadSanitizer can tell you</h1><p>ThreadSanitizer (TSan) is a dynamic race detector. A supported compiler instruments code so its runtime can observe executed memory accesses and synchronization. It can report many data races, with access locations and call stacks. It does not prove that a concurrent program is correct.</p>
<h2>A data race is different from a lost update</h2><p>In C17, a data race involves conflicting accesses to the same memory location in different threads, at least one non-atomic, with neither ordered before the other by happens-before. Conflicting accesses include at least one modification. A data race causes undefined behavior: do not expect a particular wrong result or remove locks to produce one.</p><p>Review <a href="#/chapter/threads/3">Data races and reproducible interleavings</a> and <a href="#/chapter/coordination/1">Mutexes and condition variables</a> for the ordering rules.</p>
<h2>Use the existing synchronized demonstration</h2><p>In the <a href="#/chapter/threads/3">lost-update example</a>, each worker's read and write holds the mutex. The barrier ensures both workers have copied the old value before either writes. The individual shared accesses are ordered, but the split read-compute-write operation can lose an update. TSan need not report this logical bug.</p><p>With the original example, two attempts to add 1 print <code>separate=1 whole=2 expected=2</code>. The complete increment protected by the mutex meets the invariant; the separate read and write do not. To revisit the actual example in Browser Linux, open the lesson above, choose Open Browser Linux, then Run lab in Linux. The printed values above are for the untouched example. If you already edited the source, keep your edits and compare the actual result with your own prediction; use a fresh copy for the baseline. No sanitizer is required.</p>
<details><summary>Predict a different increment</summary><p>Keep every lock and the barrier. If both workers add 2 instead of 1, predict separate, whole and expected. Does the smaller separate result by itself demonstrate a C data race?</p><details><summary>Compare your prediction</summary><p><code>separate=2 whole=4 expected=4</code>. Both separate workers copied zero and later write two, while the whole-operation lock allows the second worker to add to the first result. The split update is logically wrong, but its ordinary shared accesses are still mutex-protected. The numerical result alone does not establish a data race.</p></details></details>
<h2>Where the detector fits</h2><p>Run independent correctness fixtures, check ownership and lifetimes, and review synchronization. A TSan report is evidence to investigate: identify the conflicting accesses, check their ordering and repair the underlying synchronization protocol. Rerun the detector and your independent tests. An execution without a report does not establish that every path or schedule was covered, that uninstrumented code is safe, or that the program is free of deadlocks or transaction, isolation or durability bugs.</p>
<h2>Optional native toolchain, outside Browser Linux</h2><p>The prepared Browser Linux image does not currently provide a working TSan runtime. Nothing in the course requires installing one or running this tool. On a separately configured supported native Linux GCC and TSan runtime, from the course repository root, compile the synchronized example into a separate build output (inspect your own source first if you edited it):</p><pre><code>mkdir -p .build
gcc -std=c17 -g -O1 -fsanitize=thread -pthread native/examples/threads-3/main.c -o .build/tsan-lost-update
.build/tsan-lost-update</code></pre><p>If the compiler or runtime rejects this command or fails before the program runs, the detector experiment is unavailable on that setup. That is not evidence about races. If it runs without a report, still inspect the printed separate, whole and expected results against the invariant. The optional <code>make tsan</code> developer target builds and checks the foundation demonstrations with TSan; it is not required for any lesson.</p><p><a href="https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html" target="_blank" rel="noopener noreferrer">GCC instrumentation documentation (online, internet required, new tab)</a> · <a href="https://clang.llvm.org/docs/ThreadSanitizer.html" target="_blank" rel="noopener noreferrer">Clang ThreadSanitizer documentation (online, internet required, new tab)</a></p><p><a href="#/chapter/concurrent-storage/4">Return to shutdown and concurrency testing →</a></p>`; }
  window.browserLinux={saveForRestart(){if(unsavedSources.size)throw Error('Download your unsaved Browser Linux source edits before reloading.');},show,commands,tsanPage,host:HOST,pilotSource,pilotSave,runPilot};
})();
