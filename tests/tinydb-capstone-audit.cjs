const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{execFileSync}=require('node:child_process');
const base='626c175ae2beced8ab1e34f3703db9bb4b14425f',file='docs/course-audit/tinydb-capstone.json',project='native/projects/tinydb/';
const files=['README.md','table.h','table.c','tests.c','.reference/table.c','QUERY.md','query.h','query.c','query-tests.c','.reference/query.c','PERSISTENCE.md','persistence.h','persistence.c','persistence-tests.c','.reference/persistence.c','PAGER.md','pager.h','pager.c','pager-tests.c','.reference/pager.c','INDEX.md','index.h','index.c','index-tests.c','.reference/index.c','PLANNER.md','planner.h','planner.c','planner-tests.c','.reference/planner.c','planner-index-observer.h','planner-index-observer.c','RECOVERY.md','recovery.h','recovery.c','recovery-tests.c','.reference/recovery.c','APP.md','app.h','app.c','app-tests.c','.reference/app.c','COLUMN.md','column.h','column.c','column-tests.c','.reference/column.c','.reference/column-portable.c','ANALYTICS.md','analytics.h','analytics.c','analytics-tests.c','analytics-column-observer.h','analytics-column-observer.c','analytics-packed-observer.h','.reference/analytics.c','OPERATORS.md','operators.h','operators.c','operators-tests.c','operators-app-observer.h','operators-app-observer.c','operators-analytics-adapter.c','operators-bench.c','.reference/operators.c','TRANSACTION.md','transaction.h','transaction.c','transaction-tests.c','.reference/transaction.c','COORDINATOR.md','coordinator.h','coordinator.c','coordinator-tests.c','.reference/coordinator.c','coordinator-test-adapter.c','coordinator-test-hooks.h','VERSIONS.md','JOURNAL.md','versions.h','versions.c','versions-tests.c','.reference/versions.c','journal.h','journal.c','journal-tests.c','journal-persistence-observer.c','journal-test-hooks.h','journal-coordinator.h','journal-owner-tests.c','.reference/journal.c','SERVICE.md','service.h','service.c','service-tests.c','.reference/service.c','service-test-adapter.c','service-test-hooks.h'];
function inventory({baseline=false,mutation=null}={}){
 function read(path){
  if(baseline&&(path.startsWith(project)||path==='tools/check_tinydb_project.py'))return '';
  let s=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');
  if(mutation&&mutation[0]===path){assert.ok(s.includes(mutation[1]));s=s.replace(mutation[1],mutation[2]);}return s;
 }
 const dom=new JSDOM(read('dist/index.html'),{url:'https://example.test/#/capstone',runScripts:'outside-only'}),w=dom.window,d=w.document,rows={};
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.confirm=()=>true;w.Worker=class{postMessage(){}terminate(){}};
 function add(source,field,value,kind='text'){value=String(value).trim();if(!value)return;const key=JSON.stringify([source,field]);assert.ok(!rows[key],key);rows[key]={source,field,kind,value};}
 function walk(node,path){
  if(node.nodeType===w.Node.TEXT_NODE){add('dist/index.html',path,node.textContent);return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const a of ['aria-label','aria-labelledby','aria-hidden','href','role','id','title'])if(node.hasAttribute(a))add('dist/index.html',path+'@'+a,node.getAttribute(a),'attribute');
  if(node.tagName==='PRE'){for(const [i,line] of node.textContent.split('\n').entries())add('dist/index.html',path+'/command/'+i,line,'command');return;}
  [...node.childNodes].forEach((n,i)=>walk(n,path+'/'+n.nodeName.toLowerCase()+'['+i+']'));
 }
 for(const name of ['material-symbols','lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app','lab-hub','course-presentation'].filter(name=>!(baseline&&(name==='part10'||name==='part11'))))w.eval(read('dist/'+name+'.js'));
 assert.equal(d.querySelector('#capstone-view').hidden,false);
 walk(d.querySelector('#capstone-view'),'#/capstone');
 add('dist/index.html','document title',d.title);
 for(const link of d.querySelectorAll('#capstone-view a[href^="#/chapter/"]')){
  const [, , id,topic]=link.hash.split('/'),chapter=w.COURSE.chapters.find(c=>c.id===id);
  assert.ok(chapter&&(!topic||chapter.topics.some(t=>t.id===topic)),link.hash);
 }
 w.history.replaceState(null,'','#/part/5');w.dispatchEvent(new w.Event('hashchange'));
 const entry=d.querySelector('#foundry-lab-page a[href="#/capstone"]');
 if(entry){add('dist/course-presentation.js','part 5 project link',entry.parentElement.textContent);add('dist/course-presentation.js','part 5 project destination',entry.getAttribute('href'),'attribute');}
 w.history.replaceState(null,'','#/part/6');w.dispatchEvent(new w.Event('hashchange'));
 const nextEntry=d.querySelector('#foundry-lab-page a[href="#/capstone"]');
 if(nextEntry){add('dist/course-presentation.js','part 6 project link',nextEntry.parentElement.textContent);add('dist/course-presentation.js','part 6 project destination',nextEntry.getAttribute('href'),'attribute');}
 dom.window.close();
 for(const name of files){const path=project+name,content=read(path);
  for(const [i,line] of content.split('\n').entries())add(path,'line '+(i+1),line,name.endsWith('.md')?'guide':'C source');
 }
 if(!baseline)for(const path of ['tools/check_tinydb_app.py','tools/check_tinydb_column.py','tools/check_tinydb_analytics.py','tools/check_tinydb_operators.py','tools/check_tinydb_f3.py','tools/check_tinydb_f4.py','tools/check_tinydb_f5.py','tools/bench_tinydb_operators.py'])for(const [i,line] of read(path).split('\n').entries())add(path,'line '+(i+1),line,'runner');
 const runner=read('tools/project.py');
 for(const [i,line] of runner.split('\n').entries())if(line.includes('choices=')||line.includes('module =')||line.includes('modules =')||line.includes("'tinydb-query': [")||line.includes("'tinydb-persistence': [")||line.includes("'tinydb-pager': [")||line.includes("'tinydb-pager': 'pager-tests.c'")||line.includes("'tinydb-index': [")||line.includes("'tinydb-index': 'index-tests.c'")||line.includes("'tinydb-recovery': [")||line.includes("'tinydb-planner': [")||line.includes("'tinydb-recovery': 'recovery-tests.c'")||line.includes("'tinydb-planner': 'planner-tests.c'")||line.includes("test_names =")||line.includes('source =')||line.includes('source_folder =')||line.includes('sources =')||line.includes('test_source =')||line.includes('folder =')||line.includes('flags =')||line.includes('DB_COLUMN_REQUIRE_REFERENCE_PATH')||line.includes("args.project == 'tinydb-column' and args.reference")||line.includes('TemporaryDirectory')||line.includes('subprocess.run')||line.includes('execute_project')||line.includes('compiler =')||line.includes('inputs =')||line.includes('project=args.project')||line.includes('inputs=[str(')||line.includes('source_paths=')||line.includes('root=root'))add('tools/project.py','runner line '+(i+1),line,'runner');
 if(!baseline)for(const path of ['tools/project_profile.py','tools/project_object_reuse.py','tools/check_project_object_reuse.py'])for(const [i,line] of read(path).split('\n').entries())add(path,'line '+(i+1),line,'runner');
 for(const line of read('Makefile').split('\n').filter(line=>line.includes('PROJECT=tinydb')||line.includes('check_tinydb_project.py')||line.includes('check_tinydb_query.py')||line.includes('check_tinydb_persistence.py')||line.includes('check_tinydb_pager.py')||line.includes('check_tinydb_index.py')||line.includes('check_tinydb_planner.py')||line.includes('check_tinydb_recovery.py')||line.includes('check_tinydb_app.py')||line.includes('check_tinydb_column.py')||line.includes('check_tinydb_analytics.py')||line.includes('check_tinydb_operators.py')||line.includes('check_tinydb_f3.py')||line.includes('check_tinydb_f4.py')||line.includes('check_tinydb_f5.py')||line.includes('tools/project.py')))add('Makefile',line.includes('check_tinydb_f5')?'service regression':line.includes('check_tinydb_f4')?'journal regression':line.includes('PROJECT=tinydb-versions')?'versions reference check':line.includes('PROJECT=tinydb-service')?'service reference check':line.includes('PROJECT=tinydb-journal-owner')?'journal owner reference check':line.includes('PROJECT=tinydb-journal')?'journal reference check':line.includes('tools/project.py')?'project runner':line.includes('check_tinydb_project')?'project regression':line.includes('check_tinydb_query')?'query regression':line.includes('check_tinydb_persistence')?'persistence regression':line.includes('check_tinydb_pager')?'pager regression':line.includes('check_tinydb_index')?'index regression':line.includes('check_tinydb_column')?'column regression':line.includes('check_tinydb_analytics')?'analytics regression':line.includes('check_tinydb_operators')?'operators regression':line.includes('check_tinydb_f3')?'transaction and coordinator regression':line.includes('check_tinydb_app')?'app regression':line.includes('check_tinydb_recovery')?'recovery regression':line.includes('check_tinydb_planner')?'planner regression':line.includes('PROJECT=tinydb-query')?'query reference check':line.includes('PROJECT=tinydb-persistence')?'persistence reference check':line.includes('PROJECT=tinydb-pager')?'pager reference check':line.includes('PROJECT=tinydb-index')?'index reference check':line.includes('PROJECT=tinydb-column')?'column reference check':line.includes('PROJECT=tinydb-analytics')?'analytics reference check':line.includes('PROJECT=tinydb-operators')?'operators reference check':line.includes('PROJECT=tinydb-transaction')?'transaction reference check':line.includes('PROJECT=tinydb-coordinator')?'coordinator reference check':line.includes('PROJECT=tinydb-app')?'app reference check':line.includes('PROJECT=tinydb-recovery')?'recovery reference check':line.includes('PROJECT=tinydb-planner')?'planner reference check':'reference check',line,'runner');
 return rows;
}
function rationale(r){
 if(r.source.includes('/service')||r.source.endsWith('/SERVICE.md'))return 'Verify bounded portable literal wire bytes, actual journal owner dispatch, copied SELECT, local-only finite socket transport, partial acknowledgements and independent state/restart checks; no remote safety or durability claim.';
 if(r.source.includes('/versions')||r.source.endsWith('/VERSIONS.md'))return 'Verify owned full retained generations, checked pins, horizon, actual F3 staging and rejected publication unchanged.';
 if(r.source.includes('/journal')||r.source.endsWith('/JOURNAL.md'))return 'Verify actual typed journal bytes, independent complete recovery and verified candidate before in-memory reset, retained old receipt, and same F3 single owner; no physical durability claim.';

 if(r.source.includes('/transaction')||r.source.endsWith('/TRANSACTION.md'))return 'Verify staged copied typed transactions, exact all-or-nothing state publication, generation and direct prior-project queries under the portable C contract.';
 if(r.source.includes('/coordinator')||r.source.endsWith('/COORDINATOR.md'))return 'Verify POSIX single writer, copied admission, bounded reserved reply ownership, coherent snapshots, explicit shutdown and aligned independently recombined analytics; no physical speed claim.';
 if(r.source.endsWith('operators.h'))return 'Verify owned typed conjunction and all three bounded join contracts with distinct result and failure status.';
 if(r.source.endsWith('operators-tests.c'))return 'Verify literal and independent full row/pair oracle, live collaborators, collisions, all cardinalities and phase-specific failure preservation.';
 if(r.source.includes('operators-app-observer')||r.source.includes('operators-analytics-adapter'))return 'Observe actual selected app and analytics source and controlled failures without hidden reference.';
 if(r.source.endsWith('operators.c'))return r.source.includes('.reference')?'Verify actual typed app composition, bounded sorted and hash joins and atomic output.':'Keep the explicit unfinished operator learner starter separate from the reference.';
 if(r.source.endsWith('OPERATORS.md')||r.source.endsWith('operators-bench.c'))return 'Verify actual cumulative contracts, controlled native evidence, no speed assertion and source/backup transfer.';

 if(r.source.endsWith('analytics.h'))return 'Verify composed inclusive range contract, ordered live masks and exact unsigned reduction, optional guarded full-batch SSE2 SUM; no partial publication or performance claim.';
 if(r.source.endsWith('analytics-tests.c'))return 'Verify independent row-first range sweep, literal ordered identity and aggregates, fresh selection, failure preservation, actual collaborator and separate packed-stage observations.';
 if(r.source.includes('analytics-packed-observer'))return 'Observe exact native full-batch base, composed mask and added horizontal SUM independently of predicate dispatch; separate test-only hook.';
 if(r.source.includes('analytics-column-observer'))return 'Observe outer actual selected column calls and failure propagation with the portable test-only adapter.';
 if(r.source.endsWith('analytics.c'))return r.source.includes('.reference')?'Verify complete composition, actual guarded masked packed SUM with scalar tail, stable gathering, unsigned extrema, owned fresh copy and atomic output.':'Keep the learner analytics starter buildable and explicitly unfinished, with optional native SUM extension.';
 if(r.source.endsWith('ANALYTICS.md'))return 'Verify predictions, real cumulative learner command, optional native SUM experiment and separate portable/instruction evidence, independent transfer and exact current-version archive recovery; no physical claims.';

 if(r.source.endsWith('column.h'))return 'Verify bounded copied column and result contracts, inclusive valid-lane masks, independent outputs and fresh application action.';
 if(r.source.endsWith('column-tests.c'))return 'Verify literal masks, selected indices and IDs, sums, snapshot/fresh action and unchanged invalid outputs.';
 if(r.source.endsWith('column-portable.c'))return 'Verify a real portable-only comparison solution; the student command does not select or replace it.';
 if(r.source.endsWith('column.c'))return r.source.includes('.reference')?'Verify complete copied-column reference, bounded scalar tail and guarded compiled baseline with portable alternative.':'Keep explicit unfinished buildable column starter separate from the reference.';
 if(r.source.endsWith('COLUMN.md'))return 'Verify the ninth learner module, exact commands, independent prediction and cumulative current-version archive recovery.';
 if(r.source.endsWith('app.h'))return 'Verify single logical table ownership, typed action status domains, atomic separate outputs and fresh snapshot contract.';
 if(r.source.endsWith('app-tests.c'))return 'Verify independent actual SQL, range, literal file/log bytes, statuses, named row transfer and failures.';
 if(r.source.endsWith('app.c'))return r.source.includes('.reference')?'Verify actual selected-module orchestration without cached snapshots or mock backend.':'Keep the learner app starter explicit, buildable and intentionally unfinished.';
 if(r.source.endsWith('APP.md'))return 'Verify eight-module learning journey, actual commands, independent transfer and current-version export and restore.';
 if(r.source.endsWith('recovery.h'))return 'Verify replay status, atomic caller publication and the immutable TDB3 base.';
 if(r.source.endsWith('recovery-tests.c'))return 'Verify independent literal replay prefixes, malformed input, prior module calls and fresh snapshot planning.';
 if(r.source.endsWith('recovery.c'))return r.source.includes('.reference')?'Verify checked decoding, separate working state and bounded commit publication.':'Keep the learner replay starter actionable and intentionally unfinished.';
 if(r.source.endsWith('RECOVERY.md'))return 'Reconcile seven learner modules, literal byte layout, output preservation and work archive recovery.';

 if(r.source.endsWith('planner.h'))return 'Verify snapshot-owned immutable plan, inclusive bounds and separate outputs.';
 if(r.source.endsWith('planner-tests.c'))return 'Verify literal estimates, independent ordered row oracle and actual point/range observation, stale snapshot rejection and boundary values.';
 if(r.source.endsWith('planner-index-observer.h')||r.source.endsWith('planner-index-observer.c'))return 'Test-only outer API observation forwards to actual selected index implementation without changing earlier contracts.';
 if(r.source.endsWith('planner.c'))return r.source.includes('.reference')?'Verify the separate complete scan/index implementation and atomic logical publication.':'Keep the unfinished planner starter buildable.';
 if(r.source.endsWith('PLANNER.md'))return 'Reconcile six-module build, independent predictions, counter limits and same-version recovery.';
 if(r.source.endsWith('index.h'))return 'Inspect the bounded immutable index, integer leaf identity, owned snapshot and copied outputs.';
 if(r.source.endsWith('index-tests.c'))return 'Check literal separators and locators, independent point/range comparisons, maximum values and unchanged output on failure.';
 if(r.source.endsWith('index.c'))return r.source.includes('.reference')?'Check the separate implementation of validated build, ordered split and copied lookups.':'Keep the unfinished index starter buildable.';
 if(r.source.endsWith('INDEX.md'))return 'Reconcile the actual five-module build, independent prediction and guest recovery with the C contract.';
 if(r.source.endsWith('pager.h'))return 'Verify bounded page and locator contracts, ownership, stable snapshot identity and unchanged outputs on failure.';
 if(r.source.endsWith('pager-tests.c'))return 'Inspect independent full-page byte literals, exact-fit/over boundary, actual prior modules, lookup and validation contracts.';
 if(r.source.endsWith('pager.c'))return r.source.includes('.reference')?'Keep the separate complete reference with validated layout, temporary snapshot and caller-owned row copies.':'Keep the incomplete learner pager module explicit and buildable.';
 if(r.source.endsWith('PAGER.md'))return 'Review exact page layout, independent transfer, cumulative checks and four-module guest backup/recovery.';
 if(r.source.endsWith('persistence.h'))return 'Verify the documented portable-file contract, stream error statuses and unchanged destination on failed load.';
 if(r.source.endsWith('persistence-tests.c'))return 'Check independent byte oracle, bounded roundtrips, actual stream failures and complete validation with logical-state preservation.';
 if(r.source.endsWith('persistence.c'))return r.source.includes('.reference')?'Keep a separate complete portable reference with checked encoding, exact reads and close-before-commit.':'Keep the learner TODO starter explicit and buildable.';
 if(r.source.endsWith('PERSISTENCE.md'))return 'Review exact byte format, prediction, stream boundary, cumulative caller and three-module backup/recovery.';
 if(r.source.endsWith('query.h'))return 'Verify the bounded parser and executor contract, caller-owned statements and existing table API; no full SQL claim.';
 if(r.source.endsWith('query-tests.c'))return 'Check independent syntax/domain, caller-output and table-state invariants on the actual student and reference paths.';
 if(r.source.endsWith('query.c'))return r.source.includes('.reference')?'Separate valid reference parser and table dispatch, without replacing learner modules.':'Keep the explicit unfinished parser/executor starter and preserved table module.';
 if(r.source.endsWith('QUERY.md'))return 'Keep precise bounded grammar, actual commands, independent prediction and two-module carry-forward aligned with actual C.';
 if(r.source.endsWith('table.h'))return 'Pin the actual bounded table interface, data ownership, input domain, status precedence and logical failure invariants.';
 if(r.source.endsWith('tests.c'))return 'Check the independent caller oracle with named fields rather than padding; include boundary, ownership and failure-state evidence.';
 if(r.source.endsWith('table.c'))return r.source.includes('.reference')?'Keep the separate valid C17 reference distinct from the editable unfinished starter.':'Keep the initial TODO module explicit, buildable and intentionally failing until the learner implements the contract.';
 if(r.source==='tools/project_profile.py')return 'Verify explicit optional profiling, default original compile, bounded restored-only objects and fresh scratch test execution; no reused test outcomes.';
 if(r.source==='tools/project_object_reuse.py'||r.source==='tools/check_project_object_reuse.py')return 'Verify restored-only private object reuse, resolved GCC/dependency/diagnostic identity, verified objects, fresh link and negative controls; no reused test outcomes.';
 if(r.kind==='runner'||r.kind==='command')return 'Verify the actual make/runner path and keep reference and student builds separate; never replace the learner source.';
 if(r.source.endsWith('README.md'))return 'Keep the exact contract, actual toolchain commands, independent prediction, edited/reference distinction and guest backup limits aligned with the project.';
 if(r.field.includes('road map')||r.field.includes('part 5'))return 'Provide a real entry to the available checkpoint without presenting planned integration as already implemented.';
 return 'Validate the actual capstone route wording and accessible links, distinguish the illustrative road map and separately bundled program from the learner-owned table.';
}
const disposition=(old,next)=>old===next?'retain':old===null?'add':next===null?'remove':'revise';
function validate(ledger,current){
 assert.equal(ledger.baseline,base);const found={},seen=new Set();
 for(const r of ledger.items){const key=JSON.stringify([r.source,r.field]);assert.ok(!seen.has(key),key);seen.add(key);assert.ok(r.original!==null||r.replacement!==null);assert.equal(r.disposition,disposition(r.original,r.replacement),key);assert.equal(r.rationale,rationale(r),key);if(r.replacement!==null)found[key]={source:r.source,field:r.field,kind:r.kind,value:r.replacement};}
 assert.deepEqual(found,current);
}
const current=inventory();
if(process.argv.includes('--write')){
 const old=inventory({baseline:true}),items=[];
 for(const key of new Set([...Object.keys(old),...Object.keys(current)])){const r=current[key]||old[key],original=old[key]?.value??null,replacement=current[key]?.value??null;items.push({...r,value:undefined,original,replacement,disposition:disposition(original,replacement),rationale:rationale(r)});}
 fs.writeFileSync(file,JSON.stringify({issue:13,baseline:base,scope:'Actual capstone route, Part 5 and Part 6 entries, owned table, bounded two-statement query, portable persistence, packed pages, bounded ordered index, interval planning, replay and assembled application checkpoints, actual initial/reference C and independent callers, source guides and project build paths. Copied column filter, composed range aggregates, typed operators, portable staged transactions, POSIX copied-owner coordination, retained versions, verified journal and bounded local stream service; no production network, durability or physical performance claim.',items},null,2)+'\n');
}
const ledger=JSON.parse(fs.readFileSync(file,'utf8'));validate(ledger,current);
if(process.argv.includes('--baseline')){
 const old=inventory({baseline:true}),recorded={};for(const r of ledger.items)if(r.original!==null)recorded[JSON.stringify([r.source,r.field])]={source:r.source,field:r.field,kind:r.kind,value:r.original};assert.deepEqual(recorded,old);
}
for(const mutation of [[project+'service-tests.c','complete acknowledgements','unreviewed acknowledgement'],[project+'journal-tests.c','literal 47 TDL1 bytes','unreviewed log bytes'],[project+'transaction-tests.c','generation=','unreviewed generation='],[project+'coordinator-tests.c','generation=','unreviewed generation='],[project+'operators-tests.c','16 candidate probes','15 candidate probes'],['dist/index.html','Optional native packed SUM experiment:','Unreviewed native experiment:'],[project+'ANALYTICS.md','tinydb-learner-before.sha256','unreviewed-before.sha256'],[project+'analytics-tests.c','sum=425','sum=426'],[project+'column-tests.c','expect(&automatic,6,525,3','expect(&automatic,6,526,3'],['tools/project_profile.py','timeout=15','timeout=16'],['tools/project.py','result = execute_project(','result = unknown_project('],[project+'app.h','No persistent plan','Unreviewed plan'],[project+'app-tests.c','out.scan_estimate==3 && out.index_estimate==8','out.scan_estimate==4 && out.index_estimate==8'],['dist/index.html','The table owns inline row values','Unreviewed ownership'],[project+'table.h','DB_CAPACITY = 16','DB_CAPACITY = 15'],[project+'README.md','The untouched starter compiles','Unreviewed starter'],[project+'tests.c','db_insert(&db, 4, input, 0) == DB_OK','db_insert(&db, 4, input, 0) == DB_INVALID'],[project+'query.h','Parsing never touches a table.','Unreviewed parse contract'],[project+'query-tests.c','db_parse(overflow, &q) == DB_INVALID','db_parse(overflow, &q) == DB_OK'],['dist/index.html','Score 101 fails parsing','Unreviewed query prediction'],[project+'recovery.h','stop_offset is the first incomplete record byte','Unreviewed replay contract']]){
 assert.notDeepEqual(inventory({mutation}),current,mutation[1]);
}
const copy=structuredClone(ledger);copy.items[0].rationale='unreviewed';assert.throws(()=>validate(copy,current));
console.log('PASS capstone audit: '+Object.keys(current).length+' current fields and '+ledger.items.length+' exact delta rows, contract/source/link and mutation checks');
