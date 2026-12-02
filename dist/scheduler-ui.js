// A separate teaching component; never describes actual CPU issue order.
(()=>{
 const m=window.SCHEDULER_MODEL,e=window.SCHEDULER_EVIDENCE;
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const p=x=>'<p>'+esc(x)+'</p>',code=x=>'<pre><code>'+esc(x)+'</code></pre>';
 const key='c-foundry:scheduler-transfer:v1';
 let checked=false;
 // Success is monotone for the current visit even if storage is unavailable.
 function mergeSavedCheck(){
  try{checked=checked||localStorage.getItem(key)==='true';}catch(_){}
 }
 mergeSavedCheck();
 function refreshSavedFeedback(){
  if(checked)document.querySelectorAll('[data-scheduler-feedback]').forEach(feedback=>{
   if(feedback.textContent==='')feedback.textContent='Transfer previously checked.';
  });
 }
 window.addEventListener('storage',event=>{
  if(event.key!==key)return;
  mergeSavedCheck();refreshSavedFeedback();
 });
 const labels={
  'in-order':'In-order · A=7, load delays 4/3',
  'out-of-order':'Oldest-ready · A=7, load delays 4/3',
  'in-order-edit':'In-order · A=20, load delays 4/3',
  'out-of-order-edit':'Oldest-ready · A=20, load delays 4/3',
  'in-order-transfer':'In-order · load delays 2/4',
  'out-of-order-transfer':'Oldest-ready · load delays 2/4',
  'in-order-serial':'In-order · extra dependency C waits for B',
  'out-of-order-serial':'Oldest-ready · extra dependency C waits for B'
 };
 const show=x=>x===null?'—':String(x);
 function sourceMarkup(){
  const source=e.sources.find(file=>file.path==='native/architecture/scheduler.c').text;
  return '<pre class="scheduler-source" aria-label="Complete actual C function with corresponding modeled issue"><code>'+source.split('\n').map(line=>{
   const match=line.match(/^\s*uint32_t ([abcd]) =/),id=match?match[1].toUpperCase():'';
   return '<span'+(id?' data-scheduler-source-line="'+id+'"':'')+'>'+esc(line)+'</span>';
  }).join('\n')+'</code></pre>';
 }

 function rows(step){
  return step.states.map(row=>'<tr data-scheduler-row="'+row.id+'"'+(step.issue===row.id?' aria-current="step"':'')+'><th scope="row">'+row.id+'</th><td data-sch-issue>'+show(row.issue)+'</td><td data-sch-ready>'+show(row.ready)+'</td><td data-sch-retire>'+show(row.retire)+'</td><td data-sch-status>'+esc(row.status)+'</td><td data-sch-value>'+show(row.value)+'</td></tr>').join('');
 }
 function explanation(run,s){
  if(s.cycle===0)return ['No operation has issued or retired.','A and C have independent operands in the ordinary model; B waits for A and D waits for B and C. In the extra-dependency experiment C must also wait for B.'];
  const what=[s.newlyReady.length?'Ready at start: '+s.newlyReady.join(', ')+'.':'No new result is ready.',s.issue?'Issued '+s.issue+'.':'No issue.',s.retire?'Retired '+s.retire+' at the end.':'No retirement.'].join(' ');
  const outstanding=s.states.filter(x=>x.issue===null);
  let why=s.issue?(run.setting.policy==='in-order'?'The next program-order operation has ready operands.':'The oldest ready unissued operation can issue even if an older unissued operation waits.'):
   outstanding.length?(run.setting.policy==='in-order'?'The next program-order operation is waiting for operands; later operations cannot bypass it.':'No unissued operation has all operands ready.'):'All operations have issued; wait for ready results and ordered retirement.';
  if(s.states.some(row=>row.id==='C'&&row.status==='ready, waiting to retire'))why+=' C has a usable result, but ordered retirement has not reached C; earlier results and the one-retirement limit still apply.';
  if(s.result!==null)why+=' All four operations now retired in program order; the final value is '+s.result+'.';
  return [what,why];
 }
 const fields=[['c','Oldest-ready: C issue cycle'],['d','Oldest-ready: D retirement cycle'],['fifo','In-order: D retirement cycle'],['sum','Final modulo sum']];
 function render(){
  mergeSavedCheck();
  const run=m.schedule('in-order'),initial=run.snapshots[0],text=explanation(run,initial);
  return '<section class="machine-model scheduler-model" data-scheduler-model data-scheduler-step="0" aria-label="Dependency hazards and ordered retirement"><h2>Independent work while an older operation waits</h2>'+
   p('The previous addition model begins with ready input values. This separate model includes two loads and two dependent additions; it adds an explicit retirement rule. In the actual C below the two initialized uint32_t elements are 7 and 9. A=7, B=A+2, C=9, D=B+C gives 18. Change FIRST to 20 and the defined modulo result is 31.')+
   p('C and its compiler require the specified observable behavior, not a particular instruction order. A compiler can reorder independent operations or use different instructions. A processor may issue internal operations out of program order but retire their architectural results in order. The following invented delays and issue/retire widths are not either recorded listing, real CPU limits, or measured timing.')+
   p('Model assumptions: A and C are loads, initially independent; A is ready four cycles after issue, C three. B and D each have latency one; B reads A, D reads B and C. Results are usable at the start of their ready cycle. Issue at most one operation per cycle. In-order issue considers only the next unissued operation; oldest-ready issue can bypass an older waiting operation. Retire at most one ready operation per cycle in program order at the end, independently of issue. No stores, alias speculation, exceptions, branch rollback or other resource limits are modeled.')+
   p('RAW (read after write) is a true producer/consumer dependence: B needs A, and D needs B and C. WAR (write after read) and WAW (write after write) can arise when instructions reuse a name; real processors may rename registers to remove name dependencies. The four distinct names here do not model WAR, WAW or renaming.')+
   '<h3>Complete C function (read-only)</h3>'+p('The corresponding source line is highlighted on model issue, not as a live C instruction trace.')+sourceMarkup()+
   '<label class="machine-input">Scheduling experiment<select data-scheduler-input>'+m.inputs.map(input=>'<option value="'+esc(input)+'">'+esc(labels[input])+'</option>').join('')+'</select></label>'+
   p('Predict when C can issue and when D can retire before stepping. Compare both policies, then change A to 20. The extra-dependency experiment deliberately adds C waiting for B: it is a model-only change, not the C source below.')+
   '<form data-scheduler-prediction class="scheduler-form"><label>C issue cycle<input name="c" inputmode="numeric" autocomplete="off"></label><label>D retirement cycle<input name="d" inputmode="numeric" autocomplete="off"></label><button type="submit">Check prediction</button><p data-scheduler-prediction-feedback aria-live="polite"></p></form>'+
   '<div class="machine-controls scheduler-controls"><button type="button" data-scheduler-move="-1" aria-disabled="true">Previous cycle</button><button type="button" data-scheduler-reset>Reset</button><button type="button" data-scheduler-move="1" aria-disabled="false">Next cycle</button></div>'+
   '<p class="machine-step" data-scheduler-cycle aria-live="polite">Cycle 0 · before issue</p><div class="machine-explanation"><dl><dt>What</dt><dd data-scheduler-what>'+esc(text[0])+'</dd><dt>Why</dt><dd data-scheduler-why>'+esc(text[1])+'</dd></dl></div>'+
   '<p data-scheduler-operations>A: load values[0]; B: A + 2; C: load values[1]; D: B + C.</p>'+
   '<figure class="scheduler-table" aria-label="Modeled issue ready and retirement state"><table><thead><tr><th scope="col">Op</th><th scope="col">Issue</th><th scope="col">Ready</th><th scope="col">Retire</th><th scope="col">State</th><th scope="col">Value</th></tr></thead><tbody>'+rows(initial)+'</tbody></table><figcaption>A dash means not yet observed. A ready result can feed a dependent operation before retirement.</figcaption></figure>'+
   '<p><strong>Architectural result after D retires:</strong> <span data-scheduler-result>not retired</span></p>'+
   p('An independent load may use a slot that would otherwise be idle while a true dependency waits. In-order retirement may delay a ready result behind an older operation. Query aggregation can expose independent work, but cache behavior, instruction selection, resource contention, memory order and actual hardware matter. Neither modeled cycle counts nor this simple C example prove a speedup.')+
   '<details class="machine-evidence"><summary>Complete actual C source, compiler listings and observed output</summary>'+p(e.version+' · '+e.target+' · '+e.abi+'; '+e.flags)+e.sources.map(f=>'<h4>'+esc(f.path)+'</h4>'+code(f.text)).join('')+
   Object.entries(e.levels).map(([level,result])=>'<h4>'+esc(level)+'</h4>'+code(result.assembly)+p('Actual results for FIRST = 7, 20, 0 and UINT32_MAX:')+code(['7','20','0','4294967295'].map(x=>result.outputs[x]).join(''))).join('')+
   p('In the recorded GCC x86-64 -O2 listing, movl (%rdi), %eax loads A, addl 4(%rdi), %eax adds C using a memory operand, then addl $2, %eax adds the constant. The compiler moved the addition of 2 after the second load/add. The -O0 listing uses separate stack slots and more instructions. Read each actual listing, not the teaching schedule, to see the selected instructions. The guest emulates x86 and its compiler/target can differ; neither listing reveals physical issue timing.')+
   p('From the course root in native Linux or Browser Linux, run the checker. In Browser Linux use cd /root/work/c-foundry. It compiles and tests the two optimization levels and performs a literal source edit in an isolated copy.')+
   code('python3 tools/check_machine_scheduler.py --compiler gcc\npython3 tools/check_machine_scheduler.py --compiler clang')+
   p('To edit your own guest driver, open nano native/architecture/scheduler-driver.c, change #define FIRST UINT32_C(7) to #define FIRST UINT32_C(20), save with Ctrl+O, Enter, then exit with Ctrl+X. Compile and run the edited file without a macro override:')+
   code('mkdir -p .build/machine-scheduler\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/scheduler.c native/architecture/scheduler-driver.c -o .build/machine-scheduler/learner\n.build/machine-scheduler/learner')+
   p('The edited output begins selected=31; zero=2 and wrap=10 remain unchanged.')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+
   '<h3>Independent transfer check</h3>'+p('Use A delay 2 and C delay 4, B/D delay 1, values 7 and 9. Compute both schedules before selecting the changed-delay experiments. Which cycles issue C and retire D, and what is the unchanged C result? This check is separate from the machine transfer counter in the architecture introduction.')+
   '<form data-scheduler-transfer class="scheduler-form">'+fields.map(([name,label])=>'<label>'+esc(label)+'<input name="'+name+'" inputmode="numeric" autocomplete="off"></label>').join('')+'<button type="submit">Check transfer</button></form><p data-scheduler-feedback aria-live="polite">'+(checked?'Transfer previously checked.':'')+'</p></section>';
 }
 function update(host,index){
  const run=m.schedule(host.querySelector('[data-scheduler-input]').value),max=run.snapshots.length-1;
  index=Math.max(0,Math.min(max,index));const s=run.snapshots[index],text=explanation(run,s);
  host.dataset.schedulerStep=String(index);
  host.querySelector('tbody').innerHTML=rows(s);
  host.querySelectorAll('[data-scheduler-source-line]').forEach(el=>{if(el.dataset.schedulerSourceLine===s.issue)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
  host.querySelector('[data-scheduler-cycle]').textContent=index===0?'Cycle 0 · before issue':'Cycle '+index+(index===max?' · final result retired':'');
  host.querySelector('[data-scheduler-what]').textContent=text[0];host.querySelector('[data-scheduler-why]').textContent=text[1];
  host.querySelector('[data-scheduler-result]').textContent=s.result===null?'not retired':String(s.result);
  host.querySelector('[data-scheduler-move="-1"]').setAttribute('aria-disabled',String(index===0));
  host.querySelector('[data-scheduler-move="1"]').setAttribute('aria-disabled',String(index===max));
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest('[data-scheduler-move],[data-scheduler-reset]');if(!button)return;
  const host=button.closest('[data-scheduler-model]');if(!host)return;
  update(host,button.hasAttribute('data-scheduler-reset')?0:Number(host.dataset.schedulerStep)+Number(button.dataset.schedulerMove));
 });
 document.addEventListener('change',event=>{
  if(!event.target.matches('[data-scheduler-input]'))return;
  const host=event.target.closest('[data-scheduler-model]');host.querySelector('[data-scheduler-prediction]').reset();
  host.querySelector('[data-scheduler-prediction-feedback]').textContent='';update(host,0);
 });
 document.addEventListener('submit',event=>{
  const form=event.target.closest('[data-scheduler-prediction],[data-scheduler-transfer]');if(!form)return;
  event.preventDefault();
  const host=form.closest('[data-scheduler-model]');
  if(form.hasAttribute('data-scheduler-prediction')){
   const run=m.schedule(host.querySelector('[data-scheduler-input]').value);
   const ok=form.elements.c.value.trim()===String(run.ops[2].issue)&&form.elements.d.value.trim()===String(run.ops[3].retire);
   host.querySelector('[data-scheduler-prediction-feedback]').textContent=ok?'Correct prediction. Step through the cycles to see why.':'Not yet. Track ready operands at the start of each cycle and program-order retirement at the end.';
   return;
  }
  const ok=['2','7','9','18'].every((want,i)=>form.elements[fields[i][0]].value.trim()===want);
  let message=ok?'Correct. Oldest-ready issues A1, C2, B3, D6; D retires at 7. In-order issues A1, B3, C4, D8; D retires at 9. Both yield 18.':'Not yet. A is ready at 3. Compare when independent C can issue, then wait for B and C before D. Retire in order, at most one per cycle.';
  if(ok){checked=true;try{localStorage.setItem(key,'true');}catch(_){message+=' The check passed in this session; progress could not be saved.';}}
  host.querySelector('[data-scheduler-feedback]').textContent=message;
  if(ok)refreshSavedFeedback();
 });
 window.cScheduler={render,explanation};
})();
