import {checkCount, checkShader, checkEndian, WORKGROUP_SIZE} from './contract.mjs';

export class Unavailable extends Error {}
const limitNames = ['maxBufferSize', 'maxStorageBufferBindingSize', 'maxStorageBuffersPerShaderStage',
  'maxBindGroups', 'maxComputeWorkgroupsPerDimension', 'maxComputeInvocationsPerWorkgroup',
  'maxComputeWorkgroupSizeX'];
function limitsOf(limits) {
  return Object.fromEntries(limitNames.map(name => [name, limits[name]]));
}
function adapterInfo(adapter) {
  const info = adapter.info;
  return {vendor: info?.vendor ?? null, architecture: info?.architecture ?? null,
    device: info?.device ?? null, description: info?.description ?? null,
    isFallbackAdapter: info?.isFallbackAdapter ?? adapter.isFallbackAdapter ?? null,
    features: [...adapter.features].sort(), limits: limitsOf(adapter.limits)};
}
function requireLimits(limits, bytes, groups) {
  if (!(bytes <= limits.maxBufferSize && bytes <= limits.maxStorageBufferBindingSize &&
    3 <= limits.maxStorageBuffersPerShaderStage && 1 <= limits.maxBindGroups &&
    groups <= limits.maxComputeWorkgroupsPerDimension &&
    WORKGROUP_SIZE <= limits.maxComputeInvocationsPerWorkgroup &&
    WORKGROUP_SIZE <= limits.maxComputeWorkgroupSizeX))
    throw new Unavailable('Device/adapter limits do not cover the bounded vector contract.');
}

// Race async browser APIs against Stop, timeout or loss; late device acquisition
// must destroy the newly acquired device rather than leak it.
function abortable(promise, signal, releaseLate = () => {}) {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, {once: true});
    Promise.resolve(promise).then(value => {
      if (signal.aborted) { try { releaseLate(value); } catch {} }
      else resolve(value);
    }, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}
function reason(signal) {
  if (signal.aborted) throw signal.reason;
}
function diagnosticText(info) {
  return [...info.messages].map(m => `${m.type}:${m.lineNum}:${m.linePos}: ${m.message}`)
    .join('\n').slice(0, 32768);
}

export async function computeVector(request, shader, starter, externalSignal, update = () => {}, afterSubmit) {
  checkEndian();
  const count = checkCount(request.count);
  if (!(request.a instanceof Uint32Array) || request.a.length !== count ||
      !(request.b instanceof Uint32Array) || request.b.length !== count)
    throw Error('Invalid C vector request.');
  checkShader(shader, starter);
  // No zero-size bindings, compilation, or dispatch: zero is a host-only result.
  if (!count) return {backend:'Host only — empty; no GPU work', values:new Uint32Array(0)};
  reason(externalSignal);
  const capability = {secureContext: isSecureContext, gpu: Boolean(navigator.gpu),
    userAgent: navigator.userAgent, wgslLanguageFeatures: navigator.gpu?.wgslLanguageFeatures ?
      [...navigator.gpu.wgslLanguageFeatures].sort() : null};
  update({capability});
  if (!capability.secureContext) throw new Unavailable('WebGPU needs a secure context (HTTPS/localhost).');
  if (!capability.gpu) throw new Unavailable('navigator.gpu is unavailable.');

  const control = new AbortController();
  const signal = control.signal;
  const forward = () => control.abort(externalSignal.reason);
  externalSignal.addEventListener('abort', forward, {once:true});
  if (externalSignal.aborted) forward();
  const timer = setTimeout(() => control.abort(Error('WebGPU deadline exceeded; result discarded.')), 15000);
  let device, ended = false, diagnostics = '', scopeCount = 0;
  const buffers = [];
  const bytes = count * 4, groups = Math.ceil(count / WORKGROUP_SIZE);
  // Scope collection is LIFO. Normally collect all errors before reporting success.
  async function drainScopes() {
    const errors = [];
    while (scopeCount) {
      scopeCount--;
      const pending = device.popErrorScope();
      if (signal.aborted) { pending.catch(() => {}); continue; }
      try {
        const error = await abortable(pending, signal);
        if (error) errors.push(error.message);
      } catch (error) {
        if (!signal.aborted) errors.push(error.message);
      }
    }
    return errors;
  }
  try {
    const adapter = await abortable(navigator.gpu.requestAdapter(), signal);
    if (!adapter) throw new Unavailable('WebGPU API exists, but requestAdapter() returned null.');
    const adapterDetails = adapterInfo(adapter);
    update({capability, adapter:adapterDetails});
    requireLimits(adapter.limits, bytes, groups);
    try {
      device = await abortable(adapter.requestDevice(), signal, late => late.destroy());
    } catch (error) {
      reason(signal);
      throw new Unavailable('Adapter found; device request failed: ' + error.message);
    }
    device.lost.then(info => {
      if (!ended) control.abort(Error(`Device lost (${info.reason}): ${info.message}`));
    });
    device.addEventListener('uncapturederror', event => {
      if (!ended) control.abort(Error('Uncaptured WebGPU error: ' + event.error.message));
    });
    requireLimits(device.limits, bytes, groups);
    const details = {...adapterDetails, deviceFeatures:[...device.features].sort(),
      deviceLimits:limitsOf(device.limits)};
    update({capability, adapter:details});
    for (const scope of ['validation','out-of-memory','internal']) {
      device.pushErrorScope(scope);
      scopeCount++;
    }

    const module = device.createShaderModule({code:shader});
    const info = await abortable(module.getCompilationInfo(), signal);
    diagnostics = diagnosticText(info);
    update({shaderDiagnostics:diagnostics || 'WGSL compiler reported no messages.'});
    if ([...info.messages].some(m => m.type === 'error'))
      throw Error('WGSL compilation failed.');
    const pipeline = await abortable(device.createComputePipelineAsync({
      layout:'auto', compute:{module, entryPoint:'main'}}), signal);
    function buffer(usage) {
      const result = device.createBuffer({size:bytes, usage});
      buffers.push(result);
      return result;
    }
    const a = buffer(GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    const b = buffer(GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    const output = buffer(GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC);
    const readback = buffer(GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ);
    device.queue.writeBuffer(a, 0, request.a);
    device.queue.writeBuffer(b, 0, request.b);
    const group = device.createBindGroup({
      layout:pipeline.getBindGroupLayout(0),
      entries:[a,b,output].map((buffer,binding) => ({binding,resource:{buffer}})),
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(groups);
    pass.end();
    encoder.copyBufferToBuffer(output, 0, readback, 0, bytes);
    reason(signal);
    device.queue.submit([encoder.finish()]);
    // Only the maintainer's conditional real-device lifecycle check supplies this
    // hook, to request deliberate loss/Stop after actual submission. The UI never does.
    if (afterSubmit) await abortable(afterSubmit(device), signal);
    reason(signal);
    await abortable(readback.mapAsync(GPUMapMode.READ), signal);
    let values;
    try {
      values = new Uint32Array(readback.getMappedRange()).slice();
    } finally {
      readback.unmap();
    }
    const errors = await drainScopes();
    reason(signal);
    if (errors.length) throw Error('WebGPU error: ' + errors.join('; '));
    return {backend:details.isFallbackAdapter === true ? 'WebGPU — reported fallback adapter' :
      'WebGPU — adapter hardware/software status not established',
      values, capability, adapter:details, shaderDiagnostics:diagnostics, groups, bytes};
  } catch (error) {
    if (device && scopeCount) {
      const errors = await drainScopes();
      if (errors.length && !signal.aborted) throw Error(error.message + '\n' + errors.join('\n').slice(0, 4096));
    }
    reason(signal);
    throw error;
  } finally {
    ended = true;
    clearTimeout(timer);
    externalSignal.removeEventListener('abort', forward);
    try {
      for (const buffer of buffers) buffer.destroy();
    } finally {
      if (device) device.destroy();
    }
    // Destroying handles is cleanup, not a guarantee of interrupting submitted GPU work.
  }
}
