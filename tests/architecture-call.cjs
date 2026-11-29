const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,main=w.document.querySelector('main');
for(const id of ['machine-evidence','build-evidence','call-evidence','architecture'])w.eval(fs.readFileSync('dist/'+id+'.js','utf8'));
const m=w.cMachine,e=w.CALL_EVIDENCE;
for(const file of e.sources){const raw=fs.readFileSync(file.path);assert.equal(file.text,raw.toString());assert.equal(file.sha256,crypto.createHash('sha256').update(raw).digest('hex'));}
const instructions=['subq $8, %rsp','call plus_one@PLT','leal 1(%rdi), %eax','ret','addq $8, %rsp','addl %eax, %eax','ret'];
assert.deepEqual(JSON.parse(JSON.stringify(e.instructions)),instructions);
for(const level of ['-O0','-O2']){const c=e.levels[level];assert.match(c.linkedCaller,/call.*<plus_one>/);assert.equal(c.output,'plus_one(3) = 4; double_next(3) = 8\nplus_one(7) = 8; double_next(7) = 16\nplus_one(-2) = -1; double_next(-2) = -2\n');}
assert.match(e.levels['-O0'].caller,/pushq\s+%rbp/);assert.doesNotMatch(e.levels['-O2'].caller,/%rbp/);
main.innerHTML=m.render('call');const host=main.querySelector('[data-machine-model]'),input=host.querySelector('[data-machine-input]'),next=host.querySelector('[data-machine-move="1"]'),prev=host.querySelector('[data-machine-move="-1"]');
for(const [x,v,result] of [[3,4,8],[7,8,16],[-2,-1,-2]]){
 input.value=String(x);input.dispatchEvent(new w.Event('change',{bubbles:true}));const outer='outer continuation',inner='caller: addq $8, %rsp',nl='not live',na='not yet assigned';
 const expected=[[x,na,'0x1008',outer,nl,'double_next'],[x,na,'0x1000',outer,nl,'double_next'],[x,na,'0x0ff8',outer,inner,'plus_one'],[x,v,'0x0ff8',outer,inner,'plus_one'],[x,v,'0x1000',outer,nl,'double_next'],[x,v,'0x1008',outer,nl,'double_next'],[x,result,'0x1008',outer,nl,'double_next'],[x,result,'0x1010',nl,nl,'outer caller']];
 assert.deepEqual(JSON.parse(JSON.stringify(m.steps('call',String(x)).map(s=>s.state))),expected);
 for(let i=0;i<expected.length;i++){assert.deepEqual([...host.querySelectorAll('[data-machine-value]')].map(n=>n.textContent),expected[i].map(String));assert.equal(host.querySelector('[aria-current=step]')?.textContent,i?instructions[i-1]:undefined);assert.equal(next.getAttribute('aria-disabled'),String(i===7));assert.equal(prev.getAttribute('aria-disabled'),String(i===0));next.click();}
 for(let i=0;i<9;i++)prev.click();assert.equal(host.dataset.step,'0');
}
assert.match(m.embedded({id:'functions'},{id:'2'}),/How the machine executes this/);
for(const id of ['pointer','branch','stride','width','build'])w.localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');
const form=host.querySelector('form');form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);
const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
const answers={callrsp:'12280',retrsp:'12288',resume:'addq $8, %rsp',live:'outer only'};
for(const [name,value] of Object.entries(answers))form.elements[name].value=value;
for(const [name,wrong] of [['callrsp','12288'],['retrsp','12296'],['resume','addl %eax, %eax'],['live','both']]){form.elements[name].value=wrong;submit();assert.match(host.querySelector('.machine-feedback').textContent,/Not yet/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:call'),null);form.elements[name].value=answers[name];}
submit();assert.match(host.querySelector('.machine-feedback').textContent,/Correct/);
assert.match(m.progressText(),/6 \/ 11/);assert.equal(w.localStorage.getItem('c-foundry:machine-transfers:v1:call'),'true');
dom.window.close();console.log('PASS actual source/listing and independent 24 ABI model states, call/return boundaries and transfer');
