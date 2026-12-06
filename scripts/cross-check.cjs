'use strict';
const P=require('../lib/secondary-prizes.cjs'),D=require('../lib/data.cjs'),MN=require('./minhngoc.cjs'),DP=require('./daiphat.cjs');
const DUAL='MINH_NGOC_DAI_PHAT_MATCH',SINGLE='SECONDARY_SOURCE_PENDING_OFFICIAL';
const equal=(a,b)=>!!a&&!!b&&a.id===b.id&&a.date===b.date&&a.result.join(',')===b.result.join(',');
function reconcile(base,mn,dp,now=new Date()){
 const data=D.validate(base),verified=[],evidence=[],eligible_games=[],jackpots={};
 for(const game of Object.keys(D.GAMES)){
  const left=mn.observations[game]||[],right=dp[game]?.rows||[],candidate=D.validate(mn.data)[game],last=candidate.at(-1);
  const lmap=new Map(left.map(x=>[x.id,x])),rmap=new Map(right.map(x=>[x.id,x]));
  const lm=mn.evidence.find(x=>x.url===MN.URLS[game]),dm=dp[game]?.evidence;
  if(!lm||!dm||!right.length||right.some(r=>+r.id>+last.id)||!equal(lmap.get(last.id),rmap.get(last.id)))continue;
  if(candidate.some(r=>rmap.has(r.id)&&!equal(r,rmap.get(r.id))))continue;
  const validTime=r=>new Date(r.date+'T18:30:00+07:00')<=now;
  const newRows=candidate.slice(base[game].length);
  if(!validTime(last)||newRows.some(r=>!validTime(r)||!equal(lmap.get(r.id),rmap.get(r.id))))continue;
  eligible_games.push(game);data[game]=candidate;
  jackpots[game]={game,...last,verification:DUAL,awards:P.agree(game,mn.awards?.[game]?.[last.id],dp[game]?.awards?.[last.id]),source_checks:[lm,dm].map(({provider,url,collected_at,sha256})=>({provider,url,collected_at,sha256}))};
  evidence.push(lm,dm);
  for(const row of left){
   if(!validTime(row)||!equal(row,rmap.get(row.id)))continue;
   verified.push({game,id:row.id,date:row.date,provider:'MINH_NGOC_DAI_PHAT',verification:DUAL,source_checks:[lm,dm].map(({provider,url,collected_at,sha256})=>({provider,url,collected_at,sha256}))});
  }
 }
 return {data:D.validate(data),diff:D.compare(base,data),dual_records:verified,eligible_games,evidence,secondary_jackpots:jackpots,provider:'MINH_NGOC_DAI_PHAT',verification:DUAL};
}
async function collect(base){const [mn,dp]=await Promise.all([MN.collect(base),DP.collect()]);const r=reconcile(base,mn,dp);if(!r.eligible_games.length)throw Error('Không có sản phẩm nào khớp Minh Ngọc và Đại Phát');return r;}
module.exports={DUAL,SINGLE,collect,reconcile};
