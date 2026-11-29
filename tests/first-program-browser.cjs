const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { start } = require('./server.cjs');

(async () => {
  const { server, url } = await start({ root: '.build/site' });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ||
      (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()),
    headless: true
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const find = selector => page.locator(selector);
    const editor = find('#editor');
    const read = selector => find(selector).textContent();
    const openLesson = async id => {
      await page.goto(url + '#/chapter/first-program/' + id);
      await find('#inline-editor-host[data-topic="' + id + '"] #editor').waitFor();
    };
    const idle = () => page.waitForFunction(() => !document.querySelector('#editor').readOnly, null, { timeout: 120000 });
    const output = async expected => {
      await idle();
      assert.equal(await read('#output'), expected);
      assert.equal(await read('#engine-status'), 'Run finished');
    };
    const run = async expected => {
      await find('#run-button').click();
      await output(expected);
    };
    const change = async (before, after) => {
      const source = await editor.inputValue();
      assert.ok(source.includes(before), before);
      await editor.fill(source.replace(before, after));
    };

    await page.goto(url + '#/chapter/first-program');
    assert.equal(await find('.practice-list a').getAttribute('href'), '#/lesson/hello');
    await openLesson(1);
    assert.equal(await find('.lesson-after-run').getAttribute('open'), null);
    assert.equal(await find('label[for="course-prediction"]').textContent(), 'What greeting will appear in Console? (optional)');
    await find('#course-prediction').fill('Hello, C!');
    await find('#run-button').tap();
    await find('#runner-intro').waitFor();
    await find('#runner-intro').getByRole('button', { name: 'Continue run' }).tap();
    await output('Hello, C!');
    await find('.lesson-after-run summary').first().click();
    assert.equal(await find('[data-concept="first-build"]').isVisible(), true);
    assert.equal(await find('[data-concept="first-build"] .concept-node-label').allTextContents().then(labels => labels.join(', ')),
      'Source, Preprocess, Compile, Link, Run');
    await change('Hello, C!', 'Hello, Ada!');
    await run('Hello, Ada!');
    await find('#editor-tools summary').click();
    await find('#reset-button').click();
    assert.match(await editor.inputValue(), /Hello, C!/);
    await find('#undo-replace-button').click();
    assert.match(await editor.inputValue(), /Hello, Ada!/);
    assert.equal(await find('[data-lesson-complete]').isChecked(), false);
    if (await find('#editor-tools').evaluate(details => details.open)) await find('#editor-tools summary').click();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.screenshot({ path: `test-results/chapter-1-build-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 900 });

    await openLesson(2);
    const original = await editor.inputValue();
    const trace = find('.source-trace');
    const next = trace.getByRole('button', { name: 'Next step' });
    const previous = trace.getByRole('button', { name: 'Previous step' });
    const readTrace = async (line, expectedLine, expectedOutput) => {
      assert.match(await read('.source-step-position'), new RegExp('line ' + line + '$'));
      assert.equal(await read('.source-trace-code [aria-current="step"] code'), expectedLine);
      assert.equal(await read('.source-trace-state pre'), expectedOutput);
    };
    assert.deepEqual(await trace.locator('.source-trace-code code').allTextContents(),
      original.trimEnd().split('\n').map(line => line || ' '));
    assert.equal(await previous.getAttribute('aria-disabled'), 'true');
    await readTrace(5, '    printf("First\\n");', 'First');
    await next.focus();
    await page.keyboard.press('Enter');
    assert.equal(await next.evaluate(node => node === document.activeElement), true);
    await readTrace(6, '    printf("Second\\n");', 'First\nSecond');
    await next.tap();
    await readTrace(7, '    return 0;', 'First\nSecond');
    assert.equal(await next.getAttribute('aria-disabled'), 'true');
    await page.keyboard.press('Enter');
    await readTrace(7, '    return 0;', 'First\nSecond');
    await previous.tap();
    await readTrace(6, '    printf("Second\\n");', 'First\nSecond');
    await run('First\nSecond');
    await change('    printf("Second\\n");\n', '');
    await run('First');
    await editor.fill(original);
    await change('printf("First\\n");\n    printf("Second\\n");',
      'printf("Second\\n");\n    printf("First\\n");');
    await run('Second\nFirst');
    await readTrace(6, '    printf("Second\\n");', 'First\nSecond');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark']) {
        if (await find('html').getAttribute('data-theme') !== theme) await find('#theme').click();
        assert.ok(await trace.evaluate(node => node.scrollWidth <= node.clientWidth));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width === 390 || width === 1280) {
          await page.screenshot({ path: `test-results/chapter-1-trace-${width}-${theme}.png`, fullPage: true });
        }
      }
    }

    await openLesson(3);
    const formatStarter = await editor.inputValue();
    await run('Count: 3\nProgress: 100%');
    await change('%d\\n", 3', '%d\\n", 7');
    await change('100%%', '75%%');
    await run('Count: 7\nProgress: 75%');
    await change('    return 0;', '    printf("Ready: %d%%\\n", 2);\n    return 0;');
    await run('Count: 7\nProgress: 75%\nReady: 2%');
    // Match the manual literacy transfer with the original source and real runner.
    await editor.fill(formatStarter);
    await find('.example-walkthrough a[href="#/manual/puts.3"]').tap();
    assert.match(await read('.manual-reader h1'),/puts\(3\)/);
    await page.goBack();
    assert.equal(await editor.inputValue(),formatStarter);
    await change('printf("Progress: 100%%\\n");','puts("Progress: 100%%");');
    await run('Count: 3\nProgress: 100%%');
    await change('100%%','75%');
    await run('Count: 3\nProgress: 75%');


    await openLesson(4);
    const diagnosticStarter = await editor.inputValue();
    await run('Hello');
    await change('printf("Hello\\n");', 'printf("Hello\\n")');
    await find('#run-button').click();
    await idle();
    const diagnostic = await read('#run-diagnostics pre');
    assert.match(diagnostic, /main\.c:\d+:\d+: error: expected ';'/);
    assert.equal(await read('#output'), 'Hello');
    assert.match(await read('#output-context'), /Previous successful output/);
    await change('printf("Hello\\n")', 'printf("Hello\\n");');
    await run('Hello');
    assert.equal(await find('#run-diagnostics').isVisible(), false);
    await change('return 0;', 'return 0');
    await find('#run-button').click();
    await idle();
    assert.match(await read('#run-diagnostics pre'), /main\.c:\d+:\d+: error: expected ';'/);
    await editor.fill('void missing(void);\nint main(void) { missing(); return 0; }\n');
    await find('#run-button').click();
    await idle();
    assert.match(await read('#run-diagnostics pre'), /undefined symbol: missing/);
    assert.equal(await read('#output'), 'Hello');
    await editor.fill('int main(void) { return 1; }\n');
    await find('#run-button').click();
    await idle();
    assert.match(await read('#run-diagnostics pre'), /exited with code 1/);
    assert.doesNotMatch(await read('#run-diagnostics pre'), /error: expected|undefined symbol/);
    assert.equal(await read('#output'), 'Hello');
    await editor.fill('int main(void) { for (;;) {} }\n');
    await find('#run-button').click();
    await page.waitForFunction(() => document.querySelector('#engine-status').textContent === 'Running your program…');
    await find('#stop-button').click();
    await idle();
    assert.match(await read('#output-context'), /last attempt was stopped/);
    await editor.fill(diagnosticStarter);
    await run('Hello');

    await openLesson(5);
    await find('[data-console="input"]').click();
    await find('#stdin').fill('');
    await run('This program runs in the browser.');
    await find('[data-console="input"]').click();
    await find('#stdin').fill('sample');
    await run('This program runs in the browser.');
    await change('This program runs in the browser.', 'I changed this message.');
    await run('I changed this message.');
    if (!await find('#download-button').isVisible()) await find('#editor-tools summary').click();
    const [download] = await Promise.all([page.waitForEvent('download'), find('#download-button').click()]);
    assert.equal(download.suggestedFilename(), 'main.c');
    assert.equal(fs.readFileSync(await download.path(), 'utf8'), await editor.inputValue());

    await openLesson(6);
    await find('#help-open-manual').tap();
    assert.equal(await find('#help-manual-section').evaluate(el => el === document.activeElement), true);
    await find('#help-manual-section').selectOption('RETURN_VALUE');
    assert.match(await read('#help-manual-content'), /negative/);
    await find('#help-close-manual').tap();
    assert.equal(await find('#help-open-manual').evaluate(el => el === document.activeElement), true);
    await find('#help-prediction').fill('4');
    await find('#help-failure').selectOption('negative');
    await find('#help-check-contract').click();
    assert.match(await read('#help-contract-feedback'), /Correct/);
    await run('Hi!\ncount=4');
    assert.match(await read('#help-run-evidence'), /matches Console: count=4/);
    await find('#help-transfer').fill('3');
    await change('    int written', '  int written');
    await run('Hi!\ncount=4');
    assert.match(await read('#help-run-evidence'), /Console shows count=4.*prediction matches/);
    assert.doesNotMatch(await read('#help-transfer-feedback'), /count=4/);
    await change('  int written', '    int written');
    await change('Hi!', 'C%%');
    await run('C%\ncount=3');
    assert.match(await read('#help-transfer-feedback'), /matches Console: count=3/);
    await change('    int written', '  int written');
    await run('C%\ncount=3');
    assert.match(await read('#help-transfer-feedback'), /Console shows count=3.*prediction matches/);
    assert.doesNotMatch(await read('#help-transfer-feedback'), /%% writes one percent sign/);
    await change('printf("count=%d\\n", written);', 'printf("count=%d\\n", written + 10);');
    await run('C%\ncount=13');
    assert.match(await read('#help-transfer-feedback'), /Console shows count=13.*predicted 3/);
    assert.doesNotMatch(await read('#help-transfer-feedback'), /%% writes one percent sign/);
    assert.doesNotMatch(await read('#help-run-evidence'), /matches Console/);
    await change('written + 10);', 'written - 4);');
    await run('C%\ncount=-1');
    assert.match(await read('#help-transfer-feedback'), /Console shows count=-1/);
    await change('count=%d', 'other=%d');
    await run('C%\nother=-1');
    assert.match(await read('#help-transfer-feedback'), /does not show one unambiguous count=/);
    await editor.fill('int main(void) { return 1; }\n');
    await find('#run-button').click();
    await idle();
    assert.equal(await read('#help-transfer-feedback'), 'Run your changed program, then inspect count= in Console.');
    assert.match(await read('#output-context'), /previous/i);

    await page.goto(url + '#/lesson/hello');
    await read('#exercise-title');
    await run('Hello, world!');
    await find('#check-button').click();
    await idle();
    assert.match(await read('#test-results'), /TRY AGAIN/);
    await change('Hello, world!', 'Hello, C!');
    await run('Hello, C!');
    await find('#check-button').click();
    await idle();
    assert.match(await read('#test-results'), /PASSED/);
    assert.deepEqual(errors, []);
    console.log('PASS Chapter 1 starter and edited C, build stages, keyboard/touch source steps, diagnostics, restore/undo, export, manual prediction and greeting practice');
    console.log(diagnostic);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
