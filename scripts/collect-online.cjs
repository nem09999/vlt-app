'use strict';const fs=require('fs'),path=require('path'),crypto=require('crypto'),{collect}=require('./collector.cjs'),MN=require('./minhngoc.cjs'),D=require('../lib/data.cjs'),X=require('./cross-check.cjs'),DP=require('./daiphat.cjs');const P=path.resolve(__dirname,'../docs'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
let jackpots=null,secondaryJackpots={};
function writeStatus(status){fs.writeFileSync(path.join(P,'source-status.json'),JSON.stringify({schema:'vlt-source-status-v1',checked_at:new Date().toISOString(),...status,jackpots,jackpots_cross_checked:secondaryJackpots},null,2));}
async function collectAvailable(data,pending=[],prelock=false){
 if(prelock){
  try{return await X.collect(data);}catch(e){console.warn('DUAL_UNAVAILABLE: '+e.message);}
 }
 try{
  const result=await collect(data,undefined,undefined,pending);return {...result,provider:'VIETLOTT',verification:'OFFICIAL_HTTPS'};
 }catch(e){
  if(!/HTTP (?:403|429|5\d\d)|fetch failed|timed?\s*out|aborted|timeout|Nguồn đang trả kỳ cũ hơn snapshot/i.test(e.message))throw e;
  if(!prelock){try{return {...await X.collect(data),official_unavailable:true};}catch(err){console.warn('DUAL_UNAVAILABLE: '+err.message);}}
  if(prelock)throw e;
  const result=await MN.collect(data);return {...result,official_unavailable:true};
 }
}
(async()=>{let previous={};try{const saved=JSON.parse(fs.readFileSync(path.join(P,'source-status.json'),'utf8'));previous=saved.jackpots||{};secondaryJackpots=saved.jackpots_cross_checked||{};}catch{}
 const prelock=process.argv.includes('--prelock');
 jackpots=prelock?previous:await require('../lib/jackpot.cjs').collect(previous);
 const manifest=JSON.parse(fs.readFileSync(path.join(P,'latest.json'),'utf8'));
 if(!/^snapshots\/[a-f0-9]{64}\.json$/.test(manifest.snapshot))throw Error('Invalid snapshot path');
 const old=fs.readFileSync(path.join(P,manifest.snapshot));if(hash(old)!==manifest.sha256)throw Error('Snapshot integrity failed');
 const current=JSON.parse(old),result=await collectAvailable(current.data,current.pending_official_records||[],prelock);
 if(result.secondary_jackpots)secondaryJackpots={...secondaryJackpots,...result.secondary_jackpots};
 const source={provider:result.provider,verification:result.verification,official_unavailable:!!result.official_unavailable,overlap:result.overlap||null,eligible_games:result.eligible_games||null};
 const key=r=>r.game+':'+r.id+':'+r.date,oldPending=current.pending_official_records||[];
 const verified=new Set((result.verified_records||[]).map(key)),dual=new Map((result.dual_records||[]).map(r=>[key(r),r]));
 const pending=oldPending.filter(r=>!verified.has(key(r))).map(r=>r.verification===X.DUAL?r:dual.get(key(r))||r);
 if(result.provider!=='VIETLOTT')for(const [game,g]of Object.entries(result.diff.games))for(const r of g.added){
  const part={game,id:r.id,date:r.date};
  pending.push(dual.get(key(part))||{...part,provider:'MINH_NGOC',verification:X.SINGLE});
 }
 if(result.diff.added===0&&JSON.stringify(oldPending)===JSON.stringify(pending)){
  writeStatus({status:result.provider==='MINH_NGOC'?'SECONDARY_CHECKED_NO_CHANGE':'VERIFIED_NO_CHANGE',snapshot_sha256:manifest.sha256,...source});return;
 }
 const updated_at=new Date().toISOString(),snapshot={schema:'vlt-offline-snapshot-v2',updated_at,source_urls:Array.from(new Set([...current.source_urls,...(result.provider==='MINH_NGOC'?Object.values(MN.URLS):result.provider==='MINH_NGOC_DAI_PHAT'?[...Object.values(MN.URLS),...Object.values(DP.URLS)]:[])])),provenance:source,pending_official_records:pending,data:result.data},bytes=JSON.stringify(snapshot),sha=hash(bytes),file='snapshots/'+sha+'.json';
 fs.writeFileSync(path.join(P,file),bytes,{flag:'wx'});fs.mkdirSync(path.join(P,'receipts'),{recursive:true});fs.writeFileSync(path.join(P,'receipts',sha+'.json'),JSON.stringify({schema:'vlt-source-receipt-v1',updated_at,previous_sha256:manifest.sha256,snapshot_sha256:sha,added:result.diff.added,evidence:result.evidence,official_issuance:false},null,2),{flag:'wx'});
 const next={schema:'vlt-manifest-v1',snapshot:file,sha256:sha,updated_at,cutoffs:Object.fromEntries(Object.entries(result.data).map(([g,a])=>[g,a.at(-1).date]))};fs.writeFileSync(path.join(P,'latest.json.new'),JSON.stringify(next,null,2),{flag:'wx'});fs.renameSync(path.join(P,'latest.json.new'),path.join(P,'latest.json'));writeStatus({status:'UPDATED',snapshot_sha256:sha,added:result.diff.added,...source});console.log('UPDATED: '+result.diff.added+' records; source='+result.provider+'; verification='+result.verification);
})().catch(e=>{try{writeStatus({status:'SOURCE_FAILED_KEEP_PREVIOUS',error_code:/HTTP 403/.test(e.message)?'HTTP_403':'FETCH_OR_VALIDATION_FAILED'});}catch{}console.error('NO_PROMOTION: '+e.message);process.exitCode=1;});
