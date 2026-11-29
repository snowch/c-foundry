// Offline documentation reader. No compiler, guest, storage or network required.
(() => {
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pages=()=>window.C_MANUAL_PAGES||{};
  // mandoc's HTML fragment contains literal newlines around BR elements.
  // With pre-wrap they produce three visible line advances for one code
  // line. Normalize only redundant presentation markers, never source text,
  // indentation, real blank lines, inline emphasis or documentation links.
  function manualMarkup(page){
    const template=document.createElement('template');template.innerHTML=page.html;
    const root=template.content;
    for(const pre of root.querySelectorAll('pre'))for(const br of pre.querySelectorAll('br')){
      const before=br.previousSibling,after=br.nextSibling;
      // The HTML parser already consumed the first newline of a PRE.
      if(!before&&br.parentElement===pre&&after?.nodeType===Node.TEXT_NODE&&after.data.startsWith('\n')){
        after.data=after.data.slice(1);br.remove();
      }else if(before?.nodeType===Node.TEXT_NODE&&after?.nodeType===Node.TEXT_NODE&&before.data.endsWith('\n')&&after.data.startsWith('\n')){
        after.data=after.data.slice(1);br.remove();
      }
    }
    // Empty paragraph/BR spacers are redundant with the block margins.
    for(const p of root.querySelectorAll('p.Pp')){
      if(!p.textContent.trim()&&[...p.children].every(el=>el.tagName==='BR'))p.remove();
    }
    function neighbor(br,direction){
      let node=br[direction];
      while(node?.nodeType===Node.TEXT_NODE&&!node.textContent.trim())node=node[direction];
      return node;
    }
    for(const br of root.querySelectorAll('br')){
      if(br.closest('pre,p,td,th,li'))continue;
      const before=neighbor(br,'previousSibling'),after=neighbor(br,'nextSibling');
      if(before?.matches?.('pre,p')&&after?.matches?.('pre,p'))br.remove();
    }
    return template.innerHTML;
  }
  function entry(id){return window.lessonReferences?.manualKey(id);}
  function href(id){const key=entry(id);return key?'#/manual/'+key:'#/reference/'+id;}
  const online=link=>`<a href="${escape(link.url)}" target="_blank" rel="noopener noreferrer">${escape(link.title)} (online, internet required, new tab)</a>`;
  const attributesLink='<a href="#/reference/manual-attributes">attributes(7) — offline course explanation</a>';
  const attributesDemoSource="#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"pthread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef enum { NOT_RUN, OK, FORMAT_ERROR, WRITE_ERROR } Status;\n\ntypedef struct {\n    unsigned id, value;\n    char message[32];             // Each worker owns its own array.\n    size_t capacity;               // Logical limit within the owned array.\n    FILE *log;                    // Both workers share this stream.\n    pthread_mutex_t *gate;\n    Status status;\n} Job;\n\nstatic void *worker(void *arg) {\n    Job *job = arg;\n    if (job->capacity == 0 || job->capacity > sizeof job->message) {\n        job->status = FORMAT_ERROR;\n        return NULL;\n    }\n    int n = snprintf(job->message, job->capacity,\n                     \"id=%u value=%u\", job->id, job->value);\n    if (n < 0 || (size_t)n >= job->capacity) {\n        job->status = FORMAT_ERROR;\n        return NULL;              // No record is written after truncation.\n    }\n\n    CHECK(pthread_mutex_lock(job->gate));\n    // Keep the whole record together, not just each library call.\n    int written = fputs(\"log \", job->log) != EOF &&\n                  fputs(job->message, job->log) != EOF &&\n                  fputc('\\n', job->log) != EOF;\n    CHECK(pthread_mutex_unlock(job->gate));\n    job->status = written ? OK : WRITE_ERROR;\n    return NULL;\n}\n\nint main(void) {\n    FILE *log = tmpfile();\n    if (!log) { perror(\"tmpfile\"); return 1; }\n    pthread_mutex_t gate;\n    CHECK(pthread_mutex_init(&gate, NULL));\n    Job jobs[] = {\n        { .id = 1, .value = 42, .log = log, .gate = &gate },\n        { .id = 2, .value = 90, .log = log, .gate = &gate }\n    };\n    size_t capacity = 32;\n    pthread_t threads[2];\n    for (size_t i = 0; i < 2; ++i) {\n        jobs[i].capacity = capacity;\n        CHECK(pthread_create(&threads[i], NULL, worker, &jobs[i]));\n    }\n    for (size_t i = 0; i < 2; ++i)\n        CHECK(pthread_join(threads[i], NULL));\n\n    unsigned accepted = (jobs[0].status == OK) + (jobs[1].status == OK);\n    unsigned records = 0;\n    int failed = fflush(log) == EOF || fseek(log, 0, SEEK_SET) != 0;\n    char line[64];\n    while (!failed && fgets(line, sizeof line, log)) {\n        if (!strchr(line, '\\n') || fputs(line, stdout) == EOF) {\n            failed = 1;\n            break;\n        }\n        ++records;\n    }\n    if (ferror(log)) failed = 1;\n    if (fclose(log) == EOF) failed = 1;\n    CHECK(pthread_mutex_destroy(&gate));\n    if (failed) { fputs(\"log inspection failed\\n\", stderr); return 1; }\n    if (printf(\"accepted=%u records=%u\\n\", accepted, records) < 0)\n        return 1;\n    return accepted == 2 && records == 2 ? 0 : 1;\n}\n";
  const attributesGuide=()=>`<article class="manual-reader"><a href="#/manual">← C manual pages</a><h1 tabindex="-1">Course notes: attributes(7)</h1><p>This is an authored offline explanation of Linux library safety markings, not a copy of the original attributes(7) manual page. The bundled <a href="#/manual/printf.3">printf(3)</a> manual is from Linux man-pages 6.16. Its ATTRIBUTES table describes documented Linux/glibc interface contracts, not universal guarantees of ISO C17 or every C library.</p><h2>Read the table</h2><p>In the printf(3) table, locate the row listing printf, fprintf, sprintf, snprintf and their v-prefixed variants. Read the column headed Attribute, which says Thread safety, then Value, which says MT-Safe locale. A thread is a flow of execution inside a program; the concurrency lessons explain how threads share resources.</p><dl><dt><strong>MT-Safe</strong></dt><dd>The documented interface may be called in a multithreaded program under its stated conditions. This is about the library call, not automatic protection for every object the caller passes to it.</dd><dt><strong>MT-Unsafe</strong></dt><dd>Do not assume the interface is safe in a multithreaded program. Check the documented reasons and conditions instead of assuming that a lock around one call fixes every unsafe case.</dd><dt><strong>locale</strong></dt><dd>The Linux marking qualifies access to locale-dependent settings, such as formatting conventions. Do not change the shared global locale concurrently with calls that depend on it; set it before starting worker threads or follow the library's documented constraints. MT-Safe locale is not a guarantee for concurrent global locale changes.</dd></dl><h2>What MT-Safe does not promise</h2><ul><li>Two individually safe calls are not necessarily one indivisible operation. For example, two threads may each log a prefix and a message in separate calls; the calls can interleave.</li><li>A safe library function does not permit two threads to write to the same caller-owned formatting buffer without coordinating access. Use separate buffers or appropriate synchronization.</li><li>It does not promise output ordering, async-signal safety (calling from a signal handler), or database transaction isolation. Those have their own contracts.</li></ul><h2>Continue later</h2><p>Read <a href="#/chapter/threads/3">threads</a>, <a href="#/chapter/coordination/1">mutexes</a> and <a href="#/chapter/atomics/1">atomic operations</a> in Part 8 before writing concurrent logging or shared-buffer code. A successful run alone cannot establish thread safety.</p><details class="attributes-part8-exercise"><summary>Part 8 exercise: owned buffers and complete log records</summary><p>After those three lessons, predict the two complete records from the source below. This POSIX C example uses two live Job objects and a temporary stream; no existing learner file is modified. Each worker alone writes its own message array and status. snprintf checks the logical capacity inside that array before logging; a result at least as large as the capacity means the text was truncated, so no log record is attempted. Do not change the global locale while the workers run.</p><p>Both workers share one stream and one mutex. The protected region covers the prefix, message and newline together. Without that application-level region, even individually safe calls could produce a prefix from A, a prefix from B, then a message from A. That is a possible interleaving, not an executed data race or a measured trace. The shared stream is read only after both successful joins. A production database must also handle partial writes, file errors and persistence; this lock does not make a log durable, a sequence transactional, or a signal handler safe.</p><h3>Source: native/demos/thread-attributes.c</h3><pre id="attributes-demo-source">${escape(attributesDemoSource)}</pre><p>Open <a href="#/linux">Browser Linux</a> and wait for Linux is ready. Enter these commands in the terminal, then use your browser’s Back action to return to this note.</p><pre id="attributes-demo-command">cd ~/work/c-foundry<br>work=$(mktemp -d)<br>gcc -std=c17 -Wall -Wextra -Wpedantic -pthread native/demos/thread-attributes.c -o "$work/demo"<br>"$work/demo"</pre><p>Predict before running: which two log records can appear, how many records are accepted, and can you predict the order? The repeated checks below compare identities and whole records, not scheduler order. They use a POSIX compiler, not the inline browser compiler. The small CHECK macro exits the demonstration on a pthread failure; it is not a general recovery policy for a long-running service.</p><h3>Transfer: change a value and a capacity</h3><p>Predict the output if only the first value changes from 42 to 17. Then predict what happens if capacity is 8 instead of 32 in the original program. Will either worker attempt a write, and what should the final count and exit status be? Find the smallest capacity that fits each original message, including the terminating zero byte. Predict what happens at capacities 14 and 13. Run the independent checker, which compiles the original and literal edits in disposable directories and checks the complete lock region:</p><pre>python3 tools/check_thread_attributes.py --compiler gcc<br>python3 tools/check_thread_attributes.py --compiler clang</pre><details class="attributes-transfer-answer"><summary>Check the predictions</summary><p>Original: exactly <code>log id=1 value=42</code> and <code>log id=2 value=90</code> in either order, followed by <code>accepted=2 records=2</code> and status 0. Edited value: only the first record changes to <code>log id=1 value=17</code>. Capacity 8: both messages exceed the limit, so neither worker attempts a write. Expect <code>accepted=0 records=0</code> and status 1. Each original message contains 13 characters. Capacity 14 fits the characters and the terminating zero byte, so both records are accepted. Capacity 13 truncates and rejects both records.</p></details><p>For a new TinyDB logging operation, identify which fields belong to one worker and which resource needs the shared mutex. Explain why two whole log lines and a correct atomic count still do not establish the transaction or durability contract.</p></details><p>Return to <a href="#/chapter/first-program/6">Finding and reading C documentation</a>.</p><footer aria-label="Course note source"><p>Source for the explanation: ${online({url:'https://man7.org/linux/man-pages/man7/attributes.7.html',title:'Linux man-pages attributes(7)'})}. The source page describes the safety markings and locale condition; this course note paraphrases them. The original attributes(7) page is not included in the manual inventory.</p></footer></article>`;
  function render(key){
    const all=pages();
    if(!key||key==='3'){
      const section=key==='3'?'3':'all';
      const count=Object.values(all).filter(p=>section==='all'||p.section===section).length;
      return `<a href="#/chapter/first-program/6">← Finding and reading C documentation</a><article class="manual-reader"><h1 tabindex="-1">C manual pages</h1><p>These ${Object.keys(all).length} included Linux manual entries work offline after the course is saved. Section 3 describes C library functions; section 2 covers Linux system calls and section 7 gives general guidance. Search by function name, description, or a notation such as printf(3).</p><p>For library safety markings, read ${attributesLink} (not an imported manual page).</p><div class="manual-search-controls"><label for="manual-section-filter">Manual section<select id="manual-section-filter"><option value="all"${section==='all'?' selected':''}>All included sections</option><option value="3"${section==='3'?' selected':''}>3 — C library functions</option><option value="2">2 — Linux system calls</option><option value="7">7 — Overview and conventions</option></select></label><label for="manual-search">Find a manual page<input id="manual-search" type="search" placeholder="For example: printf, fgets, allocate" autocomplete="off"></label></div><p id="manual-count" role="status">${count} entries</p><ul id="manual-index">${Object.entries(all).map(([id,p])=>`<li data-manual-key="${escape(id)}" data-manual-section="${escape(p.section)}" data-manual-search="${escape((id+' '+p.summary).toLowerCase())}"${section!=='all'&&p.section!==section?' hidden':''}><a href="#/manual/${id}">${escape(p.name)}(${escape(p.section)})</a><p>${escape(p.summary)}</p></li>`).join('')}</ul><p><a href="manuals/NOTICE.md">Sources and licences</a></p></article>`;
    }
    const p=all[key];if(!p)return '<h1 tabindex="-1">Manual page not included</h1><p><a href="#/manual">Search the included C manual pages →</a></p>';
    return `<a href="#/manual">← C manual pages</a><article class="manual-reader"><h1 tabindex="-1">${escape(p.name)}(${escape(p.section)})</h1><p class="manual-scope">Included Linux manual. C17 is the teaching baseline; check STANDARDS for ISO C, POSIX and Linux extensions. These pages describe Linux/glibc; an extension may be unavailable in the inline compiler or Browser Linux’s musl library.</p>${key==='printf.3'?`<p class="manual-attributes-link">Reading ATTRIBUTES? ${attributesLink}.</p>`:''}${manualMarkup(p)}<footer aria-label="Manual source and licence"><p>Source: Linux man-pages 6.16 · <a href="manuals/source/${escape(key)}" download>Original source and copyright notice</a> · <a href="manuals/NOTICE.md">Licences and provenance</a></p></footer></article>`;
  }
  function reference(id){
    if(id==='manual-attributes')return attributesGuide();
    const included=entry(id);if(included)return render(included);
    const link=window.lessonReferences.catalog[id];if(!link)return '<h1 tabindex="-1">Reference not found</h1><p><a href="#/manual">C manual pages →</a></p>';
    const related=[];
    for(const chapter of COURSE.chapters)for(const topic of chapter.topics){
      const content=authoredLessons.content[chapter.id]?.topics[topic.id];if(!content)continue;
      if(lessonReferences.get(chapter,topic,content).links.some(ref=>ref.id===id))related.push({chapter,topic,content});
    }
    return `<article class="manual-reader"><a href="#/manual">C manual pages →</a><h1 tabindex="-1">Course notes: ${escape(link.title)}</h1><p>${escape(link.note)}</p><p>These excerpts are included with the course and work offline. Choose a lesson title to see its associated source, prepared input, and output.</p><details class="supplementary-references"><summary>Optional further reading (online)</summary><p>${online(link)}</p></details>${related.map(({chapter,topic,content})=>`<section><h2><a href="#/chapter/${chapter.id}/${topic.id}">${escape(topic.title)}</a></h2><p>${content.explanation}</p><p>${content.pitfall}</p><details><summary>Documentation question and answer</summary><p>${escape(lessonReferences.chapters[chapter.id].exercise.question)}</p><p>${escape(lessonReferences.chapters[chapter.id].exercise.answer)}</p></details></section>`).join('')}</article>`;
  }
  function filterIndex(){
    const search=document.getElementById('manual-search'),section=document.getElementById('manual-section-filter');
    if(!search||!section)return;
    const query=search.value.trim().toLowerCase();
    const notation=query.match(/^([a-z0-9_]+)\s*\(([237])\)$/)||query.match(/^([a-z0-9_]+)\.([237])$/);
    const command=query.match(/^man\s+([237])\s+([a-z0-9_]+)$/);
    const key=notation?notation[1]+'.'+notation[2]:command?command[2]+'.'+command[1]:null;
    let n=0;
    document.querySelectorAll('[data-manual-search]').forEach(li=>{
      const sectionMatches=section.value==='all'||li.dataset.manualSection===section.value;
      const textMatches=key?li.dataset.manualKey===key:li.dataset.manualSearch.includes(query);
      li.hidden=!(sectionMatches&&textMatches);
      if(!li.hidden)n++;
    });
    document.getElementById('manual-count').textContent=n===0?'No included entries match. Try another name or choose All included sections.':n===1?'1 entry':n+' entries';
    // Keep a filter with this history entry, not every visit from the header.
    if(location.hash==='#/manual'||location.hash==='#/manual/3'){
      try{history.replaceState({...history.state,manualFilter:{route:location.hash,section:section.value,query:search.value}},'');}catch(_){}
    }
  }
  function restoreIndex(){
    const search=document.getElementById('manual-search'),section=document.getElementById('manual-section-filter');
    if(!search||!section)return;
    const saved=history.state?.manualFilter;
    if(saved?.route===location.hash){
      if(['all','2','3','7'].includes(saved.section))section.value=saved.section;
      if(typeof saved.query==='string')search.value=saved.query;
    }
    filterIndex();
  }
  document.addEventListener('input',event=>{if(event.target.id==='manual-search')filterIndex();});
  document.addEventListener('change',event=>{if(event.target.id==='manual-section-filter')filterIndex();});
  const helpKey='c-foundry:help-practice:v1';
  function savedHelp(){try{return JSON.parse(localStorage.getItem(helpKey))||{};}catch(_){return {};}}
  function saveHelp(){const state=savedHelp();for(const id of ['help-prediction','help-failure','help-transfer',...errorFields,...attributeFields]){const el=document.getElementById(id);if(el)state[id]=el.value;}try{localStorage.setItem(helpKey,JSON.stringify(state));}catch(_){}}
  function sections(){const doc=new DOMParser().parseFromString(manualMarkup(pages()['printf.3']),'text/html');return [...doc.querySelectorAll('.manual-text>section.Sh')].map(section=>({id:section.querySelector('h2')?.id,title:section.querySelector('h2')?.textContent.replace(/\s+/g,' ').trim(),html:section.outerHTML})).filter(section=>section.id);}
  const starterPrompt = 'Run the starter to compare its count= line with your prediction.';
  const transferPrompt = 'Run your changed program, then inspect count= in Console.';
  function practice(){return `<section class="help-practice" aria-labelledby="help-goal"><h2 id="help-goal">1. Find printf’s return contract</h2><aside class="manual-section-callout" aria-label="Manual section numbers"><p><strong>Section 3 is for C library functions.</strong></p><p><code>printf(3)</code> is the C function’s manual; <code>printf(1)</code> is the shell command’s manual.</p></aside><p>Choose <strong>Open printf(3)</strong>. In <strong>Manual section</strong>, select <strong>RETURN VALUE</strong>. Read the first paragraph for successful printf calls and the last for errors. The middle paragraphs describe other functions; skip them for this exercise.</p><button type="button" id="help-open-manual" aria-expanded="false" aria-controls="help-manual">Open printf(3)</button><section id="help-manual" class="help-manual" hidden aria-label="printf manual"><div class="help-manual-controls"><div class="help-manual-toolbar"><strong>printf(3) · included manual</strong><button type="button" id="help-close-manual">Close manual</button></div><label for="help-manual-section">Manual section</label><select id="help-manual-section">${sections().map(s=>`<option value="${escape(s.id)}">${escape(s.title)}</option>`).join('')}</select></div><div id="help-manual-content" class="manual-reader"></div><p id="help-attributes-note" hidden>For the meaning of this table, read ${attributesLink}.</p><p class="supporting">Linux/glibc manual; check STANDARDS for ISO C and extensions. You can ignore unfamiliar pointer annotations for now.</p><footer class="supporting"><p>Source: Linux man-pages 6.16 · <a href="manuals/source/printf.3" download>Original source</a> · <a href="manuals/NOTICE.md">Sources and licences</a></p></footer></section><h2>2. Predict before running</h2><p>The first call prints <code>Hi!</code> followed by a newline. What value will that call return? Write the number returned by printf. Include the newline in your reasoning.</p><div class="help-answer-fields"><label for="help-prediction">Predicted character count<input id="help-prediction" type="number" min="0" step="1" inputmode="numeric"></label><label for="help-failure">On output or encoding failure<select id="help-failure"><option value="">Choose from the manual</option><option value="zero">Always zero</option><option value="negative">A negative value</option><option value="count">The requested character count</option></select></label></div><button type="button" id="help-check-contract">Check my reading</button><p id="help-contract-feedback" role="status"></p><p id="help-run-evidence" role="status">${starterPrompt}</p></section>`;}
  const errorDemoSource = "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n\nint main(void)\n{\n    errno = EBADF; /* Pretend a previous call left an error. */\n    int written = dprintf(STDOUT_FILENO, \"Hi!\\n\");\n    if (written < 0) {\n        perror(\"dprintf stdout\");\n        return 1;\n    }\n    printf(\"success=%d\\n\", written); /* Do not inspect errno on success. */\n\n    errno = 0; /* Only isolate this demonstration; dprintf does not require it. */\n    written = dprintf(-1, \"Hi!\\n\");\n    if (written >= 0) {\n        fprintf(stderr, \"Expected invalid descriptor to fail\\n\");\n        return 1;\n    }\n    int saved_error = errno; /* Save before reporting or cleanup. */\n    fprintf(stderr, \"dprintf failed: %s\\n\", strerror(saved_error));\n    if (saved_error != EBADF) {\n        return 1;\n    }\n    puts(\"failure=EBADF\");\n    return 0;\n}\n";
  const errorFields=['help-error-descriptor','help-error-overflow','help-error-stale'];
  function errors(){return `<section class="help-errors" aria-labelledby="help-errors-goal"><h2 id="help-errors-goal">5. Read ERRORS and decide what to do</h2><p>Use the <a href="#/manual/printf.3">included printf(3) manual</a>. NAME identifies the interfaces; SYNOPSIS gives the declarations and headers. Read RETURN VALUE first, then ERRORS to find documented reasons for failure, and STANDARDS to see which runtime contracts apply. In ERRORS, follow <a href="#/manual/write.2">write(2)</a> for related Linux I/O failures.</p><p>ISO C17 printf reports a negative value on an output or encoding error. errno (from &lt;errno.h&gt;) is an error indicator whose meaning depends on the documented call; do not assume every failure sets it under ISO C. INT_MAX (from &lt;limits.h&gt;) is the largest representable int. POSIX documents EOVERFLOW if the value to return exceeds INT_MAX, and EBADF is its invalid-file-descriptor error symbol for dprintf. POSIX dprintf writes to a file descriptor (an integer handle), not a FILE pointer; -1 is not valid. dprintf is not an ISO C17 function.</p><p>Check the documented return value before inspecting errno. A successful call may leave a previous nonzero errno or change it; its origin cannot be inferred from a successful result. A nonzero errno alone does not mean failure. For a failure whose POSIX contract sets errno, save it immediately if later reporting or cleanup might change it. Decide what to report or recover from the actual error, rather than retrying blindly.</p><div class="help-answer-fields"><label for="help-error-descriptor">POSIX dprintf(-1, ...) reports what?<select id="help-error-descriptor"><option value="">Choose an error</option><option value="bad">Negative; EBADF</option><option value="overflow">Negative, EOVERFLOW</option><option value="zero">Success; zero</option></select></label><label for="help-error-overflow">A POSIX printf would need to return a count mathematically greater than INT_MAX. What documented error applies?<select id="help-error-overflow"><option value="">Choose an error</option><option value="bad">EBADF</option><option value="overflow">EOVERFLOW</option><option value="wrap">Wrapped success</option></select></label><label for="help-error-stale">A POSIX formatted-output call returns 4 but errno is nonzero. What do you conclude?<select id="help-error-stale"><option value="">Choose the rule</option><option value="failure">Failure: nonzero errno</option><option value="success">Success; ignore errno</option><option value="retry">Retry until zero</option></select></label></div><button type="button" id="help-check-errors">Check error contracts</button><p id="help-errors-feedback" role="status"></p><p>Reason about EOVERFLOW without generating huge output or evaluating an overflowing C int expression. This is a documented limit, not a runnable huge-output example.</p><details class="help-posix-demo"><summary>Try the real POSIX success and failure in Browser Linux</summary><p>The inline browser runner targets C17/WebAssembly, not a guaranteed POSIX dprintf environment. Run this separate complete program in a supported POSIX environment such as Browser Linux (emulated Linux), or native Linux. The first call writes four characters despite the preset errno. Before the second call, the demo clears errno only to distinguish a newly recorded error from the earlier preset value. That reset is not required for dprintf. The second checks the negative result, saves errno, reports the error and verifies EBADF. Diagnostic wording from strerror can vary; the symbol is checked by the actual program.</p><pre><code id="help-errors-source">${escape(errorDemoSource)}</code></pre><p>From the course root, run:</p><pre><code>python3 tools/check_manual_errors.py --compiler gcc</code></pre><p>The checker runs the original program and an isolated source edit changing the first output to C% followed by a newline. Predict the edited successful count and the unchanged failure symbol before running. It never creates enormous output or replaces your saved files.</p><details><summary>Compare your edit prediction</summary><p>Expected: success=3, failure=EBADF.</p></details><p><a href="#/linux/first-program/${encodeURIComponent('man 3 printf')}">Open Browser Linux documentation practice</a>. If a manual is open, close it, then enter the checker command above in Command and choose Run. Return to this lesson to check your answer.</p><p>Continue later with <a href="#/chapter/larger-programs/5">interfaces and error reporting</a> and <a href="#/chapter/portable-c/9">stream errors and EOF</a>.</p></details></section>`;}
  const attributeFields=['help-attribute-value','help-attribute-claim'];
  function attributesPractice(){return `<section class="help-attributes" aria-labelledby="help-attributes-goal"><h2 id="help-attributes-goal">6. Read ATTRIBUTES</h2><p>Open printf(3) above and choose ATTRIBUTES in Manual section. Find the row that includes printf. Read the Attribute and Value columns: the table describes documented library safety properties, not the C17 language rules.</p><p>A thread is a flow of execution inside a program. For now, identify the value in the table; ${attributesLink} explains the marking and its locale condition. We return to thread safety in <a href="#/chapter/threads/3">Part 8</a>.</p><div class="help-answer-fields"><label for="help-attribute-value">Which value does printf have in this table?<select id="help-attribute-value"><option value="">Choose a value</option><option value="safe">MT-Safe locale</option><option value="unsafe">MT-Unsafe</option><option value="signal">AS-Safe</option></select></label><label for="help-attribute-claim">Which conclusion is justified by MT-Safe locale?<select id="help-attribute-claim"><option value="">Choose a claim</option><option value="call">Conditional safe call</option><option value="atomic">Two calls are atomic</option><option value="all">Every C library</option></select></label></div><button type="button" id="help-check-attributes">Check attributes</button><p id="help-attributes-feedback" role="status"></p><p>Do not change the shared global locale during concurrent locale-dependent calls, or assume that an MT-Safe call protects a shared caller buffer or makes a sequence of calls indivisible. Learn the synchronization rules before writing threaded code.</p></section>`;}
  function transfer(instruction){return `<section class="help-transfer"><h2>4. Apply the rule to a new string</h2><p>${escape(instruction)}</p><label for="help-transfer">Predicted return value for the changed first call<input id="help-transfer" type="number" min="0" step="1" inputmode="numeric"></label><p id="help-transfer-feedback" role="status">${transferPrompt}</p><details class="help-linux-extension"><summary>Use man in the Linux terminal</summary><p>Practise the same lookup with <code>man 3 printf</code>. The terminal has visible page buttons, a search field and <strong>Close manual · q</strong>. After closing the manual, run <code>man -k printf</code> to search the available names and descriptions. Return here to use the contract in your code.</p><a class="primary-link" href="#/linux/first-program/${encodeURIComponent('man 3 printf')}">Practise man in Linux →</a></details></section>`+errors()+attributesPractice();}
  function showSection(){const section=sections().find(s=>s.id===document.getElementById('help-manual-section').value);const host=document.getElementById('help-manual-content');if(!section||!host)return;host.innerHTML=section.html;document.getElementById('help-attributes-note').hidden=section.id!=='ATTRIBUTES';for(const a of host.querySelectorAll('a.permalink'))a.replaceWith(a.textContent);const panel=document.getElementById('help-manual');if(panel.getBoundingClientRect().top<0)panel.scrollIntoView({block:'start'});}
  document.addEventListener('click',event=>{
    if(event.target.id==='help-open-manual'){const el=document.getElementById('help-manual');el.hidden=false;event.target.setAttribute('aria-expanded','true');showSection();document.getElementById('help-manual-section').focus();}
    if(event.target.id==='help-close-manual'){document.getElementById('help-manual').hidden=true;const open=document.getElementById('help-open-manual');open.setAttribute('aria-expanded','false');open.focus();}
    if(event.target.id==='help-check-attributes'){
      const values=attributeFields.map(id=>document.getElementById(id).value),feedback=document.getElementById('help-attributes-feedback');
      if(values.some(value=>!value))feedback.textContent='Choose both answers using ATTRIBUTES and the offline explanation.';
      else if(values[0]!=='safe')feedback.textContent='Not yet. Find the printf row under Thread safety and read the entire Value, including locale.';
      else if(values[1]!=='call')feedback.textContent='Not yet. This is the documented library call contract with its conditions, not a universal C guarantee or a promise that multiple calls execute atomically.';
      else feedback.textContent='Correct. MT-Safe locale is the documented conditional thread-safety marking; it is not a guarantee of atomic multi-call operations or concurrent locale changes.';
      saveHelp();
    }
    if(event.target.id==='help-check-errors'){
      const values=errorFields.map(id=>document.getElementById(id).value),feedback=document.getElementById('help-errors-feedback');
      if(values.some(value=>!value))feedback.textContent='Choose all three answers. Read RETURN VALUE, ERRORS and STANDARDS in printf(3).';
      else if(values[0]!=='bad')feedback.textContent='Not yet. For dprintf, -1 is an invalid file descriptor. Read the EBADF entry and the negative failure indicator.';
      else if(values[1]!=='overflow')feedback.textContent='Not yet. EOVERFLOW means the mathematical return count exceeds INT_MAX. Do not try to produce that output.';
      else if(values[2]!=='success')feedback.textContent='Not yet. A nonnegative successful result is not a failure merely because errno is nonzero. You cannot infer where the errno value came from. Consult it after a documented failure that sets it.';
      else feedback.textContent='Correct. The invalid descriptor is EBADF, an unrepresentable POSIX return count is EOVERFLOW, and success is determined by the return value; ignore errno because its origin cannot be inferred.';
      saveHelp();
    }
    if(event.target.id==='help-check-contract'){
      const raw=document.getElementById('help-prediction').value,failure=document.getElementById('help-failure').value,feedback=document.getElementById('help-contract-feedback');
      if(raw===''||!failure)feedback.textContent='Enter a character count and choose a failure result first. Use RETURN VALUE in the manual.';
      else if(Number(raw)===4&&failure==='negative')feedback.textContent='Correct: H, i, ! and the newline are four transmitted characters. The string’s terminating null byte is not printed. Output or encoding failure returns a negative value. Now test the prediction with Run code below.';
      else feedback.textContent=(Number(raw)===5?'The terminating null byte is not transmitted. ':Number(raw)===0?'printf reports transmitted characters on success; it does not always return zero. ':'Count H, i, ! and the newline. ')+(failure!=='negative'?'Read the failure rule in RETURN VALUE too. ':'')+'Revise your prediction, then check again.';
      saveHelp();
    }
  });
  document.addEventListener('change',event=>{if(event.target.id==='help-manual-section')showSection();if(['help-prediction','help-failure','help-transfer',...errorFields,...attributeFields].includes(event.target.id))saveHelp();});
  document.addEventListener('input',event=>{if(['help-prediction','help-transfer'].includes(event.target.id))saveHelp();});
  window.addEventListener('c-foundry:route',()=>{const state=savedHelp();for(const id of ['help-prediction','help-failure','help-transfer',...errorFields,...attributeFields]){const el=document.getElementById(id);if(el&&state[id]!==undefined)el.value=state[id];}});
  function resetRunEvidence(lessonId) {
    if (lessonId !== 'example-first-program-6') return;
    const starterEvidence = document.getElementById('help-run-evidence');
    const transferEvidence = document.getElementById('help-transfer-feedback');
    if (starterEvidence) starterEvidence.textContent = starterPrompt;
    if (transferEvidence) transferEvidence.textContent = transferPrompt;
  }
  window.addEventListener('c-foundry:program-start', ({detail: run}) => resetRunEvidence(run?.lessonId));
  window.addEventListener('c-foundry:program-run', ({detail: run}) => {
    if (run?.lessonId !== 'example-first-program-6') return;
    const starterEvidence = document.getElementById('help-run-evidence');
    const transferEvidence = document.getElementById('help-transfer-feedback');
    if (!starterEvidence || !transferEvidence) return;

    const starter = window.PART_ONE['first-program'].topics['6'];
    const transferCode = starter.code.replace('Hi!', 'C%%');
    const original = run.code === starter.code && run.output === starter.expected;
    const changed = run.code === transferCode && run.output === 'C%\ncount=3';

    starterEvidence.textContent = starterPrompt;
    transferEvidence.textContent = transferPrompt;
    if (!(original || changed)) {
      const lines = String(run.output ?? '').split(/\r?\n/).filter(line => /^count\s*=/.test(line.trim()));
      const match = lines.length === 1 && lines[0].trim().match(/^count\s*=\s*([+-]?\d+)$/);
      if (!match) {
        transferEvidence.textContent = 'Console does not show one unambiguous count= integer for this run.';
        return;
      }
      const observed = match[1];
      const showsStarterOutput = run.output === starter.expected;
      const evidence = showsStarterOutput ? starterEvidence : transferEvidence;
      const prediction = document.getElementById(showsStarterOutput ? 'help-prediction' : 'help-transfer').value;
      const comparison = prediction === '' ? '' : Number(prediction) === Number(observed)
        ? ' Your prediction matches this displayed number.'
        : ' You predicted ' + prediction + '.';
      evidence.textContent = 'Console shows count=' + observed + '.' + comparison +
        ' This edited program was not verified against the documented example; check what its count= line represents.';
      return;
    }

    const evidence = original ? starterEvidence : transferEvidence;
    const prediction = document.getElementById(original ? 'help-prediction' : 'help-transfer').value;
    const count = original ? 4 : 3;
    const result = prediction === '' ? `Console shows count=${count}.`
      : Number(prediction) === count ? `Your prediction matches Console: count=${count}.`
      : `You predicted ${prediction}; Console shows count=${count}.`;
    const explanation = original
      ? 'The original call wrote three visible characters and one newline.'
      : 'C, one percent sign and a newline make three characters. %% writes one percent sign.';
    evidence.textContent = result + ' ' + explanation;
  });

  window.cManuals={entry,href,render,reference,practice,transfer,refreshIndex:filterIndex,restoreIndex};
})();
