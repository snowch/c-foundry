// Check the actual guest's updated Alpine runtime libraries, not host Python.
const assert=require('node:assert/strict');
const {runTinydbStage}=require('./tinydb-guest-evidence.cjs');

async function verifyGuestInputLibraries(send,frame,report={stages:[],lastCompleted:null}){
 const program = 'import ctypes; from xml.parsers import expat; fn=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.c_int)(lambda n:n+7); assert fn(35)==42; print("libffi callback 42"); rows=[]; parser=expat.ParserCreate(); parser.StartElementHandler=lambda name,attrs:rows.append((name,attrs["n"])); parser.Parse("<item n=\\"42\\"/>",True); assert rows==[("item","42")]; print("libexpat item 42")';
 await runTinydbStage(send,frame,report,'input_libraries',"python3 -c '"+program+"'",90000,{phase:'bootstrap'},'test-results/guest-input-libraries.json',lines=>{
  assert.deepEqual(lines.filter(line=>line.startsWith('libffi ')||line.startsWith('libexpat ')),
                   ['libffi callback 42','libexpat item 42']);
 });
 console.log('PASS actual guest libffi callback and libexpat XML parsing');
}

module.exports={verifyGuestInputLibraries};
