/* Proposed NE5 lesson data, not wired to a primary editor or guest. */
(() => {
  const edit = (anchor, instruction) => Object.freeze({anchor, instruction});
  const route = (file, prediction, edits, explain, workspaceCheck = '', separate = []) =>
    Object.freeze({file, prediction, edits: Object.freeze(edits), explain, workspaceCheck,
      separate: Object.freeze(separate)});
  const routes = Object.freeze({
    'atomics-1':route('main.c',
      'Four workers each increment 250 times instead of 1000. Predict both joined totals and the unchanged separate-load/store and indivisible fetch-add pair results.',
      [edit('unsigned each = 1000;', 'Change only each to 250; keep the two memory orders and the pair comparison.')],
      'Four completed workers contribute 1000 increments to each independent run. The barrier makes both separate loads see zero before either store, so each stores 1; indivisible fetch-add instead returns 0 and 1. The prior values are sorted, not a schedule trace. All these accesses are atomic; totals do not establish ordinary payload publication, lock-free implementation or speed.'),
    'atomics-2':route('main.c',
      'Predict the previous and installed value after a different exchange, and the impossible-pair count across the unchanged 40 sequentially consistent trials.',
      [edit('atomic_init(&state, 0);', 'Change only the exchange state initializer to 2, not either trial variable.'),
       edit('atomic_exchange(&state, 7)', 'Change the exchange argument to 9.')],
      'The single-thread exchange returns the old value. Default sequentially consistent stores and loads have one total order respecting the required per-thread order: both reads seeing zero would imply a cycle. Actual joined trials check that invariant, not a frequency or memory hardware timing claim.',
      '', [edit('unsigned trials = 40, both_zero = 0;', 'In a fresh starter draft, change trials to 10. Do not change the operations or ordering.')]),
    'atomics-3':route('main.c',
      'Predict both ordinary payload values after publication when the writer sets value to 17. Which synchronization must remain before both reads?',
      [edit('payload.value = 42;', 'Change the payload value to 17; keep the release store and acquire observation exactly as shipped.')],
      'The successful acquire observes the release publishing both prior ordinary writes. The join comes after those reads in the starter. A separate valid variant joins before reading either field instead; do not weaken the flag synchronization on the original path.',
      '', [edit('while (!atomic_load_explicit(&ready, memory_order_acquire))\n        sched_yield();\n    int value = payload.value, twice = payload.twice;\n    CHECK(pthread_join(writer, NULL));',
        'In a fresh starter draft, replace this full block with CHECK(pthread_join(writer, NULL)); followed by int value = payload.value, twice = payload.twice;. Join first, then read; no polling.')]),
    'atomics-4':route('main.c',
      'Predict the local volatile count when its own loop executes five times and the unchanged joined atomic total.',
      [edit('for (unsigned i = 0; i < 3; ++i)', 'Change the local-loop bound to 5; leave the atomic workers untouched.')],
      'The volatile variable is local to one thread in this program; volatile neither makes a conflicting access atomic nor synchronizes threads. The joined counter uses atomic fetch-add separately. No ordinary concurrent race is needed.'),
    'multi-client-1':route('main.c',
      'Predict the six reply IDs and session labels, scheduled count, owner total, and exactly-once/session-order flags. Which output is independent of the order the two producers happen to run?',
      [edit('enum { WORK_ITEMS = 8 };', 'Change WORK_ITEMS to 6; retain both producers, the one owner, and close after producer joins.')],
      'IDs 1 through 6 sum to 21. Replies are recorded by ID and printed in that order after joins; the printed order is not the observed global arrival order. Each producer submits its own IDs in order, and the owner verifies its actual received sequence per session. No fairness, starvation or throughput guarantee follows.'),
    'multi-client-3':route('queue.h',
      'Predict which quantity changes when simultaneous pending capacity falls to 2. Predict every full, timed-out, closed, FIFO, drain, space and retry-ledger flag.',
      [edit('WORK_CAP = 4', 'In queue.h, change only WORK_CAP to 2. Rebuild main.c, queue.c and admission.c together against this draft header.')],
      'With the queue mutex held, try_admit immediately returns FULL if the queue is open and full. admit_until may instead wait while open and full; it can admit if space opens, and returns TIMED_OUT if the deadline expires and the queue remains open and full. A closed queue rejects new entries; previously queued IDs can drain in FIFO order. With space already available in an open queue, even an expired deadline can admit immediately. Admission timeout is not a lost response after admission: this separate in-memory ledger replays an old reply without applying again and rejects conflicting or invalid IDs preserving state. It is not persistent deduplication, remote delivery or crash durability.',
      'Optional separate native Linux host workspace: python3 tools/check_admission.py --compiler gcc (or clang if installed) checks actual controlled future-deadline waits and injected non-timeout errors. It previously timed out in Browser Linux; do not add to the primary lesson or weaken it. The original immediate-expired bounded cases above are real calls, not this observer.',
      [edit('WORK_CAP = 4','In a fresh starter draft, try 1. Capacity must remain positive; a zero capacity build is rejected by the header static assertion.')]),
    'isolation-1':route('main.c',
      'Predict the 2000 paired observations and final balances when starting at 90,10. Then predict the mixed total under two separate read acquisitions versus a single paired read after the controlled transfer.',
      [edit('Account account={.a=100,.b=0};', 'Change the starting balances to .a=90,.b=10. Keep every lock and unlock in place.')],
      'Two readers each observe a complete pair with a shared lock; an exclusive writer alternates full transfers and returns to the start after 1000 operations. The later controlled main-thread sequence reads 90 first and 11 later, giving 101 even though both individual reads are locked; one paired acquisition sees 89,11, total 100. These are actual lock intervals, not a scheduler trace, starvation/fairness proof or deliberate C race.')
  });
  // Exact file and unique source anchor. Never mutate or infer a changed anchor.
  function locate(id, sourcePath, source, step=0, separate=false) {
    if (!Object.hasOwn(routes, id) || !Number.isInteger(step) || step < 0 || typeof separate !== 'boolean') return null;
    const entry = routes[id];
    const selected = entry[separate ? 'separate' : 'edits'][step];
    if (!selected || sourcePath !== 'native/examples/'+id+'/'+entry.file || typeof source !== 'string') return null;
    const start = source.indexOf(selected.anchor);
    if (start < 0 || source.indexOf(selected.anchor, start+1) !== -1) return null;
    return {start, end:start+selected.anchor.length, line:source.slice(0,start).split('\n').length};
  }
  const parsers = {
    'atomics-1':[/^relaxed_total=(\d+) seq_cst_total=(\d+) expected=(\d+)\nseparate_total=(\d+) separate_loaded=(\d+,\d+)\nrmw_total=(\d+) rmw_previous=(\d+,\d+)\n$/, ['Relaxed total','Sequential total','Expected','Separate total','Loaded values (sorted)','RMW total','RMW previous (sorted)']],
    'atomics-2':[/^previous=(\d+) current=(\d+)\nsc_trials=(\d+) both_zero=(\d+)\n$/, ['Previous','Current','SC trials','Both zero']],
    'atomics-3':[/^published=(-?\d+) twice=(-?\d+)\n$/, ['Published','Twice']],
    'atomics-4':[/^local_volatile=(\d+) atomic_total=(\d+)\n$/, ['Local volatile','Atomic total']],
    'multi-client-1':[/^replies_by_id=(\d+:\d+(?:,\d+:\d+)*)\nclients=(\d+) scheduled=(\d+) unique=([01]) session_order=([01]) replies_match=([01]) owner_total=(-?\d+)\n$/, ['Replies by ID (sorted)','Clients','Scheduled','Unique','Session order','Replies match','Owner total']],
    'multi-client-3':[/^queue_bound=(\d+) full=([01]) timed_out=([01]) closed=([01]) fifo=([01]) drained=([01])\nopen_try=([01]) open_expired=([01])\nfirst=([01]) next=([01]) replay_old_reply=([01]) conflict_preserved=([01]) invalid_preserved=([01]) state=(-?\d+)\n$/, ['Queue bound','Full','Timed out','Closed','FIFO','Drained','Open try','Open expired','First','Next','Replay old reply','Conflict preserved','Invalid preserved','State']],
    'isolation-1':[/^observations=(\d+) consistent=([01]) final_a=(-?\d+) final_b=(-?\d+) final_total=(-?\d+)\nseparate_reads=(-?\d+,-?\d+) mixed_total=(-?\d+) paired_after=(-?\d+,-?\d+) paired_total=(-?\d+)\n$/, ['Observations','Consistent','Final a','Final b','Final total','Separate reads (controlled)','Mixed total','Paired after (controlled)','Paired total']]
  };
  // Presentation only: report actual successful, complete output. This is not
  // an oracle or pass badge: changed values (including wrong results) stay visible.
  function summarize(id, run) {
    const parser = Object.hasOwn(parsers, id) ? parsers[id] : null;
    if (!parser || run?.exit !== 0 || run.timedOut !== false || run.cancelled !== false ||
        run.stdoutTruncated !== false || run.stderrTruncated !== false || run.stderr !== '' ||
        typeof run.stdout !== 'string') return null;
    const match = parser[0].exec(run.stdout);
    if (!match || match[0] !== run.stdout) return null;
    return parser[1].map((label,i)=>label+': '+match[i+1]).join(' · ');
  }
  globalThis.nativeNE5Routes = Object.freeze({routes, locate, summarize});
})();
