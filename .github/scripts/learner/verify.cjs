'use strict';
// Host-only verification of the complete exact current required role union.
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const range=require('./range-runtime.cjs'),strict=require('./raw-integrity.cjs'),continuity=require('./continuity-runtime.cjs');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
async function verifyRaw(root,source){
 const identity={commit:source.commit,site:source.site,run:source.nonce};
 const lanes=path.join(root,'ranges'),whole=path.join(root,'continuity');
 const union=await range.union(lanes,identity);
 const nonces=new Set();await strict.verifyRangeRaw(lanes,nonces);a.equal(nonces.size,113);
 const c=await continuity.verifyContinuity(whole,identity,nonces);
 a.equal(nonces.size,172,'Missing or replayed bare nonce across actual SAME RUN learner roles');
 a.equal(c.receipt.archive.sourceState,union.final.state,'Full-work continuity differs from exact actual range terminal source state');
 const all=[];
 for(const p of range.lanePlans){const text=await fs.readFile(path.join(lanes,p.name,'actual-profile.jsonl'),'utf8');all.push(...range.verifyLaneProfile(text,p).records);}
 continuity.bindProfiles(c.records,all);
 a.equal(union.totals.linkedInvocations,60);a.equal(union.totals.translationUnits,605);a.equal(union.totals.projectHeaderSnapshots,1440);
 a.equal(c.receipt.profile.totals.linkedInvocations,17);a.equal(c.receipt.profile.totals.translationUnits,166);a.equal(c.receipt.profile.totals.projectHeaderSnapshots,408);
 a.equal(c.receipt.restored.linkedInvocations,17);a.equal(c.receipt.restored.translationUnits,166);a.equal(c.receipt.restored.projectHeaderSnapshots,408);
 a.equal(c.receipt.restored.objectReuse.freshLinks,17);
 return {schema:1,scope:'current-required-learner-union-and-whole-work-continuity',identity:source,
  learner:union,continuity:{archive:c.receipt.archive,profile:c.receipt.profile,restored:c.receipt.restored,
  wallMs:c.receipt.wallMs,archiveRestoreMs:c.receipt.archiveRestoreMs,bootstrap:c.receipt.bootstrap},
  coverage:{learnerLinks:60,learnerTUs:605,continuityLinks:17,continuityTUs:166,restoredLinks:17,restoredTUs:166,
   links:94,translationUnits:937,headerSnapshots:2256,rawBareNonces:172}};
}
async function verify(root){
 const source=JSON.parse(process.env.LEARNER_IDENTITY_JSON);
 const site=range.siteIdentity();
 a.deepEqual(site,{commit:source.commit,site:source.site});
 const result=await verifyRaw(root,source);
 a.deepEqual(range.siteIdentity(),site);
 return result;
}
if(require.main===module)verify(process.argv[2]).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1});
module.exports={verify,verifyRaw};
