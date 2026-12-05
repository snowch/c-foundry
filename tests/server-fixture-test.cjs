const assert=require('node:assert/strict'),fs=require('node:fs'),fsp=fs.promises;
const os=require('node:os'),path=require('node:path');
const {once}=require('node:events'),{Readable}=require('node:stream');
const {start}=require('./server.cjs'),{publish}=require('./publication-fixture.cjs');

async function within(promise){
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(new Error('Fixture response did not settle')),5000);
  })]);}finally{clearTimeout(timer);}
}

exports.checkFixtureServer=async()=>{
  const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'c-foundry-fixture-'));
  const a=path.join(dir,'a'),b=path.join(dir,'b'),current=path.join(dir,'current');
  const asset='releases/retained/part2.js',old='retained release bytes',newer='new release metadata, with a different length';
  const open=fsp.open,stat=fs.stat,rename=fsp.rename;
  let server;
  try{
    for(const [root,body] of [[a,old],[b,newer]]){
      await fsp.mkdir(path.join(root,'releases/retained'),{recursive:true});
      await fsp.writeFile(path.join(root,asset),old);
      await fsp.writeFile(path.join(root,'release.json'),body);
    }
    await publish(current,a);
    // A failed publication must leave the current alias intact and remove its
    // uniquely staged link, rather than exposing a missing-site interval.
    fsp.rename=async(from,to)=>{
      assert.equal(to,current);
      assert.equal(await fsp.readlink(current),a);
      assert.equal(await fsp.readlink(from),b);
      throw Object.assign(new Error('fixture rename failure'),{code:'EIO'});
    };
    await assert.rejects(publish(current,b),{code:'EIO'});
    fsp.rename=rename;
    assert.equal(await fsp.readlink(current),a);
    assert.deepEqual((await fsp.readdir(dir)).sort(),['a','b','current']);
    const origin=await start({root:current});
    server=origin.server;
    const get=relative=>fetch(origin.url+relative,{signal:AbortSignal.timeout(5000)});
    const target=path.join(current,'release.json');
    let switched=0,opened,closed;
    const switchRoot=async()=>{switched++;await publish(current,b);};
    // Deterministically switch the alias between the initial filesystem
    // lookup and serving its bytes. In the old stat/open implementation that
    // could combine A's length with B's contents (or fail opening altogether).
    fsp.open=async(...args)=>{
      const file=await open(...args);
      if(args[0]===target){
        opened=file;
        closed=once(file,'close',{signal:AbortSignal.timeout(5000)});
        await switchRoot();
      }
      return file;
    };
    fs.stat=(filename,callback)=>stat(filename,async(error,info)=>{
      try{if(filename===target&&!error)await switchRoot();}
      catch(switchError){callback(switchError);return;}
      callback(error,info);
    });
    let response=await get('release.json');
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-length'),String(Buffer.byteLength(old)));
    assert.equal(await response.text(),old);
    assert.equal(switched,1);
    assert.ok(opened,'the server must open the response file before publication');
    await closed;
    assert.equal(opened.fd,-1);
    fs.stat=stat;
    fsp.open=open;
    response=await get('release.json');
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-length'),String(Buffer.byteLength(newer)));
    assert.equal(await response.text(),newer);
    response=await get(asset);
    assert.equal(response.status,200);
    assert.equal(await response.text(),old);

    // Exercise simultaneous HTTP requests for a retained release during
    // repeated actual atomic publication; there must be no false 404 or
    // short response. A genuinely absent asset still produces HTTP 404.
    await Promise.all([
      (async()=>{for(let i=0;i<12;i++)await publish(current,i%2?a:b);})(),
      ...Array.from({length:16},async()=>{
        const result=await get(asset);
        assert.equal(result.status,200);
        assert.equal(await result.text(),old);
      })
    ]);
    assert.equal((await get('releases/retained/missing.js')).status,404);
    assert.equal((await get('releases/retained/')).status,404);
    response=await get('');
    assert.equal(response.status,200);
    assert.match(await response.text(),/<title>Test<\/title>/);
    fsp.open=async(...args)=>{
      if(args[0]===target)throw Object.assign(new Error('fixture I/O failure'),{code:'EIO'});
      return open(...args);
    };
    assert.equal((await get('release.json')).status,500);

    // Once serving a response has begun, a real stream failure cannot be
    // rewritten into HTTP 200 with empty/incorrect bytes. It must terminate
    // the HTTP response, and the opened file must still be closed.
    fsp.open=async(...args)=>{
      const file=await open(...args);
      if(args[0]===target){
        opened=file;
        closed=once(file,'close',{signal:AbortSignal.timeout(5000)});
        file.createReadStream=()=>new Readable({read(){
          this.destroy(Object.assign(new Error('fixture stream failure'),{code:'EIO'}));
        }});
      }
      return file;
    };
    await assert.rejects(async()=>{const result=await get('release.json');await result.arrayBuffer();});
    await closed;
    assert.equal(opened.fd,-1);

    // A browser may close a tab while the file is opening. Hold the open
    // operation until the actual HTTP response closes, then return its handle.
    let openedSignal,releaseOpen;
    const openedGate=new Promise(resolve=>{openedSignal=resolve;});
    const openGate=new Promise(resolve=>{releaseOpen=resolve;});
    const controller=new AbortController();
    const requestClosed=new Promise(resolve=>server.once('request',(_,res)=>res.once('close',resolve)));
    fsp.open=async(...args)=>{
      const file=await open(...args);
      if(args[0]===target){
        opened=file;
        closed=once(file,'close',{signal:AbortSignal.timeout(5000)});
        openedSignal();
        await openGate;
      }
      return file;
    };
    const aborted=assert.rejects(fetch(origin.url+'release.json',{signal:controller.signal}),{name:'AbortError'});
    try{
      await within(openedGate);
      controller.abort();
      await within(aborted);
      await within(requestClosed);
    }finally{controller.abort();releaseOpen();}
    await closed;
    assert.equal(opened.fd,-1);
    console.log('PASS fixture publication: atomic replacement and failure cleanup, pinned length/bytes, retained concurrent reads, genuine 404 and I/O failure, stream/client-disconnect handle closure');
  }finally{
    fs.stat=stat;
    fsp.open=open;
    fsp.rename=rename;
    if(server)await new Promise(resolve=>server.close(resolve));
    await fsp.rm(dir,{recursive:true,force:true});
  }
};

if(require.main===module)exports.checkFixtureServer().catch(error=>{console.error(error);process.exitCode=1;});
