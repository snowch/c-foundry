const fs=require('node:fs/promises'),path=require('node:path');

// Publish a completely built fixture without ever removing the live alias.
exports.publish=async(current,root)=>{
  const temporary=await fs.mkdtemp(current+'.next-');
  const next=path.join(temporary,'current');
  try{
    await fs.symlink(root,next);
    await fs.rename(next,current);
  }finally{
    await fs.rm(temporary,{recursive:true,force:true});
  }
};
