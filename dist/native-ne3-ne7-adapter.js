/* Pure preparation adapter for NE3–NE7. No DOM, network, worker or draft changes.
 * Consumers must supply the release-pinned manifest and actual source index.
 * Host inspection is a separate test/evidence path, never guest acceptance. */
(() => {
  'use strict';
  const own=(object,key)=>Object.hasOwn(object??{},key);
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
  const fail=message=>{throw new Error('NE3–NE7 registry: '+message);};
  const routeIds=Object.freeze({
    3:'ship-5 ship-6 ship-7 c-guarantees-8 c-guarantees-9 c-guarantees-10 portable-c-1 portable-c-4 portable-c-9 hardening-tinydb-2'.split(' '),
    4:'os-processes-1 os-processes-2 os-fd-io-1 os-fd-io-2 os-readiness-1 os-readiness-2 os-readiness-3 os-ipc-2 os-ipc-3 os-loopback-1 os-loopback-2 os-loopback-3'.split(' '),
    5:'atomics-1 atomics-2 atomics-3 atomics-4 multi-client-1 multi-client-3 isolation-1'.split(' '),
    6:'typed-transactions-1 typed-transactions-3 bounded-coordinator-1 bounded-coordinator-2 bounded-coordinator-3 snapshot-workers-1 snapshot-workers-2'.split(' '),
    7:'service-frames-1 service-frames-2 service-frames-3 local-db-service-1 local-db-service-2 local-db-service-3 local-db-service-4'.split(' ')
  });
  for(const ids of Object.values(routeIds))Object.freeze(ids);
  const strictFlags=Object.freeze(['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']);
  const extraUnits=Object.freeze({
    'portable-c-4':['core.c','host.c'],'hardening-tinydb-2':['codec.c'],
    'os-loopback-1':['local.c'],'os-loopback-2':['local.c'],'os-loopback-3':['local.c'],
    'multi-client-1':['queue.c'],'multi-client-3':['queue.c','admission.c']
  });
  const localHeaders=Object.freeze({
    'portable-c-4':['sink.h'],'hardening-tinydb-2':['portable.h'],
    'os-loopback-1':['local.h'],'os-loopback-2':['frame.h','framed.h','local.h'],
    'os-loopback-3':['frame.h','framed.h','local.h'],'multi-client-1':['queue.h'],
    'multi-client-3':['admission.h','queue.h']
  });
  const cp12='table query persistence pager index planner recovery app column analytics operators transaction'.split(' ');
  const cp16=[...cp12,'coordinator','versions','journal','service'];
  const cp12Headers=[...cp12,'analytics-packed-observer'];
  const cp13Headers=[...cp12Headers,'coordinator','journal-coordinator','journal','versions'];
  const project='native/projects/tinydb/';
  // Exact reviewed 98-file map hash from the independent NE6/7 source
  // fixtures, not a value learned from a receipt or editable source index.
  const reviewedProjectSha256='8f7813275b0242aafa404cba038eda46604d7c29b6465c86117e2911d34ffbe3';
  const semantic=id=>id.replace(/-(\d+)$/,'/$1');
  const text=(entry,key)=>{if(typeof entry[key]!=='string'||!entry[key])fail('missing '+key);return entry[key];};
  const optionalText=(entry,key,fallback)=>{if(!own(entry,key))return fallback;if(typeof entry[key]!=='string')fail('invalid '+key);return entry[key];};
  const hash=async text=>{
    if(typeof text!=='string')throw new TypeError('Source must be text');
    const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  };
  const hex=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
  // File provenance is a conservative quoted-include inventory; C compilation,
  // not this scan, remains authoritative about conditional/system includes.
  function resolvedPath(base,relative){
    const result=base.split('/').filter(Boolean);
    for(const part of relative.split('/')){
      if(part==='..'){if(!result.length)return null;result.pop();}
      else if(part!=='.'&&part!=='')result.push(part);
    }
    const path=result.join('/');
    return path.startsWith('native/')?path:null;
  }
  function closure(sources,flags,files){
    const result=new Set(sources);
    for(const path of result){
      if(!own(files,path)||typeof files[path]!=='string')fail('missing indexed source '+path);
      for(const match of files[path].matchAll(/^\s*#\s*include\s*"([^"\r\n]+)"/gm)){
        const dirs=[path.slice(0,path.lastIndexOf('/')), ...flags.filter(f=>f.startsWith('-I')).map(f=>f.slice(2))];
        const included=dirs.map(dir=>resolvedPath(dir,match[1])).find(p=>p&&own(files,p));
        if(!included)fail('unresolved indexed include '+path+' → '+match[1]);
        result.add(included);
      }
    }
    return [...result];
  }
  function contract(pkg,id){
    const dir='native/examples/'+id+'/';
    let names=[],flags=[],checkpoint=null,projectHeaders=[];
    if(pkg===3&&id.startsWith('c-guarantees-'))flags=['-lm'];
    if(pkg===5)flags=['-pthread'];
    if(pkg===6){
      checkpoint=id.startsWith('typed-transactions-')?12:13;
      names=checkpoint===12?cp12:[...cp12,'coordinator'];
      flags=['-Inative/projects/tinydb',...(checkpoint===13?['-pthread']:[])];
      projectHeaders=checkpoint===12?cp12Headers:cp13Headers;
    }
    if(pkg===7){
      checkpoint=16;
      const posix=id.startsWith('local-db-service-');
      names=posix?cp16:['service'];
      flags=['-Inative/projects/tinydb',...(posix?['-pthread','-DDB_SERVICE_POSIX','-DDB_COORDINATOR_JOURNAL']:[])];
      projectHeaders=[...cp13Headers.filter(n=>posix||n!=='analytics-packed-observer'),'service'];
    }
    return {file:id==='multi-client-3'?'queue.h':'main.c',sources:['main.c',...(extraUnits[id]||[]),...names.map(n=>'reference_'+n+'.c')].map(n=>dir+n),
      flags,referenceModules:names.map(n=>project+'.reference/'+n+'.c'),checkpoint,localHeaders:(localHeaders[id]||[]).map(n=>dir+n),projectHeaders:projectHeaders.map(n=>project+n+'.h')};
  }
  function select(anchor,selection,source){
    const start=source.indexOf(anchor);
    if(start<0||source.indexOf(anchor,start+1)!==-1)return null;
    const offset=anchor.indexOf(selection);
    if(offset<0||anchor.indexOf(selection,offset+1)!==-1)return null;
    const first=start+offset;
    return Object.freeze({start:first,end:first+selection.length,line:source.slice(0,first).split('\n').length});
  }
  function normalizeEdits(data,pkg,original,separate=false){
    const entries=separate?data.separate??[]:data.edits;
    if(!Array.isArray(entries)||(!separate&&!entries.length))fail('missing edits');
    return Object.freeze(entries.map(entry=>{
      const anchor=text(entry,pkg===4?'from':'anchor');
      const selection=pkg===4?text(entry,'selection'):anchor;
      const instruction=pkg===4?text(data,'edit'):text(entry,'instruction');
      if(!select(anchor,selection,original))fail('ambiguous/missing original anchor');
      return Object.freeze({anchor,selection,instruction});
    }));
  }
  const stageFlags=Object.freeze(['stdoutTruncated','stderrTruncated','timedOut','cancelled']);
  const stageFields=Object.freeze(['exit','stdout','stderr',...stageFlags]);
  function rawStage(stage){
    if(!object(stage))return null;
    const raw={};
    for(const key of stageFields)if(own(stage,key)){
      const value=stage[key];
      // Preserve available streams and scalar metadata, including malformed
      // scalar flags. Omit opaque nested values, not replace with a false flag.
      if(value===null||['string','number','boolean'].includes(typeof value))raw[key]=value;
    }
    return Object.freeze(raw);
  }
  function rawReceipt(receipt,run){
    const raw={};
    if(typeof receipt?.status==='string')raw.status=receipt.status;
    if(typeof receipt?.message==='string')raw.message=receipt.message;
    if(own(receipt,'build')&&object(receipt.build))raw.build=rawStage(receipt.build);
    if(object(run))raw.run=rawStage(run);
    return Object.freeze(raw);
  }
  // Valid captured run format is package-specific. A failed build may
  // legitimately have no run; a missing/ambiguous/wrong index must never
  // substitute some other run's stdout.
  function selectHostRun(record,pkg,index){
    if(!Number.isInteger(index)||index<0)return {reason:'host-run-index-mismatch'};
    const single=own(record,'run'),multiple=own(record,'runs');
    if(single&&multiple)return {reason:'host-run-shape-mismatch'};
    if(!single&&!multiple)return index===0?{}:{reason:'host-run-index-mismatch'};
    if(pkg===5){
      if(!multiple||!Array.isArray(record.runs))return {reason:'host-run-shape-mismatch'};
      const runs=record.runs;
      if(index>=runs.length||!own(runs,index))return {reason:'host-run-index-mismatch'};
      for(let i=0;i<runs.length;i++)if(!own(runs,i)||!object(runs[i]))return {reason:'host-run-shape-mismatch'};
      return {run:runs[index]};
    }
    if(!single||!object(record.run))return {reason:'host-run-shape-mismatch'};
    if(index!==0)return {reason:'host-run-index-mismatch'};
    return {run:record.run};
  }
  function completeStage(stage){
    return object(stage)&&stageFlags.every(key=>own(stage,key)&&stage[key]===false)&&
      ['stdout','stderr'].every(key=>own(stage,key)&&typeof stage[key]==='string')&&
      own(stage,'exit')&&Number.isInteger(stage.exit);
  }
  function stageReason(build,run){
    if(!completeStage(build))return 'incomplete-build';
    if(build.exit!==0)return 'compiler-nonzero';
    if(!completeStage(run))return 'incomplete-run';
    if(run.exit!==0)return 'program-nonzero';
    return null;
  }
  function result(scope,reason,raw,summary=null){
    return Object.freeze({scope,reason,raw,summary});
  }
  async function createRegistry({manifest,sourceIndex,projectFiles}={}){
    if(!object(manifest)||!object(sourceIndex)||sourceIndex.format!==1||!object(sourceIndex.files))fail('missing exact release sources/manifest');
    // Snapshot the release-pinned index so asynchronous digests cannot
    // inadvertently observe subsequent caller-side mutations.
    const files=Object.freeze({...sourceIndex.files}), indexedDigests=new Map();
    async function hashIndexed(path){
      if(!indexedDigests.has(path))indexedDigests.set(path,hash(files[path]));
      return indexedDigests.get(path);
    }
    const packages={3:globalThis.nativeNE3Routes,4:globalThis.FoundryNativeEditorNE4,5:globalThis.nativeNE5Routes,6:globalThis.nativeNE6Routes,7:globalThis.nativeNE7Routes};
    const routes=Object.create(null),parsers=Object.create(null),drafts=[];
    // Optional independent host provenance must be the entire reviewed map
    // (including Markdown absent from the browser index). Snapshot it now;
    // don't trust any independently unpinned digest or copy receipt fields.
    let projectEntries=null,projectEncoding=null;
    if(projectFiles!==undefined){
      if(!object(projectFiles))fail('invalid full project provenance map');
      projectEntries=Object.entries(projectFiles).sort(([a],[b])=>a<b?-1:a>b?1:0);
      if(projectEntries.length!==98||projectEntries.some(([p,h])=>!p.startsWith(project)||!hex(h)||!/^native\/projects\/tinydb\/[.A-Za-z0-9_/-]+$/.test(p)))
        fail('invalid full project provenance map');
      // Python json.dumps(sort_keys=True) format in the actual host harness.
      projectEncoding='{'+projectEntries.map(([p,h])=>JSON.stringify(p)+': '+JSON.stringify(h)).join(', ')+'}';
      const expectedPaths=projectEntries.map(([p])=>p),indexedPaths=Object.keys(files).filter(p=>p.startsWith(project)).sort();
      if(!same(indexedPaths,expectedPaths.filter(p=>!p.endsWith('.md')).sort())||
         indexedPaths.length!==82||expectedPaths.filter(p=>p.endsWith('.md')).length!==16)
        fail('project source-index population mismatch');
    }
    let anchors=0;
    for(const [key,ids] of Object.entries(routeIds)){
      const pkg=Number(key),api=packages[pkg],data=pkg===4?api:api?.routes;
      if(!object(data)||!same(Object.keys(data).sort(),[...ids].sort()))fail('unexpected NE'+pkg+' inventory');
      if(pkg!==4&&typeof api.summarize!=='function')fail('missing summary parser');
      for(const id of ids){
        if(drafts.some(d=>d.record.id===id))fail('duplicate route '+id);
        const d=data[id],c=contract(pkg,id),dir='native/examples/'+id+'/',sourcePath=dir+c.file;
        if(!object(d)||d.file!==c.file||!own(files,sourcePath)||typeof files[sourcePath]!=='string')fail('wrong selected source '+id);
        const original=files[sourcePath];
        const cases=manifest[id];
        if(!own(manifest,id)||!Array.isArray(cases)||cases.length!==1||!object(cases[0]))fail('expected one actual case '+id);
        const entry=cases[0],sources=Array.isArray(entry.sources)?entry.sources.map(path=>'native/examples/'+path):null;
        if(!same(sources,c.sources)||!same(own(entry,'flags')?entry.flags:[],c.flags)||entry.input!=='')fail('manifest differs '+id);
        if(pkg===4){
          if(d.example!==id||d.route!==semantic(id)||d.sourcePath!==sourcePath||!same(d.sources,c.sources)||
            !same([...d.companions].sort(),[...c.sources.slice(1),...c.localHeaders].sort()))fail('NE4 provenance '+id);
        }
        if(pkg>=6){
          const learner=c.checkpoint===12?'transaction':c.checkpoint===13?'coordinator':'service';
          const cp=c.checkpoint===12?'twelve':c.checkpoint===13?'thirteen':'sixteen';
          if(!same(d.sources,c.sources)||!same(d.referenceModules,c.referenceModules)||!same(d.flags,c.flags)||d.input!==entry.input||
             d.checkpoint!==c.checkpoint||d.checkpointHref!=='#/capstone/tinydb-checkpoint-'+cp||d.learnerFile!==project+learner+'.c'||
             !own(files,d.learnerFile)||typeof files[d.learnerFile]!=='string'||d.workspaceCheck!=='make project PROJECT=tinydb-'+learner)fail('CP provenance '+id);
          for(const k of ['ownership','workspaceNote'])text(d,k);
          // Every actual wrapper corresponds to exactly one named accepted
          // reference module, not merely some permutation of the same set.
          for(const [index,reference] of c.referenceModules.entries()){
            const wrapper=c.sources[index+1],editorText=files[wrapper];
            if(typeof editorText!=='string')fail('missing reference wrapper '+wrapper);
            const imports=[...editorText.matchAll(/^\s*#\s*include\s*"([^"\r\n]+)"/gm)].map(m=>resolvedPath(dir,m[1]));
            if(!same(imports,[reference]))fail('reference wrapper mismatch '+wrapper);
          }
        }
        const included=closure(c.sources,c.flags,files),headers=included.filter(p=>p.endsWith('.h')).sort();
        if(!same(headers,[...c.localHeaders,...c.projectHeaders].sort())||
           !same(included.filter(p=>p.startsWith(project+'.reference/')&&p.endsWith('.c')).sort(),[...c.referenceModules].sort())||
           included.some(p=>!headers.includes(p)&&!c.sources.includes(p)&&!c.referenceModules.includes(p)))fail('include provenance '+id);
        if(!included.includes(sourcePath))fail('selected file is not in build '+id);
        const edits=normalizeEdits(d,pkg,original),separate=pkg===5?normalizeEdits(d,pkg,original,true):Object.freeze([]);
        anchors+=edits.length+separate.length;
        const record=Object.freeze({id,route:semantic(id),package:pkg,file:c.file,sourcePath,compilerName:'gcc',
          sources:Object.freeze([...c.sources]),flags:Object.freeze([...c.flags]),input:entry.input,headers:Object.freeze(headers),
          referenceModules:Object.freeze([...c.referenceModules]),checkpoint:c.checkpoint,
          prediction:text(d,'prediction'),explain:text(d,pkg===4?'review':'explain'),
          workspaceCheck:pkg===4?text(d,'audit'):optionalText(d,'workspaceCheck',''),workspaceNote:optionalText(d,'workspaceNote',''),
          ownership:optionalText(d,'ownership','Private worked comparison with shipped course sources, separate from learner workspace.'),
          checkpointHref:optionalText(d,'checkpointHref',null),learnerFile:optionalText(d,'learnerFile',null),evidence:pkg===4?text(d,'evidence'):'',
          edits,separate});
        drafts.push({record,included:Object.freeze([...included].sort())});
        if(pkg!==4)parsers[id]=api.summarize;
      }
    }
    if(drafts.length!==43||anchors!==54)fail('unexpected total');
    // All relevant manifest, source-index, module metadata and map values
    // have been validated/copied synchronously. No original input object is
    // read after the first await.
    let acceptedProjectSha256=null;
    if(projectEntries){
      if(await hash(projectEncoding)!==reviewedProjectSha256)fail('unreviewed full project provenance digest');
      for(const [p,h] of projectEntries)if(own(files,p)&&await hashIndexed(p)!==h)fail('project source-index digest mismatch '+p);
      acceptedProjectSha256=reviewedProjectSha256;
    }
    for(const {record,included} of drafts){
      const originalFilesSha256=Object.freeze(Object.fromEntries(await Promise.all(included.map(async path=>[path,await hashIndexed(path)]))));
      routes[record.id]=Object.freeze({...record,originalSha256:originalFilesSha256[record.sourcePath],originalFilesSha256});
    }
    Object.freeze(routes);
    function locate(id,sourcePath,source,step=0,variant='primary'){
      if(!own(routes,id)||sourcePath!==routes[id].sourcePath||typeof source!=='string'||!Number.isInteger(step)||step<0||
          (variant!=='primary'&&variant!=='separate'))return null;
      const edit=routes[id][variant==='primary'?'edits':'separate'][step];
      return edit?select(edit.anchor,edit.selection,source):null;
    }
    const planned=new WeakSet();
    // Mint an immutable comparison expectation from the actual source before
    // submission. This does not send anything or assert worker success.
    async function plan(options){
      if(!object(options))return null;
      const {id,example,sourcePath,mode,source,compilerName}=options,route=routes[example];
      if(!own(routes,example)||sourcePath!==route.sourcePath||typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id)||
         compilerName!==route.compilerName||(mode!=='starter'&&mode!=='current')||
         (mode==='starter'?source!==null:typeof source!=='string'||new TextEncoder().encode(source).length>1024*1024))return null;
      const sha=mode==='starter'?route.originalSha256:await hash(source);
      const expected=Object.freeze({id,example,file:route.file,sourcePath,mode,compilerName,
        submittedSourceSha256:mode==='starter'?null:sha,executedSourceSha256:sha});
      planned.add(expected);
      return expected;
    }
    function finish(scope,id,build,run,raw){
      const reason=stageReason(build,run);
      if(reason)return result(scope,reason,raw);
      if(!own(parsers,id))return result(scope,'raw-only-route',raw);
      // NE3's historical regexes end at $, which can match just before a
      // trailing newline. Guard the exact single terminal LF before delegation
      // so surplus blank lines or partial lines remain raw rather than silently
      // becoming a recognized observation. Other package parsers exact-match.
      if(routes[id].package===3&&(!run.stdout.endsWith('\n')||run.stdout.endsWith('\n\n')||run.stdout.includes('\r')))
        return result(scope,'unrecognized-output',raw);
      const summary=parsers[id](id,run);
      return typeof summary==='string'&&summary?result(scope,'summary',raw,summary):result(scope,'unrecognized-output',raw);
    }
    // Future v4 guest receipt boundary: both identity and stage completeness
    // are required. No host receipt or defaulted field can satisfy it.
    async function inspectGuest(expected,receipt,active={}){
      const scope='guest',raw=rawReceipt(receipt,own(receipt,'run')&&!own(receipt,'runs')?receipt.run:undefined);
      if(!object(expected)||!planned.has(expected))return result(scope,'unmatched-plan',raw);
      if(!object(receipt)||['route','case','variant','runs'].some(key=>own(receipt,key))||!Object.keys(expected).every(key=>own(receipt,key)&&receipt[key]===expected[key]))
        return result(scope,'identity-mismatch',raw);
      if(!object(active)||active.example!==expected.example||active.sourcePath!==expected.sourcePath)return result(scope,'stale-route',raw);
      if(expected.mode==='current'){
        const liveSource=active.source;
        if(typeof liveSource!=='string')return result(scope,'stale-source',raw);
        const liveSha=await hash(liveSource);
        // Even when the caller holds a mutable active-context object, don't
        // return an associated summary after its context changes at the
        // asynchronous digest boundary. UI must still recheck on rendering.
        if(active.example!==expected.example||active.sourcePath!==expected.sourcePath)return result(scope,'stale-route',raw);
        if(active.source!==liveSource||liveSha!==expected.executedSourceSha256)return result(scope,'stale-source',raw);
      }
      // Snapshot stage fields once before parser delegation, after identity;
      // absent metadata is never filled. Raw prefixes remain available.
      if(raw.status!=='ran'){
        const reason=stageReason(raw.build,raw.run);
        return result(scope,reason??'non-run-status',raw);
      }
      const reason=stageReason(raw.build,raw.run);
      if(reason)return result(scope,reason,raw);
      // The current proposed v4 worker binds only the selected source. Until
      // independently qualified actual companion/project ownership receipts
      // exist, reference-linked demonstrations must stay raw guest results.
      if(routes[expected.example].checkpoint!==null)return result(scope,'guest-project-provenance-unavailable',raw);
      return finish(scope,expected.example,raw.build,raw.run,raw);
    }
    // Authentic retained host captures are evidence only. This separate
    // inspection validates recorded identity against independently provided
    // source text; it cannot mint/replace a guest plan or supply missing flags.
    async function inspectHost(expected,record,runIndex=0){
      const scope='host-native-only',baseRaw=rawReceipt(record);
      if(!object(expected)||!own(routes,expected.example)||!object(record))return result(scope,'unmatched-host-route',baseRaw);
      const route=routes[expected.example],selection=selectHostRun(record,route.package,runIndex);
      if(selection.reason)return result(scope,selection.reason,baseRaw);
      const raw=rawReceipt(record,selection.run),source=expected.source,sha=record.sourceSha256;
      // Exact historical format; never silently prefer one contradictory
      // alias over another or manufacture an identifier absent in capture.
      const pkg=route.package,variant=expected.variant;
      const routeKey=pkg>=6?'id':'route',variantKey=pkg===4?'case':'variant';
      const routeValue=pkg>=6?route.id:route.route;
      if(expected.sourcePath!==route.sourcePath||typeof variant!=='string'||!variant||
         !own(record,routeKey)||record[routeKey]!==routeValue||!own(record,variantKey)||record[variantKey]!==variant||
         own(record,routeKey==='id'?'route':'id')||own(record,variantKey==='case'?'variant':'case')||
         (pkg===3||pkg===5?(!own(record,'file')||record.file!==route.file):own(record,'file'))||
         !own(record,'sourceSha256')||!hex(sha)||typeof source!=='string'||
         (variant==='starter'&&sha!==route.originalSha256))return result(scope,'host-identity-mismatch',raw);
      const argv=record.build?.argv??record.build?.command;
      const compiler=Array.isArray(argv)&&argv.every(value=>typeof value==='string')&&argv.length?argv[0].split('/').at(-1):null;
      if(expected.compilerName!==route.compilerName||
         (compiler!==route.compilerName&&!(pkg===4&&typeof record.compiler==='string'&&record.compiler.startsWith('gcc '))))
        return result(scope,'host-compiler-mismatch',raw);
      if(pkg>=5){
        const hashes=record.submittedSourceHashes;
        const paths=pkg===5?[...route.sources,...route.headers]:route.sources;
        const key=path=>pkg===5?path.split('/').at(-1):path;
        const outIndex=argv.indexOf('-o'),tokens=argv.slice(1);
        if(outIndex<1||typeof argv[outIndex+1]!=='string'||argv.lastIndexOf('-o')!==outIndex||
           !same(argv.filter(p=>route.sources.includes(p)),route.sources))return result(scope,'host-provenance-mismatch',raw);
        tokens.splice(outIndex-1,2);
        if(!same(tokens.sort(),[...strictFlags,...route.flags,...route.sources].sort())||
           !object(hashes)||!same(Object.keys(hashes).sort(),paths.map(key).sort())||
           paths.some(path=>hashes[key(path)]!==(path===route.sourcePath?sha:route.originalFilesSha256[path])))
           return result(scope,'host-provenance-mismatch',raw);
      }
      // Missing independent host map keeps CP results raw; do not learn a
      // plausible-shape hash from a receipt. Keep true compile/run failure
      // distinction even in raw-only mode. All identity/project scalars are
      // captured before hashing source; no reread after asynchronous boundary.
      let projectReason=null;
      if(pkg>=6){
        if(acceptedProjectSha256===null)projectReason='host-project-provenance-unavailable';
        else if(!own(record,'privateProjectSha256')||record.privateProjectSha256!==acceptedProjectSha256)
          projectReason='host-project-provenance-mismatch';
      }
      if(sha!==await hash(source))return result(scope,'host-identity-mismatch',raw);
      const reason=stageReason(raw.build,raw.run);
      if(reason)return result(scope,reason,raw);
      if(projectReason)return result(scope,projectReason,raw);
      // Oracle annotations are not presentation outcomes. Actual successful
      // wrong values are still measured observations, not a pass.
      return finish(scope,route.id,raw.build,raw.run,raw);
    }
    return Object.freeze({routes,locate,plan,inspectGuest,inspectHost});
  }
  globalThis.nativeNE3NE7Adapter=Object.freeze({createRegistry,routeIds,strictFlags});
})();
