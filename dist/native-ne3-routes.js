/* Proposed NE3 lesson data; not yet wired into the primary native editor. */
(() => {
  const edit = (anchor, instruction) => Object.freeze({anchor,instruction});
  const route = (prediction, edits, explain, workspaceCheck = '') => Object.freeze({
    file:'main.c', prediction, edits:Object.freeze(edits), explain, workspaceCheck
  });
  const routes = Object.freeze({
    'ship-5':route(
      'Predict the copied row count, equality and stream-close status after a second checked insert. Run the starter first.',
      [edit('if(insert_row(&source,(Row){1,"Ada",90})!=OK)return 1;',
        'After this checked insert, add a second checked insert of ID 2, Grace, score 80; keep the failure return.')],
      'Once the temporary stream opens, the roundtrip attempts to close it exactly once, even if save, seek or load fails. A successful roundtrip also requires the copied rows to agree and successful close.'),
    'ship-6':route(
      'Predict the status and the retained live row after reading an unknown version 3. Then predict what reading supported version 1 would do to the same sentinel.',
      [edit('unsigned char header[8]={0x54,0x44,0x42,0x31,2,40,0,0};',
        'Change only the version byte (header[4]) from 2 to 3. Separately try 1.')],
      'Unsupported versions reject before replacing live state. The supported empty file replaces the live table; it does not preserve its sentinel.'),
    'ship-7':route(
      'Predict all fields for three rows: the original two, then ID 3, Ken, score 70. Compute the header count, exact file length and row offsets independently before editing the writer input and the separate expected fixture.',
      [edit('if(insert_row(&source,(Row){1,"Ada",90})!=OK||insert_row(&source,(Row){2,"Grace",80})!=OK)return 1;',
        'Append a checked insert for ID 3, Ken, score 70. Run this edit alone first: the independent old two-row fixture must fail.'),
       edit('const Table expected={.rows={{1,"Ada",90},{2,"Grace",80}},.count=2};',
        'Add the independently predicted third logical row and change the expected count to 3.'),
       edit('const unsigned char expected_bytes[88]={',
        'Resize the independent expected byte array to 128 bytes.'),
       edit('[0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,',
        'Set header byte [6] to 3; leave magic, version and row size unchanged.'),
       edit('[48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80',
        'Keep the second row and append the independently specified third-row bytes: ID at [88], ASCII K/e/n at [92]/[93]/[94], score 70 at [124]. Unspecified bytes stay zero.')],
      'Eight header bytes plus three 40-byte rows is 128 bytes. A writer/reader round trip alone cannot validate the wire format; independent bytes and logical values must both agree. A failed fixture run is not a compiler failure.',
      'In the separate Linux workspace, run the existing persistence-5 KEEP_FILES=1 example and the original two-row tools/check_release_fixture.py checker on its actual people.tdb. That checker intentionally accepts only the original 88-byte file, not the private three-row exercise. Never overwrite important files.'),
    'c-guarantees-8':route(
      'On the verified binary64 target, predict the rounded sum, exact/close flags, rounded large integer, lost increment and spacing when one changes to 2.0. Keep rounding-mode and midpoint checks intact.',
      [edit('volatile double a=0.1,b=0.2,big=0x1p53,one=1.0;',
        'Change only one=1.0 to one=2.0, not the midpoint self-check.')],
      'At 2^53 the adjacent representable value is two away. The rounding and spacing observation is for this verified format and rounding mode, not every C implementation.'),
    'c-guarantees-9':route(
      'Predict whether infinity parses as finite input, whether the sentinel value survives, and whether the separate -1.25 input is accepted. Keep the NaN/infinity classifications unchanged.',
      [edit('bool bad=parse_finite("nan",&value);printf("nan_rejected=%d preserved=%d\\n",!bad,value==7.0);',
        'Change the input to "inf" AND the printed label to inf_rejected so the result names the actual probe.')],
      'strtod may parse non-finite text, but the finite-input helper rejects it without changing the output. Separately try malformed "12x" with a matching malformed_rejected label, restoring the fresh sentinel each run.'),
    'c-guarantees-10':route(
      'Predict whether the smallest positive subnormal stays nonzero and subnormal when the observed scale changes from -1 to 0. Do not change the separate half-to-zero capability check.',
      [edit('volatile double lost=scalbn(source,-1);',
        'Change only the displayed lost calculation to scalbn(source,0); leave the earlier half check at -1.')],
      'The target has gradual subnormal support and verified round-to-nearest behavior. Scaling a value by 2^0 keeps it; this is not an unconditional guarantee about other floating-point environments.'),
    'portable-c-1':route(
      'Predict the full line read back from the ISO C stream after changing its text. Which write, flush, seek, read and close checks remain?',
      [edit('fputs("portable\\n", file)','Change the text to "still portable\\n"; retain the newline and all stream checks.')],
      'This checked tmpfile round trip uses ISO C stream functions rather than an OS-specific descriptor API.'),
    'portable-c-4':route(
      'Predict the complete/denied/short-sink results when the partial sink can accept all four header bytes. Which prefix and denial observations stay the same?',
      [edit('partial = {{0}, 0, 2};','Set only partial capacity to 4, keeping the zero-capacity denied sink.')],
      'The actual portable core calls the adapter once. A partial prefix is a failed write, not a complete transaction; capacity four permits the one callback to succeed. sink.h, core.c and host.c remain part of the build.'),
    'portable-c-9':route(
      'Predict whether the second record is still read and revisited when it has no terminating newline. Predict the clean EOF flag, too.',
      [edit('fputs("Ada\\nGrace\\n", file)','Change to fputs("Ada\\nLinus", file), with no newline after Linus.')],
      'fgets can return a final unterminated record. fsetpos restores the stream position, while a clean EOF is distinguished from an error. The unchanged flags are an invariant; the edited source is not the same as starter.'),
    'hardening-tinydb-2':route(
      'Predict the acceptance, preservation and count when the independent header version changes from 99 to 1, then separately to 2.',
      [edit('unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 99, 40, 0, 0};',
        'Change only the version byte 99 to 1; separately try version 2.')],
      'The actual bounded reader decodes into a candidate and replaces live data only on success. A supported empty file clears the sentinel; this does not implement migration or redefine the larger CLI policy.',
      'In the Linux workspace use python3 tools/check_reader_compatibility.py --compiler gcc to check independent fixtures with both real readers.')
  });
  // UI locator: literal unique anchor, never an auto-edit. A changed anchor is
  // not guessed; the caller keeps the draft and shows the instruction instead.
  function locate(id, source, step=0) {
    const selected=routes[id]?.edits[step];
    if(!selected || typeof source!=='string') return null;
    const start=source.indexOf(selected.anchor);
    if(start<0 || source.indexOf(selected.anchor,start+1)!==-1) return null;
    return {start,end:start+selected.anchor.length,line:source.slice(0,start).split('\n').length};
  }
  // Derive summaries only from successful, untruncated actual runtime output.
  // Unknown output (including arbitrary learner modifications) is left raw.
  const parsers={
    'ship-5':[/^stream_closed=(\d+) rows=(\d+) equal=(\d+)$/,['Stream closed','Rows','Equal']],
    'ship-6':[/^version=(\d+) rejected=(\d+) status=([^\n]+) retained=(\d+) rows=(\d+)$/,['Version','Rejected','Status','Retained','Rows']],
    'ship-7':[/^release fixture rows=(\d+) bytes=(\d+) equal=(\d+) exact=(\d+)$/,['Rows','Bytes','Equal','Exact']],
    'c-guarantees-8':[/^sum=([^\s]+) exact=(\d+) close=(\d+)\nrounded_big=([^\s]+) small_increment_lost=(\d+) lost=([^\s]+) spacing=([^\s]+)$/,['Sum','Exact','Close','Rounded big','Increment lost','Difference','Spacing']],
    'c-guarantees-9':[/^nan_self_equal=(\d+) nan_classified=(\d+) infinity_classified=(\d+)\n(nan|inf|malformed)_rejected=(\d+) preserved=(\d+)\nfinite_accepted=(\d+) value=([^\s]+)$/,['NaN self-equal','NaN classified','Infinity classified','Probe','Rejected','Preserved','Finite accepted','Value']],
    'c-guarantees-10':[/^below_min_is_subnormal=(\d+) smallest_positive=(\d+)\nscaled_to_zero=(\d+) finite_subnormal=(\d+) lost_is_subnormal=(\d+)$/,['Below minimum subnormal','Smallest positive','Scaled to zero','Finite subnormal','Lost is subnormal']],
    'portable-c-1':[/^([^\n\r]{1,100})$/,['Output line']],
    'portable-c-4':[/^portable_bytes=(\d+)\ndenied=(\d+) denied_bytes=(\d+) short_rejected=(\d+) short_bytes=(\d+) prefix_ok=(\d+)$/,['Portable bytes','Denied','Denied bytes','Short rejected','Short bytes','Prefix OK']],
    'portable-c-9':[/^revisited=(\d+) clean_eof=(\d+)$/,['Revisited','Clean EOF']],
    'hardening-tinydb-2':[/^accepted=(\d+) preserved=(\d+) count=(\d+)$/,['Accepted','Preserved','Count']]
  };
  function summarize(id, run) {
    const parser=parsers[id];
    if(!parser || run?.exit!==0 || run.stdoutTruncated || run.stderrTruncated || run.timedOut || run.cancelled || typeof run.stdout!=='string') return null;
    const match=parser[0].exec(run.stdout.replace(/\n$/,''));
    return match?parser[1].map((label,i)=>label+': '+match[i+1]).join(' · '):null;
  }
  globalThis.nativeNE3Routes=Object.freeze({routes,locate,summarize});
})();
