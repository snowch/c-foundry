const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {pipeline}=require('node:stream/promises');
const defaultRoot=process.env.SITE_ROOT?path.resolve(process.env.SITE_ROOT):path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff2':'font/woff2','.css':'text/css','.gz':'application/gzip','.txt':'text/plain; charset=utf-8','.cpp':'text/plain','.svg':'image/svg+xml'};
exports.start=async({root=defaultRoot}={})=>{
  root=path.resolve(root);
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(!url.pathname.startsWith('/c-foundry/')){res.writeHead(404).end();return;}
    const relative=decodeURIComponent(url.pathname.slice('/c-foundry/'.length))||'index.html';
    const filename=path.resolve(root,relative);
    if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    const missing=()=>{
      if(relative==='index.html'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Test</title><link rel="icon" href="data:,">');return;}
      res.writeHead(404).end();
    };
    let file;
    try{
      // The root can be a publication symlink. Use the same open file for
      // both Content-Length and response bytes, even if that symlink changes.
      file=await fs.promises.open(filename,'r');
      const stat=await file.stat();
      if(res.destroyed)return;
      if(!stat.isFile()){missing();return;}
      res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Content-Length':stat.size});
      await pipeline(file.createReadStream({autoClose:false}),res);
    }catch(error){
      if(!res.destroyed){
        if(res.headersSent)res.destroy(error);
        else if(error.code==='ENOENT'||error.code==='ENOTDIR')missing();
        else res.writeHead(500).end();
      }
    }finally{
      // Pipeline handles stream errors and client disconnects; the handle
      // remains ours to close on all paths, including a non-regular file.
      if(file)try{await file.close();}catch(error){if(!res.destroyed)res.destroy(error);}
    }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {server,url:`http://127.0.0.1:${server.address().port}/c-foundry/`};
};
