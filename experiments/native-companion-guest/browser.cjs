// Actual Browser Linux terminal experiment only. No source/runtime patch.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomBytes,createHash}=require('node:crypto');
const root=process.cwd();
const {chromium}=require(path.join(root,'node_modules/playwright'));
const {start}=require(path.join(root,'tests/server.cjs'));
const [route,evidence,helper,driver]=process.argv.slice(2);
const sha=data=>createHash('sha256').update(data).digest('hex');
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';return JSON.stringify(value);}
const nonce=randomBytes(16).toString('hex'),prefix='COMPANION_TRIAL_';
const begin=prefix+'BEGIN_'+nonce,end=prefix+'EXIT_'+nonce+':';
function lines(text){return text.replace(/\r+\n/g,'\n').split('\n').slice(0,-1);}
function status(text){const ls=lines(text),starts=ls.filter(x=>x===begin),ends=ls.filter(x=>x.startsWith(end));if(!starts.length||!ends.length)return false;assert.equal(starts.length,1);assert.equal(ends.length,1);assert.ok(ls.indexOf(starts[0])<ls.indexOf(ends[0]));assert.match(ends[0].slice(end.length),/^(0|[1-9][0-9]{0,2})$/);return {exit:Number(ends[0].slice(end.length))};}
async function main(){
 const site=path.join(root,'.build/site'),releaseRaw=fs.readFileSync(path.join(site,'release.json')),release=JSON.parse(releaseRaw),imageRaw=fs.readFileSync(path.join(site,'linux/runtime/image.json')),partsRaw=fs.readFileSync(path.join(site,'linux/runtime/parts.json'));
 const official=JSON.parse(fs.readFileSync(path.join(root,'tests/native-ne7-cases.json'))).cases.find(x=>x.id===route);
 assert.ok(official&&/^local-db-service-[1-4]$/.test(route));
 const original=fs.readFileSync(path.join(root,'native/examples',route,'main.c'),'utf8');
 let edited=original;for(const e of official.variants[1].edits){assert.equal(edited.split(e.from).length,2);edited=edited.replace(e.from,e.to);}
 const context={scope:'actual-origin-served-external-blocked-fresh-browser-linux-companion-trial',route,nonce,site:process.env.TRIAL_SITE,
  source:process.env.TRIAL_SITE_SOURCE,trial:process.env.TRIAL_SOURCE,releaseId:release.id,releaseSha256:sha(releaseRaw),imageSha256:sha(imageRaw),partsSha256:sha(partsRaw)};
 const config={route,nonce,context,contextSha256:sha(canonical(context)),case:official,starterSha256:sha(original),editedSha256:sha(edited)};
 const configBytes=Buffer.from(JSON.stringify(config)+'\n');
 fs.writeFileSync(path.join(evidence,'config.json'),configBytes);fs.writeFileSync(path.join(evidence,'runtime-image.json'),imageRaw);fs.writeFileSync(path.join(evidence,'runtime-parts.json'),partsRaw);
 const {server,url}=await start({root:site});let browser,frame;const errors=[];let previous="",full="";
 const snapshot=async()=>{
  const current=await frame.evaluate(()=>foundryLinux.getTranscript());
  if(current.startsWith(previous))full+=current.slice(previous.length);
  else{assert.equal(current.length,200000,"unexpected guest transcript reset");const overlap=previous.slice(-2048);assert.equal(overlap.length,2048);const at=current.indexOf(overlap);assert.ok(at>=0&&current.lastIndexOf(overlap)===at,"unrecoverable guest transcript gap");full+=current.slice(at+overlap.length);}
  previous=current;assert.ok(full.length<=1024*1024,"guest transcript cap");fs.writeFileSync(path.join(evidence,"guest-transcript.txt"),full);return full;
 };
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const contextBrowser=await browser.newContext({viewport:{width:768,height:850},serviceWorkers:'block'});
  await contextBrowser.route('**/*',q=>q.request().url().startsWith(url)?q.continue():q.abort());
  const page=await contextBrowser.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url+'#/linux');await page.locator('#linux-start').click();
  frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  await frame.waitForFunction(()=>document.querySelector('#status').textContent==='Linux is ready.',null,{timeout:300000});
  const boot=await frame.evaluate(()=>({diagnostics:foundryLinux.getNativeDiagnostics(),transcript:foundryLinux.getTranscript()}));
  fs.writeFileSync(path.join(evidence,'boot.json'),JSON.stringify(boot,null,2)+'\n');assert.equal(boot.diagnostics.ready,true);
  const input=frame.locator('#upload');await frame.getByText('Upload and save files',{exact:true}).click();
  for(const [name,buffer] of [['native_companion_trial_helper.py',fs.readFileSync(helper)],['native_companion_trial_driver.py',fs.readFileSync(driver)],['native_companion_trial_config.json',configBytes]]){
   await input.setInputFiles({name,mimeType:'application/octet-stream',buffer});
   await frame.waitForFunction(()=>!document.querySelector('#upload').disabled&&document.querySelector('#upload').files.length===0&&document.querySelector('#status').textContent==='File uploaded to /root.',null,{timeout:90000});
  }
  const script="printf '\\n%s%s\\n' '"+prefix+"' 'BEGIN_"+nonce+"'; (cd /root && PYTHONDONTWRITEBYTECODE=1 python3 -u native_companion_trial_driver.py); r=$?; printf '\\n%s%s%s\\n' '"+prefix+"' 'EXIT_"+nonce+":' \"$r\"";
  assert.ok(!script.includes(begin)&&!script.includes(end));
  await frame.locator('#terminal-command').fill(script);await frame.locator('#send-command').click();
  // One bounded actual invocation; snapshot progress periodically without
  // sending new commands or retries. The raw current transcript is the oracle.
  const started=Date.now(),limit=55*60*1000;
  let result;
  while(Date.now()-started<limit){
   const transcript=await snapshot();
   result=status(transcript);if(result)break;
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.ok(result,'actual guest trial terminal frame timed out');assert.equal(result.exit,0,'actual guest trial failed');
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(evidence,'browser-receipt.json'),JSON.stringify({nonce,route,scope:"origin-served-external-blocked-fresh-browser-linux",hostElapsedMs:Date.now()-started,exit:result.exit,errors},null,2)+'\n');
 }finally{
  if(frame){try{await snapshot();}catch(e){console.error('Final raw transcript snapshot:',String(e));}}
  if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
