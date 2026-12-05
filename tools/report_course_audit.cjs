// Reconcile the chapter ledger index against the actual curriculum, not a count
// pasted into the README. Separate authored coverage from independent review.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{}};vm.runInNewContext(fs.readFileSync('dist/course.js','utf8'),context);
const course=context.window.COURSE;
const parts=course.parts.map(title=>({title,chapters:0,topics:0,routes:new Set(),items:0}));
const allRoutes=new Set(),chapters=[];
for(const chapter of course.chapters){
 const file='chapter-'+String(chapter.number).padStart(2,'0')+'.json';
 const ledger=JSON.parse(fs.readFileSync('docs/course-audit/'+file,'utf8'));
 assert.equal(ledger.chapter,chapter.number);assert.equal(ledger.part,chapter.part+1);
 const routes=Object.keys(ledger.routes),root='#/chapter/'+chapter.id;
 assert.ok(routes.includes(root),root+' missing overview');
 for(const topic of chapter.topics)assert.ok(routes.includes(root+'/'+topic.id),root+'/'+topic.id);
 for(const lab of chapter.labs)assert.ok(routes.includes('#/lesson/'+lab),lab+' missing graded route');
 assert.equal(ledger.reviewedItems,Object.values(ledger.routes).reduce((n,r)=>n+r.reviewedItems,0));
 const part=parts[chapter.part];part.chapters++;part.topics+=chapter.topics.length;part.items+=ledger.reviewedItems;
 routes.forEach(route=>{part.routes.add(route);allRoutes.add(route);});
 chapters.push({chapter,file,items:ledger.reviewedItems,routes:routes.length});
}
const machine=JSON.parse(fs.readFileSync('docs/course-audit/architecture-pilot.json','utf8'));
const manual=JSON.parse(fs.readFileSync('docs/course-audit/shared-manual-navigation.json','utf8'));
const manualCurrent=manual.items.filter(row=>row.replacement!==null);
const hubs=JSON.parse(fs.readFileSync('docs/course-audit/shared-course-hubs.json','utf8')).items.filter(row=>row.replacement!==null);
const setup=JSON.parse(fs.readFileSync('docs/course-audit/shared-setup.json','utf8')).items.filter(row=>row.replacement!==null);
const linuxSource=JSON.parse(fs.readFileSync('docs/course-audit/shared-linux-source.json','utf8')).items.filter(row=>row.replacement!==null);
const workspace=JSON.parse(fs.readFileSync('docs/course-audit/shared-workspace.json','utf8')).items.filter(row=>row.replacement!==null);
const navigation=JSON.parse(fs.readFileSync('docs/course-audit/shared-navigation.json','utf8')).items.filter(row=>row.replacement!==null);
const capstone=JSON.parse(fs.readFileSync('docs/course-audit/tinydb-capstone.json','utf8')).items.filter(row=>row.replacement!==null);
const tsan=JSON.parse(fs.readFileSync('docs/course-audit/shared-tsan.json','utf8')).items.filter(row=>row.replacement!==null);
const countRoutes=rows=>new Set(rows.map(r=>r.route)).size;
const total=parts.reduce((n,p)=>n+p.items,0),topics=parts.reduce((n,p)=>n+p.topics,0);
const lines=[
 '# Curriculum audit coverage — source inventory',
 '',
 'This report is mechanically reconciled against the current tree. An inventory item may be a sentence, code measurement, label, link, state, or native-source entry; counts are not a measure of learning mastery. Independent approval and current-head CI are tracked on each GitHub PR, not implied by this report.',
 '',
 '| Part | Chapter ledgers | Reading routes | Distinct chapter-ledger routes | Current items |',
 '|---|---:|---:|---:|---:|',
 ...parts.map((p,i)=>'| '+(i+1)+'. '+p.title+' | '+p.chapters+' | '+p.topics+' | '+p.routes.size+' | '+p.items+' |'),
 '| **Total** | **'+chapters.length+'** | **'+topics+'** | **'+allRoutes.size+'** | **'+total+'** |',
 '',
 'Every expected overview, reading and listed graded exercise route is present in its chapter ledger. Project/workshop and optional explorer routes are counted where covered by the chapter.',
 '',
 '| Chapter | Routes in ledger | Current items |',
 '|---|---:|---:|',
 ...chapters.map(r=>'| ['+r.chapter.number+'. '+r.chapter.title+']('+r.file+') | '+r.routes+' | '+r.items+' |'),
 '',
 '## Other audited surfaces',
 '',
 '- [Compiler and SIMD evidence depth](../compiler-simd-depth.md): actual x86-64/AArch64 compiler listings, live population count, staged shuffle/scatter, guarded AVX512F tails and scalable SVE/Wasm; [Exact provisional curriculum delta](curriculum-compiler-simd-depth-delta.json) and [machine route link](architecture-compiler-depth-delta.json).',
 '- [G4A independent collection transfer](../collection-transfer-design.md): three actual graded TODO exercises across lists, queues and hash tables, literal output/identity and rejection controls; original workshops retained. [Exact predecessor delta](g4a-transfer-delta.json).',
 '- [G4B independent tree/graph transfer](../tree-graph-transfer-design.md): two additional actual graded TODO exercises, full record selection and canonical dependency order under bounded inputs; original workshops retained. [Exact predecessor delta](g4b-transfer-delta.json).',
 '- [G4C integrated learner journeys and delayed retrieval](../content-completion.md): eight genuinely missing prediction readings and actual source/feedback/navigation retention; separate existing independent native and cumulative guest contracts. [Exact predecessor delta](g4c-delayed-retrieval-delta.json).',
 '- [Advanced C declarations, representation and interfaces](advanced-c-editorial-decisions.md): chapters 35–37; defined C17 examples, independent outputs, compile-only diagnostics, actual separate objects and library linkage. [Exact E1 delta](curriculum-advanced-c-delta.json).',
 '- [POSIX process lifecycle](os-processes-editorial-decisions.md): chapter 38; actual local process, pipe bytes, child status, controlled failures and explicit runtime boundary. [Exact E2.1 delta](curriculum-os-processes-delta.json).',
 '- [POSIX mapped files](os-mapping-editorial-decisions.md): chapter 40; bounded shared and private mapping, independent file bytes and synchronization scope. [Exact E2.3 delta](curriculum-os-mapping-delta.json).',
 '- [Bounded IPv4 loopback TCP](os-loopback-editorial-decisions.md): chapter 43; actual fixed loopback listener, OS-assigned port, checked connection/accept and prior bounded frame decoder, separate incomplete EOF and cleanup. [Exact E3 delta](curriculum-os-loopback-delta.json).',
 '- [POSIX readiness and local IPC](os-e24-editorial-decisions.md): chapters 41–42; actual local pipes, nonblocking flags, signals, socketpair directional shutdown, portable bounded framing, finite lifecycle and controlled errors. [Exact E2.4 delta](curriculum-os-e24-delta.json).',
 '- [POSIX descriptor I/O](os-fd-io-editorial-decisions.md): chapter 39; actual bounded pipe, short reads and explicit partial/error write adapter. [Exact E2.2 delta](curriculum-os-fd-io-delta.json).',
 '- [Retained versions and verified journal](tinydb-f4-provisional.md): checkpoints 14/15, bounded pin/history, actual same-owner typed journal and independent complete recovery/readback. [Exact provisional curriculum delta](curriculum-tinydb-journal-delta.json).',
 '- [Bounded local stream service](tinydb-capstone-editorial-decisions.md): chapters 77–78 and checkpoint 16, exact copied framing, same journal-owner commit and independently delivered reply, local-only connections. [Exact provisional curriculum delta](curriculum-tinydb-service-delta.json).',
 '- [Typed selection and joins](typed-operators-editorial-decisions.md): Part 11 checkpoint 11, actual typed app actions, nested/merge/hash joins and controlled native evidence. [Exact provisional curriculum delta](curriculum-typed-operators-delta.json).',
 '- [Staged typed transactions, bounded coordinator and snapshot workers](tinydb-capstone-editorial-decisions.md): current chapters 68–70 and checkpoints 12–13, actual copied publication/generation, owner ticket/reply contract and joined analytics. [Exact provisional curriculum delta](curriculum-tinydb-owner-delta.json).',
 '- [Composed column ranges and aggregates](column-analytics-editorial-decisions.md): Part 11, checkpoint 10, independently checked actual learner collaboration, exact unsigned aggregates and source-level work counts. [Exact curriculum delta](curriculum-column-analytics-delta.json).',
 '- [Dedicated SIMD foundations](../simd-foundations-coverage.md): current chapters 48–51, with separate literal C oracle, actual compiler invocations, modeled traces and transfer checks.',
 '- [SIMD applications](../simd-applications-coverage.md): current chapters 52–54, copied columns, independent masks/gather and guarded native dispatch with forced portable fallback.',
 '- [Performance counters, scaling and intensity](performance-d2-editorial-decisions.md): current chapters 58–60; independent actual portable C and POSIX worker checks, labeled resource models and opt-in native capability/clock probes. [Exact D2 delta](curriculum-performance-d2-delta.json).',
 '- [Residual performance evidence depth](../performance-depth.md): linked LTO, bounded rotating working-set sweep, explicit sampled-path widths, and actual learner-owned TinyDB corpus/snapshot comparisons; independently checked outputs and opt-in native observations. [Exact provisional depth delta](curriculum-performance-depth-delta.json).',
 '- [Optional native prefetch comparison](native-prefetch-evidence.md): actual independently checked hint/no-hint kernels with qualified compiler and linked instructions, documented virtual-host intervals and no physical claim. [Exact provisional delta](native-prefetch-delta.json).',
 '- [Performance methods, compiler evidence and locality](performance-d1-editorial-decisions.md): current chapters 55–57, exact independent native and browser outputs, emitted compiler listings, counted traversals and optional host-only monotonic-clock trials. [Exact curriculum delta](curriculum-performance-delta.json).',
 '- [Machine execution path](architecture-pilot.json): '+machine.items.length+' current items across '+countRoutes(machine.items)+' route scopes, including separate dynamic embedded states and restored feedback. See [machine coverage](../architecture-coverage.md).',
 '- [Manual and reference navigation](shared-manual-navigation.json): '+manualCurrent.length+' current items across '+countRoutes(manualCurrent)+' route/state scopes, including the Man (3) header link, 96 manual entries and authored surrounding guidance. Licensed imported manual bodies are preserved and checked by provenance, not rewritten. See [contextual editorial decisions](manual-editorial-decisions.md); the mechanically reconciled field count is not a count of independently reviewed sentences.',
 '',
 '- [Landing and part hubs](shared-course-hubs.json): '+hubs.length+' current fields across '+countRoutes(hubs)+' canonical/legacy route and README scopes; actual progress states, inherited links and labels. See [contextual decisions](course-hubs-editorial-decisions.md).',
 '',
 '- [Setup and Linux guide](shared-setup.json): '+setup.length+' current fields across setup, guide, README and actual runtime command sources. See [contextual decisions and live evidence](setup-editorial-decisions.md).',
 '',
 '- [Browser Linux source editor](shared-linux-source.json): '+linuxSource.length+' current fields across actual launch commands, source selection, markup, browser storage, import, reset and focus states. See [contextual decisions](linux-source-editorial-decisions.md). Terminal/archive and app-status controls remain separate.',
 '',
 '- [Command workspace](shared-workspace.json): '+workspace.length+' current fields across actual route labels, authored runtime templates, deterministic handler/storage fixtures and exported bytes. See [contextual decisions](workspace-editorial-decisions.md).',
 '',
 '- [Course navigation and breadcrumbs](shared-navigation.json): '+navigation.length+' current fields across '+countRoutes(navigation)+' route/state scopes, including the inactive fallback drawer, actual independent lesson/practice marks and bounded concept search in the owner index. See [contextual decisions](navigation-editorial-decisions.md).',
 '',
 '- [TinyDB capstone / checkpoints 1–16](tinydb-capstone.json): '+capstone.length+' current fields across the actual capstone route, Part 5/6 project entries, editable table/query/persistence/pager/index/planner/recovery/app/column/analytics/operators/transaction/coordinator/versions/journal/service starters, callers, references and source guides/runner. See [contextual decisions](tinydb-capstone-editorial-decisions.md).',
 '',
 '- [Optional ThreadSanitizer reading](shared-tsan.json): '+tsan.length+' current fields across the actual optional route, prediction and linked synchronized fixture/guide; see [contextual decisions](tsan-editorial-decisions.md).',
 '',
 'These counts are separate from the chapter totals because the same reading content or control can appear in more than one surface.',
 '',
 '## Remaining epic scope',
 '',
 '- Reconcile Browser Linux (terminal and work archive controls), and shared runtime header controls, dialogs, errors, status, offline and recovery controls. Chapter-specific coverage of a control does not certify every shared runtime state.',
 '- Extend remaining independent transfer exercises and novice walkthroughs; local concept discovery and optional prerequisite links are audited in the existing owner contents index. Physical mobile/tablet UX and educational effectiveness remain unverified.',
 '- Complete advanced C/OS and independent integrated acceptance of the 16 continuous learner-owned TinyDB checkpoints described in [#13](https://github.com/snowch/c-foundry/issues/13). Chapter-audit completion is not architecture or epic completion.',
 '',
 'Regenerate after an intentional reviewed change with `node tools/report_course_audit.cjs --write`; the ordinary check verifies this document against the pinned current data.',
 ''
];
const rendered=lines.join('\n'),path='docs/course-audit/coverage.md';
if(process.argv.includes('--write'))fs.writeFileSync(path,rendered);
else assert.equal(fs.readFileSync(path,'utf8'),rendered,'Coverage report is stale');
console.log('PASS audit coverage: '+chapters.length+' chapters, '+topics+' readings, '+allRoutes.size+' chapter routes, '+total+' chapter items');
