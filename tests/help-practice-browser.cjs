// Real C runs and real Browser Linux; touch controls must not need a keyboard.
const {chromium}=require('playwright'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});let page;
 try{
 const context=await browser.newContext({viewport:{width:768,height:1024},hasTouch:true}),errors=[],requests=[];page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto(url+'#/chapter/larger-programs/5');await page.locator('.topic-content').waitFor();
 assert.match(await page.locator('.topic-content').innerText(),/own Status values, not errno/);
 await page.locator('.topic-content a[href="#/chapter/files-bytes/1"]').tap();await page.locator('.topic-content').waitFor();
 assert.match(await page.locator('.topic-content').innerText(),/Check the documented failure indicator first/);
 for(const [choice,correct] of [['0',false],['2',false],['1',true]]){
  await page.locator(`input[name="topic-check"][value="${choice}"]`).check();await page.locator('[data-topic-check]').tap();
  assert.equal((await page.locator('#topic-feedback').textContent()).startsWith('Correct'),correct);
 }
 for(const [href,title] of [['perror.3','perror(3)'],['strerror.3','strerror(3)'],['errno.3','errno(3)'],['fclose.3','fclose(3)']]){
  await page.locator('.topic-content a[href="#/manual/'+href+'"]').tap();await page.locator('.manual-reader h1').waitFor();
  assert.ok((await page.locator('.manual-reader h1').textContent()).includes(title));await page.goBack();await page.locator('.topic-content').waitFor();
 }
 for(const width of [320,390,768]){await page.setViewportSize({width,height:1024});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
 await page.screenshot({path:'test-results/part2-file-errors.png',fullPage:true});
 console.log('PASS actual Part 2 status, failure prediction, manual links and responsive layout');
 await page.goto(url+'#/chapter/first-program/6');await page.locator('.help-practice').waitFor();
 await page.locator('#help-open-manual').tap();await page.locator('#help-manual-section').selectOption('RETURN_VALUE');assert.match(await page.locator('#help-manual-content').innerText(),/negative/);assert.equal(await page.locator('#help-manual-content').evaluate(e=>e.scrollWidth<=e.clientWidth),true);await page.locator('#help-close-manual').tap();assert.equal(await page.locator('#help-manual').isVisible(),false);
 await page.locator('#help-prediction').fill('5');await page.locator('#help-failure').selectOption('negative');await page.locator('#help-check-contract').tap();assert.match(await page.locator('#help-contract-feedback').textContent(),/null byte/);await page.locator('#help-prediction').fill('4');await page.locator('#help-check-contract').tap();assert.match(await page.locator('#help-contract-feedback').textContent(),/Correct/);assert.equal(requests.some(u=>u.includes('/linux/runtime/')),false);
 await page.locator('#code-runner-open').tap();await page.locator('[data-start]').tap();await page.waitForFunction(()=>document.querySelector('#runner-summary').textContent==='Ready',null,{timeout:120000});await page.locator('[data-close]').tap();
 const run=async()=>{await page.locator('#run-button').tap();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});};
 await run();assert.match(await page.locator('#help-run-evidence').textContent(),/matches Console: count=4/);
 await page.locator('#help-transfer').fill('3');await page.locator('#editor').fill((await page.locator('#editor').inputValue()).replace('Hi!','C%%'));await run();assert.match(await page.locator('#help-transfer-feedback').textContent(),/matches Console: count=3/);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
 // Read the actual ERRORS section and test the separate result-first choices.
 await page.locator('#help-open-manual').tap();await page.locator('#help-manual-section').selectOption('ERRORS');assert.match(await page.locator('#help-manual-content').innerText(),/EOVERFLOW[\s\S]+EBADF/);await page.locator('#help-close-manual').tap();
 // Isolate each wrong answer and the empty-answer guard with the other fields correct.
 for(const [descriptor,overflow,success,feedback] of [
  ['', 'overflow','success',/Choose all three/],['overflow','overflow','success',/invalid file descriptor/],
  ['bad','bad','success',/mathematical return count/],['bad','overflow','failure',/cannot infer where the errno value came from/],
  ['bad','overflow','success',/Correct.*origin cannot be inferred/]
 ]){
  for(const [id,value] of [['help-error-descriptor',descriptor],['help-error-overflow',overflow],['help-error-stale',success]])await page.locator('#'+id).selectOption(value);
  await page.locator('#help-check-errors').tap();assert.match(await page.locator('#help-errors-feedback').textContent(),feedback);
 }
 const errorsDraft=await page.locator('#editor').inputValue();
 await page.locator('.help-errors a[href="#/manual/write.2"]').tap();assert.match(await page.locator('.manual-reader h1').textContent(),/write\(2\)/);await page.goBack();
 assert.equal(await page.locator('#help-error-descriptor').inputValue(),'bad');assert.equal(await page.locator('#help-error-overflow').inputValue(),'overflow');assert.equal(await page.locator('#help-error-stale').inputValue(),'success');assert.equal(await page.locator('#editor').inputValue(),errorsDraft);
 await page.locator('.help-posix-demo>summary').tap();assert.equal(await page.locator('#help-errors-source').textContent(),fs.readFileSync('native/demos/manual-errors.c','utf8'));
 for(const width of [320,390,768]){await page.setViewportSize({width,height:1024});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const fits=await page.locator('.help-errors select').evaluateAll(selects=>selects.every(select=>{const style=getComputedStyle(select),ctx=document.createElement('canvas').getContext('2d');ctx.font=style.font;return [...select.options].every(option=>ctx.measureText(option.textContent).width<=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-18)}));assert.equal(fits,true,'all native select labels fit at '+width);await page.locator('.help-errors').screenshot({path:`test-results/manual-errors-${width}.png`});}
 await page.reload();await page.locator('.help-practice').waitFor();assert.equal(await page.locator('#help-prediction').inputValue(),'4');assert.equal(await page.locator('#help-transfer').inputValue(),'3');assert.equal(await page.locator('#help-error-descriptor').inputValue(),'bad');assert.equal(await page.locator('#help-error-overflow').inputValue(),'overflow');assert.equal(await page.locator('#help-error-stale').inputValue(),'success');
 await page.locator('#help-open-manual').tap();await page.locator('#help-manual-section').selectOption('RETURN_VALUE');await page.screenshot({path:'test-results/help-practice-tablet.png',fullPage:true});await page.locator('#help-close-manual').tap();

 // Follow the actual manual section reader and the included related entry.
 const map=page.locator('.help-manual-map');
 assert.equal(await map.evaluate(el=>el.open),false);
 await map.locator(':scope > summary').tap();
 const answers=map.locator('.help-manual-map-answer');
 assert.equal(await answers.evaluate(el=>el.open),false);
 await page.locator('#help-open-manual').tap();
 for(const [id,expected] of [
  ['LIBRARY',/Standard C library[\s\S]*libc/],
  ['SYNOPSIS',/stdio\.h[\s\S]*int printf/],
  ['DESCRIPTION',/format/],
  ['STANDARDS',/dprintf[\s\S]*POSIX\.1-2008/],
  ['HISTORY',/C89/],
  ['CAVEATS',/undefined/],
  ['BUGS',/overflow/],
  ['EXAMPLES',/fprintf/],
 ]){
  await page.locator('#help-manual-section').selectOption(id);
  assert.match(await page.locator('#help-manual-content').innerText(),expected);
  assert.equal(await page.locator('#help-see-also-note').isVisible(),false);
 }
 await page.locator('#help-manual-section').selectOption('SEE_ALSO');
 assert.match(await page.locator('#help-manual-content').innerText(),/puts\(3\)/);
 await page.locator('#help-see-also-note a').tap();
 assert.match(await page.locator('.manual-reader h1').textContent(),/puts\(3\)/);
 assert.match(await page.locator('.manual-reader').innerText(),/nonnegative number on success/);
 await page.goBack();
 assert.equal(await page.locator('#editor').inputValue(),errorsDraft);
 if(!await map.evaluate(el=>el.open))await map.locator(':scope > summary').tap();
 assert.equal(await answers.evaluate(el=>el.open),false);
 await answers.locator('summary').tap();
 assert.match(await answers.innerText(),/Progress: 100%%/);
 assert.match(await answers.innerText(),/Progress: 75%/);
 await page.screenshot({path:'test-results/chapter1-manual-reading-map.png',fullPage:true});
 console.log('PASS actual manual reading map, related puts entry, prediction reveal and preserved draft');

 console.log('PASS integrated manual lookup, misconception feedback, real C prediction/transfer, saved answers and explicit completion');
 await page.locator('.help-linux-extension>summary').tap();await page.locator('.help-linux-extension a').tap();await page.locator('#linux-help-open').tap();
 const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();await frame.locator('#quit-pager').waitFor({state:'visible',timeout:300000});
 assert.equal(await frame.locator('#terminal-command').isDisabled(),true);await frame.locator('#pager-query').fill('RETURN VALUE');await frame.locator('#manual-search-form button').tap();await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('Upon successful return'),null,{timeout:90000});
 await page.locator('#linux-fullscreen').tap();assert.equal(await page.locator('#linux-terminal').evaluate(e=>e.classList.contains('is-expanded')),true);await page.locator('#linux-exit-expanded').waitFor({state:'visible'});

 // The fullscreen resize can temporarily disable the pager controls. Wait for
 // the fitted manual, then require real visible content changes, not growth of
 // the capped serial transcript (which can stay the same length forever).
 const pagerReady=()=>frame.waitForFunction(()=>document.body.dataset.pagerLayout==='ready'&&!document.querySelector('#page-down').disabled);
 const screen=()=>frame.evaluate(()=>foundryLinux.getScreenText());
 const changedScreen=before=>frame.waitForFunction(previous=>foundryLinux.getScreenText()!==previous, before,{timeout:15000});
 await pagerReady();
 const downBefore=await screen();await frame.locator('#page-down').tap();await changedScreen(downBefore);
 const upBefore=await screen();await frame.locator('#page-up').tap();await changedScreen(upBefore);
 assert.equal(await frame.locator('#quit-pager').isVisible(),true);
 await pagerReady();
 // Wait for the visible screen to settle before testing the independent swipe.
 let before=await screen();
 for(let i=0;i<10;i++){await page.waitForTimeout(150);const current=await screen();if(current===before)break;before=current;}
 const box=await frame.locator('#terminal').boundingBox(),cdp=await context.newCDPSession(page),x=box.x+box.width/2,y=box.y+box.height*.75;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*24}]});await page.waitForTimeout(35);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await changedScreen(before);
 await page.setViewportSize({width:390,height:844});await frame.waitForFunction(()=>foundryLinux.getTerminalSize().cols<45);await frame.waitForFunction(()=>!document.querySelector('#manual-search-form button').disabled);await frame.locator('#page-up').tap();await page.screenshot({path:'test-results/linux-man-phone-focus.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await frame.locator('#pager-query').fill('a deliberately unfinished search');await frame.locator('#manual-search-form button').tap();await frame.locator('#quit-pager').tap();await frame.locator('#terminal-command').waitFor({state:'visible'});await frame.waitForFunction(()=>!document.querySelector('#terminal-command').disabled);
 const verifySize=async()=>{for(let attempt=0;attempt<5;attempt++){const size=await frame.evaluate(()=>foundryLinux.getTerminalSize());await frame.locator('#terminal-command').fill('stty size');await frame.locator('#send-command').tap();const matched=await frame.waitForFunction(({rows,cols})=>new RegExp('(?:^|[\\r\\n])'+rows+' '+cols+'\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),size,{timeout:1000}).then(()=>true,()=>false);if(matched)return;}assert.fail('Guest stty size must follow the frontend after layout changes');};
 await verifySize();await page.locator('#linux-exit-expanded').tap();assert.equal(await page.locator('#linux-terminal').evaluate(e=>e.classList.contains('is-expanded')),false);assert.equal(await page.locator('#linux-fullscreen').evaluate(e=>e===document.activeElement),true);
 await page.setViewportSize({width:768,height:1024});await page.locator('#linux-help-open').tap();await frame.locator('#quit-pager').waitFor({state:'visible'});await frame.locator('#quit-pager').tap();await frame.waitForFunction(()=>!document.querySelector('#terminal-command').disabled);await verifySize();
 await page.locator('#linux-fullscreen').tap();await page.locator('#linux-exit-expanded').tap();assert.equal(await page.locator('#linux-terminal').evaluate(e=>e.classList.contains('is-expanded')),false);
 // Run the actual documented POSIX checker using the learner command field.
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_manual_errors.py --compiler ${cc} && echo __MANUAL_ERRORS_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__MANUAL_ERRORS_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());assert.match(transcript,/success=4[\s\S]+failure=EBADF/);assert.match(transcript,/success=3[\s\S]+failure=EBADF/);
 }
 console.log('PASS actual guest GCC/Clang POSIX dprintf original/edited success, EBADF and result-first contract');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_file_errors.py --compiler ${cc} && echo __FILE_ERRORS_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__FILE_ERRORS_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/clean-eof: exit=0 no_more=1 eof=1 error=0/);assert.match(transcript,/open-failure: exit=1 stdout=empty primary=ENOTDIR/);assert.match(transcript,/read-only-stream: exit=1 stdout=empty primary=(?:EBADF|absent)/);assert.match(transcript,/negative-seek: exit=1 stdout=empty primary=EINVAL/);assert.match(transcript,/cleanup-errno-perturbed: exit=1 primary=EINVAL/);assert.match(transcript,/incorrect diagnostic control rejected/);
 }
 console.log('PASS real guest GCC/Clang POSIX file stream original, clean EOF, read-only failure, negative seek and preserved primary errno');

 // The authored attributes note is present in the real offline guest archive,
 // distinct from the imported manual inventory.
 await frame.locator('#terminal-command').fill('cd /root/work/c-foundry && cat docs/manual-attributes.md && echo __ATTRIBUTES_NOTE_PRESENT__');await frame.locator('#send-command').tap();
 await frame.waitForFunction(()=>/(?:^|[\r\n])__ATTRIBUTES_NOTE_PRESENT__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});
 const attributesText=await frame.evaluate(()=>foundryLinux.getTranscript());assert.match(attributesText,/MT-Safe locale/);assert.match(attributesText,/not a copy of the original/);assert.match(attributesText,/async-signal safety/);
 console.log('PASS real guest source archive contains the authored offline attributes explanation');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_thread_attributes.py --compiler ${cc} && echo __THREAD_ATTRIBUTES_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__THREAD_ATTRIBUTES_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/original: accepted=2 records=2 exit=0/);assert.match(transcript,/edited: accepted=2 records=2 exit=0/);assert.match(transcript,/too-small: accepted=0 records=0 exit=1/);assert.match(transcript,/exact-fit: accepted=2 records=2 exit=0/);assert.match(transcript,/one-short: accepted=0 records=0 exit=1/);assert.match(transcript,/narrowed-gate negative control rejected/);
 }
 console.log('PASS real guest GCC/Clang independently owned formatting buffers, complete log records and truncation rejection');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_manual_literacy.py --compiler ${cc} && echo __MANUAL_LITERACY_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__MANUAL_LITERACY_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/original: exit=0 Count: 3 \| Progress: 100%\r?\n/);
  assert.match(transcript,/literal: exit=0 Count: 3 \| Progress: 100%%\r?\n/);
  assert.match(transcript,/edited: exit=0 Count: 3 \| Progress: 75%\r?\n/);
 }
 console.log('PASS actual guest GCC/Clang printf and puts manual transfer');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_variadic_contract.py --compiler ${cc} && echo __VARIADIC_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__VARIADIC_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/original: exit=0 checks passed \| total=10 \| zero=0 \| limit=400 \| rejected=-1 \| bad value=-1/);
  assert.match(transcript,/transfer: exit=0 checks passed \| total=21/);
  assert.match(transcript,/PASS Chapter 4 variadic contract, boundaries and safe negative controls/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 4 variadic contract and transfer');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_format_contract.py --compiler ${cc} && echo __FORMAT_CONTRACT_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__FORMAT_CONTRACT_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/width5-precision3: written=5 capacity=8 \| same=0 copy=  Ada \| number=42/);
  assert.match(transcript,/width8-precision3: written=8 capacity=8 \| copy did not fit/);
  assert.match(transcript,/PASS documented format width, precision, length modifier and truncation contract/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 5 format width, precision and truncation contract');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_format_forward.py --compiler ${cc} && echo __FORMAT_FORWARD_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__FORMAT_FORWARD_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/boundary-fit: count=7 capacity=8 \| label=Grace=7/);
  assert.match(transcript,/boundary-rejected: count=8 capacity=8 \| label did not fit/);
  assert.match(transcript,/PASS matched variadic forwarding, separate buffers and exact-capacity contract/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 6 matched va_list forwarding and separate-buffer contract');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_math_link.py --compiler ${cc} && echo __MATH_LINK_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__MATH_LINK_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/missing math.h: compile failed/);
  assert.match(transcript,/with math.h: compile succeeded/);
  assert.match(transcript,/without -lm: link (?:failed|succeeded)/);
  assert.match(transcript,/with -lm x=49.0: root=7.0/);
  assert.match(transcript,/PASS header diagnostic, actual link outcome, documented library and edited results/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 9 math header and library contract');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_manual_standards.py --compiler ${cc} && echo __MANUAL_STANDARDS_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__MANUAL_STANDARDS_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/without requested feature macro: (?:compile rejected|compile\/link\/run passed)/);
  assert.match(transcript,/C17 id=42: compile\/link\/run passed; needed=5/);
  assert.match(transcript,/POSIX id=7: compile\/link\/run passed; id=7 \| needed=4/);
  assert.match(transcript,/POSIX id=105: compile\/link\/run passed; id=105 \| needed=6/);
  assert.match(transcript,/PASS documented C17 sizing and POSIX feature exposure/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 31 standards and feature exposure');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_manual_locale.py --compiler ${cc} && echo __MANUAL_LOCALE_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__MANUAL_LOCALE_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/C locale value=12.5: radix=\. \| reading=12.50 \| count=13/);
  assert.match(transcript,/C locale value=0.25: radix=\. \| reading=0.25 \| count=12/);
  assert.match(transcript,/C locale value=1000.5: radix=\. \| reading=1000.50 \| count=15/);
  assert.match(transcript,/de_DE.UTF-8: (?:requested locale unavailable|observed)/);
  assert.match(transcript,/PASS C locale formatting, bounded result count and observed optional locale availability/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 33 C locale and optional named-locale observations');
 for(const cc of ['gcc','clang']){
  await frame.locator('#terminal-command').fill(`cd /root/work/c-foundry && python3 tools/check_storage_log.py --compiler ${cc} && echo __STORAGE_LOG_${cc}__`);await frame.locator('#send-command').tap();
  await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__STORAGE_LOG_'+cc+'__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000});
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  assert.match(transcript,/capacity=64 Grace=80: rows=2 records=4; replies=OK,DUPLICATE,OK,DUPLICATE/);
  assert.match(transcript,/capacity=4 Grace=88: rows=2 records=0; replies=OK,DUPLICATE,OK,DUPLICATE/);
  assert.match(transcript,/capacity=25 Grace=80: rows=2 records=0; replies=OK,DUPLICATE,OK,DUPLICATE; logged=0000/);
  assert.match(transcript,/capacity=26 Grace=80: rows=2 records=2; replies=OK,DUPLICATE,OK,DUPLICATE; logged=1010/);
  assert.match(transcript,/capacity=32 Grace=80: rows=2 records=2; replies=OK,DUPLICATE,OK,DUPLICATE; logged=1010/);
  assert.match(transcript,/capacity=33 Grace=80: rows=2 records=4; replies=OK,DUPLICATE,OK,DUPLICATE; logged=1111/);
  assert.match(transcript,/detected uniform logging acknowledgement/);
  assert.match(transcript,/detected equal-length boundary at 25/);
  assert.match(transcript,/detected equal-length boundary at 32/);
  assert.match(transcript,/detected bad execution acknowledgement/);
  assert.match(transcript,/detected bad logging acknowledgement/);
  assert.match(transcript,/PASS copied admission, actual table results, owner-only log and independent acknowledgements/);
 }
 console.log('PASS actual guest GCC/Clang Chapter 38 owner-only log and separate execution replies');









 await page.locator('#linux-return').tap();await page.locator('.help-practice').waitFor();assert.equal(await page.locator('#help-prediction').inputValue(),'4');assert.equal(await page.locator('#help-transfer').inputValue(),'3');assert.equal(await page.locator('#help-error-descriptor').inputValue(),'bad');assert.equal(await page.locator('#help-error-overflow').inputValue(),'overflow');assert.equal(await page.locator('#help-error-stale').inputValue(),'success');assert.equal(await page.locator('#linux-terminal iframe').count(),1);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
 assert.deepEqual(errors,[]);console.log('PASS actual Linux touch search, page/swipe controls, q button, visible exits, phone/tablet TTY resize, retained guest and return to saved learning task');

 // Reuse the live guest through the File I/O lesson's actual launch and editor.
 await page.goto(url+'#/chapter/files-bytes/1');
 await page.locator('.native-example').getByRole('link',{name:/Open Browser Linux/}).tap();
 assert.match(await page.locator('#linux-command').textContent(),/^make example EXAMPLE=files-bytes-1 RUN_ONLY=1$/);
 assert.equal(await page.locator('#linux-return').getAttribute('href'),'#/chapter/files-bytes/1');
 assert.equal(await page.locator('#linux-terminal iframe').count(),1);

 const terminalCommand=frame.locator('#terminal-command');
 const editor=page.locator('#linux-source-code');
 const picker=page.locator('#linux-source-file');
 const starterPath='native/examples/files-bytes-1/main.c';
 const starter=fs.readFileSync(starterPath,'utf8');
 const originalRun=page.locator('[data-linux-copy="linux-command"]');
 const editedRun=page.locator('[data-linux-copy="linux-source-apply"]');

 async function sendLine(command){
  await terminalCommand.fill(command);
  await frame.locator('#send-command').tap();
 }

 async function runFileExample(phase, button, diagnostic){
  const begin='__FILE_EDITOR_BEGIN_'+phase+'__';
  const end='__FILE_EDITOR_EXIT_'+phase+'__';
  await sendLine('echo '+begin);
  await frame.waitForFunction(marker=>foundryLinux.getTranscript().includes('\n'+marker+'\r\nfoundry:~# '),begin);
  await button.tap();
  await frame.waitForFunction(({begin,diagnostic})=>{
   const text=foundryLinux.getTranscript().split('\n'+begin+'\r\n').at(-1);
   const start=text.indexOf('\r\n'+diagnostic+'\r\n');
   return start>=0&&text.indexOf('\r\nfoundry:~# ',start)>=0;
  },{begin,diagnostic},{timeout:90000});
  await sendLine('printf "\\n'+end+'=%s\\n" "$?"');
  await frame.waitForFunction(marker=>new RegExp('(?:^|[\\r\\n])'+marker+'=\\d+\\r?\\n').test(foundryLinux.getTranscript()),end);
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  const output=transcript.split('\n'+begin+'\r\n').at(-1).replaceAll('\r','');
  const exit=Number(output.match(new RegExp('^'+end+'=(\\d+)$','m'))[1]);
  return {output,exit};
 }

 const original=await runFileExample('ORIGINAL',originalRun,'Ada');
 assert.equal(original.exit,0);
 assert.match(original.output,/^Ada$/m);
 await page.locator('#linux-source-tools > summary').tap();
 await page.waitForFunction(path=>document.querySelector('#linux-source-file').value===path,starterPath);
 assert.equal(await editor.inputValue(),starter);

 // The restore action must only clear this source's browser draft.
 const otherPath='native/demos/counter.c';
 await picker.selectOption(otherPath);
 const unrelated=(await editor.inputValue())+'\n// unrelated draft stays here\n';
 await editor.fill(unrelated);
 await picker.selectOption(starterPath);
 const seek='fseek(file, 0, SEEK_SET)';
 assert.equal(starter.split(seek).length,2);
 await editor.fill(starter.replace(seek,'fseek(file, -1, SEEK_SET)'));
 const edited=await runFileExample('NEGATIVE_SEEK',editedRun,'Program exited with status 1');

 assert.notEqual(edited.exit,0);
 assert.match(edited.output,/^fseek: Invalid argument$/m);
 assert.match(edited.output,/^Program exited with status 1$/m);
 assert.doesNotMatch(edited.output,/^Ada$/m);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#linux-source-reset').tap();
 assert.equal(await editor.inputValue(),starter);
 const restored=await runFileExample('RESTORED',editedRun,'Ada');
 assert.equal(restored.exit,0);
 assert.match(restored.output,/^Ada$/m);
 assert.doesNotMatch(restored.output,/^fseek:/m);
 await picker.selectOption(otherPath);
 assert.equal(await editor.inputValue(),unrelated);
 await page.locator('#linux-return').tap();
 assert.equal(new URL(page.url()).hash,'#/chapter/files-bytes/1');
 await page.goto(url+'#/chapter/first-program/6');
 assert.equal(await page.locator('#editor').inputValue(),errorsDraft);
 console.log('PASS File I/O learner launch, original and real editor negative seek, guest exit, restore and unrelated drafts');

 // Follow the Part 8 guide, execute its documented commands, and return by Back.
 await page.goto(url+'#/chapter/threads/3');
 await page.locator('.topic-content a[href="#/reference/manual-attributes"]').tap();
 const exercise=page.locator('.attributes-part8-exercise');
 assert.equal(await exercise.evaluate(el=>el.open),false);
 await exercise.locator(':scope > summary').tap();
 assert.equal(await exercise.locator('.attributes-transfer-answer').evaluate(el=>el.open),false);
 const commands=(await page.locator('#attributes-demo-command').innerText()).split('\n').map(line=>line.trim()).filter(Boolean);
 assert.deepEqual(commands,[
  'cd ~/work/c-foundry',
  'work=$(mktemp -d)',
  'gcc -std=c17 -Wall -Wextra -Wpedantic -pthread native/demos/thread-attributes.c -o "$work/demo"',
  '"$work/demo"'
 ]);
 await exercise.getByRole('link',{name:'Browser Linux',exact:true}).tap();
 assert.equal(new URL(page.url()).hash,'#/linux');
 assert.equal(await page.locator('#linux-terminal iframe').count(),1);
 for(const [i,command] of commands.entries()){
  const begin='__ATTRIBUTES_DIRECT_BEGIN_'+i+'__';
  const end='__ATTRIBUTES_DIRECT_OK_'+i+'__';
  await sendLine('echo '+begin);
  await frame.waitForFunction(marker=>foundryLinux.getTranscript().includes('\n'+marker+'\r\nfoundry:~# '),begin);
  await sendLine(command+' && echo '+end);
  await frame.waitForFunction(marker=>foundryLinux.getTranscript().includes('\n'+marker+'\r\nfoundry:~# '),end,{timeout:90000});
  if(i===commands.length-1){
   const text=await frame.evaluate(()=>foundryLinux.getTranscript());
   const output=text.split('\n'+begin+'\r\n').at(-1).split('\n'+end+'\r\n')[0].replaceAll('\r','');
   const records=output.split('\n').filter(line=>line.startsWith('log id='));
   assert.deepEqual(records.sort(),['log id=1 value=42','log id=2 value=90']);
   assert.match(output,/^accepted=2 records=2$/m);
  }
 }
 await picker.selectOption(otherPath);
 assert.equal(await editor.inputValue(),unrelated);
 await page.goBack();
 assert.equal(new URL(page.url()).hash,'#/reference/manual-attributes');
 await exercise.waitFor();
 await page.goto(url+'#/chapter/first-program/6');
 assert.equal(await page.locator('#editor').inputValue(),errorsDraft);
 console.log('PASS Part 8 guide actual Browser Linux direct compile and run, complete records, Back and saved drafts');


 assert.deepEqual(errors,[]);
 }catch(error){if(page){console.error(await page.frames().find(f=>f.url().includes('/linux/index.html'))?.evaluate(()=>foundryLinux.getTranscript()).catch(()=>''));await page.screenshot({path:'test-results/help-practice-failure.png'}).catch(()=>{});}throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
