/* A deliberately small source-access model, not a physical CPU cache. */
(function (root) {
  'use strict';
  const lineBytes = 16;
  const totalLines = 4;
  const maximumOffset = 255;

  function decode(byteOffset, sets = 2) {
    if (![2, 4].includes(sets)) throw new RangeError('Choose 2 or 4 sets.');
    if (!Number.isInteger(byteOffset) || byteOffset < 0 || byteOffset > maximumOffset)
      throw new RangeError('Choose an integer byte offset from 0 to 255.');
    const block = Math.floor(byteOffset / lineBytes);
    return {
      byteOffset,
      block,
      offset: byteOffset % lineBytes,
      set: block % sets,
      tag: Math.floor(block / sets)
    };
  }

  function walk(byteOffsets, sets = 2) {
    if (![2, 4].includes(sets)) throw new RangeError('Choose 2 or 4 sets.');
    const ways = totalLines / sets;
    const resident = Array.from({ length: sets }, () => []);
    const fullyAssociative = [];
    const seen = new Set();
    const counts = { hit: 0, cold: 0, conflict: 0, capacity: 0 };
    const steps = [];
    // Both lists store blocks, with most recently used first. Their
    // capacities are equal; the shadow has no set-placement restriction.
    for (const byteOffset of byteOffsets) {
      const address = decode(byteOffset, sets);
      const { block, set } = address;
      const lines = resident[set];
      const found = lines.indexOf(block);
      const shadowFound = fullyAssociative.indexOf(block);
      const outcome = found >= 0 ? 'hit' :
        !seen.has(block) ? 'cold' :
          shadowFound >= 0 ? 'conflict' : 'capacity';
      let evicted = null;
      if (found >= 0) lines.splice(found, 1);
      lines.unshift(block);
      if (lines.length > ways) evicted = lines.pop();
      if (shadowFound >= 0) fullyAssociative.splice(shadowFound, 1);
      fullyAssociative.unshift(block);
      if (fullyAssociative.length > totalLines) fullyAssociative.pop();
      seen.add(block);
      ++counts[outcome];
      steps.push({
        ...address,
        outcome,
        evictedBlock: evicted,
        evictedTag: evicted === null ? null : Math.floor(evicted / sets),
        // Copy state so a later step cannot change an earlier observation.
        residentTags: resident.map(line => line.map(b => Math.floor(b / sets))),
        fullyAssociativeBlocks: [...fullyAssociative],
        counts: { ...counts }
      });
    }
    return { sets, ways, lineBytes, steps, counts: { ...counts } };
  }

  function matrixOffsets(order) {
    // Independent synthetic four-byte elements at an aligned offset-zero
    // base. This is source-level visitation order, not machine instructions.
    const byteOffsets = [];
    if (order === 'rows') {
      for (let row = 0; row < 6; ++row)
        for (let col = 0; col < 4; ++col) byteOffsets.push(4 * (row * 4 + col));
    } else if (order === 'columns') {
      for (let col = 0; col < 4; ++col)
        for (let row = 0; row < 6; ++row) byteOffsets.push(4 * (row * 4 + col));
    } else throw new RangeError('Choose rows or columns.');
    return byteOffsets;
  }

  const api = Object.freeze({ decode, walk, matrixOffsets });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FoundryCacheGeometry = api;
})(typeof globalThis === 'object' ? globalThis : this);
