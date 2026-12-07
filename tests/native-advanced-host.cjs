// Actual host worker and explicit controlled adapter shape checks, no guest.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'native-advanced-host-'));
try{
 const receipt=path.join(temporary,'actual-host.json');
 execFileSync('python3',['tests/native-advanced-worker.py',receipt],{stdio:'inherit'});
 execFileSync('node',['tests/native-advanced-adapter-worker.cjs',receipt],{stdio:'inherit'});
 if(process.argv[2])fs.copyFileSync(receipt,process.argv[2]);
}finally{fs.rmSync(temporary,{recursive:true,force:true});}
