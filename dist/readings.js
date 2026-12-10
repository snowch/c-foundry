(() => {
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const content={...PART_ONE,...PART_TWO,...PART_THREE,...PART_FOUR,...PART_FIVE,...PART_SIX,...PART_SEVEN,...PART_EIGHT,...PART_NINE,...PART_TEN,...PART_ELEVEN};
  const canRun=t=>t.runtime!=='native'||!!t.browser;
  for(const chapter of COURSE.chapters.filter(c=>c.status==='ready')){
    for(const topic of chapter.topics){
      const t=content[chapter.id].topics[topic.id];
      if(!canRun(t))continue;
      LESSONS.push({id:`example-${chapter.id}-${topic.id}`,isExample:true,chapterId:chapter.id,topicId:topic.id,section:chapter.part,
        title:topic.title,time:'Worked example',tag:`Part ${chapter.part+1}`,concept:'Read, run, and change a complete program.',body:t.intro,
        detail:`This is an ungraded worked example. <a href="#/chapter/${chapter.id}/${topic.id}">Return to its explanation and question</a>.`,
        task:t.tryit,hint:'Run the unchanged example first. Change one thing at a time, predict the result, then run again.',
        code:t.code,files:t.files,legacySingleFile:t.legacySingleFile,solution:t.code,input:t.input,tests:[{name:'Original example output',input:t.input,expected:t.expected}],
        assessment:'Checking an example compares it with the original output; it does not add to practice progress.',
        example:{code:t.code,html:'<pre>'+escape(t.expected)+'</pre>',question:t.question,choices:t.choices,answer:t.answer,why:t.why}});
    }
  }
  // Exercises and chapter projects are steps in the same course sequence.
  function practices(chapter){
    const data=content[chapter.id];
    const steps=chapter.labs.map(id=>({id,title:LESSONS.find(l=>l.id===id).title,href:'#/lesson/'+id}));
    if(data.practicePlan||data.nativePractice)steps.push({id:'project-'+chapter.id,title:data.nativePractice?.title||chapter.project.replace(/\.$/,''),href:'#/chapter/'+chapter.id+'/practice',project:true});
    return steps;
  }
  window.practiceCompletion?.register?.(COURSE.chapters.flatMap(c=>practices(c).filter(p=>p.project).map(p=>p.id)));
  function projectExample(chapter){const plan=content[chapter.id].practicePlan;return chapter.topics.find(t=>plan?.example===chapter.id+'-'+t.id)||chapter.topics.at(-1);}
  function practiceLinks(chapter){return '<h2>Practice</h2>'+(content[chapter.id].practiceIntro?'<p>'+escape(content[chapter.id].practiceIntro)+'</p>':'')+'<ol class="practice-list">'+practices(chapter).map(p=>`<li><a href="${p.href}">${escape(p.title)}</a></li>`).join('')+'</ol>';}
  function renderPractice(chapter){
    const data=content[chapter.id],plan=data.practicePlan,project=data.nativePractice,step=practices(chapter).at(-1),final=projectExample(chapter),t=data.topics[final.id],next=COURSE.chapters[chapter.number];
    const operatorPractice=chapter.id==='typed-selection'||chapter.id==='typed-joins';
    const libraryPractice=chapter.id==='building-libraries';
    const servicePractice=['service-frames','local-db-service'].includes(chapter.id);
    const framesPractice=chapter.id==='service-frames';
    const serviceStage=framesPractice?'Begin the portable codec here, retaining your fifteen prior edited modules and the same-owner journal. Finish the dispatch and local transport in <a href="#/chapter/local-db-service/practice">the next practice</a> before expecting the whole contract to pass.':'Continue the codec from <a href="#/chapter/service-frames/practice">the preceding practice</a> and complete dispatch, bounded local transport and shutdown in the same file, retaining your fifteen prior edited modules and the same-owner journal.';
    const serviceIntro='Use the distinct, reference-linked comparison from <a href="#/chapter/'+chapter.id+'/'+final.id+'">'+escape(final.title)+'</a> to predict behavior; it is not your TinyDB project. Implement these tasks in your actual learner project at <a href="#/capstone/tinydb-checkpoint-sixteen">checkpoint 16</a>. '+serviceStage+' The page does not implement them automatically.';
    const serviceReason='Run the actual checkpoint 16 learner contract. In Edit a course file in this browser, select native/projects/tinydb/service.c and choose Run edited source in Linux. Retain your fifteen prior edited modules and the actual journal-owner implementation; the reference comparison is not a checkpoint check.';

    const journalPractice=['retained-versions','journal-replay','verified-checkpoint'].includes(chapter.id);
    const versionsPractice=chapter.id==='retained-versions',replayPractice=chapter.id==='journal-replay';
    const journalModule=versionsPractice?'versions':'journal',journalCheckpoint=versionsPractice?14:15;
    const journalStage=versionsPractice?'Complete retained versions in the same learner project, retaining your thirteen prior edited modules.':replayPractice?'Begin actual TDL1 staging and replay here, retaining your fourteen prior edited modules. Finish candidate selection in <a href="#/chapter/verified-checkpoint/practice">the next practice</a> before expecting the whole contract to pass.':'Continue the journal from <a href="#/chapter/journal-replay/practice">the preceding practice</a> and finish verified candidate selection in the same file. On supported POSIX, use checkpoint 15’s separate actual journal-owner launch to edit coordinator.c and run <code>make project PROJECT=tinydb-journal-owner</code> with all fifteen modules.';
    const journalIntro='Implement these tasks in your actual learner project at <a href="#/capstone/tinydb-checkpoint-'+(versionsPractice?'fourteen':'fifteen')+'">checkpoint '+journalCheckpoint+'</a>. '+journalStage+' The page does not implement them automatically.';
    const journalReason='Run the actual checkpoint '+journalCheckpoint+' learner contract. In Edit a course file in this browser, select native/projects/tinydb/'+journalModule+'.c and choose Run edited source in Linux. Retain your '+(versionsPractice?'thirteen':'fourteen')+' prior edited modules.';
    const ownerPractice=['typed-transactions','bounded-coordinator','snapshot-workers'].includes(chapter.id);
    const transactionPractice=chapter.id==='typed-transactions';
    const ownerModule=transactionPractice?'transaction':'coordinator',ownerCheckpoint=transactionPractice?12:13;
    const ownerStage=transactionPractice?'Complete the staged transaction here, retaining your eleven prior edited modules.':chapter.id==='bounded-coordinator'?'Begin the copied-request owner here, retaining your twelve prior edited modules; finish joined analytics in <a href="#/chapter/snapshot-workers/practice">the next practice</a> before expecting the whole contract to pass.':'Continue the owner from <a href="#/chapter/bounded-coordinator/practice">the preceding practice</a> and complete joined snapshot analytics in the same file, retaining your twelve prior edited modules.';
    const ownerIntro='Use the distinct, reference-linked comparison from <a href="#/chapter/'+chapter.id+'/'+final.id+'">'+escape(final.title)+'</a> to predict behavior; it is not your TinyDB project. Implement these tasks in your actual learner project at <a href="#/capstone/tinydb-checkpoint-'+(transactionPractice?'twelve':'thirteen')+'">checkpoint '+ownerCheckpoint+'</a>. '+ownerStage+' The page does not implement them automatically.';
    const ownerReason='Run the actual checkpoint '+ownerCheckpoint+' learner contract. In Edit a course file in this browser, select native/projects/tinydb/'+ownerModule+'.c and choose Run edited source in Linux. Retain your '+(transactionPractice?'eleven':'twelve')+' prior edited modules; the reference comparison is not a checkpoint check.';
    const selectionPractice=chapter.id==='typed-selection';
    const operatorStage=selectionPractice?'Begin the cumulative checkpoint with typed selection here; complete the joins in <a href="#/chapter/typed-joins/practice">the next practice</a> before expecting the whole contract to pass.':'Continue the typed selection from <a href="#/chapter/typed-selection/practice">the preceding practice</a> and complete the joins in the same file.';
    const practiceIntro=libraryPractice?'Implement the actual reusable library in <code>native/libraries/tinydb/tinydbkit.c</code> with your completed checkpoint 1 and 2 modules. The reference comparison is not your learner project.':servicePractice?serviceIntro:journalPractice?journalIntro:ownerPractice?ownerIntro:operatorPractice?'Implement these tasks in your actual learner project at <a href="#/capstone/tinydb-checkpoint-eleven">checkpoint 11</a>. '+operatorStage+' The page does not implement them automatically.':'Extend the example from <a href="#/chapter/'+chapter.id+'/'+final.id+'">'+escape(final.title)+'</a>. The tasks below are changes for you to make; the page does not implement them automatically.';
    const implementation=project?`native/projects/${project.id}/${project.id==='record-store'?'store.c':'record.c'}`:null;
    const tasks=plan?`${plan.goal.replace(/\.$/,'')===step.title?'':'<p>'+escape(plan.goal)+'</p>'}<p>${practiceIntro}</p><h2>Your task</h2><ol data-code-task>${plan.tasks.map(task=>`<li>${escape(task)}</li>`).join('')}</ol>`:`<p>Complete the TODOs in <code>${implementation}</code>. The course supplies starter files, tests, and a separate reference in Browser Linux. The starter tests fail until you implement the missing code.</p>`;
    const checks=plan?`<h2>Check your work</h2><ul>${plan.checks.map(check=>`<li>${escape(check)}</li>`).join('')}</ul><p>${libraryPractice?'The command compiles your current learner wrapper and prior table/query sources and runs a separate public caller.':servicePractice?'The project command checks the actual cumulative learner modules with the independent checkpoint caller. The reference comparison alone is not a checkpoint check.':journalPractice?'The project command checks your actual cumulative learner modules with the independent checkpoint caller. The inline model output is not a checkpoint check.':ownerPractice?'The project command checks the actual cumulative learner modules with the independent checkpoint caller. The reference comparison alone is not a checkpoint check.':plan.command?'The audit command checks the documented portable target and fixtures. Test any additional services and guarantees you add.':'The original example’s output is a baseline, not a test of your extension. Run the cases above and compare their results with your expectations.'}</p>`:'';
    const browser=!!plan&&canRun(t);
    const command=project?`make project PROJECT=${project.id}`:plan.command||`make example EXAMPLE=${plan.example} RUN_ONLY=1`;
    const analyticsPractice=chapter.id==='columnar-pipeline'||chapter.id==='columnar-aggregates';
    const inlineHeading=analyticsPractice||operatorPractice||journalPractice?'Inline warm-up (not the checkpoint)':'Implement your changes';
    const operatorModel=selectionPractice?'This inline editor continues your saved estimator draft from <a href="#/chapter/typed-selection/3">lesson 3</a>. It estimates candidates; to predict and compare the exact full rows, run the separate <a href="#/chapter/typed-selection/1">row oracle in lesson 1</a>.':'This inline editor continues your saved constant-display model from <a href="#/chapter/typed-joins/4">lesson 4</a>. Changing constants does not run or measure the actual joins; the join excerpts in lessons 1–3 compare pair identities.';
    const journalModel=versionsPractice?'This inline editor continues your saved two-field capacity model from <a href="#/chapter/retained-versions/3">lesson 3</a>. It does not retain actual table rows or checked pins.':replayPractice?'This inline editor continues your saved full-row comparison model from <a href="#/chapter/journal-replay/3">lesson 3</a>. It does not run the actual recovery parser or encode the journal.':'This inline editor continues your saved metadata reset model from <a href="#/chapter/verified-checkpoint/2">lesson 2</a>. It does not save, independently load, or verify actual candidate files.';
    const inlineGuide=journalPractice?journalModel+' Edit it, choose <strong>Run code</strong>, and inspect <strong>Console</strong>. This is not your TinyDB project and the inline output is not a checkpoint check. Use Browser Linux below to edit <code>native/projects/tinydb/'+journalModule+'.c</code> in your cumulative learner project.':operatorPractice?operatorModel+' Edit it, choose <strong>Run code</strong>, and inspect <strong>Console</strong>. This is not your TinyDB project and the inline output is not a checkpoint check. Use Browser Linux below to edit <code>native/projects/tinydb/operators.c</code> in your cumulative learner project.':analyticsPractice?'This editor continues your saved draft of the chapter example, not your TinyDB project. Edit it, choose <strong>Run code</strong>, and inspect <strong>Console</strong>. For the actual checkpoint 10, edit <code>native/projects/tinydb/analytics.c</code> in Browser Linux and run <code>make project PROJECT=tinydb-analytics</code> once range selection and aggregates are implemented. The inline output is not a checkpoint check.':'The editor continues your saved draft of the chapter example. Changes here also appear when you return to that lesson. Edit the source, choose <strong>Run code</strong>, and inspect <strong>Console</strong>. Use <strong>Input</strong> for any test input your program reads.';
    const editor=browser?`<h2>${inlineHeading}</h2><p>${inlineGuide}</p><div id="inline-editor-host"></div>`:courseExecution.panel({...chapter,status:'ready',nativeDemo:null,command,workspace:project?`native/projects/${project.id}`:plan.workspace||chapter.workspace,execution:{mode:'linux',kind:'practice',reason:libraryPractice?'In Edit a course file in this browser, select native/libraries/tinydb/tinydbkit.c and choose Run edited source in Linux, retaining your prior table/query modules. This executes the actual learner contract, not a private single-file example.':project?`In Edit a course file in this browser, select ${implementation} and complete its TODOs. Choose Run edited source in Linux to transfer your editor text and run the tests.`:(servicePractice?serviceReason:ownerPractice?ownerReason:plan.reason||'Edit the chapter example in Browser Linux and run the command with your changes. Keep RUN_ONLY=1 to see changed output instead of checking against the original output.')}});
    const previous=practices(chapter).at(-2)||{href:'#/chapter/'+chapter.id+'/'+chapter.topics.at(-1).id,title:chapter.topics.at(-1).title};
    return `<p class="eyebrow">Chapter ${chapter.number} · Practice</p><h1 tabindex="-1">${escape(step.title)}</h1><article class="practice-content">${tasks}${editor}${checks}${browser&&plan.command?courseExecution.panel({...chapter,nativeDemo:null,command:plan.command,workspace:plan.workspace||chapter.workspace,execution:{mode:'linux',kind:'practice',reason:journalPractice?journalReason:operatorPractice?'In your learner tree in Browser Linux, retain your ten prior edited modules (restore your work archive first if starting a fresh guest). In Edit a course file in this browser, select native/projects/tinydb/operators.c and choose Run edited source in Linux to apply your draft and check the actual checkpoint 11 contract. '+(selectionPractice?'This command checks the whole contract, including joins; expect failures until the next practice is implemented.':'This command checks both selection orders and all three actual joins against independent fixtures, not the inline model.'):analyticsPractice?'Run the actual checkpoint 10 learner contract, not the inline illustration. In Edit a course file in this browser, select native/projects/tinydb/analytics.c and choose Run edited source in Linux. Retain your nine prior edited modules.':'Run the portable audit and inspect its independent fixtures in Browser Linux.'}}):''}</article><section class="lesson-completion"><label class="completion-control"><input type="checkbox" data-project-complete="${step.id}" aria-describedby="project-save-note"> Mark practice complete</label><p id="project-save-note" role="status"></p></section><nav class="page-navigation" data-course-paging aria-label="Lesson sequence"><a href="${previous.href}"><small>Previous</small><strong>${escape(previous.title)}</strong></a><a href="${next?'#/chapter/'+next.id+'/'+next.topics[0].id:'#/course'}"><small>${next?'Next lesson · Chapter '+next.number:'Course overview'}</small><strong>${escape(next?next.topics[0].title:'All parts')}</strong></a></nav>`;
  }
  function debuggingLab(chapter,t){
    const lab=t.lab;if(!lab)return '';
    const launch=courseExecution.panel({...chapter,nativeDemo:null,status:'ready',workspace:lab.workspace,command:lab.command,execution:{mode:'linux',reason:'Optional GDB investigation in Browser Linux. The small browser command workspace does not provide GDB; use the full Linux terminal for this lesson.'}});
    return `<section class="debugging-lab" aria-label="Optional debugging lab"><h2>${escape(lab.title)}</h2><p><strong>Optional · Browser Linux.</strong> You can continue the course without running GDB. Starter check failures are deliberate; they become your regression tests.</p><p><a href="${escape(lab.skip.href)}">${escape(lab.skip.label)} →</a></p>${launch}<h3>Investigate one step at a time</h3><ol class="debugging-steps">${lab.steps.map(step=>`<li><h4>${escape(step.title)}</h4><p>${escape(step.body)}</p><pre><code>${escape(step.command)}</code></pre></li>`).join('')}</ol><details><summary>Hint and separate reference</summary><p>${escape(lab.hint)}</p></details></section>`;
  }
  // NE2 is the owner-priority compiler / multi-file / retained-file tranche.
  // The exact source index remains authoritative; anchors identify learner edits.
  const ne2={
    'persistence-3':{edit:'Change page[7] from 42 to 17.',prompt:'Predict one page, byte 7 equal to 17, and the missing-page flag unchanged. Compare actual readback, not an inferred disk guarantee.',anchors:{'main.c':/page\[7\]\s*=\s*([^;]+);/}},
    'persistence-4':{edit:'Change page[0] from 9 to 17.',prompt:'Predict gap rejection and zero pages after the gap, then a valid page with marker 17.',anchors:{'main.c':/page\[0\]\s*=\s*([^;]+);/}},
    'persistence-6':{edit:'In the bad TDB1 fixture, change the version byte (after 0x31) from 1 to 2.',prompt:'Predict a bad header instead of a short row, with the original retained row 9 | Keep | 1 unchanged. Keep the separate corruption checks.',anchors:{'main.c':/0x54,0x44,0x42,0x31,([^,]+),/}},
    'recovery-4':{edit:'In SET_REC,1,42 change 42 to 17.',prompt:'Predict actual successful sync calls and readback 17. A successful readback is not evidence of physical power-loss durability.',anchors:{'main.c':/SET_REC,1,([^)]+)\)/}},
    'concurrent-storage-1':{edit:'Change the return value in standard_worker from 42 to 17.',prompt:'Predict joined result 17. Choose GCC, run starter and current; repeat with Clang. Compare the actual compiler version, stdout, and exit. A missing compiler is not silently replaced.',anchors:{'main.c':/return\s+(\d+);/},compiler:true},
    'concurrent-storage-2':{edit:'In main.c change caller = 9 to 12. Separately select queue.h and change WORK_CAP from 4 to 3 (try 1, not zero).',prompt:'Predict caller 12 but copied 7; with capacity 3 expect remaining IDs 1,2 and drained 3. Both saved drafts build together with queue.c; closed and copied ownership checks remain independent.',anchors:{'main.c':/caller\s*=\s*(\d+);\s*for/, 'queue.h':/WORK_CAP\s*=\s*([^}]+?)\s*}/},files:['main.c','queue.h']},
    'concurrent-storage-3':{edit:'Change WORK_ITEMS from 8 to 6.',prompt:'Predict ordered acknowledgements through ID 6, writer 21 (all six accepted), then writer 18 (ID 3 rejected), and ack_ok=1 for both. Compare the actual ordered replies, not a schedule guarantee.',anchors:{'main.c':/WORK_ITEMS\s*=\s*([^}]+?)\s*}/}},
    'concurrent-storage-4':{edit:'Change cycles from 20 to 25.',prompt:'Predict 25 start-drain-join cycles. Keep all per-cycle checks; this is not evidence about starvation, cancellation or timing.',anchors:{'main.c':/cycles\s*=\s*([^;]+);/}},
    'maintenance-2':{edit:'Change value=10 to 17. Separately try retain_log=true.',prompt:'Predict the checkpoint value and WAL length (0 bytes on retirement or 7 when retained). Run the starter and current; view each run’s actual bytes and enter your independent predictions before Verify checkpoint. Sync/readback does not prove physical durability.',anchors:{'main.c':/uint32_t value\s*=\s*([^;]+);/},artifacts:true}
  };
  // The caller assignment is the second assignment, not the initializer.
  ne2['concurrent-storage-2'].anchors['main.c']=/\n\s*caller\s*=\s*([^;]+);/;
  for(const r of Object.values(ne2)){Object.freeze(r.anchors);if(r.files)Object.freeze(r.files);Object.freeze(r);}
  window.nativeNE2=Object.freeze(ne2);
  const advanced=Object.create(null);
  if(window.nativeNE3NE7Adapter){
    const packages={3:window.nativeNE3Routes?.routes,4:window.FoundryNativeEditorNE4,5:window.nativeNE5Routes?.routes,6:window.nativeNE6Routes?.routes,7:window.nativeNE7Routes?.routes};
    for(const [pkg,ids] of Object.entries(window.nativeNE3NE7Adapter.routeIds))for(const id of ids){
      const d=packages[pkg]?.[id];if(!d)continue;
      const steps=(entries,variant)=>entries.map((entry,index)=>Object.freeze({variant,index,instruction:pkg==='4'?'In '+entry.from+' change to '+entry.to:entry.instruction}));
      advanced[id]=Object.freeze({file:d.file,prediction:d.prediction,explain:pkg==='4'?d.review:d.explain,
        steps:Object.freeze([...steps(d.edits,'primary'),...steps(d.separate||[],'separate')]),
        ownership:d.ownership||'Private worked comparison with shipped course sources, separate from learner workspace.',
        workspaceNote:d.workspaceNote||'',workspaceCheck:pkg==='4'?d.audit:d.workspaceCheck||'',checkpointHref:d.checkpointHref||'',learnerFile:d.learnerFile||'',package:Number(pkg)});
    }
  }
  window.nativeAdvancedRoutes=Object.freeze(advanced);
  const pilotEdits={
    'files-bytes-1':'In fseek(file, 0, SEEK_SET), change the offset from 0 to -1.',
    'typed-transactions-2':'In the proposed DB_TXN_INSERT, change the ID from 10 to 42.',
    'reliability-1':'In the enum, change WORKERS from 4 to 2.',
    "os-mapping-1":"In edit(fd, length, 1, 'X'), change X to Y. Keep the mapping flags and all rejection checks unchanged.",
    'os-mapping-2':'Change the byte assigned to view[1] from X to Y. Compare the mapped bytes and the separately read file bytes.',
    'threads-1':'In the jobs[i] initializer, change i + 1 to i + 2. Keep the four threads and joins.',
    'threads-2':'Change Job job = {21, 0} to {12, 0}. Preserve the join.',
    'threads-3':'Change increment from 1 to 2. Keep all locks and the barrier; compare both strategies.',
    'coordination-1':'Change payload = 21 to payload = 12. Keep the loops and synchronization.',
    'coordination-2':'In queue.h, change WORK_CAP from 4 to 3. Try 1 separately; do not use zero capacity.',
    'coordination-3':'Change WORKERS = 2 to 3. Keep the same acquisition and release order.'
  };
  Object.assign(pilotEdits,Object.fromEntries(Object.entries(ne2).map(([id,r])=>[id,r.edit])),Object.fromEntries(Object.entries(advanced).map(([id,r])=>[id,r.prediction])));
  const pilotFiles={'coordination-2':'queue.h',...Object.fromEntries(Object.entries(advanced).map(([id,r])=>[id,r.file]))};
  const rolloutPrompts={
    'os-mapping-1':'Predict AYCD and unchanged rejection/sync flags. Run the starter, edit the selected character and run current source. Compare the actual bytes read from the file.',
    'os-mapping-2':'Predict mapped bytes AYCD and file bytes ABCD. Run the starter, edit the selected character and run current source. Why does the mapped change not change the separately read file?',
    'threads-1':'Predict inputs 2,3,4,5, results 4,6,8,10 and sum 28 with four joins. Compare the actual output and explain why print order is fixed despite differing schedules.',
    'threads-2':'Predict input 12 and result 24. Run the starter and current source. Point to the statement that establishes completed worker access before main reads result.',
    'threads-3':'Predict separate=2, whole=4 and expected=4. Run both synchronized strategies together by changing only the increment. Explain why only the whole-operation lock reaches the expected sum; neither run is a C data race.',
    'coordination-1':'Predict wait_entered=1 and result=24. Run the starter and current source. Explain why the ready flag, not merely waiting, permits consumption.',
    'coordination-2':'Predict capacity 3, the same ordered IDs, FIFO flag 1, sum 36 and all shutdown flags 1. Run the starter, change queue.h, and run current source. Try capacity 1 separately. Explain why a full open queue waits and a closed full queue rejects.',
    'coordination-3':'Predict completed=3. Run the starter and current source. The opposite-order cycle is a model only; do not execute it.'
  };
  Object.assign(rolloutPrompts,Object.fromEntries(Object.entries(ne2).map(([id,r])=>[id,r.prompt])),Object.fromEntries(Object.entries(advanced).map(([id,r])=>[id,r.prediction])));
  function pilotEditor(id){
    const config=ne2[id],extra=advanced[id],file=pilotFiles[id]||'main.c';
    const compiler=config?.compiler?'<p><label for="native-compiler">Compiler</label><select id="native-compiler" data-native-compiler><option value="gcc">GCC</option><option value="clang">Clang</option></select> Compare separate starter/current records for each selected compiler.</p>':'';
    const picker=config?.files?'<p><label for="native-file-picker">Source file</label><select id="native-file-picker" data-native-file><option value="main.c">main.c</option><option value="queue.h">queue.h</option></select></p>':'';
    const steps=extra?`<details class="native-edit-guide" open><summary>Manual edit steps and explanation</summary><ol>${extra.steps.map(step=>`<li>${step.variant==='separate'?'Separate variant: ':''}${escape(step.instruction)}</li>`).join('')}</ol><p>${escape(extra.explain)}</p><p class="supporting">${escape(extra.ownership)} ${escape(extra.workspaceNote)}${extra.checkpointHref?` <a href="${escape(extra.checkpointHref)}">Actual learner checkpoint</a> · ${escape(extra.learnerFile)}`:''}${extra.workspaceCheck?` Separate workspace check: <code>${escape(extra.workspaceCheck)}</code>`:''}</p></details>`:'';
    const stepPicker=extra?`<label for="native-edit-step">Find an edit step</label><select id="native-edit-step" data-native-step disabled>${extra.steps.map(step=>`<option value="${step.variant}:${step.index}">${step.variant==='separate'?'Separate variant':'Primary edit'} ${step.index+1}</option>`).join('')}</select>`:'';
    return `<section class="native-pilot" data-native-pilot="${id}" aria-label="Native lesson editor">
      <p><strong data-native-file-title>${file}</strong> · Browser Linux${config?.compiler?'':' · GCC'}</p>${compiler}
      <p class="native-edit-target">${escape(pilotEdits[id])}</p>${steps}
      <div class="native-run-controls" role="group" aria-label="Run native example">
        <button type="button" data-native-run="current" class="primary" disabled>Run current source</button>
        <button type="button" data-native-run="starter" disabled>Run starter</button>
        ${/^local-db-service-[1-4]$/.test(id)?'<button type="button" data-native-cancel hidden disabled>Cancel private run</button>':''}
      </div>
      <p data-native-status role="status">Loading the course source…</p>
      ${picker}${stepPicker}<label for="native-pilot-source">Editable ${file}</label>
      <p data-native-line class="supporting"></p>
      <textarea id="native-pilot-source" spellcheck="false" autocapitalize="off" autocorrect="off" wrap="off" rows="6" disabled></textarea>
      <p data-native-call-diagnostic hidden></p>
      <p data-native-draft role="status"></p>
      <div class="native-source-controls"><button type="button" data-native-locate disabled>Find the edit</button><button type="button" data-native-download disabled>Download source</button><button type="button" data-native-source-retry hidden>Retry source loading</button></div>
      <p class="supporting">Runs use a private copy of the full shipped example, not your mutable Linux project. The browser draft is shared with Browser Linux’s source editor. Use the project workspace to develop or save multiple files.${id==='coordination-2'?' This lesson applies only the queue.h draft and rebuilds both shipped C files with that header; other files remain original.':config?.files?' Both main.c and queue.h saved drafts are included in a current run. All other files remain original.':''}</p>
      <section class="native-comparison" aria-label="Actual native run comparison"><h3>Compare actual runs</h3>
        <div class="native-result-grid"><section data-native-result="starter"><h4>Starter</h4><p>Not run yet.</p></section><section data-native-result="current"><h4>Edited / current source</h4><p>Not run yet.</p></section></div>
      </section>
      ${config?.artifacts?'<section data-native-artifact-history aria-label="Retained run files"><h3>Retained run files</h3><p>No retained run yet.</p></section>':''}
    </section>`;
  }
  function nativeExample(chapter,topic,t){
    const files=t.files||{'main.c':t.code};
    const listing=Object.entries(files).sort(([a],[b])=>a==='main.c'?-1:b==='main.c'?1:a.localeCompare(b)).map(([name,code])=>name==='main.c'?`<h3>${escape(name)}</h3><pre><code>${escape(code)}</code></pre>`:`<details><summary>${escape(name)}</summary><pre><code>${escape(code)}</code></pre></details>`).join('');
    const id=chapter.id+'-'+topic.id;
    const command=t.command||`make example EXAMPLE=${id}`;
    return `<div class="native-example" data-native-example="${id}">${pilotEdits[id]?pilotEditor(id):''}${courseExecution.panel({...chapter,status:'ready',nativeDemo:null,command:`${command} RUN_ONLY=1`,workspace:`native/examples/${id}`,execution:{mode:'linux',kind:'example',reason:pilotEdits[id]?'Optional project workspace: use Browser Linux for multi-file development, independent checks and work backups. These files are separate from the isolated lesson run.':chapter.id==='building-libraries'?'This multi-file library uses the mutable Browser Linux workspace rather than a single-file private run. Edit any lesson source in the source picker or nano; run the full separate compile/archive/shared/staged command and export your work.':'Browser Linux prepares the course files at ~/work/c-foundry automatically. Run the selected lab there to build these files and print their output.'}})}<details class="native-source"><summary>Read the original source files</summary>${listing}</details><details><summary>Check the original program</summary><p>At ~/work/c-foundry in the Linux terminal, run <code>${escape(command)}</code> with the starter files. This checks their output against the original example; use RUN_ONLY=1 when exploring changed output.</p></details></div>`;
  }
  function helpLab(chapter,topic){
    if(chapter.id!=='first-program'||topic.id!=='6')return '';
    return window.cManuals?.practice?cManuals.practice():'<p><a href="#/manual/printf.3">Read the bundled printf(3) manual →</a></p>';
  }
  function readingGuide(t){return t.guide?`<section class="reading-guide" aria-label="Documentation lookup guide">${t.guide.map((step,i)=>`<h2>${i+1}. ${escape(step.title)}</h2><p>${escape(step.body)}</p>${step.command?`<pre><code>${escape(step.command)}</code></pre>`:''}`).join('')}</section>`:'';}
  function renderExampleTable(table) {
    if (!table) return '';
    const headings = table.headings.map(value => '<th scope="col">' + escape(value) + '</th>').join('');
    const rows = table.rows.map(row => '<tr><th scope="row"><code>' + escape(row[0]) +
      '</code></th>' + row.slice(1).map(value => '<td>' + escape(value) + '</td>').join('') + '</tr>').join('');
    return '<table class="lesson-table"><caption>' + escape(table.caption) +
      '</caption><thead><tr>' + headings + '</tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function traceState(trace, index) {
    const step = trace.steps[index];
    const values = trace.stateLabels?.length
      ? '<dl class="source-trace-values' + (trace.pointerLink ? ' source-trace-pointer' : '') +
        '"' + (step.linked ? ' data-linked' : '') + '>' + trace.stateLabels.map((label, position) => {
        const value = step.values[position];
        return '<div><dt>' + escape(label) + '</dt><dd>' + (value ? escape(value) : '—') + '</dd></div>';
      }).join('') + '</dl>'
      : '';
    return `<p class="source-step-position">Step ${index + 1} of ${trace.steps.length} · line ${step.line}</p>
      <dl><dt>What</dt><dd>${escape(step.what)}</dd><dt>Why</dt><dd>${escape(step.why)}</dd></dl>
      ${values}<p class="source-step-output-label">Modeled output</p><pre>${escape(step.output)}</pre>`;
  }
  function renderSourceTrace(t) {
    const trace = t.sourceTrace;
    if (!trace) return '';
    const lines = t.code.trimEnd().split('\n').map((line, i) =>
      `<li${i + 1 === trace.steps[0].line ? ' aria-current="step"' : ''}><code>${escape(line || ' ')}</code></li>`
    ).join('');
    return `<section class="source-trace" aria-labelledby="source-trace-title" data-trace-step="0">
      <h3 id="source-trace-title">${escape(trace.title)}</h3>
      <p>${escape(trace.scope)}</p>
      <ol class="source-trace-code" role="list" aria-label="Original main.c" tabindex="0">${lines}</ol>
      <div class="source-trace-controls" role="group" aria-label="Source steps">
        <button type="button" data-trace-move="-1" aria-disabled="true">Previous step</button>
        <button type="button" data-trace-move="1" aria-disabled="false">Next step</button>
      </div>
      <div class="source-trace-state" aria-live="polite" aria-atomic="true">${traceState(trace, 0)}</div>
    </section>`;
  }
  function revealTraceLine(source) {
    const line = source.querySelector('[aria-current="step"]').getBoundingClientRect();
    const top = source.getBoundingClientRect().top + source.clientTop;
    const height = source.clientHeight;
    if (line.top < top || line.bottom > top + height) {
      source.scrollTop += line.top - top - Math.max(0, (height - line.height) / 2);
    }
  }
  window.addEventListener?.('c-foundry:route', () => {
    const source = document.querySelector('.source-trace-code');
    if (source) revealTraceLine(source);
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-trace-move]');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    const host = button.closest('.source-trace');
    const editor = document.getElementById('inline-editor-host');
    const trace = content[editor.dataset.chapter].topics[editor.dataset.topic].sourceTrace;
    const index = Number(host.dataset.traceStep) + Number(button.dataset.traceMove);
    host.dataset.traceStep = index;
    const source = host.querySelector('.source-trace-code');
    source.querySelector('[aria-current="step"]').removeAttribute('aria-current');
    source.children[trace.steps[index].line - 1].setAttribute('aria-current', 'step');
    revealTraceLine(source);
    host.querySelector('[data-trace-move="-1"]').setAttribute('aria-disabled', String(index === 0));
    host.querySelector('[data-trace-move="1"]').setAttribute('aria-disabled', String(index === trace.steps.length - 1));
    host.querySelector('.source-trace-state').innerHTML = traceState(trace, index);
  });
  // A checked transfer is evidence of this small question, not lesson completion or mastery.
  const operatorsChapter=chapter=>chapter==='typed-selection'||chapter==='typed-joins';
  const serviceChapter=chapter=>['service-frames','local-db-service'].includes(chapter);
  const ownerChapter=chapter=>['typed-transactions','bounded-coordinator','snapshot-workers'].includes(chapter);
  const journalChapter=chapter=>['retained-versions','journal-replay','verified-checkpoint'].includes(chapter);
  const columnarChapter=chapter=>chapter==='columnar-pipeline'||chapter==='columnar-aggregates';
  const transferKind=chapter=>serviceChapter(chapter)?'service':journalChapter(chapter)?'journal':ownerChapter(chapter)?'owner':operatorsChapter(chapter)?'operators':columnarChapter(chapter)?'columnar':(chapter.startsWith('advanced-')||(chapter==='os-processes'||chapter==='os-fd-io'||chapter==='os-mapping'||chapter==='os-readiness'||chapter==='os-ipc'||chapter==='os-loopback'))?'advanced':chapter.startsWith('perf-')?'perf':'simd';
  const transferKey=(chapter,topic)=>'c-foundry:'+transferKind(chapter)+'-transfer:v1:'+chapter+'/'+topic;
  const transferChapter=chapter=>serviceChapter(chapter)||journalChapter(chapter)||ownerChapter(chapter)||operatorsChapter(chapter)||columnarChapter(chapter)||chapter.startsWith('simd-')||chapter.startsWith('perf-')||chapter.startsWith('advanced-')||(chapter==='os-processes'||chapter==='os-fd-io'||chapter==='os-mapping'||chapter==='os-readiness'||chapter==='os-ipc'||chapter==='os-loopback');
  const transferMarker=()=>document.querySelector('[data-simd-transfer],[data-perf-transfer],[data-advanced-transfer],[data-columnar-transfer],[data-operators-transfer],[data-owner-transfer],[data-journal-transfer],[data-service-transfer]');
  const markerIdentity=marker=>marker?.dataset.simdTransfer??marker?.dataset.perfTransfer??marker?.dataset.advancedTransfer??marker?.dataset.columnarTransfer??marker?.dataset.operatorsTransfer??marker?.dataset.ownerTransfer??marker?.dataset.journalTransfer??marker?.dataset.serviceTransfer;
  function transferStatus(chapter,topic){
    try{return localStorage.getItem(transferKey(chapter,topic))==='true'?'Transfer checked previously in this browser.':'No transfer check recorded.';}
    catch(_){return 'Transfer storage unavailable.';}
  }
  function refreshTransfer(chapter,topic){
    const marker=transferMarker();
    if(markerIdentity(marker)===chapter+'/'+topic)marker.textContent=transferStatus(chapter,topic);
  }
  window.addEventListener?.('storage',event=>{
    const marker=transferMarker();
    if(!marker)return;
    const [chapter,topic]=markerIdentity(marker).split('/');
    if(event.key===transferKey(chapter,topic)||event.key===null)refreshTransfer(chapter,topic);
  });
  function render(chapter,topic){
    const data=content[chapter.id],part=chapter.part+1;
    const position=topic?chapter.topics.indexOf(topic):-1;
    const subsequent=COURSE.chapters[chapter.number];
    const previous=position>0?chapter.topics[position-1]:null;
    const following=position>=0?chapter.topics[position+1]:chapter.topics[0];
    const header=`<nav class="reading-breadcrumb" aria-label="Breadcrumb"><a href="#/course">Course</a><span aria-hidden="true">/</span><a href="#/chapter/${chapter.id}">Chapter ${chapter.number}</a><span>Part ${part}</span></nav><nav class="chapter-controls" aria-label="Chapter navigation"><label for="chapter-jump">In this chapter<select id="chapter-jump"><option value="/chapter/${chapter.id}" ${!topic?'selected':''}>Chapter overview</option>${chapter.topics.map((item,index)=>`<option value="/chapter/${chapter.id}/${item.id}" ${topic?.id===item.id?'selected':''}>${index+1}. ${escape(item.title)}</option>`).join('')}${practices(chapter).map(p=>`<option value="${p.href.slice(1)}">Practice: ${escape(p.title)}</option>`).join('')}</select></label><div class="reading-shortcuts">${previous?`<a href="#/chapter/${chapter.id}/${previous.id}" aria-label="Previous: ${escape(previous.title)}">← Previous</a>`:''}${following?`<a href="#/chapter/${chapter.id}/${following.id}" aria-label="${topic?'Next':'Start'}: ${escape(following.title)}">${topic?'Next':'Start chapter'} →</a>`:practices(chapter).length?`<a href="${practices(chapter)[0].href}">Next · Practice →</a>`:topic&&subsequent?`<a href="#/chapter/${subsequent.id}/1" aria-label="Next chapter: ${escape(subsequent.title)}">Next chapter →</a>`:''}</div></nav><p class="eyebrow">${topic?`Lesson ${position+1} of ${chapter.topics.length}`:`Chapter ${chapter.number} · ${chapter.topics.length} lessons`}</p><h1 tabindex="-1">${escape(topic?topic.title:chapter.title)}</h1>`;
    if(!topic)return header+`<p class="lesson-deck">${escape(data.intro)}</p><h2>What you will learn</h2><ul>${data.outcomes.map(s=>'<li>'+escape(s)+'</li>').join('')}</ul>${chapter.id==='big-o'?'<p><a class="primary-link" href="#/big-o">Compare counted search operations →</a></p>':''}<h2>Read in order</h2><ol class="topic-list">${chapter.topics.map(t=>`<li><a href="#/chapter/${chapter.id}/${t.id}">${escape(t.title)}</a></li>`).join('')}</ol>${practiceLinks(chapter)}<p class="supporting">Teaching baseline: C17. ${chapter.execution.mode==='browser'?'These examples run in the page.':chapter.topics.some(topic=>canRun(data.topics[topic.id]))?'Browser examples run here. Open Browser Linux for the project and tools.':'Run the examples and project in Browser Linux.'} <a href="#/setup">Execution and setup guide</a>.</p><nav class="page-navigation"><a href="#/chapter/${chapter.id}/1">Start the chapter →</a>${chapter.number>1?`<a href="#/chapter/${COURSE.chapters[chapter.number-2].id}">Previous chapter</a>`:''}</nav>`;
    const t=data.topics[topic.id],i=chapter.topics.indexOf(topic),next=chapter.topics[i+1],prev=chapter.topics[i-1],nextChapter=COURSE.chapters[chapter.number];
    const browser=canRun(t),pilot=!!pilotEdits[chapter.id+'-'+topic.id],help=chapter.id==='first-program'&&topic.id==='6';
    const fileList=Object.keys(t.files||{'main.c':t.code}).map(name=>`<code>${escape(name)}</code>`).join(', ');
    const startingState=pilot?'The editor below opens at the intended change. The first Run prepares Browser Linux on your device and builds the real example.':browser
      ? (t.files?`The editor opens with ${fileList}. Choose a filename above the editor to switch files. Run code builds all the C files together.`:'')
      : `The repository provides the starter in <code>native/examples/${chapter.id}-${topic.id}/</code>. Choose <strong>Open Browser Linux</strong> below. The tools and course files are prepared automatically; wait for <strong>Linux is ready</strong>. Open <strong>Edit a course file in this browser</strong> and select ${fileList} under that folder. After editing, choose <strong>Run edited source in Linux</strong> to transfer the selected editor text and run the lab. The source listing on this lesson is read-only.`;
    const input=t.input?`<p>Prepared input for the starter</p><pre class="example-input">${escape(t.input)}</pre>`:'';
    const inlineHost = `<div id="inline-editor-host" data-chapter="${chapter.id}" data-topic="${topic.id}"></div>`;
    // Try a change always follows the run and its explanation: predict and run
    // the original first, then change it. Line breaks in the authored task
    // mark separate steps, rendered as a visible numbered list.
    const tryText = rolloutPrompts[chapter.id+'-'+topic.id]||t.tryit;
    const trySteps = String(tryText).split('\n').map(step=>step.trim()).filter(Boolean);
    const tryChange = `<h3>Try a change</h3>${trySteps.length>1?`<ol class="try-steps" data-code-task>${trySteps.map(step=>`<li>${escape(step)}</li>`).join('')}</ol>`:`<p data-code-task>${escape(tryText)}</p>`}`;
    const diagram = conceptDiagrams.render(chapter,topic,'after-example');
    const afterRun = t.afterRun
      ? `<details class="lesson-after-run"><summary>How the browser builds this program</summary><p>${t.afterRun}</p>${diagram}</details>`
      : diagram;
    return header+`<article class="topic-content"><p class="lesson-deck">${escape(t.intro)}</p>${t.orientation?`<p class="lesson-orientation">${t.orientation}</p>`:''}<p>${t.explanation}</p>${t.keyPoint?`<aside class="lesson-key-point" aria-label="Portability rule"><h2>${escape(t.keyPoint.title)}</h2><p>${t.keyPoint.body}</p></aside>`:''}${conceptDiagrams.render(chapter,topic,'explanation')}${help?'':readingGuide(t)}${helpLab(chapter,topic)}${debuggingLab(chapter,t)}<section class="worked-example"><h2>${escape(help?'3. Test your prediction with C':t.exampleTitle||'Run the worked example')}</h2>${startingState?`<p>${startingState}</p>`:''}${input}<p>${pilot?'Choose <strong>Run starter</strong> for the unchanged program, then edit the selected line and choose <strong>Run current source</strong>. Compare the actual outputs without leaving this lesson.':browser?'Choose <strong>Run code</strong> and read the output in <strong>Console</strong>.'+(chapter.id==='first-program'&&topic.id==='1'?' After editing, <strong>Editor tools</strong> › <strong>Restore starter</strong> brings back the original; <strong>Undo replacement</strong> recovers your edits.':''):'Run the command below with the starter files unchanged. Read the result in the Linux terminal. For an edited example, keep RUN_ONLY=1 so changed output is shown instead of checked against the original.'}</p>${help?'<p>Keep the program unchanged for the first run. In Console, compare the <code>count=</code> line with your prediction above. The first output line is the message; <code>count=</code> reports the return value of the first printf call.</p>':''}${browser?inlineHost+(t.browser?`${t.browser.note?`<p class="supporting">${escape(t.browser.note)}</p>`:''}<details class="native-alternative"><summary>Browser Linux and source files</summary>${nativeExample(chapter,topic,t)}</details>`:''):nativeExample(chapter,topic,t)}${t.artifact?`<p><a href="${escape(t.artifact.href)}" download>${escape(t.artifact.label)} ↓</a></p>`:''}<details class="original-output"><summary>Compare with the original output</summary><pre>${escape(t.expected)}</pre></details><h3 class="original-explanation-title">How the original example works</h3><p class="example-walkthrough">${t.walkthrough}</p>${renderExampleTable(t.exampleTable)}${afterRun}${renderSourceTrace(t)}${window.cMachine?.embedded(chapter,topic)||''}${window.cMulticore?.embedded(chapter,topic)||''}${help?'':tryChange}${help&&window.cManuals?.transfer?cManuals.transfer(t.tryit):''}${t.extension?`<details class="topic-extension"><summary>Extend the example</summary><p>${escape(t.extension)}</p>${t.extensionCode?`<pre><code>${escape(t.extensionCode)}</code></pre>`:''}</details>`:''}</section><h2>Watch for this</h2><p>${t.pitfall}</p><section class="prediction"><h2>${t.afterRun?'Check the build steps (optional)':'Check your understanding'}</h2><fieldset><legend>${escape(t.question)}</legend>${t.choices.map((s,j)=>`<label><input type="radio" name="topic-check" value="${j}"> ${escape(s)}</label>`).join('')}</fieldset><button data-topic-check data-chapter="${chapter.id}" data-topic="${topic.id}">Check answer</button><p id="topic-feedback" role="status"></p>${transferChapter(chapter.id)?`<p data-${transferKind(chapter.id)}-transfer="${chapter.id}/${topic.id}" role="status">${transferStatus(chapter.id,topic.id)}</p>`:''}</section>${lessonReferences.render(chapter,topic,t)}</article><section class="lesson-completion" aria-label="Lesson completion"><label class="completion-control"><input type="checkbox" data-lesson-complete="${chapter.id}/${topic.id}" aria-describedby="completion-save-note"> Mark lesson as done</label><p id="completion-save-note" role="status">Mark this when you finish the lesson.</p></section><nav class="page-navigation">${prev?`<a href="#/chapter/${chapter.id}/${prev.id}">← Previous topic</a>`:`<a href="#/chapter/${chapter.id}">← Chapter overview</a>`}${next?`<a href="#/chapter/${chapter.id}/${next.id}">Next: ${escape(next.title)} →</a>`:practices(chapter).length?`<a href="${practices(chapter)[0].href}">Next · Practice: ${escape(practices(chapter)[0].title)} →</a>`:nextChapter?`<a href="#/chapter/${nextChapter.id}${nextChapter.status==='ready'?'/1':''}">Next chapter: ${escape(nextChapter.title)} →</a>`:'<a href="#/course">Course map →</a>'}</nav>`;
  }
  document.addEventListener('click',event=>{const b=event.target.closest('[data-topic-check]');if(!b)return;const t=content[b.dataset.chapter].topics[b.dataset.topic],selected=document.querySelector('input[name="topic-check"]:checked');if(selected&&Number(selected.value)===t.answer&&transferChapter(b.dataset.chapter)){
    try{localStorage.setItem(transferKey(b.dataset.chapter,b.dataset.topic),'true');}catch(_){}
    refreshTransfer(b.dataset.chapter,b.dataset.topic);
  }document.getElementById('topic-feedback').textContent=selected?`${Number(selected.value)===t.answer?'Correct.':'Not quite.'} ${t.why}`:'Choose an answer first.';});
  // Authored module identity is separate from curriculum display order.
  const sourcePart=chapter=>Object.hasOwn(PART_NINE,chapter.id)?9:Object.hasOwn(PART_TEN,chapter.id)?10:Object.hasOwn(PART_ELEVEN,chapter.id)?11:chapter.part+1;
  window.authoredLessons={render,renderPractice,practices,projectExample,content,canRun,sourcePart};
})();
