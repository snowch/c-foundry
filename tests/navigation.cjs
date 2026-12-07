// Copyright © 2026 Christopher Snow. Follow the public hierarchy and real links.
const { chromium, expect } = require("playwright/test"),
  { start } = require("./server.cjs"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const { server, url } = await start({ root: process.env.NAV_SITE || "dist" }),
    browser = await chromium.launch({
      headless: true,
      executablePath:
        process.env.CHROMIUM_PATH ||
        (fs.existsSync("/usr/bin/chromium")
          ? "/usr/bin/chromium"
          : chromium.executablePath()),
    });
  const context = await browser.newContext({
      viewport: { width: 390, height: 1000 },
    }),
    page = await context.newPage(),
    errors = [];
  let workers = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("worker", () => workers++);
  async function go(hash) {
    await page.goto(url + hash);
    await expect(page.locator("#course-breadcrumbs")).toBeVisible();
  }
  try {
    await go("#/course");
    await expect(page.locator("#course-outline-title")).toHaveText(
      "Choose a part",
    );
    const chapters = await page.evaluate(() =>
        COURSE.chapters.map((c) => ({
          id: c.id,
          number: c.number,
          part: c.part,
          title: c.title,
          topics: c.topics,
          labs: c.labs,
          practices: authoredLessons.practices(c),
        })),
      ),
      parts = await page.evaluate(() => COURSE.parts);
    // Independent post-reorder oracle, not a second view derived from COURSE.
    const simd=['simd-lanes','simd-compiler','simd-memory','simd-reductions','simd-layout','simd-selection','simd-dispatch'];
    const advanced=['columnar-pipeline','columnar-aggregates','richer-queries','typed-selection','typed-joins','multi-client','isolation','typed-transactions','bounded-coordinator','snapshot-workers','snapshots','maintenance','retained-versions','journal-replay','verified-checkpoint','reliability','service-frames','local-db-service'];
    const systems=['os-processes','os-fd-io','os-mapping','os-readiness','os-ipc','os-loopback','threads','coordination','atomics','concurrent-storage'];
    assert.deepEqual(parts.slice(8),['SIMD programming in C','Performance engineering','Advanced TinyDB']);
    assert.deepEqual(chapters.slice(36,38).map(c=>[c.id,c.number,c.part]),[['advanced-interfaces',37,6],['building-libraries',38,6]]);
    assert.deepEqual(chapters[37].topics.map(t=>t.id),['1','2','3','4','5','6','7','8']);
    assert.deepEqual(chapters[37].practices.map(p=>[p.id,p.href]),[['project-building-libraries','#/chapter/building-libraries/practice']]);
    assert.deepEqual(chapters.slice(38,48).map(c=>[c.id,c.number,c.part]),systems.map((id,i)=>[id,39+i,7]));
    assert.deepEqual(chapters.slice(48).map(c=>[c.id,c.number,c.part]),[...simd,'perf-method','perf-compiler','perf-locality','perf-counters','perf-scaling','perf-intensity',...advanced].map((id,i)=>[id,49+i,i<7?8:i<13?9:10]));
    assert.equal(new Set(chapters.flatMap(c=>c.topics.map(t=>c.id+'/'+t.id))).size,320);
    assert.equal(new Set(chapters.flatMap(c=>c.practices.map(p=>p.id))).size,88);
    await go('#/part/11');
    const checkpoint=page.locator('#foundry-lab-page .foundry-lab-intro .lab-primary');
    await expect(checkpoint).toHaveAttribute('href','#/capstone/tinydb-checkpoint-nine');
    await expect(checkpoint).toHaveText('Start with checkpoint 9: filter copied columns →');
    await checkpoint.focus();await page.keyboard.press('Enter');
    await expect(page.locator('#tinydb-checkpoint-nine')).toBeVisible();
    await expect(page.locator('#tinydb-checkpoint-nine')).toBeFocused();
    await go('#/lab/11');
    await expect(checkpoint).toHaveAttribute('href','#/capstone/tinydb-checkpoint-nine');
    await page.getByRole('link',{name:'Start the first reading: Intersect inclusive range masks'}).click();
    await expect(page.locator('.topic-content')).toBeVisible();
    assert.equal(await page.evaluate(()=>lessonCompletion.count(COURSE.chapters.find(c=>c.id==='columnar-pipeline'))),0);
    await go('#/part/11');
    await expect(checkpoint).toHaveAttribute('href','#/chapter/columnar-pipeline/1');
    await expect(checkpoint).toHaveText('Continue: Intersect inclusive range masks →');
    await checkpoint.click();await page.locator('[data-lesson-complete]').check();
    await go('#/part/11');await expect(checkpoint).toHaveAttribute('href','#/chapter/columnar-pipeline/2');
    await page.evaluate(()=>{lessonCompletion.mark('columnar-pipeline/1',false);localStorage.removeItem('c-foundry:hub:last-lesson');});
    await page.reload();
    await go('#/course');
    assert.equal(await page.locator(".compact-part-link").count(), parts.length);
    await page.locator(".compact-part-link").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#course-catalogue h1")).toBeFocused();
    for (let part = 0; part < parts.length; part++) {
      await go("#/part/" + (part + 1));
      await expect(
        page.locator("#course-breadcrumbs [aria-current]"),
      ).toHaveText("Part " + (part + 1) + " of " + parts.length);
      const expected = chapters.filter((c) => c.part === part);
      assert.equal(
        await page.locator(".part-chapter").count(),
        expected.length,
      );
      assert.deepEqual(
        await page
          .locator(".part-chapter h3 a")
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href"))),
        expected.map((c) => "#/chapter/" + c.id),
      );
      assert.equal(
        await page.locator(".foundry-lab-outline li a").count(),
        expected.reduce((n, c) => n + c.topics.length, 0),
      );
      await page.locator("#course-menu-button").click();
      await expect(page.locator(".outline-part[open]")).toHaveAttribute("data-outline-part",String(part+1));
      await page.keyboard.press("Escape");
      await expect(page.locator("#course-menu-button")).toBeFocused();
      await go("#/lab/" + (part + 1));
      await expect(page.locator("#foundry-lab-page h1")).toHaveText(
        parts[part],
      );
    }
    let visited = 0;
    for (const chapter of chapters) {
      const sequence = chapters
        .filter((c) => c.part === chapter.part)
        .flatMap((c) =>
          c.topics.map((t, i) => ({
            href: "#/chapter/" + c.id + "/" + t.id,
            chapter: c,
            number: i + 1,
            title: t.title,
          })),
        );
      for (let i = 0; i < chapter.topics.length; i++) {
        const topic = chapter.topics[i],
          href = "#/chapter/" + chapter.id + "/" + topic.id;
        await go(href);
        await expect(page.locator("[data-lesson-complete]")).toHaveAttribute(
          "data-lesson-complete",
          chapter.id + "/" + topic.id,
        );
        await expect(
          page.locator("#course-breadcrumbs [aria-current]"),
        ).toHaveText("Lesson " + (i + 1) + " of " + chapter.topics.length);
        await expect(
          page.locator(
            '#course-breadcrumbs a[href="#/part/' + (chapter.part + 1) + '"]',
          ),
        ).toHaveText("Part " + (chapter.part + 1) + ": " + parts[chapter.part]);
        await expect(
          page.locator(
            '#course-breadcrumbs a[href="#/chapter/' + chapter.id + '"]',
          ),
        ).toHaveText("Chapter " + chapter.number + ": " + chapter.title);
        const index = sequence.findIndex((l) => l.href === href),
          previous = sequence[index - 1],
          next = sequence[index + 1];
        const links = await page
          .locator("[data-course-paging] a")
          .evaluateAll((nodes) =>
            nodes.map((n) => ({
              href: n.getAttribute("href"),
              text: n.textContent,
            })),
          );
        assert.equal(
          links[0].href,
          (i===0&&chapters[chapter.number-2]?.practices.length?chapters[chapter.number-2].practices.at(-1).href:previous?.href || "#/part/" + (chapter.part + 1)),
        );
        assert.equal(
          links[1].href,
          (i===chapter.topics.length-1&&chapter.practices.length?chapter.practices[0].href:next?.href ||
            (chapter.part < parts.length - 1
              ? "#/part/" + (chapter.part + 2)
              : "#/course")),
        );
        if(i===chapter.topics.length-1&&chapter.practices.length)assert.match(links[1].text,/Next · Practice/);
        else if (next) assert.ok(links[1].text.includes(next.title));
        else
          assert.match(
            links[1].text,
            chapter.part < parts.length - 1 ? /Next part/ : /Course overview/,
          );
        await expect(page.locator("#course-row-progress")).toContainText(
          "Part " + (chapter.part + 1) + " progress:",
        );
        assert.equal(
          await page.locator(".brand").getAttribute("href"),
          "#/course",
        );
        visited++;
      }
    }
    assert.equal(visited, 320);
    // A learner-created second for loop must not change which loop the quiz asks about.
    await go('#/chapter/control-flow/3');
    const loopStarter=await page.locator('#editor').inputValue();
    const editedLoop=loopStarter.replace(/while \(remaining > 0\) \{\n\s*remaining--;\n\s*\}/,'for (; remaining > 0; remaining--) { }');
    assert.notEqual(editedLoop,loopStarter);
    await page.locator('#editor').fill(editedLoop);
    await expect(page.locator('.topic-content .prediction legend')).toContainText('original printing loop');
    await expect(page.locator('.topic-content .prediction legend')).toContainText('i < 3');
    await expect(page.locator('label[for="course-prediction"]')).toHaveText('Which values reach printf, and what is remaining at the end? (optional)');
    await expect(page.locator('.original-explanation-title')).toHaveText('How the original example works');
    await page.locator('input[name="topic-check"][value="1"]').check();
    await page.locator('[data-topic-check]').click();
    await expect(page.locator('#topic-feedback')).toContainText('Correct.');
    await expect(page.locator('#editor')).toHaveValue(editedLoop);

    await go("#/chapter/first-program/1");
    await page
      .locator("#editor")
      .fill("// navigation draft\nint main(void){return 0;}");
    await page.locator("#course-prediction").fill("My prediction is kept.");
    await page.locator("[data-lesson-complete]").check();
    await page.locator("#course-menu-button").click();
    await page.locator('#course-contents a[aria-current="page"]').click();
    await expect(page.locator("#course-contents")).toBeHidden();
    await expect(page.locator("#preview-content h1")).toBeFocused();
    await page.locator("#course-menu-button").click();
    assert.equal(await page.locator('.outline-part[open] .outline-chapter[open]').count(),1);
    assert.equal(await page.locator('#course-contents a[href="#/course"]').count(),0);
    await expect(page.locator('.outline-part[open] .outline-part-overview')).toHaveAttribute('href','#/part/1');
    await expect(page.locator('.outline-part[open] .outline-chapter[open] summary')).toContainText('Your first C program');
    await page.locator('.outline-part[open] .outline-chapter summary').nth(1).click();
    assert.equal(await page.locator('.outline-part[open] .outline-chapter[open]').count(),1);
    await expect(page.locator('.outline-part[open] .outline-chapter[open] summary')).toContainText('Values, types, and expressions');
    const eighth=page.locator('[data-outline-part="8"] > summary');
    if(await eighth.isHidden())await page.locator('.outline-part[open] .contents-all-parts').click();
    await eighth.click();
    await expect(page.locator('.outline-part[open] .contents-all-parts')).toBeFocused();
    await expect(page.locator('.outline-part[open] .outline-part-overview')).toHaveAttribute('href','#/part/8');
    assert.equal(new URL(page.url()).hash, "#/chapter/first-program/1");
    await expect(page.locator("#editor")).toHaveValue(
      "// navigation draft\nint main(void){return 0;}",
    );
    await expect(page.locator("#course-breadcrumbs")).toContainText("Part 1:");
    await page.keyboard.press("Escape");
    await expect(page.locator("#course-menu-button")).toBeFocused();
    await page.locator('#course-breadcrumbs a[href="#/part/1"]').click();
    await expect(page.locator("#foundry-lab-page h1")).toBeFocused();
    await page.goBack();
    await expect(page.locator("#editor")).toHaveValue(
      "// navigation draft\nint main(void){return 0;}",
    );
    await expect(page.locator("#course-prediction")).toHaveValue(
      "My prediction is kept.",
    );
    await expect(page.locator("[data-lesson-complete]")).toBeChecked();
    await page.goForward();
    await expect(page.locator("#foundry-lab-page h1")).toHaveText(parts[0]);
    await page.reload();
    await expect(page.locator("#course-breadcrumbs [aria-current]")).toHaveText(
      "Part 1 of " + parts.length,
    );
    let practiceCount = 0;
    for (const chapter of chapters)
      for (const id of chapter.labs) {
        await go("#/lesson/" + id);
        await expect(
          page.locator("#course-breadcrumbs [aria-current]"),
        ).toHaveText("Practice");
        await expect(
          page.locator(
            '#course-breadcrumbs a[href="#/chapter/' + chapter.id + '"]',
          ),
        ).toHaveText("Chapter " + chapter.number + ": " + chapter.title);
        await expect(page.locator("#next-button")).toHaveText(
          chapter.practices[chapter.labs.indexOf(id)+1]
            ? 'Next practice: '+chapter.practices[chapter.labs.indexOf(id)+1].title+' →'
            : 'Next lesson: '+chapters[chapter.number].topics[0].title+' →',
        );
        assert.ok(
          (await page.locator("#course-prediction").count()) <= 1,
          "Practice navigation must not duplicate saved prediction fields",
        );
        practiceCount++;
      }
    assert.equal(practiceCount, 17);
    const visitedProjects=[];
    for(const chapter of chapters){
      const project=chapter.practices.find(p=>p.project);if(!project)continue;
      await go(project.href);
      await expect(page.locator('#preview-content h1')).toHaveText(project.title);
      if(await page.locator('#inline-editor-host').count())await expect(page.locator('label[for="course-prediction"]')).toContainText('next test prediction');
      await expect(page.locator('#course-breadcrumbs [aria-current]')).toHaveText('Chapter practice');
      await expect(page.locator('[data-project-complete]')).not.toBeChecked();
      await page.locator('[data-project-complete]').check();
      await page.locator('#course-menu-button').click();
      await expect(page.locator('#course-contents a[aria-current="page"]')).toContainText('Practice marked complete');
      await page.keyboard.press('Escape');
      await page.reload();
      await expect(page.locator('[data-project-complete]')).toBeChecked();
      const next=chapters[chapter.number];
      assert.equal(await page.locator('[data-course-paging] a').last().getAttribute('href'),next?'#/chapter/'+next.id+'/'+next.topics[0].id:'#/course');
      visitedProjects.push(project.href);
    }
    // Expected reviewed current project inventory; independent of COURSE/practices().
    const expectedProjects=[
      'larger-programs','files-bytes','big-o','searching','sorting','recursion','strategies',
      'lists','queues','hash-tables','trees-heaps','graphs','database-foundations','tables',
      'parsing','execution','persistence','pages','bplus-trees','planning','recovery','ship',
      'standards-evolution','c-guarantees','portable-c','hardening-tinydb','advanced-declarations','advanced-objects','advanced-interfaces','building-libraries','os-processes','os-fd-io','os-mapping','os-readiness','os-ipc','os-loopback','threads','coordination',
      'atomics','concurrent-storage','simd-lanes','simd-compiler','simd-memory','simd-reductions',
      'simd-layout','simd-selection','simd-dispatch','perf-method','perf-compiler','perf-locality','perf-counters','perf-scaling','perf-intensity','columnar-pipeline','columnar-aggregates','richer-queries','typed-selection','typed-joins','multi-client','isolation','typed-transactions','bounded-coordinator','snapshot-workers','snapshots','maintenance','retained-versions','journal-replay','verified-checkpoint','reliability','service-frames','local-db-service'
    ].map(id=>'#/chapter/'+id+'/practice');
    assert.deepEqual(visitedProjects,expectedProjects);
    assert.equal(visitedProjects.length,71);
    assert.equal(visitedProjects.filter(href=>href!=='#/chapter/building-libraries/practice').length,70);
    fs.mkdirSync("test-results", { recursive: true });
    for (const width of [320, 390, 820, 1440])
      for (const theme of ["light", "dark"]) {
        await page.setViewportSize({ width, height: 1000 });
        if ((await page.locator("html").getAttribute("data-theme")) !== theme)
          await page.locator("#theme").click();
        for (const hash of [
          "#/course",
          "#/part/9",
          "#/part/10",
          "#/part/11",
          "#/chapter/first-program/1",
          "#/chapter/reliability/3",
        ]) {
          await go(hash);
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth > innerWidth,
            ),
            false,
            width + " " + theme + " " + hash,
          );
        }
        await page.locator("#course-menu-button").click();
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        await page.screenshot({
          path: "test-results/navigation-" + width + "-" + theme + ".png",
        });
        await page.keyboard.press("Escape");
      }
    await go("#/part/999");
    await expect(page.locator("main>section:not([hidden]) h1")).toHaveText(
      "Page not found",
    );
    assert.equal(workers, 0, "Navigation must not start the code runner");
    assert.deepEqual(errors, []);
    console.log(
      "PASS all 11 part overviews and legacy URLs, 79 chapters/320 lesson locations and destinations, chapter/part boundaries, grouped outlines, saved drafts/predictions/completion, Back/Forward/reload, keyboard focus and 4 widths × 2 themes; no runtime startup.",
    );
  } finally {
    await context.close();
    await browser.close();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
