(() => {
  const $ = id => document.getElementById(id);
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey='c-foundry-v1';
  function readStore(storage){
    try{
      const saved=JSON.parse(window[storage].getItem(storageKey));
      return {readable:true,saved:saved&&typeof saved==='object'?saved:null};
    }catch(_){return {readable:false,saved:null};}
  }
  function readTab(){
    const {readable,saved}=readStore('sessionStorage');
    const record=saved?.kind==='tab-draft'&&saved.data&&saved.base?saved:{data:saved,base:null};
    return {readable,data:record.data,base:record.base};
  }
  function readSaved(storage){return storage==='sessionStorage'?readTab().data:readStore(storage).saved;}
  const initialTab=readTab(),initialLocal=readSaved('localStorage');
  // If startup could not inspect this tab's saved draft, its contents may
  // differ from the displayed durable copy. Do not reconcile or remove it
  // based on that incomplete startup state, even if access later recovers.
  const reloadToRecoverTab=!initialTab.readable;
  // A tab fallback includes its last observed persistent base, so promotion
  // can reconcile changes made in other tabs while this tab was session-only.
  let durableBase=initialTab?.base||initialLocal||{};
  let state={drafts:{},fileDrafts:{},multiFileDrafts:{},inputs:{},replacements:{},completed:[],selected:'hello',
    ...(initialTab?.data||initialLocal)};
  if(!state.drafts||typeof state.drafts!=='object')state.drafts={};
  if(!state.fileDrafts||typeof state.fileDrafts!=='object')state.fileDrafts={};
  if(!state.multiFileDrafts||typeof state.multiFileDrafts!=='object')state.multiFileDrafts={};
  if(!state.inputs||typeof state.inputs!=='object')state.inputs={};
  state.results??={};state.predictions??={};
  if(!state.replacements||typeof state.replacements!=='object')state.replacements={};
  if(!Array.isArray(state.completed))state.completed=[];
  state.completed=state.completed.filter(id=>LESSONS.some(l=>l.id===id&&!l.isExample));
  const PRACTICE=COURSE.chapters.flatMap(c=>c.labs).map(id=>LESSONS.find(l=>l.id===id&&!l.isExample));
  let selected=Math.max(0,LESSONS.findIndex(l=>l.id===state.selected));
  let worker,timer,busy=false,mode='run',runLesson,runSnapshot,toastTimer,view='lab',currentRoute='',inlineActive=false,activeFile='main.c',hasOutput=false;
  // Current check evidence is session-local. The existing completed IDs remain
  // a historical union of successful output checks, never a current-draft proof.
  let checkPhase='unchecked',checkCounts=null,checkSignature=null;
  const assessments={hello:'Explain what main and printf each do.',loops:'Explain why the loop includes n and what happens for n = 0.',pointers:'Explain why temp must keep its own copy of the first value.',heap:'Output checks cannot verify ownership. Confirm that every successful allocation is freed exactly once, including error paths.',search:'Output checks cannot establish that you used binary search. Explain the sorted-input requirement and how every iteration shrinks the interval.',sort:'Output checks cannot establish insertion sort or its complexity. Explain the sorted-prefix invariant and why shifting can take quadratic time.',rows:'Explain the width limit and the zero terminator in the name field.',query:'Explain why find_row returns an index, how duplicates are detected, and what happens when the table is full.'};
  let baseline=JSON.parse(JSON.stringify(state));
  function reportDraftSave(warning){
    $('save-state').textContent=warning||'Saved in this browser.';
    $('editor-save-warning').textContent=warning;
    $('editor-save-warning').hidden=!warning;
  }
  function save(){
    const currentTab=readTab();
    if(reloadToRecoverTab||!currentTab.readable){
      reportDraftSave(reloadToRecoverTab?
        'The saved tab draft could not be read at startup. Changes are not being saved. Export new sources and copy any new input, then reload when browser storage is available.':
        'The saved tab draft could not be read. Changes are not being saved. Restore browser storage access, then edit again to retry. Export sources and copy input before leaving.');
      return false;
    }
    const local=readStore('localStorage');
    const latest=local.readable?(local.saved||{}):currentTab.data;
    const mergeBase=local.readable?durableBase:baseline;
    const active=LESSONS[selected],wasLegacy=legacyDraft(active);
    const previousFiles=sourceFiles(),previousInput=state.inputs[active.id]??active.input;
    if(latest){
      const sourceFields=['drafts','fileDrafts','multiFileDrafts'];
      const wholeSource=new Set();
      for(const l of LESSONS.filter(item=>item.legacySingleFile)){
        const changed=sourceFields.some(field=>JSON.stringify(state[field]?.[l.id])!==JSON.stringify(mergeBase[field]?.[l.id]));
        const cleared=sourceFields.every(field=>state[field]?.[l.id]===undefined);
        // A layout switch or Reset must reconcile the entire source bundle.
        // Within the same layout, preserve independent edits to main and helper files.
        if(changed&&(cleared||legacyDraft(l,state)!==legacyDraft(l,latest)))wholeSource.add(l.id);
      }
      for(const field of [...sourceFields,'inputs','replacements','results','predictions']){
        const merged={...(latest[field]||{})},own=state[field]||{},before=mergeBase[field]||{};
        const ids=new Set([...Object.keys(own),...Object.keys(before),...(sourceFields.includes(field)?wholeSource:[])]);
        for(const id of ids)if((sourceFields.includes(field)&&wholeSource.has(id))||JSON.stringify(own[id])!==JSON.stringify(before[id])){
          if(field==='fileDrafts'&&!wholeSource.has(id)&&LESSONS.some(l=>l.id===id&&l.legacySingleFile)&&own[id]!==undefined){
            const files={...(merged[id]||{})},local=own[id],prior=before[id]||{};
            for(const name of new Set([...Object.keys(local),...Object.keys(prior)]))if(JSON.stringify(local[name])!==JSON.stringify(prior[name])){
              if(local[name]===undefined)delete files[name];else files[name]=local[name];
            }
            merged[id]=files;
          }else if(own[id]===undefined)delete merged[id];else merged[id]=own[id];
        }
        state[field]=merged;
      }
      state.completed=[...new Set([...(latest.completed||[]),...state.completed])].filter(id=>LESSONS.some(l=>l.id===id&&!l.isExample));
    }
    // Reconcile the visible controls with the *adopted* values, not
    // with the raw durable record. The merge above has already kept this
    // tab's changed fields, including unsaved active edits.
    const files=sourceFiles(),input=state.inputs[active.id]??active.input;
    const changedFiles=JSON.stringify(previousFiles)!==JSON.stringify(files);
    if(wasLegacy!==legacyDraft(active))renderSourceTabs();
    else if(previousFiles[activeFile]!==files[activeFile]&&files[activeFile]!==undefined){
      syncDraftControl($('editor'),files[activeFile]);lines();
    }
    if(previousInput!==input){
      syncDraftControl($('stdin'),input);
      $('input-dot').textContent=input?'•':'';
    }
    if(changedFiles||previousInput!==input)draftChanged();
    else renderCheckState();
    $('undo-replace-button').hidden=!state.replacements[active.id];
    const value=JSON.stringify(state);
    // Startup prefers a session draft over the persistent copy. A successful
    // local write alone is not enough: an older session draft may still shadow it.
    let durable=false,tab=false;
    // Never overwrite a persistent store we could not read and reconcile.
    if(local.readable){
      durableBase=local.saved||{};
      try{
        localStorage.setItem(storageKey,value);
        if(JSON.stringify(readSaved('localStorage'))===value){
          durableBase=JSON.parse(value);
          // Never clear an unreadable session record, including a read
          // failure after the persistent write.
          if(readTab().readable){
            try{sessionStorage.removeItem(storageKey);}catch(_){}
            try{durable=sessionStorage.getItem(storageKey)===null;}catch(_){}
          }
        }
      }catch(_){}
    }
    if(!durable&&readTab().readable){
      const record=JSON.stringify({kind:'tab-draft',data:state,base:durableBase});
      try{sessionStorage.setItem(storageKey,record);tab=sessionStorage.getItem(storageKey)===record;}catch(_){}
    }
    const confirmedTab=readTab();
    const saved=(durable||tab)&&confirmedTab.readable&&JSON.stringify(confirmedTab.data||readSaved('localStorage'))===value;
    const warning=!saved?'Storage unavailable. Use Export in Editor tools before leaving this page to keep a copy.':
      !durable?'Draft saved for this tab. Use Export in Editor tools before closing the tab to keep a copy.':'';
    reportDraftSave(warning);
    // Do not mark unsaved changes as the merge baseline: the next save would
    // otherwise treat those changes as unchanged and replace them with stale data.
    if(saved)baseline=JSON.parse(value);
    return saved;
  }
  function syncDraftControl(control,value){
    if(control.value===value)return;
    const {selectionStart,selectionEnd,selectionDirection,scrollTop,scrollLeft}=control;
    control.value=value;
    control.setSelectionRange(Math.min(selectionStart,value.length),Math.min(selectionEnd,value.length),selectionDirection);
    control.scrollTop=scrollTop;control.scrollLeft=scrollLeft;
  }
  function outputContext(message=''){
    $('output-context').hidden=!message;
    $('output-context').textContent=message;
  }
  function draftSignature(){
    return JSON.stringify({files:sourceFiles(),input:$('stdin').value});
  }
  function renderCheckState(){
    const l=LESSONS[selected],historical=!l.isExample&&state.completed.includes(l.id);
    const prefix=historical?'Earlier output check passed · ':'';
    const ratio=checkCounts?checkCounts.passed+'/'+checkCounts.total:'';
    const labels={
      unchecked:'Current draft not checked',running:'Checking current draft…',
      passed:'✓ Current draft output checks passed',failed:'Current draft checks failed',
      stale:'Current draft not checked',error:'Current draft checks did not finish',
      cancelled:'Current draft checks stopped'
    };
    const notes={
      unchecked:'Current draft not checked. Choose Check output.',
      running:'Checking current draft…',
      passed:'Current draft checked: '+ratio+' cases passed.',
      failed:'Current draft checks failed: '+ratio+' cases passed.',
      stale:checkCounts?'Previous check results below are for earlier code or input. Current draft not checked. Choose Check output again.':'The earlier check attempt does not check this draft. Choose Check output again.',
      error:'Current draft checks did not finish. Read Console and retry.',
      cancelled:'Current draft checks stopped. Choose Check output to retry.'
    };
    const label=l.isExample?(checkPhase==='passed'?'Example output checked':''):
      checkPhase==='passed'?labels.passed:prefix+labels[checkPhase];
    const note=l.isExample&&checkPhase==='unchecked'?'':notes[checkPhase];
    const count=checkPhase==='stale'&&ratio?ratio+' previous':
      (checkPhase==='passed'||checkPhase==='failed')?ratio:checkPhase==='error'?'error':'';
    // Avoid repeated live-region announcements on an unchanged save/merge.
    for(const [id,value] of [['lesson-status',label],['test-context',note],['test-count',count]])
      if($(id).textContent!==value)$(id).textContent=value;
    $('tests-pane').dataset.checkState=checkPhase;
  }
  function clearCheckToast(){
    const notice=$('toast');
    if(/^(Output checks passed|Earlier output checks passed)/.test(notice.textContent)){
      clearTimeout(toastTimer);notice.hidden=true;
    }
  }
  function draftChanged(){
    if(hasOutput)outputContext('This result used earlier code or input. Choose Run code to run your current draft.');
    if(checkPhase!=='unchecked'&&checkPhase!=='running'){
      checkPhase='stale';clearCheckToast();
      if($('engine-status').textContent==='Practice checks finished')$('engine-status').textContent='Previous practice check';
    }
    renderCheckState();
  }
  function checkStopped(){
    if(mode==='check'&&checkPhase==='running'){
      checkPhase='cancelled';checkCounts=null;
      $('test-results').textContent='Checks stopped. Choose Check output to retry.';
      renderCheckState();
    }
  }
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
  function chapterProgress(chapter){return chapter.status==='ready'?`<span class="chapter-progress" data-chapter-progress="${chapter.id}"></span>`:'';}
  function updateCover(){
    if(window.refreshFoundryHub){window.refreshFoundryHub();return;}
    const link=$('course-start-link'),context=$('course-start-context');
    const topics=COURSE.chapters.filter(c=>c.status==='ready').flatMap(chapter=>chapter.topics.filter(topic=>!topic.optional).map(topic=>({chapter,topic,id:chapter.id+'/'+topic.id})));
    const first=topics[0],next=topics.find(item=>!lessonCompletion.isDone(item.id));
    const progress=lessonCompletion.total();
    let target=next||first,label=progress.done?'Continue learning →':'Start learning →';
    let path='/chapter/'+target.id,note=`${progress.done?'Next unmarked lesson':'Begin with Chapter '+target.chapter.number} · ${target.topic.title}`;
    if(!next){label='Review from the beginning →';note='All required readings marked done. Revisit an optional lab or choose a practice exercise.';}
    else if(!progress.done){
      const draft=LESSONS.find(l=>l.id===state.selected&&(typeof state.drafts[l.id]==='string'||Object.values(state.fileDrafts[l.id]||{}).some(value=>typeof value==='string'))&&(l.isExample||!state.completed.includes(l.id)));
      const practice=state.completed.length?PRACTICE.find(l=>!state.completed.includes(l.id)):null;
      if(draft||practice){const lesson=draft||practice;label='Continue learning →';path=lesson.isExample?`/chapter/${lesson.chapterId}/${lesson.topicId}`:'/lesson/'+lesson.id;note=`${draft?'Continue your draft':'Next practice exercise'} · ${lesson.title}`;}
    }
    link.textContent=label;link.setAttribute('href','#'+path);context.textContent=note;
  }
  function updateCompletion(){
    const progress=lessonCompletion.total();
    updateCover();
    document.querySelectorAll('[data-reading-progress]').forEach(node=>{node.textContent=`${progress.done} of ${progress.available} lessons marked done · ${progress.unsaved?'some changes apply to this session only':'saved in this browser'}`;});
    document.querySelectorAll('[data-chapter-progress]').forEach(node=>{
      const chapter=COURSE.chapters.find(c=>c.id===node.dataset.chapterProgress),count=lessonCompletion.count(chapter);
      node.textContent=`${count===chapter.topics.length?'✓ ':''}${count}/${chapter.topics.length} done`;
      node.dataset.completed=String(count===chapter.topics.length);
      node.setAttribute('aria-label',`${count} of ${chapter.topics.length} lessons marked done`);
    });
    document.querySelectorAll('[data-part-progress]').forEach(node=>{
      const chapters=COURSE.chapters.filter(c=>c.part===Number(node.dataset.partProgress)&&c.status==='ready');
      const count=chapters.reduce((total,c)=>total+lessonCompletion.count(c),0),available=chapters.reduce((total,c)=>total+c.topics.length,0);
      node.textContent=available?`${count}/${available} done`:'';
    });
    document.querySelectorAll('a[href^="#/chapter/"]').forEach(link=>{
      if(link.closest('#course-contents'))return; // The presentation adapter owns these rows.
      const route=link.getAttribute('href').slice(10),valid=lessonCompletion.valid(route),done=valid&&lessonCompletion.isDone(route);
      // Chapter-entry links open topic 1 but represent the whole chapter.
      if(link.id==='course-start-link'||link.classList.contains('chapter-entry')||link.closest('#course-cards'))return;
      if(valid&&!link.querySelector('.completion-title')){
        const title=document.createElement('span');title.className='completion-title';
        while(link.firstChild)title.append(link.firstChild);
        link.append(title);link.classList.add('completion-link');
      }
      link.dataset.completed=String(done);
      link.querySelector('.completion-tick')?.remove();
      if(done){const tick=document.createElement('span');tick.className='completion-tick';tick.innerHTML='<span aria-hidden="true">✓</span><span class="sr-only"> · Completed</span>';link.append(tick);}
    });
    document.querySelectorAll('#chapter-jump option').forEach(option=>{
      const id=option.value.replace(/^\/chapter\//,'');
      if(!option.dataset.originalLabel)option.dataset.originalLabel=option.textContent;
      option.textContent=option.dataset.originalLabel+(lessonCompletion.isDone(id)?' · ✓ Done':'');
    });
    document.querySelectorAll('a[href^="#/lesson/"]').forEach(link=>{if(link.closest('#course-contents'))return;const id=link.getAttribute('href').slice(9);if(!practiceCompletion.valid(id))return;const done=practiceCompletion.isDone(id);link.dataset.completed=String(done);link.querySelector('.practice-tick')?.remove();if(done){const tick=document.createElement('span');tick.className='practice-tick';tick.textContent=' · ✓ Practice complete';link.append(tick);}});
    const projectControl=document.querySelector('[data-project-complete]');
    if(projectControl){const id=projectControl.dataset.projectComplete;projectControl.checked=practiceCompletion.isDone(id);$('project-save-note').textContent=practiceCompletion.isUnsaved(id)?'Couldn’t save this practice mark. It applies in this session only. Toggle the checkbox twice to retry.':projectControl.checked?'Practice marked complete. Saved in this browser.':'Your progress stays in this browser.';}
    for(const link of document.querySelectorAll('a[href$="/practice"]')){if(link.closest('#course-contents'))continue;const chapter=COURSE.chapters.find(c=>link.hash==='#/chapter/'+c.id+'/practice');if(!chapter)continue;const done=practiceCompletion.isDone('project-'+chapter.id);link.dataset.completed=String(done);link.querySelector('.practice-tick')?.remove();if(done)link.insertAdjacentHTML('beforeend','<span class="practice-tick"> · ✓ Practice complete</span>');}
    const current=LESSONS[selected];
    if(current&&!current.isExample){
      const context=practiceContext(current),reading=context.readingId,readingFailed=lessonCompletion.isUnsaved(reading),failed=practiceCompletion.isUnsaved(current.id);
      $('practice-reading-complete').checked=lessonCompletion.isDone(reading);
      $('practice-reading-note').textContent=readingFailed?'Couldn’t save the lesson mark. It applies in this session only. Toggle the checkbox twice to retry.':lessonCompletion.isDone(reading)?'Reading marked complete.':'Mark this reading only if you finished it.';
      $('practice-complete').checked=practiceCompletion.isDone(current.id);
      $('practice-completion-note').textContent=failed?'Couldn’t save this practice mark. It applies in this session only. Toggle the checkbox twice to retry.':practiceCompletion.isDone(current.id)?'Practice marked complete. Saved in this browser.':'Practice marks are saved in this browser.';
    }
    const control=document.querySelector('[data-lesson-complete]');
    if(control){
      const id=control.dataset.lessonComplete;control.checked=lessonCompletion.isDone(id);
      const note=$('completion-save-note'),failed=lessonCompletion.isUnsaved(id);
      note.textContent=failed?'Couldn’t save this change. It applies in this session only. Toggle the checkbox twice to retry.':control.checked?'Lesson marked done. Saved in this browser.':'Your progress stays in this browser.';
      note.classList.toggle('completion-unsaved',failed);
    }
  }
  function nav(){
    $('drawer-progress').textContent=`${state.completed.length} of ${PRACTICE.length} available exercises checked previously`;
    const route=location.hash.split('/');
    const activeChapter=route[1]==='chapter'?COURSE.chapters.find(c=>c.id===route[2]):view==='lab'?COURSE.chapters.find(c=>c.id===LESSONS[selected].chapterId||c.labs.includes(LESSONS[selected].id)):null;
    const topicId=route[1]==='chapter'?route[3]:null;
    $('drawer-nav').innerHTML=COURSE.parts.map((part,i)=>`<details ${activeChapter?.part===i?'open':''}><summary><span class="part-number">${i+1}</span><span class="part-title">${escape(part)}</span><span class="part-progress" data-part-progress="${i}"></span></summary>${COURSE.chapters.filter(c=>c.part===i).map(c=>`<div class="drawer-chapter"><a class="chapter-entry" href="#/chapter/${c.id}${c.status==='ready'?'/1':''}" ${activeChapter?.id===c.id?'aria-current="location"':''}><span>${c.number}. ${escape(c.title)}</span><small>${c.topics.length} ${c.status==='ready'?'lessons':'planned topics'} ${chapterProgress(c)}</small></a>${activeChapter?.id===c.id?`<div class="drawer-topics"><a href="#/chapter/${c.id}" ${!topicId&&route[1]==='chapter'?'aria-current="page"':''}>Chapter overview</a>${c.topics.map(t=>`<a href="#/chapter/${c.id}/${t.id}" ${topicId===t.id?'aria-current="page"':''}>${escape(t.title)}</a>`).join('')}${authoredLessons.practices(c).map(p=>`<a href="${p.href}" ${location.hash===p.href?'aria-current="page"':''}>Practice: ${escape(p.title)}</a>`).join('')}</div>`:''}</div>`).join('')}</details>`).join('');
    updateCompletion();
  }
  function lines(){$('line-numbers').textContent=Array.from({length:$('editor').value.split('\n').length},(_,i)=>i+1).join('\n');$('line-numbers').scrollTop=$('editor').scrollTop;}
  function showView(next){view=next;['lab','curriculum','capstone','preview','complexity','setup','workspace','linux'].forEach(v=>$(v+'-view').hidden=v!==next);document.querySelectorAll('[data-view]').forEach(b=>{const readingTopic=next==='preview'&&!!document.querySelector('#preview-content .topic-content');const active=(b.dataset.view==='lab'&&(next==='lab'||readingTopic))||(b.dataset.view==='curriculum'&&(next==='curriculum'||(!readingTopic&&['preview','complexity','setup'].includes(next))));b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});const cliNav=document.querySelector('.topbar a[href="#/workspace"]');cliNav?.classList.toggle('active',next==='workspace');cliNav?.setAttribute('aria-current',next==='workspace'?'page':'false');const linuxNav=$('linux-nav');linuxNav?.classList.toggle('active',next==='linux');linuxNav?.setAttribute('aria-current',next==='linux'?'page':'false');nav();}
  function legacyDraft(l,record=state){return !!(l?.legacySingleFile&&typeof record.drafts?.[l.id]==='string'&&!record.multiFileDrafts?.[l.id]&&!Object.keys(record.fileDrafts?.[l.id]||{}).length);}
  function sourceFiles(){const l=LESSONS[selected];if(legacyDraft(l))return {'main.c':state.drafts[l.id]};return Object.fromEntries(Object.entries(l.files||{'main.c':l.code}).map(([name,code])=>[name,name==='main.c'?(state.drafts[l.id]??code):(state.fileDrafts[l.id]?.[name]??code)]));}
  function showFile(name){
    activeFile=name;$('editor').value=sourceFiles()[name];$('editor').scrollTop=0;
    $('editor-file-name').textContent=name;$('editor').setAttribute('aria-label',name+' source code');
    $('download-button').title='Download '+name;
    document.querySelectorAll('[data-source-file]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sourceFile===name)));lines();
  }
  function renderSourceTabs(){
    const l=LESSONS[selected],names=Object.keys(sourceFiles());
    $('lesson-hint').textContent=legacyDraft(l)?'Your earlier single-file draft is preserved. Reset loads the current file tabs; Undo replacement restores this draft. '+l.hint:l.hint;
    $('source-files').hidden=names.length===1;
    $('source-files').innerHTML=names.map(name=>`<button data-source-file="${escape(name)}" aria-pressed="false">${escape(name)}</button>`).join('');
    $('workspace-button').hidden=names.length>1;
    showFile('main.c');
  }
  function select(index){
    selected=index;const l=LESSONS[index];state.selected=l.id;
    const chapter=COURSE.chapters.find(c=>c.id===l.chapterId||c.labs.includes(l.id));
    $('practice-reading-context').hidden=!!l.isExample;$('practice-completion').hidden=!!l.isExample;
    if(!l.isExample){const context=practiceContext(l);$('practice-return').href='#/chapter/'+context.readingId;$('practice-return').textContent='← Back to reading: '+context.readingTitle;$('practice-reading-label').textContent='Mark reading complete: '+context.readingTitle;}
    $('lesson-number').textContent=`${l.isExample?'Worked example':'Practice'} · Chapter ${chapter.number}`;$('duration').textContent=l.time;
    $('lesson-title').textContent=l.title;$('lesson-concept').textContent=l.concept;
    $('lesson-body').innerHTML=l.body;$('lesson-detail').innerHTML=l.detail;$('lesson-task').innerHTML=l.task;$('lesson-hint').textContent=l.hint;
    $('sample-input').textContent=l.input||'(no input)';$('expected-output').textContent=l.tests[0].expected;
    clearCheckToast();checkPhase='unchecked';checkCounts=null;checkSignature=null;renderCheckState();
    renderSourceTabs();$('stdin').value=state.inputs[l.id]??l.input;
    $('undo-replace-button').hidden=!state.replacements[l.id];
    $('input-dot').textContent=$('stdin').value?'•':'';$('lesson-counter').innerHTML=`<a href="#/chapter/${chapter.id}">Chapter ${chapter.number}: ${escape(chapter.title)}</a>`;
    updateExerciseNavigation();
    $('assessment-note').textContent='These checks compare output. '+(l.assessment||assessments[l.id]);
    $('reference-code').textContent=l.solution;
    const previous=state.results[l.id];hasOutput=Boolean(previous);outputContext(previous?'Previous program output. Choose Run code to check the current draft.':'');$('engine-status').textContent='';
    $('run-warning').hidden=true;$('run-diagnostics').hidden=true;$('runtime-reload').hidden=true;
    $('output').textContent=previous?.output||'Run code to see the output.';$('output').className='';$('test-results').textContent='Choose Check output to run the practice cases.';
    window.lessonVisuals.show(l.id);document.querySelector('.worked-example').hidden=!!l.isExample;document.querySelector('#lab-view .prediction').hidden=!!l.isExample;document.querySelector('.hint').open=false;document.querySelector('.reference-solution').open=false;consoleTab('output');lines();save();showView('lab');
  }
  function renderMap(){
    $('course-cards').innerHTML=COURSE.parts.map((part,i)=>`<section class="course-part"><h2>Part ${i+1}. ${escape(part)} <span class="part-progress" data-part-progress="${i}"></span></h2><ol start="${COURSE.chapters.find(c=>c.part===i).number}">${COURSE.chapters.filter(c=>c.part===i).map(c=>`<li><a href="#/chapter/${c.id}${c.status==='ready'?'/1':''}"><strong>${escape(c.title)} ${chapterProgress(c)}</strong><span>${c.labs.length?'practice exercises':c.id==='big-o'?'counted search explorer':c.status==='ready'?'chapter project':'preview'}</span></a></li>`).join('')}</ol></section>`).join('');
  }
  function preview(chapter,topic){
    if(chapter.status==='ready'){
      $('preview-content').innerHTML=authoredLessons.render(chapter,topic);
      if(topic&&authoredLessons.canRun(authoredLessons.content[chapter.id].topics[topic.id]))mountInlineExample(chapter,topic);
      showView('preview');return;
    }
    const prev=COURSE.chapters[chapter.number-2];const next=COURSE.chapters[chapter.number];
    const topicIndex=topic?chapter.topics.indexOf(topic):-1;
    const title=topic?topic.title:chapter.title;
    const back=topic?`<a href="#/chapter/${chapter.id}">← ${escape(chapter.title)}</a>`:'<a href="#/course">← Complete course</a>';
    const labs=chapter.labs.map(id=>LESSONS.find(l=>l.id===id));
    $('preview-content').innerHTML=`${back}<p class="eyebrow">Part ${chapter.part+1} · Chapter ${chapter.number}${topic?'.'+topic.id:''} · Planned content</p><h1 tabindex="-1">${escape(title)}</h1><p class="preview-status">Preview page. The full ${topic?'lesson':'chapter'}, worked examples, and assessments are being developed.</p>${topic?`<h2>Planned lesson</h2><p>This lesson will cover <strong>${escape(topic.title)}</strong> as part of ${escape(chapter.title.toLowerCase())}.</p>`:'<h2>Topics in this chapter</h2><ol>'+chapter.topics.map(t=>`<li><a href="#/chapter/${chapter.id}/${t.id}">${escape(t.title)}</a><span class="status-label">Planned</span></li>`).join('')+'</ol>'}<h2>Practice goal</h2><p>${escape(chapter.project)}</p><p class="supporting">This is the planned chapter outcome, not a completed exercise.</p>${courseExecution.panel(chapter)}<h2>Before you start</h2><p>${prev?`Work through <a href="#/chapter/${prev.id}">Chapter ${prev.number}: ${escape(prev.title)}</a> and the preceding topics. Chapter links may lead to previews while the course is being built.`:'No prior C experience is assumed. Later lessons build on this introduction.'}</p>${labs.length?`<section class="available-practice"><h2>Try available practice</h2><p>These prototype exercises cover part of this chapter. They do not replace the full planned lessons.</p>${labs.map(l=>`<p><a href="#/lesson/${l.id}">${escape(l.title)} →</a></p>`).join('')}</section>`:''}${chapter.id==='big-o'?'<p><a class="primary-link" href="#/big-o">Explore counted search comparisons →</a></p>':''}<nav class="page-navigation" aria-label="Course sequence">${topic?(topicIndex>0?`<a href="#/chapter/${chapter.id}/${chapter.topics[topicIndex-1].id}">← Previous topic</a>`:'')+(topicIndex<chapter.topics.length-1?`<a href="#/chapter/${chapter.id}/${chapter.topics[topicIndex+1].id}">Next topic →</a>`:next?`<a href="#/chapter/${next.id}">Next chapter →</a>`:'<a href="#/course">Return to course map →</a>'):(prev?`<a href="#/chapter/${prev.id}">← Previous chapter</a>`:'')+(next?`<a href="#/chapter/${next.id}">Next chapter →</a>`:'<a href="#/course">Return to course map →</a>')}</nav>`;
    showView('preview');
  }
  function restoreEditor(){
    const panel=document.querySelector('.coding-panel');
    $('practice-editor-host').append(panel);
    panel.classList.remove('inline-editor');
    panel.querySelector('.editor-wrap').style.height='';
    inlineActive=false;
  }
  function mountInlineExample(chapter,topic){
    const id=`example-${chapter.id}-${topic.id}`;
    select(LESSONS.findIndex(l=>l.id===id));
    const panel=document.querySelector('.coding-panel');
    panel.classList.add('inline-editor');
    const lines=LESSONS[selected].code.split('\n').length;
    panel.querySelector('.editor-wrap').style.height=`${Math.min(16,Math.max(8,lines))*28.05+36}px`;
    $('inline-editor-host').append(panel);
    inlineActive=true;
  }
  function renderRoute(){
    const raw=location.hash.slice(1)||'/lesson/'+state.selected;
    if(busy){history.replaceState(null,'','#'+currentRoute);toast('Stop the program before leaving this lesson.');return;}
    if(raw!==currentRoute)clearCheckToast();
    restoreEditor();
    const parts=raw.split('/').filter(Boolean);
    let capstoneHeading=null;
    if(parts[0]==='lesson'&&LESSONS.some(l=>l.id===parts[1])){
      const l=LESSONS.find(l=>l.id===parts[1]);
      if(l.isExample){go(`/chapter/${l.chapterId}/${l.topicId}`,true);return;}
      select(LESSONS.indexOf(l));
    }
    else if(['part','lab'].includes(parts[0])&&!COURSE.parts.some((_,i)=>String(i+1)===parts[1])){notFound();}
    else if(parts[0]==='course'||parts[0]==='lab'||parts[0]==='part'){renderMap();showView('curriculum');}
    else if(parts[0]==='capstone'){
      if(parts.length===1)showView('capstone');
      else if(parts.length===2&&(capstoneHeading=[...$('capstone-view').querySelectorAll('.capstone-checkpoint h2[id]')].find(h=>h.id===parts[1])))showView('capstone');
      else notFound();
    }
    else if(parts[0]==='workspace'){showView('workspace');window.commandWorkspace?.init();}
    else if(parts[0]==='manual'&&window.cManuals){$('preview-content').innerHTML=cManuals.render(parts[1]);cManuals.restoreIndex?.();showView('preview');}
    else if(parts[0]==='reference'&&window.cManuals){$('preview-content').innerHTML=cManuals.reference(parts[1]);showView('preview');}
    else if(parts[0]==='setup')showView('setup');
    else if(parts[0]==='linux'){showView('linux');try{if(!window.browserLinux.show(parts[1]||'',parts[2]?decodeURIComponent(parts[2]):'',parts[3]==='practice'))notFound();}catch(_){notFound();}}
    else if(parts[0]==='tools'&&parts[1]==='threadsanitizer'){$('preview-content').innerHTML=window.browserLinux.tsanPage();showView('preview');}
    else if(parts[0]==='big-o'){window.lessonVisuals.updateComplexity();showView('complexity');}
    else if(parts[0]==='architecture'&&window.cMachine){const html=cMachine.render(parts[1]);if(html&&parts.length<=2){$('preview-content').innerHTML=html;showView('preview');}else notFound();}
    else if(parts[0]==='chapter'){
      const chapter=COURSE.chapters.find(c=>c.id===parts[1]),topic=chapter?.topics.find(t=>t.id===parts[2]);
      if(chapter&&parts[2]==='practice'&&authoredLessons.practices(chapter).some(p=>p.project)){
        $('preview-content').innerHTML=authoredLessons.renderPractice(chapter);
        const source=authoredLessons.projectExample(chapter);
        if(authoredLessons.content[chapter.id].practicePlan&&authoredLessons.canRun(authoredLessons.content[chapter.id].topics[source.id]))mountInlineExample(chapter,source);
        showView('preview');
      }else if(!chapter||(parts[2]&&!topic)){notFound();}else preview(chapter,topic);
    }else{notFound();}
    currentRoute=raw;document.title=(document.querySelector('main > section:not([hidden]) h1')?.textContent||'Course')+' · C Foundry';
    closeCourseMenu();window.dispatchEvent(new CustomEvent('c-foundry:route'));const heading=[...document.querySelectorAll('main > section:not([hidden]) h1')].find(node=>!node.closest('[hidden]'));heading?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});if(capstoneHeading){capstoneHeading.tabIndex=-1;capstoneHeading.focus({preventScroll:true});capstoneHeading.scrollIntoView?.({block:'start'});document.title=capstoneHeading.textContent+' · C Foundry';}if(parts[0]==='manual'&&parts[2])document.getElementById(parts[2])?.scrollIntoView();
  }
  function notFound(){$('preview-content').innerHTML='<h1 tabindex="-1">Page not found</h1><p><a href="#/course">Return to the course map</a></p>';showView('preview');}
  function go(path,replace=false){if(busy){toast('Stop the program before leaving this lesson.');return;}history[replace?'replaceState':'pushState'](null,'','#'+path);renderRoute();}
  function consoleTab(tab){
    document.querySelectorAll('[data-console]').forEach(button=>{
      const active=button.dataset.console===tab;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    ['output','input','tests'].forEach(p=>$(p+'-pane').hidden=p!==tab);
  }
  function setBusy(value){busy=value;$('run-button').disabled=value;$('check-button').disabled=value;$('stop-button').hidden=!value;$('editor').readOnly=value;$('stdin').readOnly=value;$('reset-button').disabled=value;$('undo-replace-button').disabled=value;$('solution-button').disabled=value;document.querySelectorAll('[data-source-file]').forEach(b=>b.disabled=value);updateExerciseNavigation();}
  function finish(){clearTimeout(timer);setBusy(false);}
  function stop(reason='Stopped. You can continue editing.'){worker?.terminate();worker=null;finish();checkStopped();$('engine-status').textContent=reason;if(!hasOutput)$('output').textContent=reason;else outputContext('Previous output is kept. The last attempt was stopped.');consoleTab('output');}
  function getWorker() {
    if(worker)return worker;
    worker = window.cFoundryRunner?window.cFoundryRunner.createWorker():new Worker('compiler/worker.js');
    worker.onmessage=({data})=>{
      if(data.type==='stage') {
        const names={loading:'Preparing compiler…',compiling:'Compiling C → Wasm…',running:'Running your program…'};
        $('engine-status').textContent=names[data.stage]||data.stage;
        if(data.stage==='running'){clearTimeout(timer);timer=setTimeout(()=>stop('Execution stopped after 5 seconds. Check for an infinite loop.'),5000);}
      } else if(data.type==='cancelled'){finish();checkStopped();$('engine-status').textContent=data.message;if(hasOutput)outputContext('Previous output is kept. The last attempt was cancelled.');
      } else if(data.type==='done') {
        finish();
        const results=data.results;
        $('output').textContent=(data.diagnostics?'Compiler diagnostics:\n'+data.diagnostics+'\n\n':'')+(results[0].actual||'(no output)');
        $('engine-status').textContent=mode==='check'?'Practice checks finished':'Run finished';
        hasOutput=true;outputContext();state.results[runLesson.id]={output:$('output').textContent};save();
        if(mode==='run'&&runSnapshot)window.dispatchEvent(new CustomEvent('c-foundry:program-run',{detail:{...runSnapshot,output:results[0].actual}}));
        if(mode==='check') {
          const passed=results.filter(r=>r.pass).length;
          $('test-results').innerHTML=results.map(r=>`<div class="test-row ${r.pass?'pass':'fail'}"><span>${r.pass?'✓':'×'}</span><span>${escape(r.name)}</span><span style="margin-left:auto">${r.pass?'PASSED':'TRY AGAIN'}</span>${r.pass?'':`<pre>Expected: ${escape(r.expected)}\nReceived: ${escape(r.actual||'(empty output)')}</pre>`}</div>`).join('');
          checkCounts={passed,total:results.length};
          const allPassed=passed===results.length;
          if(allPassed) {
            if(!runLesson.isExample&&!state.completed.includes(runLesson.id))state.completed.push(runLesson.id);
            save();nav();
          }
          // Save may adopt another tab's source/input while the compiler was
          // running. A successful check still records historical evidence, but
          // never labels a different adopted draft as current.
          checkPhase=checkSignature===draftSignature()?(allPassed?'passed':'failed'):'stale';
          if(checkPhase==='stale')$('engine-status').textContent='Previous practice check';
          renderCheckState();consoleTab('tests');
          if(allPassed)toast(checkPhase==='passed'?'Output checks passed. Review your approach with the note below the editor.':'Earlier output checks passed; the current draft changed. Check output again.');
        }
      } else if(data.type==='error') {
        finish();$('engine-status').textContent=data.runtimeLoad?'Code runner files could not be loaded.':'Run did not finish';const details=[data.diagnostics,data.output,data.message].filter(Boolean).join('\n\n');
        $('run-warning').hidden=false;$('run-warning').textContent=data.runtimeLoad?'The compiler files could not be loaded. Your code and previous output are kept.':'This attempt failed. Read Compiler and execution messages below.';
        $('run-diagnostics').hidden=false;$('run-diagnostics').open=!data.runtimeLoad;$('run-diagnostics').querySelector('pre').textContent=details;$('runtime-reload').hidden=!data.runtimeLoad;
        if(!hasOutput){$('output').textContent='';}else outputContext('Previous successful output is shown below. This attempt failed; it did not replace that output.');consoleTab('output');
        if(mode==='check'){checkPhase=checkSignature===draftSignature()?'error':'stale';checkCounts=null;$('test-results').textContent='Checks could not finish. Fix the compiler or runtime error shown in Console.';renderCheckState();}
        worker.terminate();worker=null;
      }
    };
    worker.onerror=e=>{stop('Compiler failed to start: '+e.message+'\nReload the page and retry.');$('output').className='error';};
    return worker;
  }
  function run(check=false) {
    if(busy || (view !== 'lab'&&!inlineActive))return;
    if(inlineActive)check=false;
    mode=check?'check':'run';runLesson=LESSONS[selected];setBusy(true);
    if(hasOutput)outputContext('Output from the previous run. The new run is in progress.');
    $('run-warning').hidden=true;$('run-diagnostics').hidden=true;$('runtime-reload').hidden=true;
    $('engine-status').textContent='Preparing compiler…';$('output').className='';
    if(!hasOutput)$('output').textContent='Preparing the local C compiler…';
    if(check){
      clearCheckToast();checkPhase='running';checkCounts=null;checkSignature=draftSignature();
      $('test-results').textContent='Compiling and running the checks…';renderCheckState();
    }else if(runLesson.isExample){
      checkPhase='unchecked';checkCounts=null;
      $('test-results').textContent='Run Check output to test this version of your code.';renderCheckState();
    }
    consoleTab('output');
    timer=setTimeout(()=>stop('Compiler preparation timed out. Check your connection and try again.'),120000);
    const request={code:sourceFiles()['main.c'],files:runLesson.files?sourceFiles():undefined,input:$('stdin').value,tests:check?runLesson.tests:undefined};runSnapshot={lessonId:runLesson.id,code:request.code,input:request.input};
    if (mode === 'run') window.dispatchEvent(new CustomEvent('c-foundry:program-start', {detail: runSnapshot}));
    try { getWorker().postMessage(request); }
    catch(error){stop('Unable to start the compiler: '+error.message);}
  }

  $('source-files').onclick=event=>{const button=event.target.closest('[data-source-file]');if(button&&!busy)showFile(button.dataset.sourceFile);};
  $('editor').addEventListener('input',()=>{const l=LESSONS[selected],id=l.id;if(l.legacySingleFile&&!legacyDraft(l))state.multiFileDrafts[id]=true;if(activeFile==='main.c')state.drafts[id]=$('editor').value;else{state.fileDrafts[id]??={};state.fileDrafts[id][activeFile]=$('editor').value;}lines();save();draftChanged();});
  $('editor').addEventListener('scroll',()=>{$('line-numbers').scrollTop=$('editor').scrollTop;});
  $('stdin').oninput=()=>{state.inputs[LESSONS[selected].id]=$('stdin').value;$('input-dot').textContent=$('stdin').value?'•':'';save();draftChanged();};
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&(view==='lab'||inlineActive)){e.preventDefault();run(e.shiftKey);}});
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>go(b.dataset.view==='lab'?'/lesson/'+state.selected:'/course'));
  document.addEventListener('change',event=>{if(event.target.id==='chapter-jump')go(event.target.value);if(event.target.matches('[data-lesson-complete]'))lessonCompletion.mark(event.target.dataset.lessonComplete,event.target.checked);if(event.target.matches('[data-project-complete]'))practiceCompletion.mark(event.target.dataset.projectComplete,event.target.checked);});
  window.addEventListener('lessoncompletionchange',updateCompletion);window.addEventListener('practicecompletionchange',updateCompletion);
  $('practice-complete').onchange=event=>practiceCompletion.mark(LESSONS[selected].id,event.target.checked);
  $('practice-reading-complete').onchange=event=>lessonCompletion.mark(practiceContext(LESSONS[selected]).readingId,event.target.checked);
  document.querySelectorAll('[data-console]').forEach(b=>b.onclick=()=>consoleTab(b.dataset.console));
  $('run-button').onclick=()=>run();$('check-button').onclick=()=>run(true);$('stop-button').onclick=()=>stop();
  function practiceContext(l){
    const chapter=COURSE.chapters.find(c=>c.labs.includes(l.id)),last=chapter.topics.at(-1),index=chapter.labs.indexOf(l.id),nextChapter=COURSE.chapters[chapter.number];
    const steps=authoredLessons.practices(chapter),previousStep=steps[index-1],nextStep=steps[index+1];
    return {chapter,readingId:chapter.id+'/'+last.id,readingTitle:last.title,
      previous:previousStep?previousStep.href.slice(1):'/chapter/'+chapter.id+'/'+last.id,
      previousTitle:previousStep?'Previous practice: '+previousStep.title:'Back to lesson: '+last.title,
      next:nextStep?nextStep.href.slice(1):nextChapter?'/chapter/'+nextChapter.id+'/'+nextChapter.topics[0].id:'/course',
      nextTitle:nextStep?'Next practice: '+nextStep.title:nextChapter?'Next lesson: '+nextChapter.topics[0].title:'Course overview'};
  }
  function updateExerciseNavigation(){const l=LESSONS[selected];$('previous-button').disabled=busy;$('next-button').disabled=busy;if(l.isExample){$('previous-button').textContent='← Topic explanation';$('next-button').textContent='Chapter overview →';}else{const context=practiceContext(l);$('previous-button').textContent='← '+context.previousTitle;$('next-button').textContent=context.nextTitle+' →';}}
  $('previous-button').onclick=()=>{const l=LESSONS[selected];go(l.isExample?'/chapter/'+l.chapterId+'/'+l.topicId:practiceContext(l).previous);};
  $('next-button').onclick=()=>{const l=LESSONS[selected];go(l.isExample?'/chapter/'+l.chapterId:practiceContext(l).next);};
  function rememberDraft(id){
    state.replacements[id]={files:sourceFiles(),input:$('stdin').value};
    $('undo-replace-button').hidden=false;
  }
  function refreshDraft(){
    const previousView=view;
    select(selected);
    if(inlineActive)showView(previousView);
  }
  $('reset-button').onclick=()=>{
    const id=LESSONS[selected].id;
    if(state.drafts[id]===undefined&&state.fileDrafts[id]===undefined&&state.inputs[id]===undefined)return;
    rememberDraft(id);
    delete state.drafts[id];
    delete state.fileDrafts[id];
    delete state.multiFileDrafts[id];
    delete state.inputs[id];
    refreshDraft();
    toast('Starter files and input restored. Use Undo replacement to recover the draft.');
  };
  $('undo-replace-button').onclick=()=>{
    const id=LESSONS[selected].id,snapshot=state.replacements[id];
    if(!snapshot)return;
    const {'main.c':main,...other}=snapshot.files;
    state.drafts[id]=main;state.fileDrafts[id]=other;state.inputs[id]=snapshot.input;
    if(LESSONS[selected].legacySingleFile){if(Object.keys(other).length)state.multiFileDrafts[id]=true;else delete state.multiFileDrafts[id];}
    delete state.replacements[id];
    refreshDraft();
    $('reset-button').focus();
    toast('Previous draft restored.');
  };
  $('solution-button').onclick=()=>{if(confirm('Load the reference solution? Undo replacement in Editor tools recovers your draft.')){rememberDraft(LESSONS[selected].id);$('editor').value=LESSONS[selected].solution;$('editor').dispatchEvent(new Event('input'));toast('Reference loaded. Compare it with your own approach.');}};
  $('workspace-button').onclick=async()=>{try{if(busy){toast('Stop the program first.');return;}await window.commandWorkspace.acceptSource($('editor').value,$('stdin').value);go('/workspace');}catch(error){toast(error.message);}};
  $('download-button').onclick=()=>{const url=URL.createObjectURL(new Blob([$('editor').value],{type:'text/x-c'}));const a=document.createElement('a');a.href=url;a.download=activeFile;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('start-db').onclick=()=>go('/chapter/database-foundations');
  document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#/"]');if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();go(a.getAttribute('href').slice(1));}});
  $('about-button')?.addEventListener('click',()=>$('about-dialog').showModal());$('close-about').onclick=()=>$('about-dialog').close();
  function closeCourseMenu(){if($('course-drawer').open)$('course-drawer').close();$('course-menu-button').setAttribute('aria-expanded','false');}
  $('course-menu-button').onclick=()=>{$('course-drawer').showModal();$('course-menu-button').setAttribute('aria-expanded','true');document.querySelector('#drawer-nav [aria-current="page"]')?.scrollIntoView({block:'center'});};
  $('close-course-menu').onclick=closeCourseMenu;
  $('course-drawer').addEventListener('close',()=>{$('course-menu-button').setAttribute('aria-expanded','false');$('course-menu-button').focus();});
  $('course-drawer').addEventListener('click',e=>{if(e.target===$('course-drawer')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeCourseMenu();}});
  $('drawer-course-map').onclick=()=>go('/course');
  $('course-outline-button').onclick=()=>{const heading=$('course-outline-title');heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};
  window.addEventListener('hashchange',renderRoute);
  $('runtime-reload').onclick=()=>window.cFoundryRunner?.recovery.reload();
  window.cFoundryApp={practiceContext,saveForRestart(){if(busy)throw Error('Wait for the current program to finish.');if(!save()||lessonCompletion.total().unsaved||practiceCompletion.total().unsaved)throw Error('Your source, input or completion could not be saved. '+(reloadToRecoverTab?$('save-state').textContent:'Export your files before reloading.'));const expected=JSON.stringify(state);const currentTab=readTab();if(!currentTab.readable||JSON.stringify(currentTab.data||readSaved('localStorage'))!==expected)throw Error('The browser did not keep the saved draft. Export your files before reloading.');},snapshot(){return {output:$('output').textContent,context:$('output-context').textContent,hasOutput,activeFile};},restore(value){if(!value)return;if(Object.hasOwn(sourceFiles(),value.activeFile))showFile(value.activeFile);$('output').textContent=value.output;hasOutput=value.hasOutput;outputContext(value.context);},savePrediction(id,text){state.predictions={...state.predictions,[id]:text};save();},prediction(id){return state.predictions[id]||'';}};
  if(!location.hash)go('/course',true);else renderRoute();
})();
