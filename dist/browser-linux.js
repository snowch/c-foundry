/* Self-hosted Linux terminal with a guest-only file-transfer bridge. */
(() => {
 const localBase=new URL('.',document.currentScript?.src||location.href);
  const $=id=>document.getElementById(id),escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const HOST=new URL('linux/index.html',localBase).href;
  const SETUP='cd /root/work/c-foundry && gcc --version | head -1';
  const SAVE='cd ~/work && tar czf ~/c-foundry-work.tar.gz c-foundry && export_file ~/c-foundry-work.tar.gz';
  const RESTORE='mkdir -p ~/work && tar xzf ~/c-foundry-work.tar.gz -C ~/work && cd ~/work/c-foundry';
  let lastSelection={chapterId:'',command:''};
  let ready=false,pending=null,expanded=false,previousOverflow='',focusInert=[];
  let frame=null,sourceIndex,sourceLoading,currentSource="",currentText="",sourceSelection=0,sourceImport=0,sourceContext={chapter:null,command:"make counter"};
  const sourceDrafts=new Map(),unsavedSources=new Set();
  function commands(chapter){
    const result=new Set([chapter.command,...(chapter.id==='first-program'?['man 3 printf']:[])]),data=authoredLessons.content[chapter.id];
    if(chapter.id==='recovery')result.add('make project PROJECT=tinydb-recovery');
    if(chapter.id==='ship')result.add('make project PROJECT=tinydb-app');
    if(chapter.id==='richer-queries')result.add('make project PROJECT=tinydb-column');
    if(['columnar-pipeline','columnar-aggregates'].includes(chapter.id))result.add('make project PROJECT=tinydb-analytics');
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
  function start(){
    if(frame){frame.focus();return;}
    const width=$('linux-terminal').clientWidth||Math.max(240,innerWidth-64),cols=Math.max(18,Math.min(100,Math.floor((width-96)/10)));
    const url=new URL(HOST);
    frame=document.createElement('iframe');frame.title='C Foundry self-hosted Linux terminal';frame.src=url.href;frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads allow-forms');frame.setAttribute('allow','fullscreen; clipboard-read; clipboard-write');frame.allowFullscreen=true;
    const focusBar=document.createElement('div');focusBar.className='linux-focus-bar';focusBar.innerHTML='<strong>Browser Linux</strong><button type="button" id="linux-exit-expanded">Exit full screen</button>';
    $('linux-terminal').replaceChildren(focusBar,frame);$('linux-exit-expanded').onclick=()=>setExpanded(false);$('linux-start').hidden=true;$('linux-stop').hidden=false;$('linux-fullscreen').hidden=false;
    $('linux-session-status').textContent='Starting the self-hosted Linux guest. The course files are prepared automatically. Wait for Linux is ready.';
  }
  function stop(){if(!frame)return;if(!confirm('Stop Browser Linux? Export a work backup first. Unsaved terminal files will be lost.'))return;setExpanded(false);$('linux-terminal').replaceChildren();frame=null;ready=false;pending=null;$('linux-start').hidden=false;$('linux-stop').hidden=true;$('linux-fullscreen').hidden=true;$('linux-session-status').textContent='Terminal stopped. Start a new session and import your work backup to continue.';}
  function sendPending(){if(!ready||!frame||!pending)return;frame.contentWindow.postMessage({channel:'foundry-linux',...pending},location.origin);pending=null;}
  function queue(packet){if(pending){$('linux-feedback').textContent='Linux is starting for the requested command. Wait for it to be ready.';return;}pending=packet;start();sendPending();}
  function copy(id){
    if(id==='linux-source-apply'){if(!currentSource)return;queue({type:'apply',path:'/root/work/c-foundry/'+currentSource,source:currentText,command:'cd /root/work/c-foundry && '+sourceContext.command,id:Date.now()});}
    else {if(id==='linux-restore'&&!confirm('Restore the uploaded work archive? Export current guest work first if you want to keep it.'))return;queue({type:'command',command:(id==='linux-command'?'cd /root/work/c-foundry && ':'')+$(id).textContent});}
  }
  addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame?.contentWindow||event.data?.channel!=='foundry-linux')return;const d=event.data;if(d.type==='exit-expanded'){setExpanded(false);return;}if(d.type==='focus-exit'&&expanded){$('linux-exit-expanded').focus();return;}if(d.type==='ready'){ready=true;sendPending();}if(d.type==='pager'){if($('linux-help-open'))$('linux-help-open').disabled=d.active;}if(d.type==='status')$('linux-session-status').textContent=d.message;if(d.type==='submitted')$('linux-feedback').textContent='Sent '+d.path+' to Linux. Inspect the terminal output.';if(d.type==='error'){pending=null;$('linux-feedback').textContent=d.message;}});
  // Some browsers bypass the service worker for a native download navigation.
  // On controlled pages, retrieve the exact displayed release asset as a fetch
  // instead. Keep the ordinary immutable link for uncontrolled pages, copied
  // URLs and native link actions (for example, opening in another tab).
  const bundleLink=$('linux-bundle'),bundleStatus=$('linux-bundle-status');
  let bundleDownloading=false;
  async function verifiedBundleBytes(response,expectedBytes,expectedSha256){
    if(!response.ok)throw Error('Source bundle unavailable');
    const bytes=await response.arrayBuffer();
    if(!/^\d+$/.test(expectedBytes||'')||bytes.byteLength!==Number(expectedBytes))
      throw Error('Source bundle size does not match the running release');
    const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
    if(sha256!==expectedSha256)throw Error('Source bundle hash does not match the running release');
    return bytes;
  }
  bundleLink.addEventListener('click',async event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||
       !navigator.serviceWorker?.controller||!document.querySelector('meta[name="gpu-release"]'))return;
    event.preventDefault();
    if(bundleDownloading)return;
    bundleDownloading=true;bundleLink.setAttribute('aria-disabled','true');
    bundleStatus.textContent='Preparing course source download…';
    try{
      const href=new URL('assets/c-foundry-browser.tar.gz',localBase).href;
      const manifestHref=new URL('assets/c-foundry-browser-manifest.json',localBase);
      if(bundleLink.href!==href)throw Error('Source bundle link is not pinned to this release');
      const options={cache:'no-store',signal:AbortSignal.timeout(60000)};
      const [archiveResponse,manifestResponse]=await Promise.all([fetch(href,options),fetch(manifestHref,options)]);
      // An internally consistent archive/manifest pair from another release
      // is not enough. Check both against independent build receipts bound
      // to this HTML, even if an older worker supplies unverified cache hits.
      const {bundleBytes,bundleSha256,bundleManifestBytes,bundleManifestSha256}=bundleLink.dataset;
      const [bytes,manifestBytes]=await Promise.all([
        verifiedBundleBytes(archiveResponse,bundleBytes,bundleSha256),
        verifiedBundleBytes(manifestResponse,bundleManifestBytes,bundleManifestSha256)
      ]);
      const identity=JSON.parse(new TextDecoder().decode(manifestBytes));
      if(identity.format!==1||identity.root!=='c-foundry'||identity.bytes!==bytes.byteLength||identity.sha256!==bundleSha256)
        throw Error('Source bundle could not be verified');
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/gzip'}));
      const download=document.createElement('a');download.href=url;download.download=bundleLink.download;
      try{download.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
      // The browser owns the final file save; do not claim it has completed.
      bundleStatus.textContent='Download requested. Check your browser’s downloads.';
    }catch(_){
      bundleStatus.textContent='Could not download the course source bundle. Reconnect and use App status to check or repair the saved copy, then try this link again.';
    }finally{
      bundleDownloading=false;bundleLink.removeAttribute('aria-disabled');
    }
  });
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
    'tinydb-analytics':'native/projects/tinydb/analytics.c'
  };
  function defaultSource(){
    const {chapter,command}=sourceContext;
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
    currentText=text;sourceDrafts.set(path,text);
    try{localStorage.setItem(sourceKey(path),text);unsavedSources.delete(path);return true;}
    catch(_){unsavedSources.add(path);return false;}
  }
  async function loadSources(){
    if(sourceIndex){if(currentSource)showSource(currentSource);else chooseSource();return;}
    if(sourceLoading)return;
    $('linux-source-retry').hidden=true;status('Loading the course source files…');
    sourceLoading=(async()=>{try{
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
  function tsanPage(){return `<a href="#/chapter/concurrent-storage/4">← Shutdown, cancellation, and concurrency testing</a><p class="eyebrow">Optional reading · no lab to complete</p><h1 tabindex="-1">What ThreadSanitizer can tell you</h1><p>ThreadSanitizer (TSan) is a dynamic race detector. A supported compiler instruments code so its runtime can observe executed memory accesses and synchronization. It can report many data races, with access locations and call stacks. It does not prove that a concurrent program is correct.</p>
<h2>A data race is different from a lost update</h2><p>In C17, a data race involves conflicting accesses to the same memory location in different threads, at least one non-atomic, with neither ordered before the other by happens-before. Conflicting accesses include at least one modification. A data race causes undefined behavior: do not expect a particular wrong result or remove locks to produce one.</p><p>Review <a href="#/chapter/threads/3">Data races and reproducible interleavings</a> and <a href="#/chapter/coordination/1">Mutexes and condition variables</a> for the ordering rules.</p>
<h2>Use the existing synchronized demonstration</h2><p>In the <a href="#/chapter/threads/3">lost-update example</a>, each worker's read and write holds the mutex. The barrier ensures both workers have copied the old value before either writes. The individual shared accesses are ordered, but the split read-compute-write operation can lose an update. TSan need not report this logical bug.</p><p>With the original example, two attempts to add 1 print <code>separate=1 whole=2 expected=2</code>. The complete increment protected by the mutex meets the invariant; the separate read and write do not. To revisit the actual example in Browser Linux, open the lesson above, choose Open Browser Linux, then Run lab in Linux. The printed values above are for the untouched example. If you already edited the source, keep your edits and compare the actual result with your own prediction; use a fresh copy for the baseline. No sanitizer is required.</p>
<details><summary>Predict a different increment</summary><p>Keep every lock and the barrier. If both workers add 2 instead of 1, predict separate, whole and expected. Does the smaller separate result by itself demonstrate a C data race?</p><details><summary>Compare your prediction</summary><p><code>separate=2 whole=4 expected=4</code>. Both separate workers copied zero and later write two, while the whole-operation lock allows the second worker to add to the first result. The split update is logically wrong, but its ordinary shared accesses are still mutex-protected. The numerical result alone does not establish a data race.</p></details></details>
<h2>Where the detector fits</h2><p>Run independent correctness fixtures, check ownership and lifetimes, and review synchronization. A TSan report is evidence to investigate: identify the conflicting accesses, check their ordering and repair the underlying synchronization protocol. Rerun the detector and your independent tests. An execution without a report does not establish that every path or schedule was covered, that uninstrumented code is safe, or that the program is free of deadlocks or transaction, isolation or durability bugs.</p>
<h2>Optional native toolchain, outside Browser Linux</h2><p>The prepared Browser Linux image does not currently provide a working TSan runtime. Nothing in the course requires installing one or running this tool. On a separately configured supported native Linux GCC and TSan runtime, from the course repository root, compile the synchronized example into a separate build output (inspect your own source first if you edited it):</p><pre><code>mkdir -p .build
gcc -std=c17 -g -O1 -fsanitize=thread -pthread native/examples/threads-3/main.c -o .build/tsan-lost-update
.build/tsan-lost-update</code></pre><p>If the compiler or runtime rejects this command or fails before the program runs, the detector experiment is unavailable on that setup. That is not evidence about races. If it runs without a report, still inspect the printed separate, whole and expected results against the invariant. The optional <code>make tsan</code> developer target builds and checks the foundation demonstrations with TSan; it is not required for any lesson.</p><p><a href="https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html" target="_blank" rel="noopener noreferrer">GCC instrumentation documentation (online, internet required, new tab)</a> · <a href="https://clang.llvm.org/docs/ThreadSanitizer.html" target="_blank" rel="noopener noreferrer">Clang ThreadSanitizer documentation (online, internet required, new tab)</a></p><p><a href="#/chapter/concurrent-storage/4">Return to shutdown and concurrency testing →</a></p>`; }
  window.browserLinux={saveForRestart(){if(unsavedSources.size)throw Error('Download your unsaved Browser Linux source edits before reloading.');},show,commands,tsanPage,host:HOST};
})();
