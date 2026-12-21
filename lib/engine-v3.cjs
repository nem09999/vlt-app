/* VLT Engine v3 (PILOT-03): Multi-Signal Ensemble + Combinatorial Anti-Overlap Wheel Optimizer.
 * Pure deterministic research engine. Zero external dependencies, zero network, strict causal walk-forward.
 */
(function(root){
'use strict';

const VERSION='pilot03-ensemble-wheel-3.0.0';
const DEFAULT_SEED=73100;
const METHODS=[
 {id:'ensemble',name:'Ensemble Đa Tín Hiệu',short:'Ensemble',desc:'Hội tụ 5 lớp tín hiệu (EWMA 3 chu kỳ, tần suất, độ gan, Markov, tương hợp cặp) + chống trùng lặp.'},
 {id:'wheel',name:'Wheel Phủ Cặp Top',short:'Wheel Top',desc:'Hệ thống quay vòng tổ hợp trên nhóm số điểm cao nhất, tối đa hóa cặp & bộ ba độc lập.'},
 {id:'cycle',name:'Chu Kỳ & Markov',short:'Chu kỳ',desc:'Tập trung số đạt điểm rơi độ gan theo phân phối sống còn và chuyển tiếp từ kỳ liền trước.'},
 {id:'coverage',name:'Phủ Toàn Dải Tối Ưu',short:'Phủ dải',desc:'Lấp đầy toàn bộ số & cặp còn trống để 20 vé đạt 100% dải số và 400/400 bộ ba độc lập.'}
];

function popcount32(x){
 x=x-((x>>>1)&0x55555555);
 x=(x&0x33333333)+((x>>>2)&0x33333333);
 return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;
}

function makeRng(seed){
 let state=(seed>>>0)||1;
 return function(){
  state^=state<<13;
  state^=state>>>17;
  state^=state<<5;
  return (state>>>0)/4294967296;
 };
}

function acValue(t){
 let maskLo=0,maskHi=0,cnt=0;
 for(let i=0;i<6;i++){
  for(let j=i+1;j<6;j++){
   const d=t[j]-t[i];
   if(d<32){
    const bit=1<<d;
    if(!(maskLo&bit)){maskLo|=bit;cnt++;}
   }else{
    const bit=1<<(d-32);
    if(!(maskHi&bit)){maskHi|=bit;cnt++;}
   }
  }
 }
 return cnt-5;
}

function ticketStats(t,n){
 const sum=t[0]+t[1]+t[2]+t[3]+t[4]+t[5];
 let evens=0,lows=0,consec=0,zoneMask=0;
 const half=Math.floor(n/2);
 for(let i=0;i<6;i++){
  if((t[i]&1)===0)evens++;
  if(t[i]<=half)lows++;
  if(i>0&&t[i]===t[i-1]+1)consec++;
  zoneMask|=1<<Math.floor((t[i]-1)/10);
 }
 const zones=popcount32(zoneMask);
 const ac=acValue(t);
 const minSum=n===45?92:112,maxSum=n===45?186:228;
 const valid=sum>=minSum&&sum<=maxSum&&evens>=2&&evens<=4&&lows>=2&&lows<=4&&consec<=2&&zones>=3&&ac>=6;
 return {sum,evens,odds:6-evens,lows,highs:6-lows,consec,zones,ac,valid};
}

function validateRows(game,rows){
 const n=game==='mega'?45:game==='power'?55:0;
 if(!n)throw Error('Sai sản phẩm');
 if(!Array.isArray(rows)||rows.length<157)throw Error('Cần ít nhất 157 kỳ lịch sử');
 return n;
}

function computeSignals(rows,n){
 const T=rows.length;
 const freq=new Float64Array(n);
 const ew15=new Float64Array(n);
 const ew60=new Float64Array(n);
 const ew180=new Float64Array(n);
 const lastSeen=new Int32Array(n).fill(-1);
 const gapSum=new Float64Array(n);
 const gapCnt=new Float64Array(n);
 const maxGap=new Int32Array(n);
 const pairMat=new Float64Array(n*n);
 const transMat=new Float64Array(n*n);

 const f15=Math.exp(-Math.log(2)/15);
 const f60=Math.exp(-Math.log(2)/60);
 const f180=Math.exp(-Math.log(2)/180);

 for(let t=0;t<T;t++){
  for(let j=0;j<n;j++){
   ew15[j]*=f15;
   ew60[j]*=f60;
   ew180[j]*=f180;
  }
  const res=rows[t].result;
  for(let a=0;a<6;a++){
   const idx=res[a]-1;
   freq[idx]++;
   ew15[idx]++;
   ew60[idx]++;
   ew180[idx]++;
   if(lastSeen[idx]>=0){
    const g=t-lastSeen[idx];
    gapSum[idx]+=g;
    gapCnt[idx]++;
    if(g>maxGap[idx])maxGap[idx]=g;
   }
   lastSeen[idx]=t;
   for(let b=a+1;b<6;b++){
    const idx2=res[b]-1;
    pairMat[idx*n+idx2]++;
    pairMat[idx2*n+idx]++;
   }
  }
  if(t>0){
   const prev=rows[t-1].result;
   for(let a=0;a<6;a++){
    const p=prev[a]-1;
    for(let b=0;b<6;b++)transMat[p*n+(res[b]-1)]++;
   }
  }
 }

 const zNorm=arr=>{
  let mean=0;
  for(let i=0;i<n;i++)mean+=arr[i];
  mean/=n;
  let v=0;
  for(let i=0;i<n;i++)v+=(arr[i]-mean)*(arr[i]-mean);
  const std=Math.sqrt(v/n)||1;
  const out=new Float64Array(n);
  for(let i=0;i<n;i++)out[i]=(arr[i]-mean)/std;
  return out;
 };

 const lastDraw=rows[T-1].result;
 const curGap=new Int32Array(n);
 const avgGap=new Float64Array(n);
 const gapRatio=new Float64Array(n);
 const markov=new Float64Array(n);

 for(let i=0;i<n;i++){
  const cg=lastSeen[i]>=0?(T-1-lastSeen[i]):T;
  curGap[i]=cg;
  if(cg>maxGap[i])maxGap[i]=cg;
  const ag=gapCnt[i]>0?gapSum[i]/gapCnt[i]:(n/6);
  avgGap[i]=ag;
  // Smooth hazard curve peaking near 1.0x - 2.2x historical average gap
  const r=(cg+1)/ag;
  gapRatio[i]=r<=2.2?r:Math.max(0.5,2.2-0.25*(r-2.2));
  let ms=0;
  for(let a=0;a<6;a++){
   const p=lastDraw[a]-1;
   ms+=(transMat[p*n+i]+0.5)/(freq[p]+n*0.5);
  }
  markov[i]=ms;
 }

 const zFreq=zNorm(freq);
 const z15=zNorm(ew15);
 const z60=zNorm(ew60);
 const z180=zNorm(ew180);
 const zGap=zNorm(gapRatio);
 const zMarkov=zNorm(markov);

 const rawScore=new Float64Array(n);
 const ensemble=new Float64Array(n);
 const due=new Float64Array(n);
 let minRaw=Infinity,maxRaw=-Infinity;
 for(let i=0;i<n;i++){
  const s=0.22*z60[i]+0.16*z180[i]+0.12*z15[i]+0.18*zFreq[i]+0.18*zGap[i]+0.14*zMarkov[i];
  rawScore[i]=s;
  if(s<minRaw)minRaw=s;
  if(s>maxRaw)maxRaw=s;
  ensemble[i]=Math.exp(s);
  due[i]=Math.exp(0.45*zGap[i]+0.35*zMarkov[i]+0.20*z60[i]);
 }
 const score100=new Float64Array(n);
 const span=maxRaw-minRaw||1;
 for(let i=0;i<n;i++)score100[i]=Math.round(((rawScore[i]-minRaw)/span)*100);

 return {T,n,freq,ew15,ew60,ew180,curGap,avgGap,maxGap,pairMat,markov,rawScore,score100,ensemble,due};
}

function prizeLabel(game,matches,bonusMatch){
 if(game==='mega'){
  if(matches===6)return 'Jackpot';
  if(matches===5)return 'Giải Nhất';
  if(matches===4)return 'Giải Nhì';
  if(matches===3)return 'Giải Ba';
  return null;
 }
 if(matches===6)return 'Jackpot 1';
 if(matches===5&&bonusMatch)return 'Jackpot 2';
 if(matches===5)return 'Giải Nhất';
 if(matches===4)return 'Giải Nhì';
 if(matches===3)return 'Giải Ba';
 return null;
}

function nextScheduledTarget(lastRow,game){
 const days=game==='mega'?[0,3,5]:[2,4,6];
 const d=new Date(lastRow.date+'T00:00:00Z');
 for(let i=1;i<=7;i++){
  const cand=new Date(d.getTime()+i*86400000);
  if(days.includes(cand.getUTCDay())){
   return {id:String(Number(lastRow.id)+1).padStart(5,'0'),date:cand.toISOString().slice(0,10)};
  }
 }
 return {id:String(Number(lastRow.id)+1).padStart(5,'0'),date:lastRow.date};
}

function generatePortfolio(train,game,seed,fast){
 const n=game==='mega'?45:55;
 const rng=makeRng(seed);
 const sig=computeSignals(train,n);
 const {ensemble,due,pairMat,score100}=sig;

 const pairCount=new Uint8Array(64*64);
 const usedCounts=new Int32Array(n);
 const masksLo=new Int32Array(20);
 const masksHi=new Int32Array(20);
 const tickets=[];
 const poolBuf=new Int32Array(n);
 const weightBuf=new Float64Array(n);
 const pickBuf=new Int32Array(6);

 function sampleOne(weights,poolAllowed,poolLen,structural,repPen){
  let len=poolLen;
  for(let i=0;i<len;i++)poolBuf[i]=poolAllowed?poolAllowed[i]:(i+1);
  for(let s=0;s<6;s++){
   let total=0;
   for(let i=0;i<len;i++){
    const num=poolBuf[i];
    const v=num-1;
    const uc=usedCounts[v];
    const pen=1/Math.pow(1+repPen*uc,1.6);
    let pairPen=1;
    let pBonus=0;
    for(let m=0;m<s;m++){
     const pm=pickBuf[m];
     const a=pm<num?pm:num,b=pm<num?num:pm;
     if(pairCount[(a<<6)|b]>0)pairPen*=0.08;
     if(weights!==null)pBonus+=pairMat[(pm-1)*n+v];
    }
    const aff=weights!==null?(1+0.004*pBonus):1;
    const w=(weights?weights[v]:1)*pen*pairPen*aff;
    weightBuf[i]=w;
    total+=w;
   }
   let x=rng()*total,k=0;
   for(;k<len-1;k++){x-=weightBuf[k];if(x<0)break;}
   pickBuf[s]=poolBuf[k];
   len--;
   poolBuf[k]=poolBuf[len];
  }
  // Insertion sort 6 integers
  for(let i=1;i<6;i++){
   const key=pickBuf[i];let j=i-1;
   while(j>=0&&pickBuf[j]>key){pickBuf[j+1]=pickBuf[j];j--;}
   pickBuf[j+1]=key;
  }
  const t=[pickBuf[0],pickBuf[1],pickBuf[2],pickBuf[3],pickBuf[4],pickBuf[5]];
  if(structural&&!ticketStats(t,n).valid)return null;
  return t;
 }

 function evaluateCandidate(t,weights){
  let lo=0,hi=0;
  let dupPairs=0,maxCountAfter=0,covBonus=0,sigScore=0;
  for(let i=0;i<6;i++){
   const num=t[i],v=num-1;
   if(num<32)lo|=1<<num;else hi|=1<<(num-32);
   const cnt=usedCounts[v]+1;
   if(cnt>maxCountAfter)maxCountAfter=cnt;
   if(usedCounts[v]===0)covBonus+=6;
   else if(usedCounts[v]===1)covBonus+=2;
   if(weights)sigScore+=Math.log(weights[v]);
   for(let j=i+1;j<6;j++){
    const pc=pairCount[(num<<6)|t[j]];
    if(pc>0)dupPairs+=pc*pc;
   }
  }
  let maxOv=0,ov2=0,dupTriples=0;
  for(let idx=0;idx<tickets.length;idx++){
   const ov=popcount32(lo&masksLo[idx])+popcount32(hi&masksHi[idx]);
   if(ov>maxOv)maxOv=ov;
   if(ov>=2)ov2+=(ov-1)*(ov-1);
   if(ov>=3)dupTriples+=(ov*(ov-1)*(ov-2))/6;
  }
  return -500*dupTriples-60*dupPairs-40*ov2-(maxOv>=3?800:0)-4*maxCountAfter+covBonus+0.8*sigScore;
 }

 function registerTicket(method,t){
  const idx=tickets.length;
  let lo=0,hi=0,avgScore=0;
  for(let i=0;i<6;i++){
   const num=t[i];
   if(num<32)lo|=1<<num;else hi|=1<<(num-32);
   usedCounts[num-1]++;
   avgScore+=score100[num-1];
   for(let j=i+1;j<6;j++)pairCount[(num<<6)|t[j]]++;
  }
  masksLo[idx]=lo;masksHi[idx]=hi;
  const st=ticketStats(t,n);
  tickets.push({method,numbers:t,sum:st.sum,evens:st.evens,lows:st.lows,zones:st.zones,ac:st.ac,score:Math.round(avgScore/6)});
 }

 const ranked=Array.from({length:n},(_,i)=>i+1).sort((a,b)=>ensemble[b-1]-ensemble[a-1]);
 const topLen=n===45?26:32;
 const topPool=new Int32Array(ranked.slice(0,topLen));
 const scale=fast?0.6:1;

 const plan=[
  {method:'ensemble',count:5,weights:ensemble,pool:null,poolLen:n,cand:Math.round(44*scale),repPen:1.2},
  {method:'wheel',count:5,weights:ensemble,pool:topPool,poolLen:topLen,cand:Math.round(52*scale),repPen:1.4},
  {method:'cycle',count:5,weights:due,pool:null,poolLen:n,cand:Math.round(44*scale),repPen:1.5},
  {method:'coverage',count:5,weights:null,pool:null,poolLen:n,cand:Math.round(56*scale),repPen:2.2}
 ];

 for(const step of plan){
  for(let c=0;c<step.count;c++){
   let best=null,bestScore=-Infinity,tries=0;
   const maxTries=step.cand*4;
   while(tries<maxTries&&(!best||tries<step.cand)){
    tries++;
    const cand=sampleOne(step.weights,step.pool,step.poolLen,true,step.repPen);
    if(!cand)continue;
    const sc=evaluateCandidate(cand,step.weights);
    if(sc>bestScore){bestScore=sc;best=cand;}
   }
   if(!best)best=sampleOne(step.weights,step.pool,step.poolLen,false,step.repPen);
   registerTicket(step.method,best);
  }
 }

 // Compute exact portfolio combinatorial coverage diagnostics
 let uniquePairs=0,maxPairwiseOverlap=0,overlapSum=0,pairComparisons=0;
 const tripleSet=new Set();
 for(let i=0;i<pairCount.length;i++)if(pairCount[i]>0)uniquePairs++;
 for(let i=0;i<tickets.length;i++){
  const a=tickets[i].numbers;
  for(let x=0;x<6;x++)
   for(let y=x+1;y<6;y++)
    for(let z=y+1;z<6;z++)tripleSet.add((a[x]<<12)|(a[y]<<6)|a[z]);
  for(let j=i+1;j<tickets.length;j++){
   const ov=popcount32(masksLo[i]&masksLo[j])+popcount32(masksHi[i]&masksHi[j]);
   if(ov>maxPairwiseOverlap)maxPairwiseOverlap=ov;
   overlapSum+=ov;
   pairComparisons++;
  }
 }
 let uniqueNums=0;
 for(let i=0;i<n;i++)if(usedCounts[i]>0)uniqueNums++;

 return {
  tickets,
  sig,
  metrics:{
   uniqueNums,
   totalNums:n,
   coveragePct:Math.round((uniqueNums/n)*100),
   uniquePairs,
   maxPairs:300,
   pairCoveragePct:+((uniquePairs/300)*100).toFixed(1),
   uniqueTriples:tripleSet.size,
   maxTriples:400,
   tripleCoveragePct:+((tripleSet.size/400)*100).toFixed(1),
   maxPairwiseOverlap,
   avgPairwiseOverlap:+(overlapSum/Math.max(1,pairComparisons)).toFixed(2)
  }
 };
}

function predict(game,rows,opts={}){
 const n=validateRows(game,rows);
 const mode=opts.mode==='replay'?'replay':'next';
 const seed=Number.isInteger(opts.seed)&&opts.seed>=1&&opts.seed<=4294967295?opts.seed:DEFAULT_SEED;
 const train=mode==='replay'?rows.slice(0,-1):rows;
 const target=mode==='replay'?rows[rows.length-1]:nextScheduledTarget(rows[rows.length-1],game);
 const {tickets,sig,metrics}=generatePortfolio(train,game,seed+train.length,!!opts.fast);

 let maxMatch=null,totalMatches=null,prizeSummary=null;
 if(mode==='replay'){
  const mainSet=new Set(target.result.slice(0,6));
  const bonus=game==='power'?target.result[6]:null;
  maxMatch=0;totalMatches=0;prizeSummary={hit2:0,hit3:0,hit4:0,hit5:0,hit6:0,bonusHits:0};
  for(const tk of tickets){
   const m=tk.numbers.filter(v=>mainSet.has(v)).length;
   const bm=bonus!==null?tk.numbers.includes(bonus):false;
   tk.matches=m;
   tk.bonus_match=bonus!==null?bm:null;
   tk.prize=prizeLabel(game,m,bm);
   if(m>maxMatch)maxMatch=m;
   totalMatches+=m;
   if(m>=2)prizeSummary.hit2++;
   if(m>=3)prizeSummary.hit3++;
   if(m>=4)prizeSummary.hit4++;
   if(m>=5)prizeSummary.hit5++;
   if(m===6)prizeSummary.hit6++;
   if(bm)prizeSummary.bonusHits++;
  }
 }

 const topNumbers=Array.from({length:n},(_,i)=>({
  num:i+1,
  score:sig.score100[i],
  freq:sig.freq[i],
  gap:sig.curGap[i],
  avgGap:+sig.avgGap[i].toFixed(1)
 })).sort((a,b)=>b.score-a.score).slice(0,12);

 return {
  schema:'vlt-pilot03-v1',
  version:VERSION,
  mode:mode==='replay'?'HISTORICAL_REPLAY_V3':'PROSPECTIVE_RESEARCH_LOCAL',
  official_issuance:false,
  prospective_lock:false,
  game,
  seed,
  target,
  training_rows:train.length,
  training_cutoff:train[train.length-1].date,
  tickets,
  metrics,
  maxMatch,
  totalMatches,
  prizeSummary,
  topNumbers
 };
}

function analyze(game,rows,windowSize=0){
 const n=validateRows(game,rows);
 const slice=windowSize>0&&windowSize<rows.length?rows.slice(-windowSize):rows;
 const sig=computeSignals(rows,n);
 const winFreq=new Int32Array(n);
 const sumBuckets=[0,0,0,0,0];
 const evenDist=[0,0,0,0,0,0,0];
 const lowDist=[0,0,0,0,0,0,0];
 const half=Math.floor(n/2);
 const sumMin=n===45?80:100,sumStep=n===45?25:30;
 let sumTotal=0;

 for(const r of slice){
  let s=0,ev=0,lo=0;
  for(let i=0;i<6;i++){
   const v=r.result[i];
   winFreq[v-1]++;
   s+=v;
   if((v&1)===0)ev++;
   if(v<=half)lo++;
  }
  sumTotal+=s;
  evenDist[ev]++;
  lowDist[lo]++;
  const b=Math.max(0,Math.min(4,Math.floor((s-sumMin)/sumStep)));
  sumBuckets[b]++;
 }

 const numbers=[];
 for(let i=0;i<n;i++){
  // Find top 3 co-occurring companions
  const mates=[];
  for(let j=0;j<n;j++){
   if(i===j)continue;
   mates.push({num:j+1,count:sig.pairMat[i*n+j]});
  }
  mates.sort((a,b)=>b.count-a.count);
  numbers.push({
   num:i+1,
   freq:winFreq[i],
   totalFreq:sig.freq[i],
   ew60:+sig.ew60[i].toFixed(2),
   gap:sig.curGap[i],
   avgGap:+sig.avgGap[i].toFixed(1),
   maxGap:sig.maxGap[i],
   score:sig.score100[i],
   companions:mates.slice(0,3)
  });
 }

 const pairs=[];
 for(let i=0;i<n;i++){
  for(let j=i+1;j<n;j++){
   pairs.push({a:i+1,b:j+1,count:sig.pairMat[i*n+j]});
  }
 }
 pairs.sort((a,b)=>b.count-a.count);

 const hot=[...numbers].sort((a,b)=>b.freq-a.freq||b.score-a.score).slice(0,8);
 const cold=[...numbers].sort((a,b)=>b.gap-a.gap||a.freq-b.freq).slice(0,8);
 const topEnsemble=[...numbers].sort((a,b)=>b.score-a.score).slice(0,8);

 return {
  game,
  n,
  totalDraws:rows.length,
  windowDraws:slice.length,
  latest:rows[rows.length-1],
  avgSum:+(sumTotal/slice.length).toFixed(1),
  sumLabels:[
   '< '+(sumMin+sumStep),
   (sumMin+sumStep)+'–'+(sumMin+2*sumStep-1),
   (sumMin+2*sumStep)+'–'+(sumMin+3*sumStep-1),
   (sumMin+3*sumStep)+'–'+(sumMin+4*sumStep-1),
   '≥ '+(sumMin+4*sumStep)
  ],
  sumBuckets,
  evenDist,
  lowDist,
  numbers,
  hot,
  cold,
  topEnsemble,
  topPairs:pairs.slice(0,8)
 };
}

function checkTicket(game,nums,rows){
 const n=validateRows(game,rows);
 const clean=Array.from(new Set(nums.map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=n))).sort((a,b)=>a-b);
 if(clean.length!==6)throw Error('Cần chọn đúng 6 số khác nhau trong dải 1–'+n);
 const sig=computeSignals(rows,n);
 const st=ticketStats(clean,n);
 const score=Math.round(clean.reduce((acc,v)=>acc+sig.score100[v-1],0)/6);

 const latest=rows[rows.length-1];
 const latestMain=clean.filter(v=>latest.result.slice(0,6).includes(v));
 const latestBonus=game==='power'?clean.includes(latest.result[6]):false;
 const latestPrize=prizeLabel(game,latestMain.length,latestBonus);

 const counts={m3:0,m4:0,m5:0,m6:0,jp2:0};
 const bestHits=[];
 for(let i=rows.length-1;i>=0;i--){
  const r=rows[i];
  let m=0;
  for(let k=0;k<6;k++)if(clean.includes(r.result[k]))m++;
  const bm=game==='power'&&clean.includes(r.result[6]);
  if(m===3)counts.m3++;
  else if(m===4)counts.m4++;
  else if(m===5){counts.m5++;if(bm)counts.jp2++;}
  else if(m===6)counts.m6++;
  if(m>=4||(m===3&&bestHits.length<12)){
   bestHits.push({id:r.id,date:r.date,result:r.result,matches:m,bonus_match:bm,prize:prizeLabel(game,m,bm)});
  }
 }
 bestHits.sort((a,b)=>b.matches-a.matches||b.date.localeCompare(a.date));

 return {
  game,
  numbers:clean,
  stats:st,
  score,
  latest:{id:latest.id,date:latest.date,result:latest.result,matchedNums:latestMain,matches:latestMain.length,bonus_match:latestBonus,prize:latestPrize},
  history:{scanned:rows.length,counts,bestHits:bestHits.slice(0,10)}
 };
}

function replayV2Fast(game,train,targetResult,seed){
 const n=game==='mega'?45:55;
 let state=seed>>>0;
 const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 const counts=new Float64Array(n).fill(1),decay=new Float64Array(n).fill(1),factor=Math.exp(-Math.log(2)/60);
 for(let i=0;i<train.length;i++){
  for(let j=0;j<n;j++)decay[j]=1+(decay[j]-1)*factor;
  const r=train[i].result;
  for(let k=0;k<6;k++){counts[r[k]-1]++;decay[r[k]-1]++;}
 }
 const targetSet=new Set(targetResult.slice(0,6));
 const poolBuf=new Int32Array(n),wBuf=new Float64Array(n),tBuf=new Int32Array(6);
 let maxM=0,totM=0,t3=0;
 const tripleSet=new Set(),numSet=new Set();
 const methods=['random','balanced','frequency','decay'];
 for(const method of methods){
  const seen=new Set();let attempts=0;
  while(seen.size<5&&++attempts<=10000){
   let len=n;for(let i=0;i<n;i++)poolBuf[i]=i+1;
   for(let s=0;s<6;s++){
    let sum=0;
    for(let i=0;i<len;i++){
     const v=poolBuf[i]-1;
     const w=method==='frequency'?counts[v]:method==='decay'?decay[v]:1;
     wBuf[i]=w;sum+=w;
    }
    let x=random()*sum,k=0;for(;k<len-1;k++){x-=wBuf[k];if(x<0)break;}
    tBuf[s]=poolBuf[k];len--;poolBuf[k]=poolBuf[len];
   }
   for(let i=1;i<6;i++){const key=tBuf[i];let j=i-1;while(j>=0&&tBuf[j]>key){tBuf[j+1]=tBuf[j];j--;}tBuf[j+1]=key;}
   if(method==='balanced'){
    let ev=0,lo=0,half=Math.floor(n/2);
    for(let i=0;i<6;i++){if((tBuf[i]&1)===0)ev++;if(tBuf[i]<=half)lo++;}
    if(ev!==3||lo<2||lo>4)continue;
   }
   const key=tBuf[0]+'-'+tBuf[1]+'-'+tBuf[2]+'-'+tBuf[3]+'-'+tBuf[4]+'-'+tBuf[5];
   if(seen.has(key))continue;seen.add(key);
   let m=0;
   for(let i=0;i<6;i++){
    const v=tBuf[i];numSet.add(v);if(targetSet.has(v))m++;
    for(let j=i+1;j<6;j++)for(let l=j+1;l<6;l++)tripleSet.add((tBuf[i]<<12)|(tBuf[j]<<6)|tBuf[l]);
   }
   totM+=m;if(m>maxM)maxM=m;if(m>=3)t3++;
  }
 }
 return {maxM,totM,t3,uniqueTriples:tripleSet.size,uniqueNums:numSet.size};
}

function summarizeBench(s,n){
 return {
  draws:s.draws,
  avgMaxMatch:+(s.maxSum/s.draws).toFixed(3),
  avgTotalMatches:+(s.totSum/s.draws).toFixed(2),
  pctHit2Plus:+((100*s.h2)/s.draws).toFixed(2),
  pctHit3Plus:+((100*s.h3)/s.draws).toFixed(2),
  hit2Draws:s.h2,
  hit3Draws:s.h3,
  hit4Draws:s.h4,
  hit5Draws:s.h5,
  totalTickets3Plus:s.t3,
  avgUniqueTriples:+(s.triples/s.draws).toFixed(1),
  avgUniqueNums:+(s.nums/s.draws).toFixed(1),
  totalNums:n
 };
}

function backtest(game,rows,opts={}){
 const n=validateRows(game,rows);
 const seed=Number.isInteger(opts.seed)&&opts.seed>=1&&opts.seed<=4294967295?opts.seed:DEFAULT_SEED;
 const maxAvailable=rows.length-156;
 const win=opts.window==='all'||!opts.window?maxAvailable:Math.min(maxAvailable,Math.max(10,Number(opts.window)||100));
 const start=rows.length-win;
 const mk=()=>({draws:0,maxSum:0,totSum:0,h2:0,h3:0,h4:0,h5:0,t3:0,triples:0,nums:0});
 const v2=mk(),v3=mk();
 for(let i=start;i<rows.length;i++){
  const train=rows.slice(0,i);
  const target=rows[i].result;
  const r2=replayV2Fast(game,train,target,seed);
  v2.draws++;v2.maxSum+=r2.maxM;v2.totSum+=r2.totM;v2.t3+=r2.t3;v2.triples+=r2.uniqueTriples;v2.nums+=r2.uniqueNums;
  if(r2.maxM>=2)v2.h2++;if(r2.maxM>=3)v2.h3++;if(r2.maxM>=4)v2.h4++;if(r2.maxM>=5)v2.h5++;

  const p3=generatePortfolio(train,game,seed+i,!!opts.fast);
  const tSet=new Set(target.slice(0,6));
  let m3=0,tot3=0,tk3=0;
  for(const tk of p3.tickets){
   let m=0;for(let k=0;k<6;k++)if(tSet.has(tk.numbers[k]))m++;
   tot3+=m;if(m>m3)m3=m;if(m>=3)tk3++;
  }
  v3.draws++;v3.maxSum+=m3;v3.totSum+=tot3;v3.t3+=tk3;v3.triples+=p3.metrics.uniqueTriples;v3.nums+=p3.metrics.uniqueNums;
  if(m3>=2)v3.h2++;if(m3>=3)v3.h3++;if(m3>=4)v3.h4++;if(m3>=5)v3.h5++;
 }
 return {
  game,
  window:win,
  fromDate:rows[start].date,
  toDate:rows[rows.length-1].date,
  v2:summarizeBench(v2,n),
  v3:summarizeBench(v3,n)
 };
}

const api={VERSION,DEFAULT_SEED,METHODS,ticketStats,predict,analyze,checkTicket,backtest,prizeLabel};
if(typeof module!=='undefined')module.exports=api;
root.VLTv3=api;
})(typeof window!=='undefined'?window:globalThis);
