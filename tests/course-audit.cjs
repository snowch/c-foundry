const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { JSDOM } = require('jsdom');

const chapterId = 'first-program';
const chapterRoute = '#/chapter/' + chapterId;
const ledger = 'docs/course-audit/chapter-01.json';
const parts = Array.from({ length: 9 }, (_, i) => 'part' + (i + 1));
const files = ['course', 'lessons', ...parts, 'references', 'concepts', 'manual-pages', 'manuals', 'readings'];
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

function collect(revision) {
  const dom = new JSDOM('', { url: 'https://example.test', runScripts: 'outside-only' });
  const { window } = dom;
  try {
    for (const file of files) {
      const path = 'dist/' + file + '.js';
      window.eval(revision
        ? execFileSync('git', ['show', revision + ':' + path], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
        : fs.readFileSync(path, 'utf8'));
    }
    const authored = window.PART_ONE[chapterId];
    const chapter = window.COURSE.chapters.find(chapter => chapter.id === chapterId);
    const rows = new Map();
    const routes = new Set();
    const key = (route, source, field) => [route, source, field].join(' ');
    const plain = value => JSDOM.fragment(value).textContent.trim();
    const add = (route, source, field, value, kind = 'prose') => {
      if (!value) return;
      const sentences = [];
      const whole = plain(value);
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
        if (name === 'code' || name === 'solution') {
          for (const [index, line] of value.split('\n').entries()) {
            const comment = line.match(/^\s*\/\/\s*(.*)/)?.[1];
            if (comment) add(route, source, field + '.line' + (index + 1), comment);
          }
        } else if (typeof value === 'object' && value) {
          collectFields(route, source, value, field + '.');
        } else if (typeof value === 'string') {
          const literal = ['output', 'expected', 'input', 'command', 'choices', 'hint'].some(
            key => name === key || field.includes('.' + key + '.'));
          add(route, source, field, value, literal ? 'literal' : 'prose');
        }
      }
    };

    collectFields(chapterRoute, 'dist/part1.js', { intro: authored.intro, outcomes: authored.outcomes });
    add(chapterRoute, 'dist/course.js', 'project', chapter.project);
    add(chapterRoute, 'dist/course.js', 'title', chapter.title);
    add(chapterRoute, 'dist/course.js', 'execution.reason', chapter.execution.reason);
    for (const topic of chapter.topics) {
      const route = chapterRoute + '/' + topic.id;
      const lesson = authored.topics[topic.id];
      add(route, 'dist/course.js', 'topics.' + topic.id + '.title', topic.title);
      collectFields(route, 'dist/part1.js', lesson, 'topics.' + topic.id + '.');

      const diagram = window.conceptDiagrams.get(chapterId, topic.id);
      if (diagram) {
        const { title, caption, description, note, data } = diagram;
        collectFields(route, 'dist/concepts.js', {
          title, caption, description, note,
          data: data.map(({ label, value, detail }) => ({ label, value, detail }))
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
      const rendered = JSDOM.fragment(window.authoredLessons.render(chapter, topic));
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
      const lesson = window.LESSONS.find(lesson => lesson.id === practice.id);
      const { title, time, tag, concept, body, detail, task, hint, code, solution, input, tests } = lesson;
      collectFields(practice.href, 'dist/lessons.js',
        { title, time, tag, concept, body, detail, task, hint, code, solution, input, tests }, practice.id + '.');
    }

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
      ['transfer', transfer, 'C%\ncount=3', 4, 3, 'help-transfer-feedback'],
      ['transferMismatch', transfer, 'C%\ncount=3', 4, 4, 'help-transfer-feedback'],
      ['differentEdit', transfer.replace('written);', 'written + 10);'), 'C%\ncount=13', 4, 3, 'help-transfer-feedback']
    ]) {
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
    return { routes: [...routes], rows, key };
  } finally {
    window.close();
  }
}

const { routes, rows, key } = collect();
if (process.argv[2] === '--diff') {
  const original = collect(process.argv[3]);
  console.log(JSON.stringify({ routes, original: [...original.rows.values()], current: [...rows.values()] }));
} else {
  const audit = JSON.parse(fs.readFileSync(ledger, 'utf8'));
  assert.deepEqual(Object.keys(audit.routes), routes, 'Update the Chapter 1 route inventory');
  const originals = record => record.items.flatMap(([, , original]) => original === null ? [] : [original]);
  const replacements = record => record.items.flatMap(([, , , replacement]) => replacement === null ? [] : [replacement]);
  if (process.argv[2] === '--baseline') {
    const original = collect(audit.baseline);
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
    const current = rows.get(id);
    const replacement = replacements(record);
    assert.deepEqual(replacement, current?.sentences || [], id);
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
  console.log('PASS Chapter 1 audit reconciles ' + audit.fields.length + ' fields and ' +
    audit.reviewedItems + ' current items on ' + routes.length + ' routes');
}
