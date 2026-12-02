const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const model = require('../dist/cache-geometry-model.js');

// Literal arithmetic and trace expectations independent of the functions
// under test. In each row: offset, block, line offset, set, tag.
function addressChecks(m) {
  for (const [offset, block, within, set, tag] of [
    [0, 0, 0, 0, 0], [15, 0, 15, 0, 0], [16, 1, 0, 1, 0],
    [31, 1, 15, 1, 0], [32, 2, 0, 0, 1], [95, 5, 15, 1, 2],
    [255, 15, 15, 1, 7]
  ]) {
    assert.deepEqual(m.decode(offset), { byteOffset: offset, block, offset: within, set, tag });
  }
  assert.deepEqual(m.decode(64, 4), { byteOffset: 64, block: 4, offset: 0, set: 0, tag: 1 });
  for (const bad of [-1, 256, 1.5, NaN, '16', null]) assert.throws(() => m.decode(bad), /integer byte offset/);
  assert.throws(() => m.decode(0, 3), /2 or 4 sets/);
  assert.throws(() => m.walk([16, 256]), /integer byte offset/);
}
const trace = [0, 32, 0, 64, 32, 16, 48, 80, 0];
function worked(m) {
  const result = m.walk(trace);
  assert.deepEqual(result.steps.map(s => s.block), [0, 2, 0, 4, 2, 1, 3, 5, 0]);
  assert.deepEqual(result.steps.map(s => s.set), [0, 0, 0, 0, 0, 1, 1, 1, 0]);
  assert.deepEqual(result.steps.map(s => s.outcome),
    ['cold', 'cold', 'hit', 'cold', 'conflict', 'cold', 'cold', 'cold', 'capacity']);
  assert.deepEqual(result.steps.map(s => s.residentTags), [
    [[0], []], [[1, 0], []], [[0, 1], []], [[2, 0], []], [[1, 2], []],
    [[1, 2], [0]], [[1, 2], [1, 0]], [[1, 2], [2, 1]], [[0, 1], [2, 1]]
  ]);
  assert.deepEqual(result.steps.map(s => s.evictedTag), [null, null, null, 1, 0, null, null, 0, 2]);
  assert.deepEqual(result.steps.map(s => s.fullyAssociativeBlocks), [
    [0], [2, 0], [0, 2], [4, 0, 2], [2, 4, 0], [1, 2, 4, 0],
    [3, 1, 2, 4], [5, 3, 1, 2], [0, 5, 3, 1]
  ]);
  assert.deepEqual(result.counts, { hit: 1, cold: 6, conflict: 1, capacity: 1 });
  const direct = m.walk(trace, 4);
  assert.equal(direct.ways, 1);
  assert.deepEqual(direct.counts, { hit: 2, cold: 6, conflict: 0, capacity: 1 });
}
function transfer(m) {
  assert.deepEqual(m.walk([0, 15, 16, 31, 32, 47, 48, 63, 0, 16, 32, 48]).counts,
    { hit: 8, cold: 4, conflict: 0, capacity: 0 });
  assert.deepEqual(m.walk([0, 32, 64, 0, 32, 64]).counts,
    { hit: 0, cold: 3, conflict: 3, capacity: 0 });
  assert.deepEqual(m.walk([]).counts, { hit: 0, cold: 0, conflict: 0, capacity: 0 });
}
function traversals(m) {
  const rows = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44,
    48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92];
  const cols = [0, 16, 32, 48, 64, 80, 4, 20, 36, 52, 68, 84,
    8, 24, 40, 56, 72, 88, 12, 28, 44, 60, 76, 92];
  assert.deepEqual(m.matrixOffsets('rows'), rows);
  assert.deepEqual(m.matrixOffsets('columns'), cols);
  assert.deepEqual(m.walk(rows).counts, { hit: 18, cold: 6, conflict: 0, capacity: 0 });
  assert.deepEqual(m.walk(cols).counts, { hit: 0, cold: 6, conflict: 0, capacity: 18 });
}
function check(m) { addressChecks(m); worked(m); transfer(m); traversals(m); }
check(model);
const source = fs.readFileSync(require.resolve('../dist/cache-geometry-model.js'), 'utf8');
for (const [label, oldText, newText, oracle] of [
  ['incorrect set division', 'set: block % sets', 'set: Math.floor(block / sets) % sets', addressChecks],
  ['incorrect tag division', 'tag: Math.floor(block / sets)', 'tag: Math.floor(byteOffset / sets)', addressChecks],
  ['wrong boundary byte', 'offset: byteOffset % lineBytes', 'offset: byteOffset % (lineBytes - 1)', addressChecks],
  ['FIFO on hit', 'if (found >= 0) lines.splice(found, 1);\n      lines.unshift(block);', 'if (found < 0) lines.unshift(block);', worked],
  ['all revisits conflict', "shadowFound >= 0 ? 'conflict' : 'capacity'", "'conflict'", worked]
]) {
  assert.equal(source.split(oldText).length, 2, label + ' mutation must change exactly one site');
  const context = { module: { exports: {} } };
  vm.runInNewContext(source.replace(oldText, newText), context);
  // Convert cross-realm data to ordinary JSON; exceptions retain their messages.
  const clone = fn => (...args) => JSON.parse(JSON.stringify(fn(...args)));
  const mutant = Object.fromEntries(Object.entries(context.module.exports).map(([name, fn]) => [name, clone(fn)]));
  assert.throws(() => oracle(mutant), { name: 'AssertionError' }, label + ' must fail the independent oracle');
  console.log('PASS negative control:', label);
}
console.log('PASS literal geometry, residents, LRU eviction, classification, transfer and both traversal traces');
