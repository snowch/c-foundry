/* Proposed NE6 route data only; not wired into the editor or runtime. */
(() => {
  'use strict';
  const modules = Object.freeze(['table','query','persistence','pager','index','planner',
    'recovery','app','column','analytics','operators','transaction']);
  const route = (id, checkpoint, anchor, instruction, prediction, explain) => {
    const examplePath = 'native/examples/' + id + '/';
    const posix = checkpoint === 13;
    const collaborators = posix ? [...modules,'coordinator'] : [...modules];
    return Object.freeze({
      file:'main.c', prediction, explain,
      edits:Object.freeze([Object.freeze({anchor,instruction})]),
      ownership:'Private worked comparison with accepted reference collaborators. This edits only the demonstration caller, not your cumulative learner project or its checkpoint.',
      checkpoint,
      checkpointHref:'#/capstone/tinydb-checkpoint-'+(posix?'thirteen':'twelve'),
      learnerFile:'native/projects/tinydb/'+(posix?'coordinator':'transaction')+'.c',
      workspaceCheck:'make project PROJECT=tinydb-'+(posix?'coordinator':'transaction'),
      workspaceNote:posix
        ? 'Retain your twelve preceding edited modules. Complete the actual owner and joined snapshot analytics in coordinator.c, then check the cumulative thirteen-module project. Export and restore the full archive separately.'
        : 'Retain your eleven preceding edited modules. Complete your actual transaction.c, then check the cumulative twelve-module project. Export and restore the full archive separately.',
      sources:Object.freeze([examplePath+'main.c',...collaborators.map(n=>examplePath+'reference_'+n+'.c')]),
      referenceModules:Object.freeze(collaborators.map(n=>'native/projects/tinydb/.reference/'+n+'.c')),
      flags:Object.freeze(['-Inative/projects/tinydb',...(posix?['-pthread']:[])]), input:''
    });
  };
  const routes=Object.freeze({
    'typed-transactions-1':route('typed-transactions-1',12,'{DB_TXN_INSERT,42,"Bo",88}',
      'Change only the INSERT42 score from 88 to 89.',
      'Before running, predict both generations, both storage-order ID lists, and the fresh last score. What changes if only the new row score is 89?',
      'The update keeps its position, delete shifts ID50 forward, and insert appends ID42. All three successful operations publish one generation; the old value copy still has the original order. This is sequential in-memory publication, not concurrent synchronization or a durable commit.'),
    'typed-transactions-3':route('typed-transactions-3',12,'db_insert(&a.table,10,"Lin",80)',
      'Change only Lin’s initial score from 80 to 79. Keep both query ranges and the transaction intact.',
      'Predict both old and fresh sums and returned IDs at the inclusive lower bound of 80. Which query results change when Lin starts at 79, and does the retained snapshot still contain Lin’s row?',
      'The retained old snapshot still contains Lin’s row; score79 is below the inclusive lower bound80, excluding Lin only from the old query results. The fresh transaction deletes Lin and inserts Bo in both cases, leaving fresh analytics and selection unchanged. DB_SELECT_SCORE_FIRST chooses the first predicate to evaluate, not the returned row order: selection returns full copied rows in ascending ID regardless of first predicate.'),
    'bounded-coordinator-1':route('bounded-coordinator-1',13,'{DB_TXN_INSERT,42,"Bo",88}',
      'Change the offered INSERT42 score to 89. Leave the later caller overwrite request.ops[2].score=0 unchanged.',
      'Predict the ticket, transaction status, old and fresh generation/sum pairs when the offered Bo score is 89. Will the later caller overwrite to zero alter the admitted copy?',
      'The coordinator retains its own admitted copy of the request. Overwriting the caller’s original score afterward cannot change that copy. The old snapshot remains generation0 with sum170; after actual start, cooperative close, drain, join and collect, the new snapshot includes Ada91 and Bo89. A success ticket and logical publication generation have distinct meanings. This does not model physical persistence or establish throughput.'),
    'bounded-coordinator-2':route('bounded-coordinator-2',13,'const size_t offers=5;',
      'Change only offers from 5 to 3. Keep all start, close, join and collect calls.',
      'Predict admitted offers, full rejections, and final successful generation for three attempts against four reserved slots. Why is this not a scheduling race?',
      'All offers precede start. Reservation covers both pending requests and uncollected responses. Three valid requests fit, and each complete transaction advances generation even though the updates repeat the same value. Capacity is not a lock-free or latency guarantee.'),
    'bounded-coordinator-3':route('bounded-coordinator-3',13,'const uintmax_t limit=2;',
      'Change only the ticket ceiling from 2 to 3; keep all three attempts, waiting collections, and stale-ticket check.',
      'Predict admitted transactions, exhausted attempts, stale rejection and final generation when the ticket ceiling equals the three attempts.',
      'Each collection frees its slot; the positive ticket ceiling is a separate identity bound. A collected ticket cannot be collected again and cannot consume a new reply; the stale check also tests the output ticket sentinel. Successful generations count published transactions, not an arbitrary ticket ceiling. Close and join remain cooperative, not forced thread cancellation.'),
    'snapshot-workers-1':route('snapshot-workers-1',13,'const int hi=90;',
      'Change only the inclusive upper score bound hi from 90 to 100. Keep the nine-row snapshot and lower bound80.',
      'Predict generation, aligned cut, two-job flag, all three decimal masks, complete ordered IDs, count, sum and both extrema when score100 is included.',
      'Cut4 aligns with the four-row mask boundary. Only right local lane0 (ID40, score100) is added, so the right complete mask gains bit0. Join actual jobs before reading their results; offset indices and masks, retain source order and combine extrema only from present rows. No physical SIMD or parallel speed claim follows.'),
    'snapshot-workers-2':route('snapshot-workers-2',13,'const size_t count=7;',
      'Change only count from 7 to 8. The fixture has nine rows; do not exceed it. Keep the portable-mode analytics call and the separate scalar loop/oracle.',
      'Predict rows, cut, two-job flag, selected count, sum and oracle flag for eight rows at the range [80,90]. Why should both actual computation paths agree?',
      'The db_parallel_analytics call uses DB_COLUMN_PORTABLE. Seven rows produce cut0, so the ordinary path runs; eight rows produce cut4 and two joined jobs. The eighth row ID80 adds score85. The separate scalar row loop independently checks ordered selected indices and IDs, count and sum. Equality checks this fixture; it does not establish physical SIMD execution, a speedup or correctness on untested cases.')
  });
  // The selected file must be the route's actual caller; only one exact
  // anchor is sufficient. Never alter editor text or select a sibling file.
  function locate(id, sourcePath, source, step=0) {
    if (!Object.hasOwn(routes,id) || step!==0 || typeof source!=='string' ||
        sourcePath!=='native/examples/'+id+'/'+routes[id].file) return null;
    const needle=routes[id].edits[0].anchor;
    const start=source.indexOf(needle);
    if (start<0 || source.indexOf(needle,start+1)!==-1) return null;
    return {start,end:start+needle.length,line:source.slice(0,start).split('\n').length};
  }
  const parsers=Object.freeze({
    'typed-transactions-1':[/^old generation=(\d+) ids=(\d+(?:,\d+)*)\nfresh generation=(\d+) ids=(\d+(?:,\d+)*) last_score=(-?\d+)\n$/, ['Old generation','Old storage IDs','Fresh generation','Fresh storage IDs','Last score']],
    'typed-transactions-3':[/^generation=(\d+) sum=(\d+) sorted=(\d+(?:,\d+)*)?\ngeneration=(\d+) sum=(\d+) sorted=(\d+(?:,\d+)*)?\n$/, ['Old generation','Old sum','Old sorted IDs','Fresh generation','Fresh sum','Fresh sorted IDs']],
    'bounded-coordinator-1':[/^ticket=(\d+) success=([01]) old=(\d+)\/(\d+) fresh=(\d+)\/(\d+)\n$/, ['Ticket','Success','Old generation','Old sum','Fresh generation','Fresh sum']],
    'bounded-coordinator-2':[/^admitted=(\d+) full=(\d+) final_generation=(\d+)\n$/, ['Admitted','Full','Final generation']],
    'bounded-coordinator-3':[/^admitted=(\d+) exhausted=(\d+) stale_rejected=([01]) generation=(\d+)\n$/, ['Admitted','Exhausted','Stale rejected','Generation']],
    'snapshot-workers-1':[/^generation=(\d+) cut=(\d+) two_jobs=([01]) masks=(\d+(?:,\d+)*)? ids=(\d+(?:,\d+)*)? count=(\d+) sum=(\d+) min=(\d+) max=(\d+)\n$/, ['Generation','Cut','Two jobs','Masks','IDs','Count','Sum','Min','Max']],
    'snapshot-workers-2':[/^rows=(\d+) cut=(\d+) two_jobs=([01]) selected=(\d+) sum=(\d+) oracle=([01])\n$/, ['Rows','Cut','Two jobs','Selected','Sum','Oracle']]
  });
  // Presentation only: no inferred correctness, no success badge. Missing
  // completeness evidence or nonzero/cancelled results remain raw streams.
  function summarize(id,run) {
    if (!Object.hasOwn(parsers,id) || run?.exit!==0 || run.timedOut!==false ||
        run.cancelled!==false || run.stdoutTruncated!==false || run.stderrTruncated!==false ||
        run.stderr!=='' || typeof run.stdout!=='string') return null;
    const [pattern,labels]=parsers[id], match=pattern.exec(run.stdout);
    if (!match || match[0]!==run.stdout) return null;
    return labels.map((label,i)=>label+': '+(match[i+1]??'(empty)')).join(' · ');
  }
  globalThis.nativeNE6Routes=Object.freeze({routes,locate,summarize});
})();
