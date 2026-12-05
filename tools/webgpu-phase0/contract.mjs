// Fixed feasibility ABI. C and WGSL edits do not alter these dispatch limits.
export const MAX_COUNT = 257;
export const WORKGROUP_SIZE = 8;
export const MAX_C_BYTES = 16384;
export const MAX_SHADER_BYTES = 8192;
export const MAX_DIAGNOSTICS = 32768;

export function checkCount(count) {
  if (!Number.isInteger(count) || count < 0 || count > MAX_COUNT)
    throw Error(`Integer count required (0–${MAX_COUNT}).`);
  return count;
}

// Validate unsigned wasm32 pointers before viewing/copying C memory.
export function words(memory, pointer, count) {
  checkCount(count);
  const bytes = count * 4;
  pointer = pointer >>> 0;
  if (pointer % 4 || pointer > memory.buffer.byteLength - bytes)
    throw Error('Invalid C bridge pointer or span.');
  return new Uint32Array(memory.buffer, pointer, count);
}

export function checkShader(shader, starter) {
  if (typeof shader !== 'string' || new TextEncoder().encode(shader).length > MAX_SHADER_BYTES)
    throw Error('WGSL source exceeds 8 KiB.');
  // Phase 0 intentionally permits expression edits, not new loops, bindings, or
  // altered workgroup sizes. The edited expression still reaches the GPU compiler.
  const marker = 'a[i] + b[i]';
  const split = starter.indexOf(marker);
  if (split === -1) throw Error('Unexpected starter shader.');
  const prefix = starter.slice(0, split), suffix = starter.slice(split + marker.length);
  const expression = shader.slice(prefix.length, shader.length - suffix.length);
  if (!shader.startsWith(prefix) || !shader.endsWith(suffix) ||
      !/^[a-zA-Z0-9_ ()\[\].+*%&|^<>!=~-]{1,160}$/.test(expression))
    throw Error('Phase 0 allows edits only to the single WGSL result expression (no new statements).');
  return shader;
}

export function checkEndian() {
  if (new Uint8Array(new Uint32Array([1]).buffer)[0] !== 1)
    throw Error('This prototype requires a little-endian browser host.');
}
