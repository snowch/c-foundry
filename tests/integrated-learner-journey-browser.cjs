// Fresh profile, visible paths, ordinary learner actions. No guest boot or mastery claim.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const edits=require('./fixtures/g4-collection-edits.json');
const tasks=[
 {id:'list-extract',query:'Detach one matching list node',fn:'Node *detach_first',cases:7,starter:2,answer:1,wrong:['    at->next = NULL;','    /* retain link */']},
 {id:'queue-move',query:'Move one item between bounded rings',fn:'bool move_front',cases:6,starter:3,answer:2,wrong:['    if (!source->count || destination->count >= CAPACITY) return false;','    if (!source->count) return false;\n    if (destination->count >= CAPACITY) { source->head = (source->head + 1) % CAPACITY; source->count--; return false; }']},
 {id:'probe-lookup',query:'Find a key past a tombstone',fn:'bool probe_lookup',cases:8,starter:0,answer:0,wrong:['if (table[at].state == EMPTY) break;','if (table[at].state != LIVE) break;']}
];
const retrieval=[
 ['Bounded records','portable-c/8',1,'12 retained; overflow and empty reject','UINT32_MAX'],
 ['Stream errors','portable-c/9',2,'Complete four is normal; only three truncated','one declared byte is missing'],
 ['Thread lifetimes','threads/2',0,'26 after successful join, object stays live','26'],
 ['Data races and reproducible interleavings','threads/3',1,'Split 3, whole 6 with locks','stale zero plus 3'],
 ['Mutexes and condition variables','coordination/1',2,'Wait again; ready true yields 18','wakeup is not publication'],
 ['Producer consumer queues','coordination/2',0,'6,9 then false retains 77','drains FIFO'],
 ['Acquire release through concrete examples','atomics/3',1,'19,38 when acquire sees true','synchronizes-with'],
 ['Why volatile does not provide thread synchronization','atomics/4',2,'local 7, atomic total 4000','four times 1000']
];
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const ed=p=>p.locator('#editor'),status=p=>p.locator('#lesson-status'),check=p=>p.locator('#check-button');
  const route=async(p,hash)=>expect.poll(()=>new URL(p.url()).hash).toBe(hash);
  const brand=async p=>{await p.locator('a.brand[href="#/course"]').click();await route(p,'#/course');};
  const find=async(p,query,hash)=>{
   const panel=p.locator('#course-contents');
   if(!await panel.isVisible())await p.locator('#course-menu-button').click();
   await panel.locator('#contents-search').fill(query);
   const link=panel.locator('.contents-result[href="'+hash+'"]');await expect(link).toBeVisible();await link.click();await route(p,hash);
  };
  const visibleLink=async(p,selector,hash)=>{const link=p.locator(selector);await expect(link).toBeVisible();await link.click();await route(p,hash);};
  const idle=p=>p.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});
  const run=async(p,want)=>{
   await p.locator('#run-button').click();
   const intro=p.locator('#runner-intro');if(await intro.isVisible())await intro.getByRole('button',{name:'Continue run'}).click();
   await idle(p);await expect(p.locator('#engine-status')).toHaveText('Run finished');await expect(p.locator('#output')).toHaveText(want);
  };
  const checkCases=async(p,result)=>{
   await check(p).click();const intro=p.locator('#runner-intro');if(await intro.isVisible())await intro.getByRole('button',{name:'Continue run'}).click();
   await expect(check(p)).toBeEnabled({timeout:120000});if(result)await expect(p.locator('#test-count')).toHaveText(result);
  };
  const next=async(p,hash)=>visibleLink(p,'[data-course-paging] a[href="'+hash+'"]',hash);
  const exportInline=async(p,want)=>{const tools=p.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();const download=p.waitForEvent('download');await p.locator('#download-button').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),want);};
  const noReadMark=async p=>expect(p.locator('[data-lesson-complete]')).not.toBeChecked();
  const noPracticeMarks=async p=>{await expect(p.locator('#practice-complete')).not.toBeChecked();await expect(p.locator('#practice-reading-complete')).not.toBeChecked();};
  // J1 from a genuinely fresh profile: no runner-intro bypass or preloaded completion.
  await page.goto(url);await expect(page.locator('#course-start-link')).toContainText('Start: Run your first C program');
  await visibleLink(page,'#course-start-link','#/chapter/first-program/1');
  const hello=(await ed(page).inputValue()).replace('Hello, C!','Hello, Lin!');
  assert.match(hello,/Hello, Lin!/);await page.locator('#course-prediction').fill('Hello, Lin!');await ed(page).fill(hello);await run(page,'Hello, Lin!');await noReadMark(page);
  await page.locator('[data-lesson-complete]').check();
  await next(page,'#/chapter/first-program/2');await next(page,'#/chapter/first-program/3');await next(page,'#/chapter/first-program/4');
  const diagnostic=await ed(page).inputValue();assert.ok(diagnostic.includes('printf("Hello\\n");'));
  await ed(page).fill(diagnostic.replace('printf("Hello\\n");','printf("Hello\\n")'));
  await page.locator('#run-button').click();await idle(page);await expect(page.locator('#run-diagnostics pre')).toContainText("expected ';'");
  await ed(page).fill(diagnostic);await run(page,'Hello');await noReadMark(page);
  await find(page,'swap','#/chapter/pointers/5');
  const pointerReading=await ed(page).inputValue();const pointerDraft=pointerReading+'\n/* my pointer reading */\n';await ed(page).fill(pointerDraft);
  await next(page,'#/lesson/pointers');await noPracticeMarks(page);
  const swapStarter=await ed(page).inputValue();await checkCases(page,'2/4');
  const swap=swapStarter.replace('    // TODO: exchange the values at these addresses.','    int saved = *a;\n    *a = *b;\n    *b = saved;');
  assert.notEqual(swap,swapStarter);await ed(page).fill(swap);await checkCases(page,'4/4');await noPracticeMarks(page);
  await page.locator('[data-console="input"]').click();await page.locator('#stdin').fill('8');await run(page,'8');
  await page.locator('[data-console="input"]').click();await page.locator('#stdin').fill('8 8');await run(page,'8 8');
  await page.locator('#practice-return').click();await route(page,'#/chapter/pointers/5');await expect(ed(page)).toHaveValue(pointerDraft);await noReadMark(page);
  await page.goBack();await route(page,'#/lesson/pointers');await expect(ed(page)).toHaveValue(swap);await expect(status(page)).toHaveText('Earlier output check passed · Current draft not checked');
  await page.goForward();await expect(ed(page)).toHaveValue(pointerDraft);
  console.log('PASS J1 home start, greeting prediction, diagnostic repair, search to swap, equal/alias checks and distinct reading/practice drafts/marks/Back/Forward');
  // J2 keeps the same novice journey profile; reach the collection tasks after retrieval of memory.
  await find(page,'Stack storage and heap allocation','#/chapter/allocation/1');
  const allocDraft=(await ed(page).inputValue())+'\n/* ownership review */\n';await ed(page).fill(allocDraft);await noReadMark(page);
  const other=await context.newPage();other.on('pageerror',e=>errors.push(e.message));await other.goto(url);
  let last;
  for(const t of tasks){
   const hash='#/lesson/'+t.id;await find(page,t.query,hash);await noPracticeMarks(page);
   const starter=await ed(page).inputValue(),start=starter.indexOf(t.fn),end=starter.indexOf('\n}',start)+3;
   assert.ok(start>=0&&end>start);const correct=starter.slice(0,start)+edits[t.id]+starter.slice(end);assert.notEqual(correct,starter);
   await page.locator('#prediction-options input').nth((t.answer+1)%3).check();await page.locator('#prediction-check').click();
   await expect(page.locator('#prediction-feedback')).toContainText('Not quite');await expect(page.locator('.reference-solution')).not.toHaveAttribute('open','');
   await checkCases(page,t.starter+'/'+t.cases);
   if(t.id==='list-extract'){
    await find(other,t.query,hash);await ed(other).fill(correct);
    await checkCases(other,t.cases+'/'+t.cases);
    await expect(status(other)).toHaveText('✓ Current draft output checks passed');
    // This tab has not adopted/saved a different draft. A successful check
    // elsewhere does not overwrite its visible source or local wrong answer.
    await expect(ed(page)).toHaveValue(starter);await expect(page.locator('#prediction-feedback')).toContainText('Not quite');
    await expect(status(page)).not.toHaveText('✓ Current draft output checks passed');
    // The next explicit edit reconciles durable history but its own current
    // draft is still unchecked; do not confuse merged history with proof.
    await ed(page).fill(starter+'\n/* own unchecked attempt */\n');
    await expect(status(page)).toHaveText('Earlier output check passed · Current draft not checked');await noPracticeMarks(page);
   }
   await page.locator('#prediction-options input').nth(t.answer).check();await page.locator('#prediction-check').click();await expect(page.locator('#prediction-feedback')).toContainText('Correct.');
   await ed(page).fill(correct);await checkCases(page,t.cases+'/'+t.cases);await noPracticeMarks(page);
   assert.ok(correct.includes(t.wrong[0]));const wrong=correct.replace(...t.wrong);await ed(page).fill(wrong);
   await expect(status(page)).toHaveText('Earlier output check passed · Current draft not checked');
   await checkCases(page,null);assert.notEqual(await page.locator('#test-count').textContent(),t.cases+'/'+t.cases);
   await expect(status(page)).toHaveText('Earlier output check passed · Current draft checks failed');await noPracticeMarks(page);
   await page.reload();await expect(ed(page)).toHaveValue(wrong);await expect(status(page)).toHaveText('Earlier output check passed · Current draft not checked');
   await ed(page).fill(correct);await checkCases(page,t.cases+'/'+t.cases);await noPracticeMarks(page);
   if(t.id==='queue-move')await page.locator('#practice-complete').check();
   if(t.id==='probe-lookup'){last=correct;await exportInline(page,correct);}
  }
  await other.close();console.log('PASS J2 visible memory→collection discovery, novel TODO variants, wrong feedback/current checks, shared draft without other-tab current-pass claim, explicit marks and exact export');
  // J3: actual named home project path, not a synthetic jump or a duplicate guest gate.
  const cp=async id=>{await brand(page);const path=page.locator('#curriculum-view [data-learning-path=tinydb]');if(!await path.evaluate(e=>e.open))await path.locator('summary').click();await visibleLink(page,'#curriculum-view [data-learning-path=tinydb] a[href="#/capstone/tinydb-checkpoint-'+id+'"]','#/capstone/tinydb-checkpoint-'+id);return page.locator('[aria-labelledby=tinydb-checkpoint-'+id+']');};
  let section=await cp('one');const compare=section.getByText('Compare your prediction',{exact:true});await expect(section.getByText(/Count 2; IDs 3, 8/)).toBeHidden();await compare.click();await expect(section.getByText(/Count 2; IDs 3, 8/)).toBeVisible();await expect(section.locator('pre').filter({hasText:'make project PROJECT=tinydb'}).first()).toBeVisible();
  await section.getByText('Separate reference after your attempt',{exact:true}).click();await expect(section.locator('pre').filter({hasText:'make project PROJECT=tinydb REFERENCE=1'})).toBeVisible();
  section=await cp('two');await visibleLink(page,'[aria-labelledby=tinydb-checkpoint-two] a[href="#/chapter/parsing/1"]','#/chapter/parsing/1');await noReadMark(page);await page.goBack();await route(page,'#/capstone/tinydb-checkpoint-two');
  section=await cp('nine');await visibleLink(page,'[aria-labelledby=tinydb-checkpoint-nine] a[href="#/chapter/simd-selection"]','#/chapter/simd-selection');await page.goBack();await route(page,'#/capstone/tinydb-checkpoint-nine');
  await expect(section.getByText(/Masks 0x5, 0xb, 0x1/)).toBeHidden();await section.getByText('Compare the mask and row prediction',{exact:true}).click();await expect(section.getByText(/Masks 0x5, 0xb, 0x1.*sum 525/)).toBeVisible();
  await section.getByText('Compare the fresh action and transfer',{exact:true}).click();await expect(section.getByText(/sum 625/)).toBeVisible();
  section=await cp('ten');await section.getByText('Compare the composed prediction',{exact:true}).click();await expect(section.getByText(/combined masks 5, 10, 1/)).toBeVisible();
  await section.getByText('Compare old and fresh analytics',{exact:true}).click();await expect(section.getByText(/sum 513/)).toBeVisible();
  await find(page,'Count work without claiming hardware speed','#/chapter/columnar-aggregates/3');
  await visibleLink(page,'.topic-content a[href="#/chapter/perf-method/1"]','#/chapter/perf-method/1');await noReadMark(page);
  await page.goBack();await route(page,'#/chapter/columnar-aggregates/3');
  await visibleLink(page,'.topic-content a[href="#/capstone/tinydb-checkpoint-ten"]','#/capstone/tinydb-checkpoint-ten');
  const source=async(id,command,name,offline=false)=>{
   await cp(id);const hash='#/linux/'+(id==='ten'?'columnar-aggregates':'local-db-service')+'/make%20project%20PROJECT%3D'+command;
   await visibleLink(page,'[aria-labelledby=tinydb-checkpoint-'+id+'] a[href="'+hash+'"]',hash);
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT='+command);
   const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   const p='native/projects/tinydb/'+name,original=fs.readFileSync(p,'utf8'),draft=original+'\n/* learner journey retained source */\n';
   await expect(page.locator('#linux-source-file')).toHaveValue(p);await expect(page.locator('#linux-source-code')).toHaveValue(offline?draft:original);
   if(!offline){await page.locator('#linux-source-code').fill(draft);const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),draft);}
   await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  };
  await source('ten','tinydb-analytics','analytics.c');
  section=await cp('sixteen');await visibleLink(page,'[aria-labelledby=tinydb-checkpoint-sixteen] a[href="#/chapter/service-frames"]','#/chapter/service-frames');
  await find(page,'Split a validated request frame','#/chapter/service-frames/1');
  await visibleLink(page,'.topic-content a[href="#/chapter/os-ipc/2"]','#/chapter/os-ipc/2');await noReadMark(page);
  await page.goBack();await route(page,'#/chapter/service-frames/1');await visibleLink(page,'.topic-content a[href="#/capstone/tinydb-checkpoint-sixteen"]','#/capstone/tinydb-checkpoint-sixteen');
  await section.getByText('Compare literal responses and committed state',{exact:true}).click();await expect(section.getByText(/Exactly generation1 and one complete TDL1 transaction/)).toBeVisible();
  await source('sixteen','tinydb-service','service.c');
  console.log('PASS J3 home TinyDB path CP1/2/9/10/16, actual prerequisites, literal answer comparisons and exact learner source exports; cumulative real guest gate separate');
  // J4 after project context: genuinely new retrieval prompts, wrong/right feedback, no automatic mark.
  for(const [query,id,answer,prediction,why] of retrieval){
   await find(page,query,'#/chapter/'+id);
   await expect(page.locator('label[for=course-prediction]')).toBeVisible();await expect(page.locator('#course-prediction')).toHaveCount(1);
   await page.locator('#course-prediction').fill(prediction);await noReadMark(page);
   await expect(page.locator('input[name=topic-check]')).toHaveCount(3);
   await page.locator('input[name=topic-check]').nth((answer+1)%3).check();await page.locator('[data-topic-check]').click();await expect(page.locator('#topic-feedback')).toContainText('Not quite.');
   await page.locator('input[name=topic-check]').nth(answer).check();await page.locator('[data-topic-check]').click();await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   assert.ok((await page.locator('#topic-feedback').textContent()).toLowerCase().includes(why.toLowerCase()));
   await noReadMark(page);await page.reload();await expect(page.locator('#course-prediction')).toHaveValue(prediction);await noReadMark(page);
  }
  // Native-only routes do not activate the inline runner. After reload the
  // initial saved prediction map must not alias the durable merge baseline.
  const readState=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('c-foundry-v1')));
  const before=await readState(page);
  const peer=await context.newPage();peer.on('pageerror',e=>errors.push(e.message));await peer.goto(url);
  await find(peer,'Thread lifetimes','#/chapter/threads/2');await peer.reload();
  const peerPrediction='26 after join; retained separate cross-tab prediction';
  await peer.locator('#course-prediction').fill(peerPrediction);await peer.reload();await expect(peer.locator('#course-prediction')).toHaveValue(peerPrediction);
  await expect(page.locator('#course-prediction')).toHaveValue(retrieval.at(-1)[3]);
  const lastPrediction=retrieval.at(-1)[3]+'; joined workers checked';
  await page.locator('#course-prediction').fill(lastPrediction);
  const after=await readState(page);
  assert.deepEqual(after.predictions,{...before.predictions,'#/chapter/threads/2':peerPrediction,'#/chapter/atomics/4':lastPrediction});
  for(const key of ['drafts','fileDrafts','multiFileDrafts','inputs','replacements','results','completed'])assert.deepEqual(after[key],before[key],key+' must survive native prediction merges');
  await page.reload();await expect(page.locator('#course-prediction')).toHaveValue(lastPrediction);await peer.close();
  console.log('PASS native prediction first edit after reload, independent cross-tab merges and no other draft/input/result/history loss');
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+' '+width);
  }
  console.log('PASS J4 eight targeted visible predictions, unfamiliar wrong/right checks, explanation, reload retention, no auto completion and responsive width/theme');
  // Real current-version save before disconnect, not a mocked badge.
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();await expect(page.locator('#course-prediction')).toHaveValue(lastPrediction);
  await find(page,'Find a key past a tombstone','#/lesson/probe-lookup');await expect(ed(page)).toHaveValue(last);await checkCases(page,'8/8');await noPracticeMarks(page);
  await source('sixteen','tinydb-service','service.c',true);await find(page,'Stack storage and heap allocation','#/chapter/allocation/1');await expect(ed(page)).toHaveValue(allocDraft);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS actual saved current offline rerun of graded practice, retained CP16 learner source and earlier reading draft (no guest)');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
