/* Optional Part 12 has independent session drafts, not reading marks or workspace files.
 * All programs are actually compiled elsewhere, using the current downloaded bytes. */
(() => {
  'use strict';
  const base = new URL(document.querySelector('meta[name="gpu-base"]')?.content || './', location.href);
  // BuildOffline pins assets. Course links instead open the actual root app.
  for (const link of document.querySelectorAll('[data-course-route]')) {
    const target = new URL('index.html', base);
    target.hash = link.dataset.courseRoute;
    link.href = target.href;
  }
  // This initial navigation was pinned by the course catalogue. The document's
  // own script/style links already identify its release. Drop the navigation pin
  // before an explicit future restart so the active update can load normally.
  const address = new URL(location.href);
  if (address.searchParams.has('gpu-release')) {
    address.searchParams.delete('gpu-release');
    history.replaceState(history.state, '', address);
  }
  for (const host of document.querySelectorAll('.part12-editor')) {
    const editor = host.querySelector('textarea');
    const status = host.querySelector('[role=status]');
    const original = editor.value;
    const filename = host.dataset.filename;
    const key = 'c-foundry:optional-part12:' + filename;
    const save = () => {
      try {
        sessionStorage.setItem(key, editor.value);
        if (sessionStorage.getItem(key) !== editor.value) throw Error('Storage did not retain draft.');
        status.textContent = 'Draft retained in this tab; download a copy before closing.';
      } catch {
        status.textContent = 'Draft not saved by the browser. Download current C before leaving.';
      }
    };
    try {
      const draft = sessionStorage.getItem(key);
      if (draft !== null) editor.value = draft;
    } catch { /* Explicit export remains available. */ }
    save();
    editor.addEventListener('input', save);
    host.querySelector('[data-export]').addEventListener('click', () => {
      const bytes = new TextEncoder().encode(editor.value);
      const url = URL.createObjectURL(new Blob([bytes], {type: 'text/plain;charset=utf-8'}));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'Download requested for current UTF-8 text. Check the saved file.';
    });
    host.querySelector('[data-reset]').addEventListener('click', () => {
      if (editor.value !== original && !confirm('Replace this draft with the original C example? Download your changes first if needed.')) return;
      editor.value = original;
      save();
      editor.focus();
    });
  }
})();
