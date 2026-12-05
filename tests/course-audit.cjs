const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { JSDOM } = require('jsdom');

const ledgers = [
  ['first-program', '01'],
  ['values', '02'],
  ['control-flow', '03'],
  ['functions', '04'],
  ['arrays-strings', '05'],
  ['pointers', '06'],
  ['allocation', '07'],
  ['structured-data', '08'],
  ['larger-programs', '09'],
  ['files-bytes', '10'],
  ['big-o', '11'],
  ['searching', '12'],
  ['sorting', '13'],
  ['recursion', '14'],
  ['strategies', '15'],
  ['lists', '16'],
  ['queues', '17'],
  ['hash-tables', '18'],
  ['trees-heaps', '19'],
  ['graphs', '20'],
  ['database-foundations', '21'],
  ['tables', '22'],
  ['parsing', '23'],
  ['execution', '24'],
  ['persistence', '25'],
  ['pages', '26'],
  ['bplus-trees', '27'],
  ['planning', '28'],
  ['recovery', '29'],
  ['ship', '30'],
  ['standards-evolution', '31'], ['c-guarantees', '32'], ['portable-c', '33'], ['hardening-tinydb', '34'], ['advanced-declarations','35'], ['advanced-objects','36'], ['advanced-interfaces','37'], ['os-processes','38'], ['os-fd-io','39'], ['os-mapping','40'], ['os-readiness','41'], ['os-ipc','42'], ['os-loopback','43'], ['threads','44'], ['coordination','45'], ['atomics','46'], ['concurrent-storage','47'], ['simd-lanes','48'], ['simd-compiler','49'], ['simd-memory','50'], ['simd-reductions','51'], ['simd-layout','52'], ['simd-selection','53'], ['simd-dispatch','54'], ['perf-method','55'], ['perf-compiler','56'], ['perf-locality','57'], ['perf-counters','58'], ['perf-scaling','59'], ['perf-intensity','60'], ['columnar-pipeline','61'], ['columnar-aggregates','62'], ['richer-queries','63'], ['typed-selection','64'], ['typed-joins','65'], ['multi-client','66'], ['isolation','67'], ['typed-transactions','68'], ['bounded-coordinator','69'], ['snapshot-workers','70'], ['snapshots','71'], ['maintenance','72'], ['retained-versions','73'], ['journal-replay','74'], ['verified-checkpoint','75'], ['reliability','76'], ['service-frames','77'], ['local-db-service','78']
];
const parts = Array.from({ length: 11 }, (_, i) => 'part' + (i + 1));
const files = ['course', 'lessons', ...parts, 'references', 'concepts', 'manual-pages', 'manuals', 'execution', 'readings'];
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

// Keep original line numbers when removing C line splices. Match comments and
// direct Console output strings only while scanning C code.
function scanC(source) {
  let text = '', line = 1;
  const locations = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\\' && source[i + 1] === '\n') { i++; line++; continue; }
    if (source[i] === '\\' && source[i + 1] === '\r' && source[i + 2] === '\n') { i += 2; line++; continue; }
    locations.push(line);
    text += source[i];
    if (source[i] === '\n') line++;
  }
  const comments = [], output = [];
  const printCall = /^(?:(?:puts|printf)\s*\(\s*|fprintf\s*\(\s*(?:stdout|stderr)\s*,\s*)("(?:[^"\\]|\\.)*"(?:\s*(?:PRI\w+\s*)?"(?:[^"\\]|\\.)*")*)/;
  for (let i = 0; i < text.length;) {
    const start = i;
    if (text[i] === '"' || text[i] === "'") {
      const quote = text[i++];
      while (i < text.length) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i++] === quote) break;
      }
    } else if (text.startsWith('//', i)) {
      const end = text.indexOf('\n', i + 2);
      i = end < 0 ? text.length : end;
      comments.push({ line: locations[start], text: text.slice(start + 2, i).trim() });
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2;
      comments.push({ line: locations[start], text: text.slice(start + 2, end < 0 ? i : end).trim() });
    } else {
      const call = (text[i] === 'p' || text[i] === 'f') && !/[A-Za-z0-9_]/.test(text[i - 1] || '') &&
        printCall.exec(text.slice(i));
      if (call) {
        output.push({ line: locations[start], text: call[1].slice(1, -1) });
        i += call[0].length;
      } else i++;
    }
  }
  return { comments, output };
}

function collect(chapterId, revision, overrides = {}) {
  const chapterRoute = '#/chapter/' + chapterId;
  const firstChapter = chapterId === 'first-program';
  const modelRoute = chapterId === 'arrays-strings' ? chapterRoute + '/3' : '';
  const dom = new JSDOM('', { url: 'https://example.test/' + modelRoute, runScripts: 'outside-only' });
  const { window } = dom;
  try {
    function sourceText(path) {
      return revision
        ? execFileSync('git', ['show', revision + ':' + path], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
        : overrides[path] ?? fs.readFileSync(path, 'utf8');
    }
    for (const file of files) {
      if (revision && file === 'part10' && !window.COURSE.parts[9]) continue;
      if (revision && file === 'part11' && !window.COURSE.parts[10]) continue;
      window.eval(sourceText('dist/' + file + '.js'));
    }
    const chapter = window.COURSE.chapters.find(chapter => chapter.id === chapterId);
    if (!chapter && revision) return { routes: [], rows: new Map() };
    const authored = window.authoredLessons.content[chapterId];
    const authoredSource = 'dist/part' + (window.authoredLessons.sourcePart?.(chapter) ?? chapter.part + 1) + '.js';
    const rows = new Map();
    const routes = new Set();
    const key = (route, source, field) => [route, source, field].join(' ');
    const plain = value => JSDOM.fragment(value).textContent.trim();
    const add = (route, source, field, value, kind = 'prose') => {
      if (!value) return;
      const sentences = [];
      const whole = kind === 'comment' ? value.trim() : plain(value);
      if (kind === 'literal') {
        sentences.push(value);
      } else {
        for (const { segment } of segmenter.segment(whole)) {
          const item = segment.trim();
          if (!item) continue;
          if (sentences.at(-1)?.endsWith('!') && /^[a-z]/.test(item)) sentences[sentences.length - 1] += ' ' + item;
          else sentences.push(item);
        }
      }
      if (!sentences.length) return;
      routes.add(route);
      rows.set(key(route, source, field), { route, source, field, sentences });
    };
    const collectFields = (route, source, object, prefix = '') => {
      for (const [name, value] of Object.entries(object)) {
        const field = prefix + name;
        if (typeof value === 'string' && (name === 'code' || name === 'solution' ||
            (field.includes('files.') && /\.(?:c|h)$/.test(name)))) {
          const { comments, output } = scanC(value);
          for (const [kind, fieldPart, items] of [
            ['comment', '.line', comments],
            ['literal', '.output.line', chapter.number >= 8 ? output : []]
          ]) {
            const seen = new Map();
            for (const item of items) {
              const ordinal = (seen.get(item.line) || 0) + 1;
              seen.set(item.line, ordinal);
              add(route, source, field + fieldPart + item.line + (ordinal > 1 ? '.' + ordinal : ''), item.text, kind);
            }
          }
        } else if (typeof value === 'object' && value) {
          collectFields(route, source, value, field + '.');
        } else if (typeof value === 'string') {
          const literal = ['output', 'expected', 'input', 'command', 'choices', 'hint', 'extensionCode'].some(
            key => name === key || field.includes('.' + key + '.')) ||
            field.includes('.exampleTable.') || field.includes('.values.') ||
            (source === 'dist/concepts.js' && !firstChapter && field.includes('.data.'));
          add(route, source, field, value, literal ? 'literal' : 'prose');
        }
      }
    };

    function diagramText(data) {
      if (Array.isArray(data)) return data.map(diagramText);
      if (data === null || typeof data !== 'object') return data;
      return Object.fromEntries(Object.entries(data)
        .filter(([key]) => key !== 'state' && key !== 'kind')
        .map(([key, value]) => [key, diagramText(value)]));
    }

    function collectNativeWorkspace(route, directory) {
      const readme = directory + '/README.md';
      let literal = false;
      for (const [index, line] of sourceText(readme).split('\n').entries()) {
        if (line.startsWith('```')) literal = !literal;
        else add(route, readme, 'line' + (index + 1), line, literal ? 'literal' : 'prose');
      }
      const paths = revision
        ? execFileSync('git', ['ls-tree', '-r', '--name-only', revision, '--', directory], { encoding: 'utf8' }).split('\n')
        : fs.readdirSync(directory, { recursive: true }).map(name => directory + '/' + name.replaceAll('\\', '/'));
      for (const path of paths.sort()) {
        if (/\.(?:c|h)$/.test(path)) collectFields(route, path, { code: sourceText(path) }, 'project.');
        if (path.endsWith('.gdb')) {
          for (const [index, command] of sourceText(path).split('\n').entries()) {
            add(route, path, 'line' + (index + 1), command.trim(), 'literal');
          }
        }
      }
    }

    collectFields(chapterRoute, authoredSource, {
      intro: authored.intro, outcomes: authored.outcomes, practiceIntro: authored.practiceIntro
    });
    add(chapterRoute, 'dist/course.js', 'project', chapter.project);
    add(chapterRoute, 'dist/course.js', 'title', chapter.title);
    add(chapterRoute, 'dist/course.js', 'execution.reason', chapter.execution.reason);
    for (const topic of chapter.topics) {
      const route = chapterRoute + '/' + topic.id;
      const lesson = authored.topics[topic.id];
      add(route, 'dist/course.js', 'topics.' + topic.id + '.title', topic.title);
      collectFields(route, authoredSource, lesson, 'topics.' + topic.id + '.');
      if (lesson.lab) {
        collectNativeWorkspace(route, lesson.lab.workspace);
        const runner = 'tools/debug_lab.py';
        for (const [index, line] of sourceText(runner).split('\n').entries()) {
          if (!/^\s*(?:print|parser\.exit)\(/.test(line)) continue;
          const messages = line.matchAll(/(['"])((?:\\.|(?!\1).)*?)\1/g);
          for (const [number, message] of [...messages].entries()) {
            if (message[2].replaceAll('\\n', '').trim()) {
              add(route, runner, 'message.line' + (index + 1) + '.' + number, message[2], 'literal');
            }
          }
        }
      }

      const diagram = window.conceptDiagrams.get(chapterId, topic.id);
      if (diagram) {
        const { title, caption, description, note, data } = diagram;
        collectFields(route, 'dist/concepts.js', {
          title, caption, description, note,
          data: firstChapter ? data.map(({ label, value, detail }) => ({ label, value, detail }))
            : diagramText(data)
        }, diagram.id + '.');
      }
      const references = window.lessonReferences.getView(chapter, topic, lesson);
      for (const list of ['links', 'external']) {
        for (const reference of references[list]) {
          add(route, 'dist/references.js', list + '.' + reference.id + '.title', reference.title);
          if (list === 'links') add(route, 'dist/references.js', list + '.' + reference.id + '.note', reference.note);
        }
      }
      if (references.exercise) {
        const { question, answer } = references.exercise;
        collectFields(route, 'dist/references.js', { question, answer }, 'chapter.exercise.');
      }
      window.document.body.innerHTML = window.authoredLessons.render(chapter, topic);
      const rendered = window.document.body;
      if (route === modelRoute) {
        const model = rendered.querySelector('[data-concept="fgets-buffer"]');
        const read = (field, element, kind) => {
          const text = element?.getAttribute('aria-label') || element?.textContent;
          add(route, 'dist/concepts.js', 'fgets-buffer.' + field, text, kind);
        };
        for (const [field, selector] of [
          ['inputLabel', '.memory-examples label'], ['customLabel', 'option[value="custom"]'],
          ['instructions', '.memory-help'], ['streamLabel', '.memory-stream-label'],
          ['groupLabel', '.memory-controls'], ['descriptionLabel', '.concept-text summary']
        ]) read(field, model.querySelector(selector));
        for (const button of model.querySelectorAll('[data-memory]')) read('button.' + button.dataset.memory, button);
        for (const [index, item] of [...model.querySelectorAll('.memory-legend li')].entries()) read('legend.' + index, item);
        const snapshot = (state) => {
          for (const selector of ['phase', 'count', 'equation', 'source', 'unread', 'stream']) {
            const element = model.querySelector('.memory-' + selector);
            if (element && !element.hidden) read(state + '.' + selector, element, selector === 'stream' ? 'literal' : 'prose');
          }
          read(state + '.description', model.querySelector('.concept-text p'));
        };
        const input = window.document.createElement('textarea');
        input.id = 'stdin';
        const editor = input.cloneNode();
        editor.id = 'editor';
        editor.value = lesson.code;
        rendered.append(input, editor);
        snapshot('starter');
        model.querySelector('[data-memory="before"]').click();
        snapshot('before');
        model.querySelector('[data-memory="next"]').click();
        snapshot('copiedByte');
        const examples = model.querySelector('#memory-example');
        for (const name of ['short', 'long']) {
          examples.value = name;
          examples.dispatchEvent(new window.Event('change', { bubbles: true }));
          snapshot(name);
        }
        input.readOnly = true;
        examples.value = 'original';
        examples.dispatchEvent(new window.Event('change', { bubbles: true }));
        read('waiting.source', model.querySelector('.memory-source'));
        input.readOnly = false;
        input.value = '';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        snapshot('emptyInput');
        const dispatchRun = code => window.dispatchEvent(new window.CustomEvent('c-foundry:program-run', {
          detail: { lessonId: 'example-arrays-strings-3', code, input: lesson.input }
        }));
        dispatchRun(lesson.code);
        snapshot('completedRun');
        dispatchRun(lesson.code.replace('line[32]', 'line[8]'));
        read('editedRun.source', model.querySelector('.memory-source'));
        read('editedRun.description', model.querySelector('.concept-text p'));
      }
      if (['service-frames','local-db-service','retained-versions','journal-replay','verified-checkpoint','typed-transactions','bounded-coordinator','snapshot-workers','typed-selection','typed-joins','columnar-pipeline','columnar-aggregates'].includes(chapter.id)||chapter.id.startsWith('simd-')||chapter.id.startsWith('perf-')||chapter.id.startsWith('advanced-')||(chapter.id==='os-processes'||chapter.id==='os-fd-io'||chapter.id==='os-mapping'||chapter.id==='os-readiness'||chapter.id==='os-ipc'||chapter.id==='os-loopback')) {
        const kind=['service-frames','local-db-service'].includes(chapter.id)?'service':['retained-versions','journal-replay','verified-checkpoint'].includes(chapter.id)?'journal':['typed-transactions','bounded-coordinator','snapshot-workers'].includes(chapter.id)?'owner':['typed-selection','typed-joins'].includes(chapter.id)?'operators':['columnar-pipeline','columnar-aggregates'].includes(chapter.id)?'columnar':(chapter.id.startsWith('advanced-')||(chapter.id==='os-processes'||chapter.id==='os-fd-io'||chapter.id==='os-mapping'||chapter.id==='os-readiness'||chapter.id==='os-ipc'||chapter.id==='os-loopback'))?'advanced':chapter.id.startsWith('perf-')?'perf':'simd';
        const marker=rendered.querySelector('[data-'+kind+'-transfer]');
        assert.ok(marker,route+' transfer status');
        const storageKey='c-foundry:'+kind+'-transfer:v1:'+chapter.id+'/'+topic.id;
        add(route,'dist/readings.js','transfer.empty',marker.textContent);
        const wrong=[...rendered.querySelectorAll('input[name="topic-check"]')].find(input=>Number(input.value)!==lesson.answer);
        wrong.click();
        rendered.querySelector('[data-topic-check]').click();
        assert.equal(window.localStorage.getItem(storageKey),null);
        add(route,'dist/readings.js','transfer.wrong',rendered.querySelector('#topic-feedback').textContent);
        rendered.querySelector('input[name="topic-check"][value="'+lesson.answer+'"]').click();
        rendered.querySelector('[data-topic-check]').click();
        add(route,'dist/readings.js','transfer.saved',marker.textContent);
        add(route,'dist/readings.js','transfer.correct',rendered.querySelector('#topic-feedback').textContent);
        assert.equal(window.localStorage.getItem(storageKey),'true');
        window.localStorage.removeItem(storageKey);
        window.dispatchEvent(new window.StorageEvent('storage',{key:storageKey,newValue:null}));
        add(route,'dist/readings.js','transfer.cleared',marker.textContent);
      }
      const tables = rendered.querySelectorAll('.lesson-table');
      const expectedTable = lesson.exampleTable;
      assert.equal(tables.length, expectedTable ? 1 : 0, route + ' authored example table count');
      if (expectedTable) {
        const [table] = tables;
        assert.equal(table.caption?.textContent, expectedTable.caption, route + ' exampleTable caption');
        const headings = [...table.querySelectorAll('thead th')].map(cell => cell.textContent);
        assert.deepEqual(headings, [...expectedTable.headings], route + ' exampleTable headings');
        const rows = [...table.querySelectorAll('tbody tr')].map(row => [...row.cells].map(cell => cell.textContent));
        assert.deepEqual(rows, Array.from(expectedTable.rows, row => [...row]), route + ' exampleTable rows');
      }
      // Exercise the real Next handler so labels in every dynamic state are collected.
      if (lesson.sourceTrace) {
        for (let index = 0; index < lesson.sourceTrace.steps.length; index++) {
          const position = rendered.querySelector('.source-step-position');
          assert.ok(position, 'Missing source trace position at ' + route);
          add(route, 'dist/readings.js', 'sourceTrace.position.' + index, position.textContent, 'literal');
          if (position.hasAttribute('aria-label')) {
            add(route, 'dist/readings.js', 'sourceTrace.position.' + index + '.aria-label',
              position.getAttribute('aria-label'), 'literal');
          }
          if (index + 1 < lesson.sourceTrace.steps.length) {
            rendered.querySelector('[data-trace-move="1"]').click();
            assert.equal(rendered.querySelector('.source-trace').dataset.traceStep, String(index + 1));
          }
        }
        // Collect the initial controls/labels after restoring the initial rendering.
        rendered.innerHTML = window.authoredLessons.render(chapter, topic);
      }
      for (const [selector, label] of [
        ['.lesson-after-run > summary', 'afterRun.summary'],
        ['.prediction h2', 'prediction.heading'],
        ['.source-trace-code', 'sourceTrace.sourceLabel'],
        ['.source-trace-controls', 'sourceTrace.controlsLabel'],
        ['.source-trace-controls button', 'sourceTrace.buttons'],
        ['.source-trace-state dt', 'sourceTrace.stepLabels'],
        ['.source-step-output-label', 'sourceTrace.outputLabel']
      ]) {
        for (const [index, el] of [...rendered.querySelectorAll(selector)].entries()) {
          add(route, 'dist/readings.js', label + '.' + index, el.getAttribute('aria-label') || el.textContent);
        }
      }
    }
    for (const practice of window.authoredLessons.practices(chapter)) {
      if (practice.project) {
        const route = practice.href;
        collectFields(route, authoredSource, authored.nativePractice || authored.practicePlan, 'project.');
        window.document.body.innerHTML = window.authoredLessons.renderPractice(chapter);
        const rendered = window.document.body;
        for (const [index, element] of [...rendered.querySelectorAll(
          'h1,h2,h3,p,li,label,button,summary,a,pre,[aria-label]'
        )].entries()) {
          const source = element.closest('.execution-panel') ? 'dist/execution.js' : 'dist/readings.js';
          const field = 'project.' + element.localName + '.' + index;
          const label = element.getAttribute('aria-label');
          if (label) add(route, source, field + '.aria-label', label, 'literal');
          if (element.matches('h1,h2,h3,p,li,label,button,summary,a,pre')) {
            add(route, source, field, element.textContent.trim(), element.matches('pre,a,button') ? 'literal' : 'prose');
          }
        }
        if (chapterId === 'perf-compiler') {
          collectNativeWorkspace(route,'native/performance-checks');
          const tool='tools/check_performance.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
          const depth='tools/check_performance_depth.py';
          const present=revision
            ? execFileSync('git',['ls-tree','-r','--name-only',revision,'--',depth],{encoding:'utf8'}).trim()
            : fs.existsSync(depth);
          if(present)for(const [index,line] of sourceText(depth).split('\n').entries())
            if(line.trim())add(route,depth,'line'+(index+1),line,'literal');
          const prefetch='tools/check_prefetch.py';
          const prefetchPresent=revision
            ? execFileSync('git',['ls-tree','-r','--name-only',revision,'--',prefetch],{encoding:'utf8'}).trim()
            : fs.existsSync(prefetch);
          if(prefetchPresent)for(const [index,line] of sourceText(prefetch).split('\n').entries())
            if(line.trim())add(route,prefetch,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'perf-scaling') {
          collectNativeWorkspace(route,'native/performance-d2');
          const tool='tools/check_performance_d2.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'os-fd-io') {
          const tool='tools/check_os_fd_io.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'os-loopback') {
          const tool='tools/check_os_loopback.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'os-readiness' || chapterId === 'os-ipc') {
          const tool='tools/check_os_e24.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'os-mapping') {
          const tool='tools/check_os_mapping.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'os-processes') {
          const tool='tools/check_os_processes.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'advanced-interfaces') {
          collectNativeWorkspace(route,'native/advanced-c');
          const tool='tools/check_advanced_c.py';
          for(const [index,line] of sourceText(tool).split('\n').entries())
            if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
        }
        if (chapterId === 'standards-evolution') {
          const tool = 'tools/standards.py';
          for (const [index, line] of sourceText(tool).split('\n').entries()) {
            if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
          }
        }
        if (chapterId === 'reliability') {
          const tool='tools/check_contention.py';
          const exists=revision
            ? !!execFileSync('git',['ls-tree','--name-only',revision,'--',tool],{encoding:'utf8'}).trim()
            : Object.hasOwn(overrides,tool)||fs.existsSync(tool);
          if(exists){
            collectNativeWorkspace(route,'native/contention-checks');
            for(const [index,line] of sourceText(tool).split('\n').entries())
              if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
          }
        }
        if (chapterId === 'maintenance') {
          for(const tool of ['tools/check_checkpoint_fixture.py','tools/check_checkpoint_protocol.py','tools/lab.py','tools/sync_readings.cjs']) {
          const exists=revision
            ? !!execFileSync('git',['ls-tree','--name-only',revision,'--',tool],{encoding:'utf8'}).trim()
            : Object.hasOwn(overrides,tool)||fs.existsSync(tool);
          if(exists){
            if(tool.endsWith('protocol.py'))collectNativeWorkspace(route,'native/checkpoint-checks');
            for(const [index,line] of sourceText(tool).split('\n').entries())
              if(line.trim())add(route,tool,'line'+(index+1),line,'literal');
          }
          }
        }
        if (chapterId === 'multi-client') {
          const tool = 'tools/check_admission.py';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', tool], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, tool) || fs.existsSync(tool);
          if (exists) {
            collectNativeWorkspace(route, 'native/admission-checks');
            for (const [index, line] of sourceText(tool).split('\n').entries()) {
              if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
            }
          }
        }
        if (chapterId === 'concurrent-storage') {
          const tool = 'tools/check_owned_requests.py';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', tool], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, tool) || fs.existsSync(tool);
          if (exists) {
            collectNativeWorkspace(route, 'native/owned-requests');
            for (const [index, line] of sourceText(tool).split('\n').entries()) {
              if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
            }
          }
        }
        if (chapterId === 'coordination' || chapterId === 'concurrent-storage') {
          const tool = 'tools/check_coordination.py';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', tool], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, tool) || fs.existsSync(tool);
          if (exists) {
            collectNativeWorkspace(route, 'native/coordination-checks');
            for (const [index, line] of sourceText(tool).split('\n').entries()) {
              if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
            }
          }
        }
        if (chapterId === 'hardening-tinydb') {
          collectNativeWorkspace(route, 'native/portability');
          const tool = 'tools/check_portability.py';
          for (const [index, line] of sourceText(tool).split('\n').entries()) {
            if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
          }
          const checker = 'tools/check_release_fixture.py';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', checker], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, checker) || fs.existsSync(checker);
          if (exists) {
            for (const [index, line] of sourceText(checker).split('\n').entries()) {
              if (line.trim()) add(route, checker, 'line' + (index + 1), line, 'literal');
            }
          }
        }
        if (chapterId === 'hardening-tinydb') {
          const tool = 'tools/check_reader_compatibility.py';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', tool], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, tool) || fs.existsSync(tool);
          if (exists) for (const [index, line] of sourceText(tool).split('\n').entries()) {
            if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
          }
        }
        if (chapterId === 'portable-c') {
          const transfer = 'native/chapters/portable-c/recovery-contract.c';
          const exists = revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', transfer], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, transfer) || fs.existsSync(transfer);
          if (exists) collectFields(route, transfer, { code: sourceText(transfer) }, 'project.');
          const tool = 'tools/check_portability.py';
          for (const [index, line] of sourceText(tool).split('\n').entries()) {
            if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
          }
        }
        if (chapterId === 'c-guarantees') {
          const tool = 'tools/check_numeric.py';
          for (const [index, line] of sourceText(tool).split('\n').entries()) {
            if (line.trim()) add(route, tool, 'line' + (index + 1), line, 'literal');
          }
        }
        if (chapterId === 'ship') {
          const exists = path => revision
            ? !!execFileSync('git', ['ls-tree', '--name-only', revision, '--', path], { encoding: 'utf8' }).trim()
            : Object.hasOwn(overrides, path) || fs.existsSync(path);
          const checklist = 'native/chapters/ship/RELEASE-CHECKLIST.md';
          if (exists(checklist)) {
            for (const [index, line] of sourceText(checklist).split('\n').entries()) {
              if (line.trim()) add(route, checklist, 'line' + (index + 1), line, 'literal');
            }
          }
          const checker = 'tools/check_release_fixture.py';
          if (exists(checker)) {
            for (const [index, line] of sourceText(checker).split('\n').entries()) {
              const message = /^\s*(?:raise SystemExit|print)\((['"])(.*?)\1\)\s*$/.exec(line);
              if (message) add(route, checker, 'output.line' + (index + 1), message[2], 'literal');
              const doc = /^\s*"""(.*?)"""\s*$/.exec(line);
              if (doc) add(route, checker, 'help.line' + (index + 1), doc[1], 'literal');
            }
          }
        }
        if (authored.nativePractice) {
          const runner = 'tools/project.py';
          for (const [index, line] of sourceText(runner).split('\n').entries()) {
            const message = /^\s*raise SystemExit\((['"])(.*?)\1\)\s*$/.exec(line);
            if (message) add(route, runner, 'exit.line' + (index + 1), message[2]);
          }
          collectNativeWorkspace(route, 'native/projects/' + authored.nativePractice.id);
        }
        continue;
      }
      const lesson = window.LESSONS.find(lesson => lesson.id === practice.id);
      const { title, time, tag, concept, body, detail, task, hint, code, solution, input, tests } = lesson;
      collectFields(practice.href, 'dist/lessons.js',
        { title, time, tag, concept, body, detail, task, hint, code, solution, input, tests,
          ...(!firstChapter && { assessment: lesson.assessment, example: lesson.example }) }, practice.id + '.');
    }

    if (chapterId === 'big-o') {
      const route = '#/big-o';
      const page = 'dist/index.html';
      const parsed = new window.DOMParser().parseFromString(sourceText(page), 'text/html');
      window.document.body.innerHTML = parsed.body.innerHTML;
      if (revision) {
        // The historical English UI used the browser's default locale.
        const format = window.Number.prototype.toLocaleString;
        window.Number.prototype.toLocaleString = function (locale, options) {
          return format.call(this, locale || 'en', options);
        };
      }
      window.eval(sourceText('dist/visuals.js'));
      const view = window.document.getElementById('complexity-view');
      for (const [index, item] of [...view.querySelectorAll('h1,h2,p,label,a,th,td')].entries()) {
        add(route, page, 'explorer.' + item.localName + '.' + index, item.textContent.trim());
      }
      const slider = view.querySelector('#complexity-size');
      const accessible = view.querySelector('#complexity-slider') || slider;
      for (const field of ['aria-valuemin', 'aria-valuemax']) {
        add(route, 'dist/visuals.js', 'explorer.' + field, accessible.getAttribute(field), 'literal');
      }
      const step = Number(slider.step) || 1;
      for (let power = Number(slider.min); power <= Number(slider.max); power += step) {
        slider.value = String(power);
        slider.dispatchEvent(new window.Event('input'));
        for (const field of ['aria-valuenow', 'aria-valuetext']) {
          add(route, 'dist/visuals.js', 'explorer.' + power + '.' + field, accessible.getAttribute(field), 'literal');
        }
        const data = [...view.querySelectorAll('#complexity-n,#search-comparison th,#search-comparison td,#doubling-note')];
        for (const [index, item] of data.entries()) {
          add(route, 'dist/visuals.js', 'explorer.' + power + '.' + index, item.textContent.trim(), 'literal');
        }
      }
    }

    if (!firstChapter) return { routes: [...routes], rows, key };

    const manualTopic = chapter.topics.find(topic => topic.id === '6');
    const manualRoute = chapterRoute + '/' + manualTopic.id;
    window.document.body.innerHTML = window.authoredLessons.render(chapter, manualTopic);
    const readManual = (field, value) => add(manualRoute, 'dist/manuals.js', field, value);
    for (const [index, el] of [...window.document.querySelectorAll(
      '.help-practice :is(h2,p,label,button,option,strong,summary,a,[aria-label]), ' +
      '.help-transfer :is(h2,p,label,button,option,summary,a)'
    )].entries()) {
      // The select options and imported manual headings reproduce the bundled reference.
      if (el.closest('#help-manual-section') || (el.matches('strong, a') && el.closest('p'))) continue;
      const clone = el.cloneNode(true);
      clone.querySelectorAll('select,input').forEach(control => control.remove());
      if (el.matches('.help-transfer > p:first-of-type')) continue; // Authored tryit is already recorded.
      const name = el.id || el.localName + '.' + index;
      const label = el.getAttribute('aria-label');
      if (label) readManual('lookup.' + name + '.aria-label', label);
      if (!el.querySelector('p')) {
        const field = 'lookup.' + name;
        if (el.matches('h2, label, button, option, strong, summary, a')) {
          add(manualRoute, 'dist/manuals.js', field, clone.textContent.trim(), 'literal');
        } else readManual(field, clone.textContent);
      }
    }
    const get = id => window.document.getElementById(id);
    const errorSection=window.document.querySelector('.help-errors');
    if(errorSection){
      // Audit every authored string and accessible/link label in the new
      // rendered error-contract lesson, including the complete shown C source.
      function walkErrors(node,path){
        if(node.nodeType===window.Node.TEXT_NODE){readManual('errors.'+path,node.textContent);return;}
        if(node.nodeType!==window.Node.ELEMENT_NODE)return;
        for(const attr of ['aria-labelledby','aria-label','role','for','href','value'])if(node.hasAttribute(attr))
          add(manualRoute,'dist/manuals.js','errors.'+path+'@'+attr,node.getAttribute(attr),'literal');
        if(node.matches('#help-errors-source')){
          node.textContent.split('\n').forEach((line,i)=>{if(line.trim())add(manualRoute,'dist/manuals.js','errors.source.line.'+(i+1),line,'literal');});
          return;
        }
        [...node.childNodes].forEach((child,i)=>walkErrors(child,path+'/'+child.nodeName.toLowerCase()+'['+i+']'));
      }
      walkErrors(errorSection,'root');
      for(const [name,descriptor,overflow,stale] of [
        ['empty','','',''],['descriptor','overflow','overflow','success'],['overflow','bad','bad','success'],['stale','bad','overflow','failure'],['correct','bad','overflow','success']
      ]){
        get('help-error-descriptor').value=descriptor;get('help-error-overflow').value=overflow;get('help-error-stale').value=stale;
        get('help-check-errors').click();readManual('errors.feedback.'+name,get('help-errors-feedback').textContent);
      }
    }
    const attributeSection=window.document.querySelector('.help-attributes');
    if(attributeSection){
      function walkAttributes(node,path){
        if(node.nodeType===window.Node.TEXT_NODE){readManual('attributes.'+path,node.textContent);return;}
        if(node.nodeType!==window.Node.ELEMENT_NODE)return;
        for(const attr of ['aria-labelledby','aria-label','role','for','href','value'])if(node.hasAttribute(attr))
          add(manualRoute,'dist/manuals.js','attributes.'+path+'@'+attr,node.getAttribute(attr),'literal');
        [...node.childNodes].forEach((child,i)=>walkAttributes(child,path+'/'+child.nodeName.toLowerCase()+'['+i+']'));
      }
      walkAttributes(attributeSection,'root');
      const note=get('help-attributes-note');walkAttributes(note,'contextual-link');
      get('help-open-manual').click();
      for(const id of ['ATTRIBUTES','RETURN_VALUE']){
        get('help-manual-section').value=id;get('help-manual-section').dispatchEvent(new window.Event('change',{bubbles:true}));
        add(manualRoute,'dist/manuals.js','attributes.contextual-link.'+id,note.hidden?'hidden':'visible','literal');
      }
      get('help-close-manual').click();
      for(const [name,value,claim] of [['empty','',''],['wrong-value','unsafe','call'],['wrong-claim','safe','atomic'],['correct','safe','call']]){
        get('help-attribute-value').value=value;get('help-attribute-claim').value=claim;get('help-check-attributes').click();readManual('attributes.feedback.'+name,get('help-attributes-feedback').textContent);
      }
    }
    const manualMap=window.document.querySelector('.help-manual-map');
    if(manualMap){
      function walkMap(node,path){
        if(node.nodeType===window.Node.TEXT_NODE){readManual('reading-map.'+path,node.textContent);return;}
        if(node.nodeType!==window.Node.ELEMENT_NODE)return;
        for(const attr of ['aria-labelledby','aria-label','role','for','href','value','id'])if(node.hasAttribute(attr))
          add(manualRoute,'dist/manuals.js','reading-map.'+path+'@'+attr,node.getAttribute(attr),'literal');
        [...node.childNodes].forEach((child,i)=>walkMap(child,path+'/'+child.nodeName.toLowerCase()+'['+i+']'));
      }
      walkMap(manualMap,'root');
      const answer=manualMap.querySelector('.help-manual-map-answer');
      add(manualRoute,'dist/manuals.js','reading-map.initial-disclosure',manualMap.open?'open':'closed','literal');
      add(manualRoute,'dist/manuals.js','reading-map.initial-answer',answer.open?'open':'closed','literal');
      const note=get('help-see-also-note');
      walkMap(note,'contextual-link');
      get('help-open-manual').click();
      for(const id of ['SEE_ALSO','RETURN_VALUE']){
        get('help-manual-section').value=id;
        get('help-manual-section').dispatchEvent(new window.Event('change',{bubbles:true}));
        add(manualRoute,'dist/manuals.js','reading-map.contextual-link.'+id,note.hidden?'hidden':'visible','literal');
      }
      get('help-close-manual').click();
    }
    for (const [name, count, failure] of [
      ['empty', '', ''], ['nullByte', 5, 'negative'], ['zero', 0, 'zero'],
      ['chooseFailure', 4, 'zero'], ['correct', 4, 'negative']
    ]) {
      get('help-prediction').value = count;
      get('help-failure').value = failure;
      get('help-check-contract').click();
      readManual('feedback.lookup.' + name, get('help-contract-feedback').textContent);
    }
    const original = authored.topics['6'];
    const transfer = original.code.replace('Hi!', 'C%%');
    for (const [name, code, result, count, transferCount, host] of [
      ['original', original.code, original.expected, 4, '', 'help-run-evidence'],
      ['originalWithoutPrediction', original.code, original.expected, '', '', 'help-run-evidence'],
      ['formattedStarter', original.code.replace('    int written', '  int written'), original.expected, 4, 3, 'help-run-evidence'],
      ['transfer', transfer, 'C%\ncount=3', 4, 3, 'help-transfer-feedback'],
      ['transferMismatch', transfer, 'C%\ncount=3', 4, 4, 'help-transfer-feedback'],
      ['differentEdit', transfer.replace('written);', 'written + 10);'), 'C%\ncount=13', 4, 3, 'help-transfer-feedback'],
      ['formattedTransfer', transfer.replace('    int written', '  int written'), 'C%\ncount=3', 4, 3, 'help-transfer-feedback'],
      ['negativeCount', transfer.replace('written);', 'written - 4);'), 'C%\ncount=-1', 4, '', 'help-transfer-feedback'],
      ['missingCount', transfer.replace('count=%d', 'other=%d'), 'C%\nother=3', 4, 3, 'help-transfer-feedback'],
      ['ambiguousCount', transfer.replace('return 0;', 'printf("count=4\\n"); return 0;'), 'C%\ncount=3\ncount=4', 4, 3, 'help-transfer-feedback']
    ]) {
      window.document.body.innerHTML = window.authoredLessons.render(chapter, manualTopic);
      get('help-prediction').value = count;
      get('help-transfer').value = transferCount;
      if (!get('output')) {
        const output = window.document.createElement('pre');
        output.id = 'output';
        window.document.body.append(output);
      }
      get('output').textContent = result;
      window.dispatchEvent(new window.CustomEvent('c-foundry:program-run', {
        detail: { lessonId: 'example-first-program-6', code, output: result }
      }));
      readManual('feedback.run.' + name, get(host).textContent);
    }
    // Begin a new attempt after verified feedback; even if that run later fails
    // or stops, the previous result must not be presented as the new result.
    get('help-transfer').value = '3';
    get('output').textContent = 'C%\ncount=3';
    window.dispatchEvent(new window.CustomEvent('c-foundry:program-run', {
      detail: { lessonId: 'example-first-program-6', code: transfer, output: 'C%\ncount=3' }
    }));
    window.dispatchEvent(new window.CustomEvent('c-foundry:program-start', {
      detail: { lessonId: 'example-first-program-6', code: transfer }
    }));
    readManual('feedback.run.attemptReset', get('help-transfer-feedback').textContent);
    return { routes: [...routes], rows, key };
  } finally {
    window.close();
  }
}

const mode = process.argv[2];
if (mode === '--e24-inventory' || mode === '--e3-inventory' || mode === '--f1-inventory' || mode === '--f2-inventory' || mode === '--f3-inventory' || mode === '--f4-inventory' || mode === '--f5-inventory') {
  for (const [chapterId, number] of ledgers) {
    const {routes,rows}=collect(chapterId);
    console.log(JSON.stringify({chapterId,number,routes,rows:[...rows.values()]}));
  }
} else if (mode === '--diff') {
  const chapterId = process.argv[4] || 'first-program';
  const { routes, rows } = collect(chapterId);
  const original = collect(chapterId, process.argv[3]);
  console.log(JSON.stringify({ routes, original: [...original.rows.values()], current: [...rows.values()] }));
} else {
  function reconcile({routes, rows, key}, chapterId, audit, checkBaseline = false) {
    assert.deepEqual(Object.keys(audit.routes), routes, 'Update the ' + chapterId + ' route inventory');
    const originals = record => record.items.flatMap(([, , original]) => original === null ? [] : [original]);
    const replacements = record => record.items.flatMap(([, , , replacement]) => replacement === null ? [] : [replacement]);
    if (checkBaseline) {
      const original = collect(chapterId, audit.baseline);
      for (const record of audit.fields) {
        const id = key(record.route, record.source, record.field);
        assert.deepEqual(originals(record), original.rows.get(id)?.sentences || [], id);
        original.rows.delete(id);
      }
      assert.equal(original.rows.size, 0, 'Unreviewed fields in the baseline');
    }
    const counts = Object.fromEntries(routes.map(route => [route, 0]));
    const audited = new Set();
    for (const record of audit.fields) {
      const id = key(record.route, record.source, record.field);
      assert.ok(!audited.has(id), 'Repeated field ' + id);
      audited.add(id);
      assert.ok(audit.rationales[record.rationale], 'Missing rationale for ' + id);
      assert.ok(audit.evidence[record.evidence], 'Missing evidence for ' + id);
      const replacement = replacements(record);
      assert.deepEqual(replacement, rows.get(id)?.sentences || [], id);
      const itemIds = new Set();
      for (const [item, disposition, original, updated] of record.items) {
        assert.match(item, /^[sa]\d+$/, id);
        assert.ok(!itemIds.has(item), 'Repeated item ' + id + ' ' + item);
        itemIds.add(item);
        const expected = original === null ? 'add' : updated === null ? 'remove' : original === updated ? 'pass' : 'rewrite';
        assert.equal(disposition, expected, id + ' ' + item);
      }
      counts[record.route] += replacement.length;
      rows.delete(id);
    }
    assert.equal(rows.size, 0, 'Unreviewed authored fields: ' + [...rows.keys()].join(', '));
    for (const route of routes) {
      assert.equal(audit.routes[route].reviewedItems, counts[route], route);
      assert.ok(Array.isArray(audit.routes[route].prerequisites), route);
    }
    assert.equal(audit.reviewedItems, Object.values(counts).reduce((sum, count) => sum + count, 0));
  }

  const reorder = JSON.parse(fs.readFileSync('docs/course-audit/curriculum-reorder-delta.json','utf8'));
  const reorderIds = ['simd-lanes','simd-compiler','simd-memory','simd-reductions','simd-layout','simd-selection','simd-dispatch','richer-queries','multi-client','isolation','snapshots','maintenance','reliability'];
  assert.deepEqual(reorder.order, reorderIds.map((id,i)=>({id,previous:[45,46,47,48,49,50,51,43,39,40,41,42,44][i],current:39+i})));
  const reorderRows = new Map(reorder.items.map(r=>[JSON.stringify([r.chapter,r.route,r.source,r.field]),r]));
  assert.equal(reorderRows.size,reorder.items.length);
  for (const r of reorder.items) assert.notDeepEqual(r.original,r.replacement);
  const performance=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-performance-delta.json','utf8'));
  const keyOf=r=>JSON.stringify([r.chapter,r.route,r.source,r.field]);
  const performanceRows=new Map(performance.items.map(r=>[keyOf(r),r]));
  assert.equal(performanceRows.size,performance.items.length);
  const d2=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-performance-d2-delta.json','utf8'));
  const d2Rows=new Map(d2.items.map(r=>[keyOf(r),r]));
  assert.equal(d2Rows.size,d2.items.length);
  const e1=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-advanced-c-delta.json','utf8'));
  const e1Rows=new Map(e1.items.map(r=>[keyOf(r),r]));
  assert.equal(e1Rows.size,e1.items.length);
  const e2=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-os-processes-delta.json','utf8'));
  const e2Rows=new Map(e2.items.map(r=>[keyOf(r),r]));
  assert.equal(e2Rows.size,e2.items.length);
  const e22=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-os-fd-io-delta.json','utf8'));
  const e22Rows=new Map(e22.items.map(r=>[keyOf(r),r]));
  const e23=JSON.parse(fs.readFileSync("docs/course-audit/curriculum-os-mapping-delta.json","utf8"));
  const e23Rows=new Map(e23.items.map(r=>[keyOf(r),r]));
  assert.equal(e23Rows.size,e23.items.length);
  const e24=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-os-e24-delta.json','utf8'));
  const e24Rows=new Map(e24.items.map(r=>[keyOf(r),r]));
  assert.equal(e24Rows.size,e24.items.length);
  const e3=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-os-loopback-delta.json','utf8'));
  const e3Rows=new Map(e3.items.map(r=>[keyOf(r),r]));
  assert.equal(e3Rows.size,e3.items.length);
  assert.equal(e22Rows.size,e22.items.length);
  const f1=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-column-analytics-delta.json','utf8'));
  const f1Rows=new Map(f1.items.map(r=>[keyOf(r),r]));
  assert.equal(f1Rows.size,f1.items.length);
  const f2=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-typed-operators-delta.json','utf8'));
  const f2Rows=new Map(f2.items.map(r=>[keyOf(r),r]));
  const f3=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-tinydb-owner-delta.json','utf8'));
  const f3Rows=new Map(f3.items.map(r=>[keyOf(r),r]));assert.equal(f3Rows.size,f3.items.length);
  const f4=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-tinydb-journal-delta.json','utf8'));
  const f4Rows=new Map(f4.items.map(r=>[keyOf(r),r]));assert.equal(f4Rows.size,f4.items.length);
  const f5=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-tinydb-service-delta.json','utf8'));
  const f5Rows=new Map(f5.items.map(r=>[keyOf(r),r]));assert.equal(f5Rows.size,f5.items.length);
  assert.equal(f2Rows.size,f2.items.length);
  const p2a=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-compiler-simd-depth-delta.json','utf8'));
  assert.equal(new Set(p2a.items.map(keyOf)).size,p2a.items.length);
  assert.ok(p2a.items.every(r=>['simd-compiler','simd-selection','simd-dispatch','maintenance'].includes(r.chapter)));
  const g4a=JSON.parse(fs.readFileSync('docs/course-audit/g4a-transfer-delta.json','utf8'));
  assert.equal(new Map(g4a.items.map(r=>[keyOf(r),r])).size,g4a.items.length);
  const g4b=JSON.parse(fs.readFileSync('docs/course-audit/g4b-transfer-delta.json','utf8'));
  assert.equal(new Map(g4b.items.map(r=>[keyOf(r),r])).size,g4b.items.length);
  const g4c=JSON.parse(fs.readFileSync('docs/course-audit/g4c-delayed-retrieval-delta.json','utf8'));
  assert.equal(new Map(g4c.items.map(r=>[keyOf(r),r])).size,g4c.items.length);
  // The combined transfer package has disjoint chapter surfaces and one exact predecessor.
  assert.equal(g4a.baseline,g4b.baseline);
  assert.equal(new Set([...g4a.items,...g4b.items].map(keyOf)).size,g4a.items.length+g4b.items.length);


  const p2b=JSON.parse(fs.readFileSync('docs/course-audit/curriculum-performance-depth-delta.json','utf8'));
  assert.equal(new Set(p2b.items.map(keyOf)).size,p2b.items.length);
  assert.ok(p2b.items.every(r=>['perf-compiler','perf-locality','perf-counters','typed-joins'].includes(r.chapter)));

  function verifyDelta(original,current,changed,chapterId){
    const expected=[];
    for(const k of new Set([...original.rows.keys(),...current.rows.keys()])){
      const before=original.rows.get(k),after=current.rows.get(k);
      if(JSON.stringify(before?.sentences||[])!==JSON.stringify(after?.sentences||[])){
        const {route,source,field}=after||before;
        expected.push({chapter:chapterId,route,source,field,original:before?.sentences||[],replacement:after?.sentences||[]});
      }
    }
    const ordered=rows=>rows.map(r=>JSON.stringify(r)).sort();
    assert.deepEqual(ordered(changed),ordered(expected),chapterId+' complete accepted-predecessor delta');
  }
  const prefetch=JSON.parse(fs.readFileSync('docs/course-audit/native-prefetch-delta.json','utf8'));
  assert.equal(new Set(prefetch.items.map(keyOf)).size,prefetch.items.length);
  assert.ok(prefetch.items.every(r=>['perf-compiler','perf-locality'].includes(r.chapter)));
  for (const [chapterId, number] of ledgers) {
    const audit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-' + number + '.json', 'utf8'));
    const currentChapter = collect(chapterId);
    // Reverse the new exact successor before replaying all accepted historical
    // chains. Reconcile the current ledger separately, never overwrite history.
    const chapter={...currentChapter,rows:new Map(currentChapter.rows)};
    const nativePrefetch=prefetch.items.filter(r=>r.chapter===chapterId);
    for(const r of nativePrefetch){
      const id=chapter.key(r.route,r.source,r.field);
      assert.notDeepEqual(r.original,r.replacement);
      assert.deepEqual(chapter.rows.get(id)?.sentences||[],r.replacement,'native prefetch current field');
      if(r.original.length)chapter.rows.set(id,{route:r.route,source:r.source,field:r.field,sentences:r.original});
      else chapter.rows.delete(id);
    }
    if(mode==='--native-prefetch-baseline'||mode==='--baseline')
      verifyDelta(collect(chapterId,prefetch.baseline),currentChapter,nativePrefetch,chapterId);
    const delayedCurrent={...chapter,rows:new Map(chapter.rows)};
    const delayed=g4c.items.filter(r=>r.chapter===chapterId);
    for(const r of delayed){
      const id=chapter.key(r.route,r.source,r.field);
      assert.notDeepEqual(r.original,r.replacement);
      assert.deepEqual(chapter.rows.get(id)?.sentences||[],r.replacement,'G4C current field');
      if(r.original.length)chapter.rows.set(id,{route:r.route,source:r.source,field:r.field,sentences:r.original});
      else chapter.rows.delete(id);
    }
    if(mode==='--g4c-delayed-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,g4c.baseline),delayedCurrent,delayed,chapterId);
    const g4Current={...chapter,rows:new Map(chapter.rows)};
    const transfer=g4a.items.filter(r=>r.chapter===chapterId);
    const treeGraph=g4b.items.filter(r=>r.chapter===chapterId);
    for(const r of [...transfer,...treeGraph]){
      const id=chapter.key(r.route,r.source,r.field);
      assert.notDeepEqual(r.original,r.replacement);
      assert.deepEqual(chapter.rows.get(id)?.sentences||[],r.replacement,'G4 current field');
      if(r.original.length)chapter.rows.set(id,{route:r.route,source:r.source,field:r.field,sentences:r.original});
      else chapter.rows.delete(id);
    }
    if(mode==='--g4a-baseline'&&transfer.length)verifyDelta(collect(chapterId,g4a.baseline),g4Current,transfer,chapterId);
    if(mode==='--g4b-baseline'&&treeGraph.length)verifyDelta(collect(chapterId,g4b.baseline),g4Current,treeGraph,chapterId);
    if(mode==='--g4-transfer-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,g4a.baseline),g4Current,[...transfer,...treeGraph],chapterId);
    const p2bCurrent={...chapter,rows:new Map(chapter.rows)};
    // P2B follows P2A on the provisional full #148 F5 chain. Reverse
    // P2B first, retaining the precise prior P2A surface for its delta.
    const performanceDepth=p2b.items.filter(r=>r.chapter===chapterId);
    for(const r of performanceDepth){
      const id=chapter.key(r.route,r.source,r.field);
      assert.notDeepEqual(r.original,r.replacement);
      assert.deepEqual(chapter.rows.get(id)?.sentences||[],r.replacement,'P2B current field');
      if(r.original.length)chapter.rows.set(id,{route:r.route,source:r.source,field:r.field,sentences:r.original});
      else chapter.rows.delete(id);
    }
    if(mode==='--performance-depth-baseline'||mode==='--baseline')
      verifyDelta(collect(chapterId,p2b.baseline),p2bCurrent,performanceDepth,chapterId);
    const p2aCurrent={...chapter,rows:new Map(chapter.rows)};
    const depth=p2a.items.filter(r=>r.chapter===chapterId);
    for(const r of depth){
      const id=chapter.key(r.route,r.source,r.field);
      assert.notDeepEqual(r.original,r.replacement);
      assert.deepEqual(chapter.rows.get(id)?.sentences||[],r.replacement);
      if(r.original.length)chapter.rows.set(id,{route:r.route,source:r.source,field:r.field,sentences:r.original});
      else chapter.rows.delete(id);
    }
    if(mode==='--compiler-simd-depth-baseline'||mode==='--baseline')
      verifyDelta(collect(chapterId,p2a.baseline),p2aCurrent,depth,chapterId);
    const changed = reorder.items.filter(r=>r.chapter===chapterId);
    for(const r of changed){
      const later=performanceRows.get(keyOf(r));
      if(later)assert.deepEqual(later.original,r.replacement,'Reorder history chain');
      else if(d2Rows.has(keyOf(r)))assert.deepEqual(d2Rows.get(keyOf(r)).original,r.replacement,'Reorder to D2 history chain');
      else if(e1Rows.has(keyOf(r)))assert.deepEqual(e1Rows.get(keyOf(r)).original,r.replacement,'Historical to E1 chain');
      else if(e2Rows.has(keyOf(r)))assert.deepEqual(e2Rows.get(keyOf(r)).original,r.replacement,'Historical to E2 chain');else if(e22Rows.has(keyOf(r)))assert.deepEqual(e22Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.2 chain');else if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);
    }
    const next=performance.items.filter(r=>r.chapter===chapterId);
    for(const r of next){
      if(d2Rows.has(keyOf(r)))assert.deepEqual(d2Rows.get(keyOf(r)).original,r.replacement,'D1 to D2 history chain');
      else if(e1Rows.has(keyOf(r)))assert.deepEqual(e1Rows.get(keyOf(r)).original,r.replacement,'Historical to E1 chain');
      else if(e2Rows.has(keyOf(r)))assert.deepEqual(e2Rows.get(keyOf(r)).original,r.replacement,'Historical to E2 chain');else if(e22Rows.has(keyOf(r)))assert.deepEqual(e22Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.2 chain');else if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);
      assert.notDeepEqual(r.original,r.replacement);
    }
    const more=d2.items.filter(r=>r.chapter===chapterId);
    for(const r of more){if(e1Rows.has(keyOf(r)))assert.deepEqual(e1Rows.get(keyOf(r)).original,r.replacement,'D2 to E1 chain');else if(e2Rows.has(keyOf(r)))assert.deepEqual(e2Rows.get(keyOf(r)).original,r.replacement,'Historical to E2 chain');else if(e22Rows.has(keyOf(r)))assert.deepEqual(e22Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.2 chain');else if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    const latest=e1.items.filter(r=>r.chapter===chapterId);
    for(const r of latest){if(e2Rows.has(keyOf(r)))assert.deepEqual(e2Rows.get(keyOf(r)).original,r.replacement,'E1 to E2 chain');else if(e22Rows.has(keyOf(r)))assert.deepEqual(e22Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.2 chain');else if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    const os=e2.items.filter(r=>r.chapter===chapterId);
    for(const r of os){if(e22Rows.has(keyOf(r)))assert.deepEqual(e22Rows.get(keyOf(r)).original,r.replacement,'E2.1 to E2.2 chain');else if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    const fd=e22.items.filter(r=>r.chapter===chapterId);
    for(const r of fd){if(e23Rows.has(keyOf(r)))assert.deepEqual(e23Rows.get(keyOf(r)).original,r.replacement,'E2.2 to E2.3 chain');else if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'Historical to E2.4 chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    if(mode==='--reorder-baseline'||mode==='--baseline'){
      verifyDelta(collect(chapterId,reorder.baseline),collect(chapterId,performance.baseline),changed,chapterId);
    }
    if(mode==='--performance-baseline'||mode==='--baseline'){
      verifyDelta(collect(chapterId,performance.baseline),collect(chapterId,d2.baseline),next,chapterId);
    }
    if(mode==='--performance-d2-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,d2.baseline),collect(chapterId,e1.baseline),more,chapterId);
    if(mode==='--advanced-c-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e1.baseline),collect(chapterId,e2.baseline),latest,chapterId);
    if(mode==='--os-processes-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e2.baseline),collect(chapterId,e22.baseline),os,chapterId);
    if(mode==='--os-fd-io-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e22.baseline),collect(chapterId,e23.baseline),fd,chapterId);
    const mapping=e23.items.filter(r=>r.chapter===chapterId);
    for(const r of mapping){if(e24Rows.has(keyOf(r)))assert.deepEqual(e24Rows.get(keyOf(r)).original,r.replacement,'E2.3 to E2.4 history chain');else if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'Historical to E3 chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    if(mode==='--os-mapping-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e23.baseline),collect(chapterId,e24.baseline),mapping,chapterId);
    const readiness=e24.items.filter(r=>r.chapter===chapterId);
    for(const r of readiness){if(e3Rows.has(keyOf(r)))assert.deepEqual(e3Rows.get(keyOf(r)).original,r.replacement,'E2.4 to E3 history chain');else if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'History to F1 chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    if(mode==='--os-e24-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e24.baseline),collect(chapterId,e3.baseline),readiness,chapterId);
    const loopback=e3.items.filter(r=>r.chapter===chapterId);
    for(const r of loopback){if(f1Rows.has(keyOf(r)))assert.deepEqual(f1Rows.get(keyOf(r)).original,r.replacement,'E3 to F1 history chain');else if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement,'Historical to F2 chain');else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);assert.notDeepEqual(r.original,r.replacement);}
    if(mode==='--os-loopback-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,e3.baseline),collect(chapterId,f1.baseline),loopback,chapterId);
    const analytics=f1.items.filter(r=>r.chapter===chapterId);
    for(const r of analytics){
      assert.notDeepEqual(r.original,r.replacement);
      if(f2Rows.has(keyOf(r)))assert.deepEqual(f2Rows.get(keyOf(r)).original,r.replacement);else if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement,'Historical to F3 chain');else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);
    }
    if(mode==='--column-analytics-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,f1.baseline),collect(chapterId,f2.baseline),analytics,chapterId);
    const operators=f2.items.filter(r=>r.chapter===chapterId);
    for(const r of operators){assert.notDeepEqual(r.original,r.replacement);if(f3Rows.has(keyOf(r)))assert.deepEqual(f3Rows.get(keyOf(r)).original,r.replacement);else if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement,'Historical to F4 chain');else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);}
    const owner=f3.items.filter(r=>r.chapter===chapterId);
    for(const r of owner){assert.notDeepEqual(r.original,r.replacement);if(f4Rows.has(keyOf(r)))assert.deepEqual(f4Rows.get(keyOf(r)).original,r.replacement);else if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement,'Historical to F5 chain');else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);}
    if(mode==='--tinydb-owner-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,f3.baseline),collect(chapterId,f4.baseline),owner,chapterId);
    const journal=f4.items.filter(r=>r.chapter===chapterId);
    for(const r of journal){assert.notDeepEqual(r.original,r.replacement);if(f5Rows.has(keyOf(r)))assert.deepEqual(f5Rows.get(keyOf(r)).original,r.replacement);else assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);}
    const service=f5.items.filter(r=>r.chapter===chapterId);
    for(const r of service){assert.notDeepEqual(r.original,r.replacement);assert.deepEqual(chapter.rows.get(chapter.key(r.route,r.source,r.field))?.sentences||[],r.replacement);}
    if(mode==='--tinydb-service-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,f5.baseline),collect(chapterId,p2a.baseline),service,chapterId);
    if(mode==='--tinydb-journal-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,f4.baseline),collect(chapterId,f5.baseline),journal,chapterId);
    if(mode==='--typed-operators-baseline'||mode==='--baseline')verifyDelta(collect(chapterId,f2.baseline),collect(chapterId,f3.baseline),operators,chapterId);
    reconcile(currentChapter, chapterId, audit, mode === '--baseline');
    console.log('PASS Chapter ' + audit.chapter + ' audit reconciles ' + audit.fields.length + ' fields and ' +
      audit.reviewedItems + ' current items on ' + currentChapter.routes.length + ' routes');
  }

  const chapterId = 'first-program';
  const audit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-01.json', 'utf8'));
  const reconcileMutation = overrides => reconcile(collect(chapterId, undefined, overrides), chapterId, audit);
  // These mutations exercise the same collector and reconciliation path used
  // for the ledger. No repository files are modified by the tests.
  const readings = fs.readFileSync('dist/readings.js', 'utf8');
  const part = fs.readFileSync('dist/part1.js', 'utf8');
  const manualErrorsSource=fs.readFileSync('dist/manuals.js','utf8');
  assert.throws(()=>reconcileMutation({'dist/manuals.js':manualErrorsSource.replace('The invalid descriptor is EBADF','Unreviewed error feedback')}),/errors.feedback.correct/);
  assert.throws(()=>reconcileMutation({'dist/manuals.js':manualErrorsSource.replace('CAVEATS warns about formatting into an output buffer that overlaps an input object.','Unreviewed caveat.')}),/reading-map/);
  assert.throws(()=>reconcileMutation({'dist/manuals.js':manualErrorsSource.replace('MT-Safe locale is the documented conditional thread-safety marking','Unreviewed attribute feedback')}),/attributes.feedback.correct/);
  const mutate = (source, from, to) => {
    assert.ok(source.includes(from), 'Mutation anchor missing: ' + from);
    return source.replace(from, () => to);
  };
  assert.throws(() => reconcileMutation({
    'dist/readings.js': mutate(readings, 'class="source-step-position">Step ', 'class="source-step-position">Position ')
  }), /sourceTrace\.position/);
  for (const comment of [' /* Unreviewed block. */', ' /* First line.\nSecond line. */', ' // Unreviewed trailing comment.']) {
    // Insert into the authored JSON string, not into JavaScript outside the C source.
    const encoded = JSON.stringify(comment).slice(1, -1);
    assert.throws(() => reconcileMutation({
      'dist/part1.js': mutate(part, 'printf(\\"Hello, C!\\\\n\\");', 'printf(\\"Hello, C!\\\\n\\");' + encoded)
    }), /Unreviewed authored fields|topics\.1\.code\.line/);
  }
  assert.deepEqual(scanC('printf("/* not a comment */ // literal"); char q = \'\\\'\'; // actual\n/* block\ncomment */')
    .comments.map(item => item.text), ['actual', 'block\ncomment']);
  assert.deepEqual(scanC('/* puts("not printed"); */\nprintf("prefix %d", value); fprintf(stderr, "failure");')
    .output.map(item => item.text), ['prefix %d', 'failure']);
  assert.deepEqual(scanC('printf("id=%" PRIu32 " score=%" PRIu16 "\\n", id, score);')
    .output.map(item => item.text), ['id=%" PRIu32 " score=%" PRIu16 "\\n']);
  const values = 'values';
  for (const [part, from, to] of [
    ['caption', '<caption>', '<caption>Unreviewed caption. '],
    ['headings', '<th scope="col">', '<th scope="col">Unreviewed heading. '],
    ['rows', "'<td>' + escape(value)", "'<td>Unreviewed cell. ' + escape(value)"]
  ]) {
    const override = { 'dist/readings.js': mutate(readings, from, to) };
    assert.throws(() => collect(values, undefined, override), new RegExp('exampleTable ' + part));
  }
  const recordsChapter = 'structured-data';
  const recordsAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-08.json', 'utf8'));
  const recordsSource = fs.readFileSync('dist/lessons.js', 'utf8');
  for (const message of ['unexpected row change', 'invalid update status', 'name is missing its terminator']) {
    const entries = [['code', recordsSource.indexOf(message)], ['solution', recordsSource.lastIndexOf(message)]];
    assert.ok(entries[0][1] >= 0 && entries[1][1] > entries[0][1], 'Missing record scaffold or reference message');
    for (const [field, index] of entries) {
      const changed = recordsSource.slice(0, index) + 'Unreviewed message' + recordsSource.slice(index + message.length);
      const inventory = collect(recordsChapter, undefined, { 'dist/lessons.js': changed });
      assert.throws(() => reconcile(inventory, recordsChapter, recordsAudit), new RegExp('records\\.' + field + '\\.output'));
    }
  }
  const projectChapter = 'larger-programs';
  const projectAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-09.json', 'utf8'));
  const projectTool = 'tools/project.py';
  const projectMutation = mutate(fs.readFileSync(projectTool, 'utf8'), 'Project checks failed.', 'Unreviewed project error.');
  assert.throws(() => reconcile(collect(projectChapter, undefined, { [projectTool]: projectMutation }),
    projectChapter, projectAudit), /tools\/project\.py exit\.line/);
  const explorer = 'dist/visuals.js';
  const explorerAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-11.json', 'utf8'));
  const explorerSource = fs.readFileSync(explorer, 'utf8');
  const changedEndpoint = mutate(explorerSource, 'binary adds ${doubledBinary-binary}.',
    'binary adds ${doubledBinary-binary}.${n === 1024 ? " Unreviewed endpoint feedback." : ""}');
  assert.throws(() => reconcile(collect('big-o', undefined, { [explorer]: changedEndpoint }),
    'big-o', explorerAudit), /dist\/visuals\.js explorer\.10\./);
  const changedValue = mutate(explorerSource, "sizeSlider.setAttribute('aria-valuetext',valueText);",
    "sizeSlider.setAttribute('aria-valuetext',n === 2 ? 'Unreviewed value' : valueText);");
  assert.throws(() => reconcile(collect('big-o', undefined, { [explorer]: changedValue }),
    'big-o', explorerAudit), /dist\/visuals\.js explorer\.1\.aria-valuetext/);
  const shipAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-30.json', 'utf8'));
  const checklist = 'native/chapters/ship/RELEASE-CHECKLIST.md';
  const checklistSource = fs.readFileSync(checklist, 'utf8');
  for (const changed of [
    mutate(checklistSource, 'Original fixture: 88 bytes', 'Unreviewed release fixture: 88 bytes'),
    checklistSource + '\n- Unreviewed release instruction.\n'
  ]) {
    assert.throws(() => reconcile(collect('ship', undefined, { [checklist]: changed }),
      'ship', shipAudit), /RELEASE-CHECKLIST\.md line|Unreviewed authored fields/);
  }
  const checker = 'tools/check_release_fixture.py';
  const checkerSource = fs.readFileSync(checker, 'utf8');
  for (const message of ['FAIL: file is not the independently specified original 88-byte two-row fixture',
    'PASS original TDB1 fixture: 88 bytes; ID1 Ada90; ID2 Grace80']) {
    const changed = mutate(checkerSource, message, 'Unreviewed release diagnostic.');
    assert.throws(() => reconcile(collect('ship', undefined, { [checker]: changed }),
      'ship', shipAudit), /check_release_fixture\.py output\.line/);
  }
  const standardsTool = 'tools/standards.py';
  const standardsAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-31.json', 'utf8'));
  const standardsSource = fs.readFileSync(standardsTool, 'utf8');
  const changedProbe = mutate(standardsSource, "print('    diagnostic:', line)", "print('    unreviewed diagnostic:', line)");
  assert.throws(() => reconcile(collect('standards-evolution', undefined, { [standardsTool]: changedProbe }),
    'standards-evolution', standardsAudit), /tools\/standards\.py line/);
  const numericTool = 'tools/check_numeric.py';
  const numericAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-32.json', 'utf8'));
  const changedNumeric = mutate(fs.readFileSync(numericTool, 'utf8'), 'independent cases', 'unreviewed cases');
  assert.throws(() => reconcile(collect('c-guarantees', undefined, { [numericTool]: changedNumeric }),
    'c-guarantees', numericAudit), /tools\/check_numeric\.py line/);
  const portableTool = 'tools/check_portability.py';
  const portableAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-33.json', 'utf8'));
  const changedPortable = mutate(fs.readFileSync(portableTool, 'utf8'), 'PASS monotonic probe: compile/link succeeded; execution succeeded', 'unreviewed probe diagnostic');
  assert.throws(() => reconcile(collect('portable-c', undefined, { [portableTool]: changedPortable }),
    'portable-c', portableAudit), /tools\/check_portability\.py line/);
  const hardeningAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-34.json', 'utf8'));
  const portableReadme = 'native/portability/README.md';
  const changedReadme = mutate(fs.readFileSync(portableReadme, 'utf8'), 'The independent checker accepts only the original Ada90/Grace80 fixture.', 'Unreviewed checker claim.');
  assert.throws(() => reconcile(collect('hardening-tinydb', undefined, { [portableReadme]: changedReadme }),
    'hardening-tinydb', hardeningAudit), /native\/portability\/README\.md line/);
  const coordinationAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-45.json', 'utf8'));
  const coordinationTool = 'tools/check_coordination.py';
  const changedCoordination = mutate(fs.readFileSync(coordinationTool, 'utf8'), 'PASS full producer wait: close', 'unreviewed producer diagnostic');
  assert.throws(() => reconcile(collect('coordination', undefined, { [coordinationTool]: changedCoordination }),
    'coordination', coordinationAudit), /tools\/check_coordination\.py line/);
  const storageAudit = JSON.parse(fs.readFileSync('docs/course-audit/chapter-47.json', 'utf8'));
  assert.throws(() => reconcile(collect('concurrent-storage', undefined, { [coordinationTool]: changedCoordination }),
    'concurrent-storage', storageAudit), /tools\/check_coordination\.py line/);

  const readerTool = 'tools/check_reader_compatibility.py';
  const changedReader = mutate(fs.readFileSync(readerTool, 'utf8'), 'noncanonical-padding', 'unreviewed fixture label');
  assert.throws(() => reconcile(collect('hardening-tinydb', undefined, { [readerTool]: changedReader }),
    'hardening-tinydb', hardeningAudit), /tools\/check_reader_compatibility\.py line/);
  const ownedTool='tools/check_owned_requests.py';
  const changedOwned=mutate(fs.readFileSync(ownedTool,'utf8'),'exactly_once=1','unreviewed release result');
  assert.throws(() => reconcile(collect('concurrent-storage',undefined,{[ownedTool]:changedOwned}),
    'concurrent-storage',storageAudit),/tools\/check_owned_requests\.py line/);
  const admissionAudit=JSON.parse(fs.readFileSync('docs/course-audit/chapter-66.json','utf8'));
  const admissionTool='tools/check_admission.py';
  const changedAdmission=mutate(fs.readFileSync(admissionTool,'utf8'),'available-space timed waits','unreviewed wait result');
  assert.throws(() => reconcile(collect('multi-client',undefined,{[admissionTool]:changedAdmission}),
    'multi-client',admissionAudit),/tools\/check_admission\.py line/);
  const checkpointAudit=JSON.parse(fs.readFileSync('docs/course-audit/chapter-72.json','utf8'));
  const checkpointTool='tools/check_checkpoint_fixture.py';
  const changedCheckpoint=mutate(fs.readFileSync(checkpointTool,'utf8'),'PASS independent checkpoint bytes','unreviewed checkpoint diagnostic');
  assert.throws(()=>reconcile(collect('maintenance',undefined,{[checkpointTool]:changedCheckpoint}),
    'maintenance',checkpointAudit),/tools\/check_checkpoint_fixture\.py line/);
  const protocolTool='tools/check_checkpoint_protocol.py';
  const changedProtocol=mutate(fs.readFileSync(protocolTool,'utf8'),'PASS controlled syscall-return boundaries','unreviewed test message');
  assert.throws(()=>reconcile(collect('maintenance',undefined,{[protocolTool]:changedProtocol}), 'maintenance',checkpointAudit),/tools\/check_checkpoint_protocol\.py line/);
  const reliabilityAudit=JSON.parse(fs.readFileSync('docs/course-audit/chapter-76.json','utf8'));
  const contentionTool='tools/check_contention.py';
  const changedContention=mutate(fs.readFileSync(contentionTool,'utf8'),'PASS injected non-EBUSY return','unreviewed error result');
  assert.throws(()=>reconcile(collect('reliability',undefined,{[contentionTool]:changedContention}), 'reliability',reliabilityAudit),/tools\/check_contention\.py line/);
  const e24Audit=JSON.parse(fs.readFileSync('docs/course-audit/chapter-42.json','utf8'));
  const e24Tool='tools/check_os_e24.py';
  const changedE24=mutate(fs.readFileSync(e24Tool,'utf8'),'PASS E2.4 independent framing oracle on both decoder copies','unreviewed frame diagnostic');
  assert.throws(()=>reconcile(collect('os-ipc',undefined,{[e24Tool]:changedE24}),'os-ipc',e24Audit),/tools\/check_os_e24\.py line/);
  const e3Audit=JSON.parse(fs.readFileSync('docs/course-audit/chapter-43.json','utf8'));
  const e3Tool='tools/check_os_loopback.py';
  const changedE3=mutate(fs.readFileSync(e3Tool,'utf8'),'PASS E3 independent endpoint, frame, timeout and acquired-descriptor oracle','unreviewed loopback contract');
  assert.throws(()=>reconcile(collect('os-loopback',undefined,{[e3Tool]:changedE3}),'os-loopback',e3Audit),/tools\/check_os_loopback\.py line/);
  console.log('PASS chapter audit mutation checks');
}
