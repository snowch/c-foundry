# Browser Linux source editor — editorial and runtime decisions

Scope: the source editor on the actual Browser Linux routes, not a new compiler,
terminal or filesystem. The baseline is `457f453418c67b77088d02d397dda20e6418df21`.
The source ledger compares actual authored markup and deterministic DOM execution
for registered launch commands, resolved source paths and storage/import/reset
states; its field count is not a count of independently assessed learners.

- Keyboard focus: the baseline prevented both Tab and Shift+Tab in the textarea.
  Ordinary focus traversal now works in both directions; spaces can indent C.
  Test the actual next/previous controls at four responsive widths and both themes.
- Storage: import previously replaced storage-error feedback with generic success;
  reset swallowed removal failure and presented the original as though saved.
  Keep session-only edits on failed writes, distinguish persistent browser drafts
  from session-only text, retain the preceding draft on failed reset, and offer
  download. A successful browser reset restores the course starter in the editor;
  it does not change the guest. Cancel leaves the draft alone.
- Import/download: accept valid UTF-8 C/header/text files, with explicit extension,
  size and decoding feedback. Preserve the imported UTF-8 bytes (including BOM
  and CRLF) until the textarea is deliberately edited. Reject late completion
  from a previously selected file, including away-and-back selection. Newer edits
  and later imports also supersede a pending file read. Source index
  failures get a visible retry and do not silently select a wrong file.
- Launch: default to the actual example entry file or explicit project mapping;
  where no target can be inferred, ask the learner to select. Preserve per-path
  drafts and distinguish download, guest transfer and compilation. No guest starts
  merely by looking at a file. The real File I/O exercise applies edited source
  and checks its actual GCC/Clang results; a browser draft alone is not evidence
  of guest modification.
- Scope explicitly remains: Linux terminal/work archive, app-status and shared
  runtime feedback, and other learning/transfer work under #13. No physical-device
  claim; responsive browser widths are emulation. No historical release migration.
