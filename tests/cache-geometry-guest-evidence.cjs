// Read only complete physical lines between a unique pair of guest markers.
// Shell line editing can wrap an echoed command at the exact marker boundary.
// A success string alone, especially at the current end of the transcript,
// is not evidence that a compiler invocation completed.
const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const fs = require('node:fs/promises');

function captureStage({begin, end, limit = 16384, transcript = globalThis.foundryLinux.getTranscript()}) {
  const rawLines = transcript.split('\n');
  rawLines.pop(); // the final, possibly partial line is never evidence
  const lines = rawLines.map(line => line.endsWith('\r') ? line.slice(0, -1) : line);
  const first = lines.indexOf(begin);
  if (first < 0) return false;
  if (lines.indexOf(begin, first + 1) !== -1) return {error: 'Duplicate begin marker'};
  for (let index = first + 1; index < lines.length; ++index) {
    if (!lines[index].startsWith(end)) continue;
    const status = lines[index].slice(end.length);
    if (!/^\d+$/.test(status) || Number(status) > 255) return {error: 'Invalid exit status'};
    if (lines.slice(index + 1).some(line => line.startsWith(end))) return {error: 'Duplicate exit marker'};
    const raw = rawLines.slice(first, index + 1).join('\n') + '\n';
    if (raw.length > limit) return {error: 'Guest evidence exceeded the bounded frame limit'};
    return {exitCode: Number(status), lines: lines.slice(first + 1, index), raw};
  }
  return false;
}

function framedCommand(label, nonce, body) {
  assert.match(label, /^[A-Za-z0-9_-]+$/);
  assert.match(nonce, /^[a-f0-9]{32}$/);
  const prefix = '__FOUNDRY_' + label + '_';
  const begin = prefix + nonce + ':BEGIN';
  const end = prefix + nonce + ':EXIT:';
  // The echoed shell command never contains either complete marker.
  // printf joins separately quoted pieces only when the command executes.
  const command = `printf '\\n%s%s\\n' '${prefix}' '${nonce}:BEGIN'; (${body}); result=$?; printf '\\n%s%s%s\\n' '${prefix}' '${nonce}:EXIT:' "$result"`;
  assert.ok(!command.includes(begin) && !command.includes(end));
  return {begin, end, command};
}
function stageCommand(compiler, nonce) {
  assert.ok(['gcc', 'clang'].includes(compiler));
  return framedCommand('CACHE_' + compiler, nonce, 'cd /root/work/c-foundry && python3 tools/check_machine_cache_geometry.py --compiler ' + compiler);
}

function assertCacheStage(stage) {
  assert.ok(stage && !stage.error, stage?.error || 'Missing complete current compiler evidence');
  assert.equal(stage.exitCode, 0, 'Current compiler checker exited nonzero');
  const rows = [
    'last=24 rows=300 visits=24 columns=300 visits=24',
    'last=40 rows=316 visits=24 columns=316 visits=24',
    'last=0 rows=276 visits=24 columns=276 visits=24',
    'last=1000 rows=1276 visits=24 columns=1276 visits=24'
  ];
  // Each optimization level must emit all four independently expected rows.
  // Pair each observed row with its immediately preceding recorded level;
  // identical old output outside the current frame cannot satisfy this.
  const records = [];
  let level;
  for (const line of stage.lines) {
    if (line === '-O0' || line === '-O2') level = line;
    if (line.startsWith('last=')) {
      records.push([level, line]);
      level = undefined;
    }
  }
  assert.deepEqual(records, ['-O0', '-O2'].flatMap(flag => rows.map(row => [flag, row])),
    'Current compiler invocation must report every original, edited and boundary result at both levels');
  const controls = stage.lines.filter(line => line.startsWith('PASS '));
  assert.deepEqual(controls, [
    'PASS literal edited source and controlled skipped-row wrong-result rejection',
    'PASS actual row/column sums, visits and sizes at both optimization levels'
  ], 'Current compiler invocation must report both checked completion conditions');
}

async function runCacheGeometry(send, frame, report, {file = 'test-results/cache-geometry-guest.json', timeout = 240000} = {}) {
  for (const compiler of ['gcc', 'clang']) {
    const {begin, end, command} = stageCommand(compiler, randomBytes(16).toString('hex'));
    const stage = {compiler, begin, end, timeout, elapsedMs: null, capture: null, transcriptTail: null};
    report.push(stage);
    const started = Date.now();
    let failed;
    try {
      await send(command);
      const handle = await frame.waitForFunction(captureStage, {begin, end}, {timeout, polling: 250});
      stage.capture = await handle.jsonValue();
      await handle.dispose();
      assertCacheStage(stage.capture);
      console.log(`PASS actual guest ${compiler} cache scans: exact framed original, edited, boundary and wrong-result evidence`);
    } catch (error) {
      failed = error;
      stage.failure = error.message;
      throw error;
    } finally {
      stage.elapsedMs = Date.now() - started;
      try {
        stage.transcriptTail = await frame.evaluate(() => foundryLinux.getTranscript().slice(-16384));
        // JSON stores raw CR/LF and escape bytes, not just the truncated
        // beginning of an assertion's cumulative transcript.
      } catch (error) {
        stage.transcriptTail = 'Guest transcript unavailable: ' + error.message;
        if (!failed) throw error;
      } finally {
        try {
          await fs.mkdir(require('node:path').dirname(file), {recursive: true});
          await fs.writeFile(file, JSON.stringify({stages: report}, null, 2));
        } catch (error) {
          if (!failed) throw error;
          console.error('Unable to write cache guest diagnostic evidence:', error);
        }
        if (failed) console.error('Cache geometry guest tail:', JSON.stringify(stage.transcriptTail));
      }
    }
  }
}

module.exports = {captureStage, framedCommand, stageCommand, assertCacheStage, runCacheGeometry};
