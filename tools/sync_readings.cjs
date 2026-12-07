// Export authored readings and runnable examples without overwriting student exercises.
const fs=require('fs'),vm=require('vm'),path=require('path');
const context={document:{addEventListener(){}}};context.window=context;vm.createContext(context);
for(const file of ['lessons','course','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','manual-pages','references','concepts','readings'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),context);
const tests={};fs.mkdirSync('native/examples',{recursive:true});
const text=x=>x.replace(/<a href="#(.*?)">(.*?)<\/a>/g,'[$2](https://snowch.github.io/c-foundry/#$1)').replace(/<code>(.*?)<\/code>/g,'`$1`').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
for(const chapter of context.COURSE.chapters.filter(c=>c.status==='ready')){
 const content=context.authoredLessons.content[chapter.id];
 let markdown=`# Chapter ${chapter.number}: ${chapter.title}\n\nPart ${chapter.part+1}: ${context.COURSE.parts[chapter.part]}. Teaching baseline: C17.\n\n${content.intro}\n\n## Outcomes\n\n`+content.outcomes.map(x=>'- '+x).join('\n')+'\n\n';
 for(const topic of chapter.topics){
  const t=content.topics[topic.id],id=chapter.id+'-'+topic.id;
  const files=t.files||{'main.c':t.code},native=t.runtime==='native';
  const listing=Object.entries(files).map(([name,code])=>`### ${name}\n\n\`\`\`c\n${code}\`\`\`\n\n`).join('');
  const command=t.command||`make example EXAMPLE=${id}`;
  const location=native?`native/examples/${id}/`:`native/examples/${id}.c`;
  const browser=context.authoredLessons.canRun(t)?`[Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/${chapter.id}/${topic.id}). `:'Edit the example in Browser Linux.  ';
  const extension=t.extension?`**Extend the example:** ${t.extension}\n\n`+(t.extensionCode?`\`\`\`c\n${t.extensionCode}\`\`\`\n\n`:''):'';
  const lab=t.lab?`## ${t.lab.title} (optional)\n\nRun in the Browser Linux terminal with GDB; the browser CLI does not provide GDB. Starter checks initially fail on purpose. Guide and editable source: \`${t.lab.workspace}\`.\n\n\`\`\`sh\n${t.lab.command}\n\`\`\`\n\n`+t.lab.steps.map(step=>`### ${step.title}\n\n${step.body}\n\n\`\`\`text\n${step.command}\n\`\`\`\n\n`).join('')+`<details><summary>Hint and separate reference</summary>\n\n${t.lab.hint}\n\n</details>\n\n`:'';
  const resources=context.lessonReferences.getView(chapter,topic,t);
  const diagram=context.conceptDiagrams.get(chapter.id,topic.id);
  const concept=diagram?`### ${diagram.title}\n\n${diagram.caption}\n\n${diagram.description}\n\n${diagram.note?diagram.note+'\n\n':''}`:'';
  const prediction=t.prediction?`**Predict before running:** ${t.prediction}\n\n`:'';
  const afterRun=t.afterRun?`### How the browser builds this program\n\n${text(t.afterRun)}\n\n`:'';
  const tableRow=values=>'| '+values.map(value=>value.replaceAll('|','\\|')).join(' | ')+' |\n';
  const table=t.exampleTable;
  const exampleTable=table?'**'+table.caption+'**\n\n'+tableRow(table.headings)+tableRow(table.headings.map(()=>'---'))+table.rows.map(tableRow).join('')+'\n':'';
  const trace=t.sourceTrace?`### ${t.sourceTrace.title}\n\n${t.sourceTrace.steps.map(step=>
    `- Line ${step.line}. ${step.what} ${step.why}${t.sourceTrace.stateLabels?.length?' ('+t.sourceTrace.stateLabels.map((label,index)=>label+' = '+(step.values[index]||'—')).join(', ')+')':''}`
  ).join('\n')}\n\n`:'';
  const guide=t.guide?t.guide.map(step=>`### ${step.title}\n\n${step.body}\n\n${step.command?'```text\n'+step.command+'\n```\n\n':''}`).join(''):'';
  const references='### References and help\n\nOffline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.\n\n'+resources.links.map(link=>link.manual?`- [${link.title}](${path.relative(chapter.workspace,'native/manuals/'+link.manual+'.txt').split(path.sep).join('/')}) (included) — ${link.note}`:`- ${link.title} (included in the explanation above) — ${link.note}`).join('\n')+(resources.external.length?'\n\n**Optional further reading (internet required):**\n\n'+resources.external.map(link=>`- [${link.title}](${link.url})`).join('\n'):'')+'\n\n'+(resources.exercise?`**Use the documentation (optional):** ${resources.exercise.question}\n\n<details><summary>Compare your answer</summary>\n\n${resources.exercise.answer}\n\n</details>\n\n`:'');
  const reading=`## ${chapter.number}.${topic.id} ${topic.title}\n\n${t.intro}\n\n${t.browser?'Also editable and runnable inline in the browser course.'+(t.browser.note?' '+t.browser.note:'')+'\n\n':''}${t.orientation?text(t.orientation)+'\n\n':''}${text(t.explanation)}\n\n${t.keyPoint?'**'+t.keyPoint.title+'**\n\n'+text(t.keyPoint.body)+'\n\n':''}${diagram?.placement==='after-example'?'':concept}${guide}${lab}${listing}${prediction}`+(t.input?`Input: \`${t.input.trim()}\`\n\n`:'')+`Output:\n\n\`\`\`text\n${t.expected}\n\`\`\`\n\n${text(t.walkthrough)}\n\n${exampleTable}${afterRun}${diagram?.placement==='after-example'?concept:''}${trace}**Watch for:** ${text(t.pitfall)}\n\n**Check:** ${t.question}\n\n`+t.choices.map((s,i)=>`${i+1}. ${s}`).join('\n')+`\n\n<details><summary>Answer</summary>\n\n${t.choices[t.answer]}. ${t.why}\n\n</details>\n\n**Try:** ${browser}${t.tryit}\n\n${extension}${references}Native source: \`${location}\`. The command below builds that source and prints its output in the terminal. Run from the repository root:\n\n\`\`\`sh\n${command} RUN_ONLY=1\n\`\`\`\n\nRemove RUN_ONLY=1 to compare the starter with its original output.\n\n`;
  tests[id]=[{name:topic.title,input:t.input,expected:t.expected}];if(t.flags)tests[id][0].flags=t.flags;if(t.isolatedFiles)tests[id][0].isolated_files=true;
  if(native){const dir='native/examples/'+id;fs.mkdirSync(dir,{recursive:true});for(const [name,code] of Object.entries(files))fs.writeFileSync(path.join(dir,name),code);tests[id][0].sources=Object.keys(files).filter(f=>f.endsWith('.c')).map(f=>id+'/'+f);const exampleReadme=`# ${topic.title}\n\nComplete Linux example, ready to edit and run in the browser terminal.\n\n${reading}`;
   // New E2.4/E3 mirrors use a single terminal newline. Preserve historical
   // export formatting for the existing examples.
   fs.writeFileSync(dir+'/README.md',['building-libraries','os-readiness','os-ipc','os-loopback','typed-transactions','bounded-coordinator','snapshot-workers','service-frames','local-db-service'].includes(chapter.id)?exampleReadme.trimEnd()+'\n':exampleReadme);}
  else fs.writeFileSync('native/examples/'+id+'.c',t.code);
  markdown+=reading;
 }
 if(content.practice){
  const practices=context.authoredLessons.practices(chapter).filter(practice=>!practice.project);
  markdown+='## Chapter practice\n\n'+(content.practiceIntro?content.practiceIntro+'\n\n':'');
  for(const exercise of content.practiceIntro?practices:[{id:content.practice}]) {
   if(content.practiceIntro)markdown+=`### ${exercise.title}\n\n`;
   markdown+=`Edit \`native/exercises/${exercise.id}.c\`, then run:\n\n\`\`\`sh\nmake exercise EXERCISE=${exercise.id}\n\`\`\`\n\n`;
  }
 }
 else if(content.nativePractice){markdown+=`## Chapter practice\n\nComplete the TODOs in \`native/projects/${content.nativePractice.id}\`. Initial failure is expected; see the project README.\n\n\`\`\`sh\nmake project PROJECT=${content.nativePractice.id}\n\`\`\`\n\n`;}
 if(content.practicePlan){const p=content.practicePlan;markdown+=`## Build it yourself\n\n${p.goal}\n\n`+p.tasks.map((x,i)=>`${i+1}. ${x}`).join('\n')+'\n\n### Check your work\n\n'+p.checks.map(x=>'- '+x).join('\n')+`\n\n${p.command?(['service-frames','local-db-service','retained-versions','journal-replay','verified-checkpoint'].includes(chapter.id)?'Learner checkpoint command (runs the actual cumulative project contract)':'Audit command (checks the documented portable target, not every extension)'):'Baseline command (checks original output, not every extension)'}:\n\n\`\`\`sh\n${p.command||`make example EXAMPLE=${p.example}`}\n\`\`\`\n\n`;}
 markdown+=`Chapter workspace command: \`${chapter.command}\`.\n\nGenerated from dist/part${context.authoredLessons.sourcePart(chapter)}.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/${chapter.id}\n`;
 fs.writeFileSync(path.join(chapter.workspace,'README.md'),markdown);
}
fs.writeFileSync('native/course.json',JSON.stringify(context.COURSE,null,2)+'\n');
fs.writeFileSync('native/examples/tests.json',JSON.stringify(tests,null,2)+'\n');
console.log(`Exported ${Object.keys(tests).length} complete examples and ${context.COURSE.chapters.length} chapter readings.`);

fs.mkdirSync('dist/assets',{recursive:true});const sample=Buffer.alloc(88);Buffer.from([0x54,0x44,0x42,0x31,1,40,2,0]).copy(sample);for(const [i,id,name,score] of [[0,1,'Ada',90],[1,2,'Grace',80]]){const at=8+i*40;sample.writeUInt32LE(id,at);sample.write(name,at+4,'ascii');sample.writeUInt32LE(score,at+36);}fs.writeFileSync('dist/assets/tinydb-sample.tdb',sample);
