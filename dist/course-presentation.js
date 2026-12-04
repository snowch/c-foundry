// Copyright © 2026 Christopher Snow. Course → part → chapter → lesson.
// Navigation preserves existing URLs, completion keys and editor/workspace stores.
(() => {
  const $ = (id) => document.getElementById(id);
  const escape = (text) =>
    String(text).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const button = $("course-menu-button"),
    row = document.createElement("section");
  row.className = "course-navigation";
  row.innerHTML =
    '<div class="course-location"><span id="course-control-slot"></span><p id="course-row-progress" role="status"></p><nav id="course-breadcrumbs" aria-label="Course location"></nav></div><div id="course-contents" hidden></div>';
  document.querySelector("main").before(row);
  $("course-control-slot").append(button);
  button.innerHTML = "Course contents " + materialSymbol("expand_more");
  button.setAttribute("aria-controls", "course-contents");
  const star = document.querySelector(".github-star");
  star.textContent = "Source";
  document.querySelector(".copyright-notice").append(star);
  const brand = document.querySelector(".brand");
  brand.href = "#/course";
  brand.lastElementChild.textContent = "C Foundry";
  brand.lastElementChild.insertAdjacentHTML(
    "beforeend",
    "<small>C17 programming</small>",
  );
  const summaries = [
    "Write and run small C programs, read documentation, and explain values, branches, loops, functions, arrays and strings.",
    "Trace pointers, manage allocated memory, organize structured data, and read and write files.",
    "Compare how algorithms grow with input size, then implement searching, sorting and recursion.",
    "Build and test lists, queues, hash tables, trees, heaps and graphs in C.",
    "Build bounded TinyDB components for rows, parsing, query execution and persistence.",
    "Extend the database models with pages, indexes, query planning and recovery checks.",
    "Investigate C standards, numeric limits, portable formats, advanced declarations, owned objects and typed interfaces.",
    "Use Browser Linux to observe real POSIX processes and descriptor I/O, and coordinate C threads with locks, condition variables and atomic operations.",
    "Trace SIMD lanes, inspect compiler choices, check bounded reductions, and apply data layout, selection and guarded dispatch.",
    "Verify equivalent C work, inspect compiler effects and locality, then distinguish counters, scaling and intensity models from optional native evidence.",
    "Begin with copied columns in your TinyDB application, then explore multiple clients, isolation, snapshots and storage maintenance.",
  ];
  const compactSummaries = [
    "Programs, documentation, values, loops, functions, arrays and strings.",
    "Pointers, allocation, structs and files.",
    "Complexity, searching, sorting and recursion.",
    "Lists, queues, hash tables, trees, heaps and graphs.",
    "Rows, parsing, queries and persistence.",
    "Pages, indexes, query planning and recovery.",
    "C standards, numeric limits, portability and advanced interfaces.",
    "Threads, locks, condition variables and atomics.",
    "Lanes, compiler evidence, bounds, reductions, data layout, selection and guarded dispatch.",
    "Correctness, compiler evidence, locality, counters, scaling and modeled resource bounds.",
    "Copied columns, richer queries, isolation, snapshots and storage maintenance.",
  ];
  const companionCourses = [
    ["Systems From Scratch", "https://snowch.github.io/computer-systems/", "Connect C to machine execution and performance.", "Suggested after Part 1."],
    ["C Linux Systems Lab", "https://snowch.github.io/c-linux-systems-lab/", "Explore files, processes, memory and threads.", "Suggested after Part 2."],
    ["C Network Programming Lab", "https://snowch.github.io/c-network-programming-lab/", "Learn sockets, TCP, UDP and message framing.", "Suggested after Part 2."],
    ["xv6 Lab", "https://snowch.github.io/xv6-lab/", "Read and explore a small teaching operating system in C.", "Suggested after Part 1."],
    ["Introduction to Linux Device Drivers in C", "https://snowch.github.io/c-linux-device-driver-lab/", "Explore kernel interfaces with synthetic devices.", "Suggested after C Linux Systems Lab."],
  ];
  function companions() {
    return '<section class="course-companions" aria-labelledby="companion-heading"><h2 id="companion-heading">Companion courses</h2><p>Optional C-based courses. Online links open in a new tab; they are not included in C Foundry’s offline copy or progress.</p><div class="companion-grid">' +
      companionCourses.map(([title,href,summary,prep],i)=>`
        <article class="companion-card"><a class="companion-link" href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-labelledby="companion-title-${i}" aria-describedby="companion-details-${i} companion-status-${i}">
          <h3 id="companion-title-${i}">${escape(title)}</h3>
          <p id="companion-details-${i}">${escape(summary)} ${escape(prep)}</p>
          <p class="companion-status" id="companion-status-${i}">Online · new tab</p>
        </a></article>`).join("") +
      '</div></section>';
  }
  const courseParts = COURSE.parts.map((title, index) => {
    const chapters = COURSE.chapters
      .filter((c) => c.part === index && c.status === "ready")
      .map((c) => ({
        id: c.id,
        number: c.number,
        title: c.title,
        href: "#/chapter/" + c.id,
        lessons: c.topics.map((t, i) => ({
          id: c.id + "/" + t.id,
          title: t.title,
          number: i + 1,
          href: "#/chapter/" + c.id + "/" + t.id,
          chapter: c,
        })),
      }));
    return {
      id: String(index + 1),
      number: index + 1,
      total: COURSE.parts.length,
      title,
      href: "#/part/" + (index + 1),
      summary: summaries[index] || title,
      compactSummary: compactSummaries[index],
      requirement: index === 8 ? "Assumes arrays and unsigned arithmetic from Part 1, alignment from Part 2, and C guarantees from Part 7." : index === 9 ? "Assumes C arrays, defined arithmetic, compiler and machine-model evidence, and SIMD (Part 9). Establish correctness before timing." : index === 10 ? "Build on TinyDB checkpoints 1–8 (Parts 5–6), concurrency (Part 8), SIMD (Part 9) and performance experiments (Part 10). Start with the copied-column checkpoint." : index
        ? "Assumes the material in Part " + index + ": " + COURSE.parts[index - 1] + "."
        : "No previous programming experience required.",
      chapters,
      lessons: chapters.flatMap((c) => c.lessons),
    };
  });
  const done = (id) => lessonCompletion.isDone(id);
  let savedLast;
  const last = () => {
    try {
      return localStorage.getItem("c-foundry:hub:last-lesson") || savedLast;
    } catch {
      return savedLast;
    }
  };
  function remember(id) {
    savedLast = id;
    try {
      localStorage.setItem("c-foundry:hub:last-lesson", id);
    } catch {}
  }
  // A learning-path entry is a link to accepted content, not a second reading.
  // Titles and embedded anchors come from the actual model metadata; checkpoint
  // titles and IDs come from their existing headings. Only grouping is authored here.
  const machineGroups = [
    ["fundamentals","C source, data and instructions",["build","width","pointer","stride","layout","call"]],
    ["execution","CPU execution and scheduling",["branch","loop","predictor","pipeline","simd"]],
    ["memory","Memory hierarchy and virtual addresses",["locality","cache-geometry","virtual","tlb"]],
    ["multicore","Multicore, coherence and ordering",["coherence"]]
  ].map(([id,title,keys])=>({id,title,entries:keys.flatMap(key=>{
    const spec=window.cMachine?.slices?.[key];
    if(!spec)return [];
    return [{key,title:spec.title+(key==="pipeline"?" · out-of-order execution and retirement":""),href:"#/architecture/"+key,anchor:spec.anchor}];
  })}));
  const multicore=window.cMulticore;
  // The accepted introduction already names the multicore destination.
  // Reuse its link text without rendering or mounting the multicore models.
  const machineIntro=document.createElement("template");
  if(multicore&&window.cMachine)machineIntro.innerHTML=window.cMachine.render();
  const multicoreTitle=machineIntro.content.querySelector('a[href="#/architecture/multicore"]')?.textContent;
  const multicoreEntries=Object.entries(multicore?.specs||{}).map(([key,spec])=>({
    key,title:(key==="contexts"?"SMT: ":"")+spec.title,href:"#/architecture/multicore",anchor:spec.anchor
  }));
  const modelEntries=[...machineGroups.flatMap(g=>g.entries),...multicoreEntries];
  const checkpoints=[...document.querySelectorAll("#capstone-view .capstone-checkpoint h2[id]")].map(heading=>({
    title:heading.textContent,href:"#/capstone/"+heading.id
  }));
  function learningPathHtml(){
    const architecture=window.cMachine;
    const groups=machineGroups.filter(g=>g.entries.length||g.id==="multicore"&&multicoreEntries.length);
    const embeddedLink=entry=>{
      const [chapterId,topicId]=entry.anchor.split("/");
      const chapter=COURSE.chapters.find(c=>c.id===chapterId),topic=chapter?.topics.find(t=>t.id===topicId);
      return '<a class="learning-prerequisite" href="#/chapter/'+escape(entry.anchor)+'">C lesson: '+escape(topic?.title||entry.anchor)+'</a>';
    };
    const arch=architecture?'<details class="learning-path" data-learning-path="architecture"><summary>Computer architecture · machine execution</summary><p>Explore the models alongside their C lessons. Model checks are separate from reading progress.</p><a data-path-destination href="#/architecture">'+escape(architecture.introduction.title)+'</a>'+
      groups.map(g=>'<details class="learning-path-group" data-path-group="'+g.id+'"><summary>'+escape(g.title)+'</summary><ul>'+g.entries.map(e=>'<li><a data-path-destination href="'+e.href+'">'+escape(e.title)+'</a>'+embeddedLink(e)+'</li>').join("")+
        (g.id==="multicore"&&multicoreEntries.length?'<li><a data-path-destination href="#/architecture/multicore">'+escape(multicoreTitle)+'</a><ul>'+multicoreEntries.map(e=>'<li><a href="#/chapter/'+escape(e.anchor)+'">'+escape(e.title)+' (embedded C lesson)</a></li>').join("")+'</ul></li>':"")+'</ul></details>').join("")+
      '<p><a href="#/part/9">SIMD in C: foundations and applications (Part 9)</a></p></details>':"";
    const project=checkpoints.length?'<details class="learning-path" data-learning-path="tinydb"><summary>Your learner-owned TinyDB project</summary><p>Follow the cumulative project in Browser Linux. These links do not mark readings or checkpoints complete.</p><a data-path-destination href="#/capstone">TinyDB project overview</a><ol>'+checkpoints.map(c=>'<li><a data-path-destination href="'+escape(c.href)+'">'+escape(c.title)+'</a></li>').join("")+'</ol></details>':"";
    return '<section class="learning-paths" aria-label="Learning paths"><h2>Learning paths</h2>'+arch+project+'</section>';
  }
  // Search the actual current course destinations, not a separate curriculum.
  // A small, explicit synonym/prerequisite map connects concepts whose source
  // titles use different words. Links remain optional retrieval, not gates.
  const conceptAliases={
    "#/chapter/pointers":"pointer stride address arithmetic",
    "#/chapter/pointers/3":"pointer stride byte offset array index",
    "#/architecture/stride":"pointer stride array indexing byte offset",
    "#/chapter/structured-data/3":"pointer stride struct padding alignment sizeof",
    "#/architecture/layout":"pointer stride struct record alignment",
    "#/chapter/execution/2":"predicate mask where filter selected rows",
    "#/architecture/simd":"predicate mask lanes selection where filter",
    "#/chapter/simd-memory":"predicate mask safe bounds alignment",
    "#/chapter/simd-memory/2":"predicate mask lane filter",
    "#/chapter/simd-selection":"predicate mask stable selection gather",
    "#/chapter/simd-selection/1":"predicate mask stable row position",
    "#/chapter/simd-selection/2":"predicate mask gather selected ids aggregation",
    "#/chapter/recovery":"recovery transactions WAL crash",
    "#/chapter/recovery/4":"recovery WAL write ahead log",
    "#/chapter/recovery/5":"recovery replay interrupted write crash",
    "#/capstone/tinydb-checkpoint-seven":"recovery replay transactions WAL",
    "#/chapter/first-program/3":"printf format output",
    "#/chapter/first-program/6":"printf documentation manual return value",
    "#/manual":"manual documentation man reference"
  };
  const conceptPrep={
    "#/chapter/first-program/6":["#/chapter/first-program/3"],
    "#/chapter/structured-data/3":["#/chapter/pointers/3"],
    "#/architecture/stride":["#/chapter/pointers/3"],
    "#/architecture/layout":["#/chapter/structured-data/3"],
    "#/architecture/simd":["#/chapter/execution/2"],
    "#/chapter/simd-memory/2":["#/chapter/execution/2","#/chapter/simd-lanes/2"],
    "#/chapter/simd-selection/1":["#/chapter/simd-memory/2"],
    "#/chapter/simd-selection/2":["#/chapter/simd-selection/1"],
    "#/capstone/tinydb-checkpoint-seven":["#/chapter/recovery/4","#/capstone/tinydb-checkpoint-six"]
  };
  const searchEntries=new Map();
  const addSearch=(href,title,kind,context="")=>{
    if(!title||searchEntries.has(href))return;
    searchEntries.set(href,{href,title,kind,context,aliases:conceptAliases[href]||""});
  };
  for(const part of courseParts){
    addSearch(part.href,part.title,"Part","Part "+part.number);
    for(const chapter of part.chapters){
      addSearch(chapter.href,chapter.title,"Chapter","Part "+part.number+" · Chapter "+chapter.number);
      for(const lesson of chapter.lessons)addSearch(lesson.href,lesson.title,"Reading",chapter.title+" · Lesson "+lesson.number);
      for(const practice of authoredLessons.practices(COURSE.chapters.find(c=>c.id===chapter.id)))addSearch(practice.href,practice.title,"Practice",chapter.title);
    }
  }
  if(window.cMachine)addSearch("#/architecture",window.cMachine.introduction.title,"Subject","Machine execution");
  for(const group of machineGroups)for(const entry of group.entries)addSearch(entry.href,entry.title,"Subject",group.title);
  if(multicoreTitle)addSearch("#/architecture/multicore",multicoreTitle,"Subject","Multicore, coherence and ordering");
  addSearch("#/capstone","TinyDB project overview","Project");
  for(const checkpoint of checkpoints)addSearch(checkpoint.href,checkpoint.title,"Project","Learner-owned TinyDB");
  addSearch("#/manual","C library manuals","Reference","Offline documentation");
  addSearch("#/workspace","Command workspace","Workspace","Independent C programs");
  addSearch("#/linux","Browser Linux","Workspace","Native C tools");
  const MAX_SEARCH_CHARS=120,MAX_SEARCH_TERMS=12;
  const normalizeSearch=value=>String(value).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  // Bound raw input before normalization; repeated words do not multiply the
  // fixed corpus scan or alter result ordering. Distinct overlong queries ask
  // for refinement rather than quietly dropping terms.
  const searchTerms=query=>[...new Set(normalizeSearch(query.slice(0,MAX_SEARCH_CHARS)).split(" ").filter(Boolean))];
  function searchCourse(terms){
    const normalized=terms.join(" ");
    if(!terms.length)return [];
    const matches=words=>terms.every(term=>words.some(word=>word.startsWith(term)));
    return [...searchEntries.values()].map(entry=>{
      const title=normalizeSearch(entry.title),aliases=normalizeSearch(entry.aliases),context=normalizeSearch(entry.context);
      const all=(title+" "+aliases+" "+context).split(" ");
      if(!matches(all))return null;
      const rank=title===normalized?0:aliases.includes(normalized)?1:matches(title.split(" "))?2:matches(aliases.split(" "))?3:4;
      return {entry,rank};
    }).filter(Boolean).sort((a,b)=>a.rank-b.rank).map(x=>x.entry);
  }
  function searchMarkup(){
    return '<form id="course-search" role="search" aria-label="Search course contents"><label for="course-search-input">Find a concept or lesson</label><div class="course-search-controls"><input id="course-search-input" type="search" autocomplete="off" maxlength="'+MAX_SEARCH_CHARS+'" placeholder="e.g. pointer stride, predicate mask" aria-controls="course-search-results"><button type="button" id="course-search-clear">Clear</button></div><p id="course-search-status" role="status"></p><ol id="course-search-results" hidden></ol></form>';
  }
  function updateSearch(){
    const input=$("course-search-input"),results=$("course-search-results"),status=$("course-search-status"),browse=$("course-outline-browse");
    if(!input)return;
    // maxlength handles ordinary typing/paste; also clamp a value supplied
    // programmatically before doing any normalization or search work.
    if(input.value.length>MAX_SEARCH_CHARS)input.value=input.value.slice(0,MAX_SEARCH_CHARS);
    const query=input.value.trim(),active=!!query,atLimit=input.value.length===MAX_SEARCH_CHARS;
    browse.hidden=active;results.hidden=!active;
    if(!active){results.replaceChildren();status.textContent="";return;}
    const terms=searchTerms(query),notice=atLimit?"Search limited to "+MAX_SEARCH_CHARS+" characters. ":"";
    if(terms.length>MAX_SEARCH_TERMS){
      results.replaceChildren();
      status.textContent=notice+"Use up to "+MAX_SEARCH_TERMS+" different words. Shorten or clear your search.";
      return;
    }
    const matches=searchCourse(terms),visible=matches.slice(0,20);
    status.textContent=notice+(!matches.length?"No matching topics. Try a different concept or clear search.":matches.length>20?"Showing 20 of "+matches.length+" matches. Narrow your search.":matches.length+" "+(matches.length===1?"match":"matches"));
    results.innerHTML=visible.map(entry=>{
      const prep=(conceptPrep[entry.href]||[]).map(href=>searchEntries.get(href)).filter(Boolean);
      return '<li><a class="course-search-destination" href="'+escape(entry.href)+'"><strong>'+escape(entry.title)+'</strong><small>'+escape(entry.kind+(entry.context?" · "+entry.context:""))+'</small></a>'+
        (prep.length?'<div class="course-search-prep"><span>Review first (optional):</span> '+prep.map(p=>'<a href="'+escape(p.href)+'">'+escape(p.title)+'</a>').join(' · ')+'</div>':'')+'</li>';
    }).join("");
  }
  function resetSearch(){
    if($("course-search-input")){$("course-search-input").value="";updateSearch();}
  }
  function chapterModels(chapter){
    const entries=modelEntries.filter(e=>e.anchor.split("/")[0]===chapter.id);
    return entries.length?'<div class="chapter-model-links"><strong>Machine topics in this chapter</strong>'+entries.map(e=>'<a href="'+e.href+'">'+escape(e.title)+'</a>').join("")+'</div>':"";
  }
  const initialResume = $("course-start-link").getAttribute("href"),
    initialContinue = $("course-start-link").textContent.includes("Continue");
  const cover = $("curriculum-view").querySelector(".course-cover"),
    choices = $("curriculum-view").querySelector(".course-outline"),
    art = cover.querySelector("figure");
  choices.innerHTML =
    '<div class="hub-heading"><h2 id="course-outline-title" tabindex="-1">Choose a part</h2><p id="hub-count"></p></div><p class="course-hierarchy-note">New to C? Start with Part 1 and work through the parts in order.</p><div class="foundry-lab-grid" id="course-cards"></div>' + learningPathHtml() + companions();
  const partPage = document.createElement("section");
  partPage.id = "foundry-lab-page";
  $("curriculum-view").append(partPage);
  art.classList.add("hub-art");
  function arrange() {
    if (matchMedia("(max-width:900px)").matches) choices.after(art);
    else cover.append(art);
  }
  matchMedia("(max-width:900px)").addEventListener("change", arrange);
  arrange();
  function route() {
    const segments = location.hash.replace(/^#\/?/, "").split("/");
    const chapter =
      segments[0] === "chapter"
        ? COURSE.chapters.find((c) => c.id === segments[1])
        : segments[0] === "lesson"
          ? COURSE.chapters.find((c) => c.labs.includes(segments[1]))
          : null;
    const topic =
      chapter && segments[0] === "chapter"
        ? chapter.topics.find((t) => t.id === segments[2])
        : null;
    const part = chapter
      ? courseParts[chapter.part]
      : ["part", "lab"].includes(segments[0])
        ? courseParts.find((p) => p.id === segments[1])
        : null;
    return {
      segments,
      chapter,
      topic,
      part,
      practice:
        segments[0] === "lesson"
          ? LESSONS.find((l) => l.id === segments[1])
          : chapter && segments[2] === "practice"
            ? authoredLessons.practices(chapter).find(p=>p.project)
            : null,
    };
  }
  const partLabel = (p) => "Part " + p.number + ": " + p.title;
  const chapterLabel = (c) => "Chapter " + c.number + ": " + c.title;
  function hub() {
    const current = route(),
      isHub = current.segments[0] === "course",
      isPart = ["part", "lab"].includes(current.segments[0]) && current.part;
    cover.hidden = !isHub;
    choices.hidden = !isHub;
    art.hidden = !isHub;
    partPage.hidden = !isPart;
    if (isPart) {
      const part = current.part;
      partPage.innerHTML = foundryHub.overview(part, done, last(), "#/course");
      if(part.number===5)partPage.querySelector('.foundry-lab-intro').insertAdjacentHTML('beforeend','<p><a href="#/capstone">Your TinyDB project: checkpoints 1–9</a> — implement an owned table, two parsed statements, portable save/load, packed pages, ordered index, planning, recovery, a bounded assembled application and copied column filtering.</p>');
      if(part.number===6)partPage.querySelector('.foundry-lab-intro').insertAdjacentHTML('beforeend','<p><a href="#/capstone">Continue your TinyDB project</a> — pack rows, index keys, plan an access path, replay complete transactions and assemble the application in checkpoints 4 through 8.</p>');
      if(part.number===11)partPage.querySelector('.foundry-lab-intro').insertAdjacentHTML('beforeend','<p><a href="#/capstone/tinydb-checkpoint-nine">Begin Advanced TinyDB: checkpoint 9 — filter copied columns</a>. Use your working eight-module learner project, the SIMD path in Part 9 and performance experiments in Part 10. The earlier eight checkpoints remain independent of SIMD.</p>');
      partPage.querySelectorAll('.part-chapter').forEach((section,index)=>{
        const chapter=COURSE.chapters.find(c=>c.id===part.chapters[index].id);
        section.insertAdjacentHTML('beforeend','<p class="outline-practice">Practice: '+authoredLessons.practices(chapter).map(p=>`<a href="${p.href}" data-completed="${practiceCompletion.isDone(p.id)}">${escape(p.title)}${practiceCompletion.isDone(p.id)?'<span class="practice-tick"> · ✓ Practice marked complete</span>':''}</a>`).join(' · ')+'</p>');
        section.insertAdjacentHTML('beforeend',chapterModels(chapter));
      });
      const previous = courseParts[part.number - 2],
        next = courseParts[part.number];
      partPage.insertAdjacentHTML(
        "beforeend",
        '<nav class="page-navigation part-sequence" aria-label="Part sequence">' +
          card(
            previous
              ? {
                  href: previous.href,
                  label: "Previous part",
                  title: partLabel(previous),
                }
              : {
                  href: "#/course",
                  label: "Course overview",
                  title: "All parts",
                },
          ) +
          card(
            next
              ? { href: next.href, label: "Next part", title: partLabel(next) }
              : {
                  href: "#/course",
                  label: "Course overview",
                  title: "All parts",
                },
          ) +
          "</nav>",
      );
      document.title = partLabel(part) + " · C Foundry";
    }
    if (isHub) {
      const grid = $("course-cards");
      // Progress may update from another tab while a learner is on the grid.
      // Restore the same native link without shifting the viewport.
      const focusedHref = grid.contains(document.activeElement)
        ? document.activeElement.closest(".compact-part-link")?.getAttribute("href")
        : null;
      grid.className = "foundry-lab-grid compact-part-grid";
      grid.innerHTML = foundryHub.cards(courseParts, done, {compact: true});
      if (focusedHref) [...grid.querySelectorAll(".compact-part-link")]
        .find(link => link.getAttribute("href") === focusedHref)?.focus({preventScroll:true});
      $("hub-count").innerHTML =
        courseParts.filter((p) => p.lessons.length && p.lessons.every((l) => done(l.id))).length +
        " / " +
        courseParts.length +
        " parts complete<span class=\"sr-only\"> (all readings marked, not mastery)</span>";
      const target = foundryHub.destination(
          courseParts.flatMap((p) => p.lessons),
          done,
          last(),
        ),
        legacy =
          !last() && initialContinue && initialResume?.startsWith("#/lesson/");
      $("course-start-link").href = legacy ? initialResume : target.lesson.href;
      $("course-start-link").textContent = legacy
        ? "Continue your saved exercise →"
        : target.label + ": " + target.lesson.title;
      $("course-start-context").textContent =
        "Reading marks track progress; practice and machine transfer checks are separate.";
      document.title = "C Foundry · All parts";
    }
  }
  window.refreshFoundryHub = hub;
  const contents = $("course-contents");
  const outlineParts = [], outlineChapters = [], outlineSteps = [], outlineOverviews = [];
  function close() {
    button.setAttribute("aria-expanded", "false");
    contents.hidden = true;
  }
  function outlineStep(step, number, practice=false) {
    return `<li><a href="${step.href}"><span class="outline-lesson-number" aria-hidden="true">${practice?materialSymbol('terminal'):number}</span><span class="outline-step-title">${escape(step.title)}${practice?'<small>Practice</small>':''}</span><span class="outline-step-status"></span></a></li>`;
  }
  function initializeOutline() {
    // Native disclosure groups keep one part and one chapter per part open.
    // All parts are generated from the same curriculum as the landing tiles.
    contents.innerHTML =
      searchMarkup()+'<div id="course-outline-browse">'+learningPathHtml()+`<div class="course-part-list">${courseParts.map(p=>`
        <details class="outline-part" name="course-parts" data-outline-part="${p.id}">
          <summary><span class="outline-part-number"><span class="sr-only">Part </span>${p.number}</span><span class="outline-part-title">${escape(p.title)}<small></small></span>${materialSymbol('expand_more')}</summary>
          <div class="outline-part-body"><a class="outline-part-overview" href="${p.href}">Part overview ${materialSymbol('chevron_right')}</a>
          <div class="course-chapter-list">${p.chapters.map(c=>{
            const chapter=COURSE.chapters.find(ch=>ch.id===c.id);
            return `<details class="outline-chapter" name="course-chapters-${p.id}" data-outline-chapter="${escape(c.id)}"><summary><span class="outline-chapter-number" aria-hidden="true">${c.number}</span><span class="outline-chapter-title">${escape(c.title)}<small></small></span>${materialSymbol('expand_more')}</summary><div class="outline-chapter-body"><ol>${c.lessons.map(l=>outlineStep(l,l.number)).join('')}${authoredLessons.practices(chapter).map(p=>outlineStep(p,null,true)).join('')}</ol>${chapterModels(chapter)}<a class="outline-chapter-overview" href="${c.href}">Chapter overview ${materialSymbol('chevron_right')}</a></div></details>`;
          }).join('')}</div></div>
        </details>`).join('')}</div><details class="outline-workspaces"><summary>Independent workspaces</summary><p><a href="#/workspace">Command workspace</a> keeps files for independent C programs. <a href="#/linux">Browser Linux</a> provides the terminal and native tools.</p></details></div>`;
    $("course-search-input").addEventListener("input",updateSearch);
    $("course-search-clear").onclick=()=>{resetSearch();$("course-search-input").focus();};
    $("course-search").onsubmit=event=>{event.preventDefault();$("course-search-results").querySelector("a")?.focus();};
    const partNodes = [...contents.querySelectorAll('.outline-part')];
    courseParts.forEach((part,i)=>{
      const node=partNodes[i];
      outlineParts.push({part,node,count:node.querySelector('.outline-part-title small')});
      outlineOverviews.push({href:part.href,link:node.querySelector('.outline-part-overview')});
      const nodes=[...node.querySelectorAll('.outline-chapter')];
      part.chapters.forEach((chapter,j)=>{
        const child=nodes[j];
        outlineChapters.push({part,chapter,node:child,count:child.querySelector('.outline-chapter-title small')});
        outlineOverviews.push({href:chapter.href,link:child.querySelector('.outline-chapter-overview')});
        const practices=authoredLessons.practices(COURSE.chapters.find(c=>c.id===chapter.id));
        const links=[...child.querySelectorAll('li>a')];
        chapter.lessons.forEach((step,k)=>outlineSteps.push({step,link:links[k],label:'Lesson '+step.number+': '+step.title,practice:false}));
        practices.forEach((step,k)=>outlineSteps.push({step,link:links[chapter.lessons.length+k],label:'Practice: '+step.title,practice:true}));
      });
    });
  }
  function setCurrent(link,active) {
    if(active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  function outline(reset=false) {
    const current=route();
    if(!outlineParts.length){initializeOutline();reset=true;}
    if(reset) {
      // An actual route takes precedence. A course/generic overview resumes
      // the last known part (or Part 1), without labelling it the current page.
      const resumed=last();
      const resumePart=courseParts.find(p=>p.lessons.some(l=>l.id===resumed));
      const part=current.part||resumePart||courseParts[0];
      const resumeChapter=part.chapters.find(c=>c.lessons.some(l=>l.id===resumed));
      outlineParts.forEach(entry=>{entry.node.open=entry.part===part;});
      outlineChapters.forEach(entry=>{
        const active=entry.part===part
          ? part.chapters.find(c=>c.id===current.chapter?.id)||(!current.part&&resumeChapter)||part.chapters[0]
          : entry.part.chapters[0];
        entry.node.open=entry.chapter===active;
      });
      contents.querySelector('.outline-workspaces').open=false;
      for(const detail of contents.querySelectorAll('[data-learning-path]')){
        const active=(current.segments[0]==="architecture"&&detail.dataset.learningPath==="architecture")||
          (current.segments[0]==="capstone"&&detail.dataset.learningPath==="tinydb");
        detail.open=active;
        for(const group of detail.querySelectorAll('[data-path-group]'))
          group.open=active&&[...group.querySelectorAll('[data-path-destination]')].some(a=>a.getAttribute("href")===location.hash);
      }
    }
    const scoped=current.part?current.part.lessons:courseParts.flatMap(p=>p.lessons);
    const progress=(current.part?"Part "+current.part.number:"Course")+
      " progress: "+scoped.filter(l=>done(l.id)).length+" / "+scoped.length+" lessons marked complete";
    if($("course-row-progress").textContent!==progress)$("course-row-progress").textContent=progress;
    // Update marks in place: neither disclosure state nor the focused DOM
    // node is replaced on reading/practice events (including cross-tab).
    for(const {part,count} of outlineParts)count.textContent=part.lessons.filter(l=>done(l.id)).length+" / "+part.lessons.length+" lessons marked complete";
    for(const {chapter,count} of outlineChapters)count.textContent=chapter.lessons.filter(l=>done(l.id)).length+" of "+chapter.lessons.length+" lessons marked complete";
    for(const {step,link,label,practice} of outlineSteps) {
      const completed=practice?practiceCompletion.isDone(step.id):done(step.id);
      setCurrent(link,location.hash===step.href);
      if(link.dataset.completed!==String(completed)){
        link.dataset.completed=String(completed);
        link.setAttribute('aria-label',label+(completed?', marked complete':''));
        link.querySelector('.outline-step-status').innerHTML=completed?materialSymbol('check')+'<span class="sr-only">'+(practice?'Practice marked complete':'Lesson marked complete')+'</span>':'';
      }
    }
    const currentOverview=current.segments[0]==='lab'?current.part?.href:location.hash;
    for(const {href,link} of outlineOverviews)setCurrent(link,href===currentOverview);
    for(const link of contents.querySelectorAll('[data-path-destination]'))
      setCurrent(link,link.getAttribute('href')===location.hash);

  }
  button.onclick = (event) => {
    const opening = $("course-contents").hidden;
    button.setAttribute("aria-expanded", String(opening));
    $("course-contents").hidden = !opening;
    if (opening) {
      outline();
      // Keyboard activation enters the search/browse surface; a touch does
      // not force the virtual keyboard open before the learner chooses search.
      if(event.detail===0)$("course-search-input").focus();
    }
  };
  $("course-contents").addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link) return;
    close();
    if (link.hash === location.hash) {
      const heading = [
        ...document.querySelectorAll("main>section:not([hidden]) h1"),
      ].find((node) => !node.closest("[hidden]"));
      const checkpoint=checkpoints.find(c=>c.href===link.hash);
      (checkpoint?document.getElementById(checkpoint.href.split("/").at(-1)):heading)?.focus({ preventScroll: true });
    }
  });
  row.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      button.focus();
    }
  });
  function breadcrumbs(current) {
    const crumbs = [
      {
        title: "All parts",
        href: current.segments[0] === "course" ? null : "#/course",
      },
    ];
    if (current.part)
      crumbs.push({
        title: current.chapter
          ? partLabel(current.part)
          : "Part " + current.part.number + " of " + courseParts.length,
        href: current.chapter ? current.part.href : null,
      });
    if (current.chapter)
      crumbs.push({
        title:
          current.topic || current.practice
            ? chapterLabel(current.chapter)
            : "Chapter " + current.chapter.number,
        href:
          current.topic || current.practice
            ? "#/chapter/" + current.chapter.id
            : null,
      });
    if (current.topic)
      crumbs.push({
        title:
          "Lesson " +
          (current.chapter.topics.indexOf(current.topic) + 1) +
          " of " +
          current.chapter.topics.length,
      });
    else if (current.practice)
      crumbs.push({ title: current.practice.project ? "Chapter practice" : "Practice: " + current.practice.title });
    else if(current.segments[0]==="capstone"&&current.segments[1]&&checkpoints.some(c=>c.href===location.hash)){
      crumbs.push({title:"TinyDB project",href:"#/capstone"},{title:checkpoints.find(c=>c.href===location.hash).title});
    }
    else if (!current.part && current.segments[0] !== "course")
      crumbs.push({
        title:
          document.querySelector("main>section:not([hidden]) h1")
            ?.textContent || "Course",
      });
    $("course-breadcrumbs").innerHTML = crumbs
      .map(
        (c, i) =>
          '<span class="breadcrumb-item">' + (i
            ? '<span class="breadcrumb-separator" aria-hidden="true">/</span>'
            : "") +
          (c.href
            ? `<a href="${c.href}">${escape(c.title)}</a>`
            : `<span${i === crumbs.length - 1 ? ' aria-current="page"' : ""}>${escape(c.title)}</span>`) + '</span>',
      )
      .join("");
  }
  function card({ href, label, title, detail }) {
    return `<a href="${href}"><small>${escape(label)}</small><strong>${escape(title)}</strong>${detail ? `<span class="navigation-detail">${escape(detail)}</span>` : ""}</a>`;
  }
  function lessonCard(lesson, label, currentChapter) {
    return {
      href: lesson.href,
      label:
        label +
        (lesson.chapter.id !== currentChapter.id
          ? " · Chapter " + lesson.chapter.number
          : ""),
      title: lesson.title,
      detail:
        "Lesson " + lesson.number + " in Chapter " + lesson.chapter.number,
    };
  }
  function paging(current) {
    const { part, chapter, topic } = current;
    if (!chapter || !part || current.practice) return;
    const host = $("preview-content"),
      nav = host.querySelector(".page-navigation");
    if (!nav) return;
    nav.setAttribute("aria-label", "Lesson sequence");
    nav.dataset.coursePaging = "true";
    if (!topic) {
      nav.innerHTML =
        card({
          href: part.href,
          label: "Part overview",
          title: partLabel(part),
        }) +
        card({
          href: "#/chapter/" + chapter.id + "/" + chapter.topics[0].id,
          label: "Start Chapter " + chapter.number,
          title: chapter.topics[0].title,
          detail: "Lesson 1 of " + chapter.topics.length,
        });
      const heading = host.querySelector(".eyebrow");
      if (heading)
        heading.textContent =
          chapter.topics.length +
          " lessons · " +
          chapter.topics.filter((t) => done(chapter.id + "/" + t.id)).length +
          " complete in this chapter";
      const list = host.querySelector(".topic-list");
      if (list?.previousElementSibling?.tagName === "H2")
        list.previousElementSibling.textContent = "Lessons in this chapter";
      return;
    }
    host.querySelector(":scope>.eyebrow")?.remove();
    const position = part.lessons.findIndex(
        (l) => l.id === chapter.id + "/" + topic.id,
      ),
      previous = part.lessons[position - 1],
      next = part.lessons[position + 1],
      nextPart = courseParts[part.number];
    const previousChapter=COURSE.chapters[chapter.number-2],
      previousPractice=chapter.topics[0].id===topic.id&&previousChapter?authoredLessons.practices(previousChapter).at(-1):null,
      nextPractice=chapter.topics.at(-1).id===topic.id?authoredLessons.practices(chapter)[0]:null;
    nav.innerHTML =
      card(
        previousPractice
          ? {href:previousPractice.href,label:'Previous practice',title:previousPractice.title}
          : previous
          ? lessonCard(previous, "Previous lesson", chapter)
          : { href: part.href, label: "Part overview", title: partLabel(part) },
      ) +
      card(
        nextPractice
          ? {href:nextPractice.href,label:'Next · Practice',title:nextPractice.title,detail:'Apply what you learned in this chapter'}
          : next
          ? lessonCard(next, "Next lesson", chapter)
          : nextPart
            ? {
                href: nextPart.href,
                label: "Next part",
                title: partLabel(nextPart),
                detail: "Open the part overview",
              }
            : {
                href: "#/course",
                label: "Course overview",
                title: "All parts",
              },
      );
    if (!next && !nextPractice) {
      const note = document.createElement("p");
      note.className = "part-boundary";
      note.textContent = "This is the last lesson in " + partLabel(part) + ".";
      nav.before(note);
    }
    document.title =
      "Lesson " +
      (chapter.topics.indexOf(topic) + 1) +
      ": " +
      topic.title +
      " · Chapter " +
      chapter.number +
      " · Part " +
      part.number +
      " · C Foundry";
  }
  function resources() {
    for (const details of document.querySelectorAll(
      "main .lesson-references",
    )) {
      const summary = details.querySelector(":scope > summary");
      const names = [...details.querySelectorAll(":scope > ul > li > a:first-child")].map(
        (a) => a.textContent.replace("(new tab)", "").trim(),
      );
      summary.innerHTML =
        materialSymbol("menu_book") +
        `<span><strong>References</strong><small>${escape(names.join(" · "))}</small></span>` +
        materialSymbol("chevron_right");
      details.classList.add("resource-row");
      const practice = details.parentElement.querySelector(
        ".documentation-practice",
      );
      if (practice) {
        const section = document.createElement("section");
        section.className = "documentation-practice";
        section.innerHTML =
          "<h3>Try the documentation</h3>" +
          [...practice.children]
            .filter((el) => el.tagName !== "SUMMARY")
            .map((el) => el.outerHTML)
            .join("");
        const consult = section.querySelector("p a");
        if (consult)
          consult.parentElement.textContent =
            "Use the " +
            consult.textContent.replace("(new tab)", "").trim() +
            " link above to find the rule. Write the rule and its conditions in Your answer below, then open Compare your answer.";
        details.append(section);
        practice.remove();
      }
    }
  }
  function prediction() {
    const host = document.querySelector("#inline-editor-host");
    if (
      document.querySelector(".help-practice") || !host ||
      host.closest("[hidden]") ||
      host.previousElementSibling?.id === "course-prediction"
    )
      return;
    const id = location.hash;
    const project = !!host.closest(".practice-content");
    const { chapter, topic } = host.dataset;
    const prompt = window.authoredLessons.content[chapter]?.topics[topic]?.prediction;
    host.insertAdjacentHTML(
      "beforebegin",
      `<label class="prediction-label" for="course-prediction">${project ? "Your next test prediction" : "Your prediction for Try a change"} (optional)</label><textarea id="course-prediction" rows="2" placeholder="${project ? "Name a test case and its expected result." : "Name the change above and the output you expect."}"></textarea>`,
    );
    const field = $("course-prediction");
    if (prompt) {
      field.labels[0].textContent = prompt + " (optional)";
      field.placeholder = "";
    }
    field.value = window.cFoundryApp.prediction(id);
    field.oninput = () => window.cFoundryApp.savePrediction(id, field.value);
  }
  function render() {
    close();
    resetSearch();
    const current = route();
    hub();
    row.hidden = false;
    brand.querySelector("small").textContent = current.part
      ? "Part " + current.part.number + " · " + current.part.title
      : "C17 programming";
    if (current.chapter && current.topic)
      remember(current.chapter.id + "/" + current.topic.id);
    breadcrumbs(current);
    outline(true);
    document.querySelector("main .reading-breadcrumb")?.remove();
    document.querySelector("main .chapter-controls")?.remove();
    resources();
    prediction();
    paging(current);
    for (const label of document.querySelectorAll(".completion-control")) {
      const text = [...label.childNodes].find(
        (n) => n.nodeType === Node.TEXT_NODE,
      );
      if (text) text.textContent = " Mark lesson complete";
    }
    if (current.practice) {
      document.title =
        "Practice: " +
        current.practice.title +
        " · Chapter " +
        current.chapter.number +
        " · Part " +
        current.part.number +
        " · C Foundry";
    }
    // Local source/fixture links follow the current document's immutable release.
    const id = document.querySelector('meta[name="gpu-release"]')?.content;
    if (id) {
      const base = new URL(
        document.querySelector('meta[name="gpu-base"]').content,
        location.href,
      );
      for (const el of document.querySelectorAll("main a[href]")) {
        const href = el.getAttribute("href");
        if (!/^(?:#|[a-z]+:|\/)/.test(href))
          el.href = new URL(
            `releases/${id}/` + href.replace(/^\.\//, ""),
            base,
          );
      }
    }
  }
  addEventListener("c-foundry:route", render);
  addEventListener("lessoncompletionchange", ()=>outline());
  addEventListener("practicecompletionchange",()=>{hub();outline();});
  render();
})();
