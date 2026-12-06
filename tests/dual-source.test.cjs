'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),D=require('../lib/data.cjs'),X=require('../scripts/cross-check.cjs'),DP=require('../scripts/daiphat.cjs'),MN=require('../scripts/minhngoc.cjs');
const now=new Date('2026-12-06T10:00:00Z'),ev=(provider,url)=>({provider,url,sha256:'a'.repeat(64),collected_at:now.toISOString()});
function fixture(){
 const base={},mn={data:{},observations:{},evidence:[]},dp={};
 for(const g of ['mega','power']){
  const rs=[];for(let i=0;rs.length<158;i++){const d=new Date(Date.UTC(2025,0,1+i));if(D.GAMES[g].days.includes(d.getUTCDay()))rs.push({id:String(1+rs.length).padStart(5,'0'),date:d.toISOString().slice(0,10),result:g==='mega'?[1,2,3,4,5,6]:[1,2,3,4,5,6,7]});}
  base[g]=rs.slice(0,-1);mn.data[g]=rs;mn.observations[g]=rs.slice(-3);mn.evidence.push(ev('MINH_NGOC',MN.URLS[g]));
  dp[g]={rows:structuredClone(rs.slice(-3)),evidence:ev('DAI_PHAT',DP.URLS[g])};
 }return {base,mn,dp};
}
test('Đại Phát keeps Power special separate',()=>{const x=DP.parse('<h1>Kết quả XS Power 6/55</h1><p class="para text-black-bold">Kỳ 1433: Thứ Bảy, 05-12-2026<div class=power-detail><ul><li>50<li>08<li>17<li>21<li>25<li>11<li>38</ul></div>','power');assert.deepEqual(x[0].result,[8,11,17,21,25,50,38]);});
test('Đại Phát fails closed on a wrong product or incomplete number list',()=>{const html='<h1>XS Mega 6/45</h1><p class="para text-black-bold">Kỳ 1597: Thứ Sáu, 04-12-2026<div class=mega-detail><ul><li>13<li>23</ul></div>';assert.throws(()=>DP.parse(html,'mega'));assert.throws(()=>DP.parse(html,'power'));});
test('matching sources verify both products and append once',()=>{const {base,mn,dp}=fixture();const r=X.reconcile(base,mn,dp,now);assert.deepEqual(r.eligible_games,['mega','power']);assert.equal(r.diff.added,2);assert.equal(r.dual_records.every(x=>x.source_checks.length===2),true);});
test('Power special mismatch blocks Power only',()=>{const {base,mn,dp}=fixture();dp.power.rows.at(-1).result[6]=9;const r=X.reconcile(base,mn,dp,now);assert.deepEqual(r.eligible_games,['mega']);assert.deepEqual(r.data.power,base.power);});
test('missing source or same-day result before 18:30 cannot qualify',()=>{const {base,mn,dp}=fixture();const at=new Date(mn.data.mega.at(-1).date+'T18:29:59+07:00');delete dp.power;const r=X.reconcile(base,mn,dp,at);assert.equal(r.diff.added,0);assert.deepEqual(r.eligible_games,[]);});
test('wrong date is not a same-draw match',()=>{const {base,mn,dp}=fixture();dp.mega.rows.at(-1).date='2000-01-01';const r=X.reconcile(base,mn,dp,now);assert.deepEqual(r.eligible_games,['power']);});
