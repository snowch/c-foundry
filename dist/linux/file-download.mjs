// A guest export is only a request to the browser, not evidence of a saved
// file. Check the byte count before initiating the download.
export function parseExport(line) {
 const match = line.match(/^__FOUNDRY_EXPORT__:(export-[A-Za-z0-9]{8}):\s*(\d+):([A-Za-z0-9_.-]+)$/);
 if (!match) return null;
 const bytes = Number(match[2]);
 return Number.isSafeInteger(bytes) ? {name:match[1],bytes,filename:match[3]} : null;
}
export async function downloadExport(request, readFile, createDownload, active) {
 const data = await readFile(request.name);
 if (!active()) return false;
 if (!(data instanceof Uint8Array) || data.byteLength !== request.bytes) {
  throw Error('File read was incomplete. Keep your Linux work and retry.');
 }
 createDownload(data, request.filename);
 return true;
}
