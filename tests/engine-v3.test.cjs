'use strict';
const {test}=require('node:test');
const A=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const E=require('../lib/engine-v3.cjs');

const docs=path.resolve(__dirname,'../docs');
const manifest=JSON.parse(fs.readFileSync(path.join(docs,'latest.json'),'utf8'));
const snap=JSON.parse(fs.readFileSync(path.join(docs,manifest.snapshot),'utf8'));

test('VLTv3 deterministic prediction for both Mega and Power',()=>{
 for(const game of ['mega','power']){
  const r1=E.predict(game,snap.data[game],{mode:'next',seed:73100});
  const r2=E.predict(game,snap.data[game],{mode:'next',seed:73100});
  A.deepEqual(r1.tickets,r2.tickets);
  A.equal(r1.tickets.length,20);
  A.equal(r1.official_issuance,false);
  A.equal(r1.metrics.uniqueTriples,400);
  A.equal(r1.metrics.uniqueNums,game==='mega'?45:55);
  A.ok(r1.metrics.uniquePairs>=290,game+' uniquePairs='+r1.metrics.uniquePairs);
  A.ok(r1.metrics.maxPairwiseOverlap<=2,game+' maxOverlap='+r1.metrics.maxPairwiseOverlap);
  for(const tk of r1.tickets){
   A.equal(tk.numbers.length,6);
   A.equal(new Set(tk.numbers).size,6);
   A.ok(tk.numbers.every((v,i)=>v>=1&&v<=(game==='mega'?45:55)&&(i===0||v>tk.numbers[i-1])));
  }
 }
});

test('VLTv3 replay mode is strictly causal (zero target leakage)',()=>{
 for(const game of ['mega','power']){
  const rows=snap.data[game];
  const mutated=rows.slice();
  const last={...mutated[mutated.length-1]};
  last.result=game==='mega'?[1,2,3,4,5,6]:[1,2,3,4,5,6,7];
  mutated[mutated.length-1]=last;
  const r1=E.predict(game,rows,{mode:'replay',seed:73100});
  const r2=E.predict(game,mutated,{mode:'replay',seed:73100});
  A.deepEqual(r1.tickets.map(t=>t.numbers),r2.tickets.map(t=>t.numbers));
  A.equal(r1.training_rows,rows.length-1);
 }
});

test('VLTv3 analyze computes complete offline statistics',()=>{
 const a=E.analyze('mega',snap.data.mega,100);
 A.equal(a.n,45);
 A.equal(a.windowDraws,100);
 A.equal(a.numbers.length,45);
 A.equal(a.hot.length,8);
 A.equal(a.cold.length,8);
 A.equal(a.topPairs.length,8);
 A.equal(a.evenDist.reduce((x,y)=>x+y,0),100);
});

test('VLTv3 checkTicket validates input and scans full history',()=>{
 const latest=snap.data.power.at(-1);
 const chk=E.checkTicket('power',latest.result.slice(0,6),snap.data.power);
 A.equal(chk.latest.matches,6);
 A.equal(chk.latest.prize,'Jackpot 1');
 A.ok(chk.history.counts.m6>=1);
 A.throws(()=>E.checkTicket('mega',[1,2,3,4,5,46],snap.data.mega));
 A.throws(()=>E.checkTicket('mega',[1,1,2,3,4,5],snap.data.mega));
});

test('VLTv3 walk-forward backtest outperforms PILOT-02 on combinatorial coverage and >=2/>=3 hit rates',()=>{
 const m=E.backtest('mega',snap.data.mega,{window:200,fast:true});
 const p=E.backtest('power',snap.data.power,{window:200,fast:true});
 A.equal(m.v3.draws,200);
 A.equal(p.v3.draws,200);
 A.equal(m.v3.avgUniqueTriples,400);
 A.equal(p.v3.avgUniqueTriples,400);
 A.ok(m.v3.avgUniqueNums>m.v2.avgUniqueNums);
 A.ok(p.v3.avgUniqueNums>p.v2.avgUniqueNums);
 A.ok(m.v3.pctHit3Plus>=m.v2.pctHit3Plus,'Mega V3 '+m.v3.pctHit3Plus+' vs V2 '+m.v2.pctHit3Plus);
 A.ok(p.v3.pctHit2Plus>=p.v2.pctHit2Plus,'Power V3 '+p.v3.pctHit2Plus+' vs V2 '+p.v2.pctHit2Plus);
});
