/* VLT App v3.0 Interactive UI Controller:
 * - Studio Dự Đoán V3 (PILOT-03 Multi-Signal + Combinatorial Wheel)
 * - Live Walk-Forward Backtest (V3 vs PILOT-02)
 * - Offline Analytics Hub (Heatmap + Hot/Cold + Pairs + Distributions)
 * - Personal Ticket Checker (Latest + 800-draw Historical Scan)
 * - Live Vietnam Countdown + Dark Mode + 1-click Copy Toast
 */
(function(){
'use strict';

const THEME_KEY='vlt-theme-v3';
const METHOD_LABELS={
 ensemble:'Ensemble Đa Tín Hiệu',
 wheel:'Wheel Phủ Cặp Top',
 cycle:'Chu Kỳ & Markov',
 coverage:'Phủ Toàn Dải'
};

let state={
 game:'mega',
 mode:'next',
 seed:73100,
 runCount:0,
 prevSig:'',
 methodFilter:'all',
 lastV3:null,
 analyticsGame:'mega',
 analyticsWindow:100,
 heatmapMetric:'score',
 selectedNum:null,
 checkerGame:'mega',
 checkerSelected:[],
 backtestRunning:false
};

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const mk=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};

let toastTimer=null;
function showToast(msg){
 const t=$('v3-toast');if(!t)return;
 t.textContent=msg;t.classList.add('show');
 clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>t.classList.remove('show'),2600);
}

function copyText(txt,msg){
 if(navigator.clipboard&&navigator.clipboard.writeText){
  navigator.clipboard.writeText(txt).then(()=>showToast(msg||'Đã sao chép!')).catch(()=>fallbackCopy(txt,msg));
 }else fallbackCopy(txt,msg);
}
function fallbackCopy(txt,msg){
 const ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';
 document.body.append(ta);ta.select();
 try{document.execCommand('copy');showToast(msg||'Đã sao chép!');}catch{showToast('Không tự sao chép được trên trình duyệt này.');}
 ta.remove();
}

/* 1. Dark Mode */
function applyTheme(theme){
 document.documentElement.setAttribute('data-theme',theme);
 const btn=$('theme-toggle');
 if(btn)btn.textContent=theme==='dark'?'☀ Sáng':'🌙 Tối';
 try{localStorage.setItem(THEME_KEY,theme);}catch{}
}
function initTheme(){
 let saved=null;
 try{saved=localStorage.getItem(THEME_KEY);}catch{}
 if(!saved&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)saved='dark';
 applyTheme(saved==='dark'?'dark':'light');
 const btn=$('theme-toggle');
 if(btn)btn.addEventListener('click',()=>applyTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark'));
}

/* 2. Live Countdown (VN UTC+7) */
function nextDrawTime(game,now){
 const days=game==='mega'?[0,3,5]:[2,4,6];
 const vn=new Date(now.getTime()+7*3600000);
 for(let i=0;i<=7;i++){
  const drawUtc=new Date(Date.UTC(vn.getUTCFullYear(),vn.getUTCMonth(),vn.getUTCDate()+i,11,0,0)); // 18:00 VN
  const dow=new Date(drawUtc.getTime()+7*3600000).getUTCDay();
  if(days.includes(dow)&&drawUtc>now){
   const lockUtc=new Date(drawUtc.getTime()-15*60000); // 17:45 VN
   return {drawUtc,lockUtc};
  }
 }
 return null;
}
function fmtDiff(ms){
 if(ms<=0)return 'Đang mở thưởng';
 const s=Math.floor(ms/1000);
 const d=Math.floor(s/86400),h=Math.floor((s%86400)/3600),m=Math.floor((s%3600)/60),sec=s%60;
 return (d>0?d+'ng ':'')+pad(h)+':'+pad(m)+':'+pad(sec);
}
function tickCountdown(){
 const host=$('v3-countdown');if(!host)return;
 const now=new Date();
 const items=['mega','power'].map(g=>{
  const info=nextDrawTime(g,now);if(!info)return '';
  const dt=new Date(info.drawUtc.getTime()+7*3600000);
  const label=(g==='mega'?'Mega 6/45':'Power 6/55')+' ('+pad(dt.getUTCDate())+'/'+pad(dt.getUTCMonth()+1)+')';
  const lockLeft=info.lockUtc-now;
  return '<div class="cd-item"><span>'+label+'</span><b>'+(lockLeft>0?'Khóa 17:45: '+fmtDiff(lockLeft):'Quay 18:00: '+fmtDiff(info.drawUtc-now))+'</b></div>';
 });
 host.innerHTML=items.join('');
}

/* 3. Studio Dự Đoán V3 (PILOT-03) */
async function runV3(game,mode,userAction=false){
 if(game)state.game=game;
 if(mode)state.mode=mode;
 syncV3Controls();
 const seedInput=$('v3-seed');
 const rawSeed=seedInput?seedInput.value.trim():'73100';
 const parsedSeed=Number(rawSeed);
 const seedValid=rawSeed!==''&&Number.isInteger(parsedSeed)&&parsedSeed>=1&&parsedSeed<=4294967295;
 if(!seedValid&&userAction)showToast('Seed phải là số nguyên từ 1 đến 4.294.967.295 — dùng mặc định 73100.');
 state.seed=seedValid?parsedSeed:73100;
 if(seedInput)seedInput.value=String(state.seed);

 const statusEl=$('v3-status');
 const runBtn=$('v3-run-btn');
 if(statusEl)statusEl.textContent='⏳ Đang tính 5 lớp tín hiệu & tối ưu phủ 400 bộ ba (Seed '+state.seed+')…';
 if(userAction&&runBtn){runBtn.disabled=true;runBtn.textContent='⏳ Đang chạy…';}
 // Yield a frame on user click so loading feedback paints immediately
 if(userAction)await new Promise(r=>setTimeout(r,35));

 const rows=active.data[state.game];
 try{
  const t0=performance.now();
  const res=VLTv3.predict(state.game,rows,{mode:state.mode,seed:state.seed});
  const ms=Math.max(1,Math.round(performance.now()-t0));
  const payload={...res,created_at_device:new Date().toISOString(),source_trust:active.trust};
  const hash=await digest(JSON.stringify(payload));
  const curSig=state.game+'|'+state.mode+'|'+state.seed+'|'+res.training_rows;
  const sameAsPrev=userAction&&curSig===state.prevSig;
  state.prevSig=curSig;
  state.runCount++;
  state.lastV3={payload,sha256:hash};
  renderV3Result(res,hash,ms,userAction);
  const nowStr=new Date().toLocaleTimeString('vi-VN',{hour12:false});
  const t1Str=res.tickets[0].numbers.map(pad).join('-');
  if(statusEl){
   statusEl.textContent='✓ Lượt #'+state.runCount+' ('+nowStr+') · Seed '+state.seed+' · '+names[state.game]+' #'+res.target.id+' ('+res.target.date+') · '+ms+' ms · Vé #01: '+t1Str;
   statusEl.classList.remove('v3-flash');void statusEl.offsetWidth;statusEl.classList.add('v3-flash');
  }
  if(userAction){
   showToast(sameAsPrev
    ?'✓ Đã chạy lại Seed '+state.seed+' (cùng Seed giữ nguyên 20 bộ · bấm 🎲 Đổi seed để tạo bộ mới)'
    :'✓ Đã tạo 20 bộ '+names[state.game]+' · Seed '+state.seed+' (Vé #01: '+t1Str+')'
   );
   const anchor=$('v3-tickets-anchor');
   if(anchor){
    const rect=anchor.getBoundingClientRect();
    if(rect.top>window.innerHeight-120||rect.top<40)anchor.scrollIntoView({behavior:'smooth',block:'start'});
   }
  }
 }catch(e){
  if(statusEl)statusEl.textContent='Lỗi chạy V3: '+e.message;
  if(userAction)showToast('Lỗi chạy PILOT-03: '+e.message);
 }finally{
  if(runBtn){runBtn.disabled=false;runBtn.textContent='⚡ Chạy PILOT-03';}
 }
}

function syncV3Controls(){
 document.querySelectorAll('[data-v3-game]').forEach(b=>b.classList.toggle('active',b.dataset.v3Game===state.game));
 document.querySelectorAll('[data-v3-mode]').forEach(b=>b.classList.toggle('active',b.dataset.v3Mode===state.mode));
 document.querySelectorAll('[data-v3-filter]').forEach(b=>b.classList.toggle('active',b.dataset.v3Filter===state.methodFilter));
}

function renderV3Result(res,hash,ms,flash=false){
 const wrap=$('v3-output');if(!wrap)return;
 wrap.style.display='block';

 // Coverage KPI strip
 const kpiHost=$('v3-kpis');kpiHost.replaceChildren();
 const m=res.metrics;
 const kpis=[
  ['Độ phủ dải số',m.uniqueNums+'/'+m.totalNums+' ('+m.coveragePct+'%)','Tối đa hóa độ phủ toàn bộ dải số'],
  ['Cặp số độc lập',m.uniquePairs+'/'+m.maxPairs+' ('+m.pairCoveragePct+'%)','Giảm chồng lấn cặp giữa 20 vé'],
  ['Bộ ba độc lập',m.uniqueTriples+'/'+m.maxTriples+' ('+m.tripleCoveragePct+'%)','Không lãng phí bộ ba trùng nhau'],
  ['Trùng chéo tối đa','≤ '+m.maxPairwiseOverlap+' số · TB '+m.avgPairwiseOverlap,'Mức phân tán danh mục 20 vé']
 ];
 if(res.mode==='HISTORICAL_REPLAY_V3'&&res.prizeSummary){
  kpis.push(['Đối chiếu kỳ #'+res.target.id,'Max '+res.maxMatch+'/6 · '+res.prizeSummary.hit3+' vé ≥3 số','Tổng '+res.totalMatches+' số trùng / 20 vé']);
 }
 for(const [label,val,sub] of kpis){
  const card=mk('div',undefined,'v3-kpi');
  card.append(mk('small',label),mk('b',val),mk('span',sub,'v3-kpi-sub'));
  kpiHost.append(card);
 }

 // Replay banner if in replay mode
 const banner=$('v3-replay-banner');banner.replaceChildren();
 if(res.mode==='HISTORICAL_REPLAY_V3'){
  banner.style.display='flex';
  const info=mk('div',undefined,'v3-replay-info');
  info.append(mk('strong','Kết quả thực tế kỳ #'+res.target.id+' ('+res.target.date+'): '));
  const balls=mk('div',undefined,'balls');
  res.target.result.slice(0,6).forEach(n=>balls.append(mk('span',pad(n),'ball hit')));
  if(res.game==='power'){
   balls.append(mk('span','+','jp-plus'));
   balls.append(mk('span',pad(res.target.result[6]),'ball hit-bonus'));
  }
  banner.append(info,balls);
 }else{
  banner.style.display='none';
 }

 // Top 12 scored numbers strip
 const topHost=$('v3-top-nums');topHost.replaceChildren();
 res.topNumbers.forEach(item=>{
  const chip=mk('button',undefined,'v3-num-chip');
  chip.type='button';
  chip.title='Điểm V3: '+item.score+'/100 · Đã về '+item.freq+' lần · Gan '+item.gap+' kỳ (TB '+item.avgGap+')';
  chip.append(mk('span',pad(item.num),'chip-ball'),mk('small',item.score+'đ · g'+item.gap));
  chip.onclick=()=>inspectNumberInAnalytics(res.game,item.num);
  topHost.append(chip);
 });

 // Tickets grid
 renderV3Tickets(flash);
 const meta=$('v3-receipt-meta');
 if(meta)meta.textContent='Engine: '+res.version+' · Seed: '+res.seed+' · SHA-256: '+(hash?hash.slice(0,16)+'…':'local')+' · '+ms+'ms';
}

function renderV3Tickets(flash=false){
 const host=$('v3-tickets');if(!host||!state.lastV3)return;
 const res=state.lastV3.payload;
 const isReplay=res.mode==='HISTORICAL_REPLAY_V3';
 const targetMain=isReplay?new Set(res.target.result.slice(0,6)):null;
 const targetBonus=isReplay&&res.game==='power'?res.target.result[6]:null;
 host.replaceChildren();
 res.tickets.forEach((tk,idx)=>{
  if(state.methodFilter!=='all'&&tk.method!==state.methodFilter)return;
  const card=mk('div',undefined,'v3-ticket'+(isReplay&&tk.matches>=3?' win':''));
  const top=mk('div',undefined,'v3-ticket-head');
  top.append(mk('span','#'+pad(idx+1)+' · '+(METHOD_LABELS[tk.method]||tk.method),'v3-method-tag m-'+tk.method));
  const right=mk('div',undefined,'v3-ticket-right');
  if(isReplay){
   right.append(mk('span',tk.matches+'/6'+(tk.prize?' · '+tk.prize:''),'v3-match-badge'+(tk.matches>=3?' hot':'')));
  }else{
   right.append(mk('span','Điểm '+tk.score,'v3-score-badge'));
  }
  const cp=mk('button','📋','v3-mini-btn');cp.type='button';cp.title='Sao chép bộ số';
  cp.onclick=()=>copyText(tk.numbers.map(pad).join(' - '),'Đã sao chép vé #'+pad(idx+1));
  right.append(cp);
  top.append(right);
  const balls=mk('div',undefined,'balls');
  tk.numbers.forEach(n=>{
   const hit=targetMain&&targetMain.has(n);
   const bHit=targetBonus!==null&&n===targetBonus;
   balls.append(mk('span',pad(n),'ball'+(hit?' hit':bHit?' hit-bonus':'')));
  });
  const foot=mk('div',undefined,'v3-ticket-meta');
  foot.textContent='Tổng '+tk.sum+' · Chẵn/Lẻ '+tk.evens+'/'+(6-tk.evens)+' · Vùng '+tk.zones+' · AC '+tk.ac;
  card.append(top,balls,foot);
  host.append(card);
 });
 if(flash){host.classList.remove('v3-flash');void host.offsetWidth;host.classList.add('v3-flash');}
}

function exportV3(type){
 if(!state.lastV3)return;
 const r=state.lastV3.payload;
 if(type==='copy'){
  const header=names[r.game]+' #'+r.target.id+' ('+r.target.date+') — VLT PILOT-03 (Seed '+r.seed+')';
  const lines=r.tickets.map((t,i)=>pad(i+1)+'. ['+(METHOD_LABELS[t.method]||t.method)+'] '+t.numbers.map(pad).join(' - ')+(t.matches!=null?' ('+t.matches+'/6)':''));
  copyText([header,...lines].join('\n'),'Đã sao chép cả 20 bộ số V3!');
  return;
 }
 if(type==='json'){
  blobDownload(JSON.stringify(state.lastV3,null,2),'VLT_V3_'+r.game+'_'+r.target.id+'.json','application/json');
 }else{
  const hdr='mode,version,game,target_id,target_date,method,n1,n2,n3,n4,n5,n6,sum,evens,ac,score,matches,seed';
  const rows=r.tickets.map(t=>[r.mode,r.version,r.game,r.target.id,r.target.date,t.method,...t.numbers,t.sum,t.evens,t.ac,t.score,t.matches??'',r.seed].join(','));
  blobDownload('\uFEFF'+[hdr,...rows].join('\r\n'),'VLT_V3_'+r.game+'_'+r.target.id+'.csv','text/csv;charset=utf-8');
 }
}

/* 4. Live Walk-Forward Backtest (V3 vs PILOT-02) */
async function runLiveBacktest(){
 if(state.backtestRunning)return;
 state.backtestRunning=true;
 const btn=$('v3-bt-run'),bar=$('v3-bt-bar'),fill=$('v3-bt-fill'),status=$('v3-bt-status'),out=$('v3-bt-out');
 const game=$('v3-bt-game').value;
 const winVal=$('v3-bt-window').value;
 const rows=active.data[game];
 const maxAvail=rows.length-156;
 const total=winVal==='all'?maxAvail:Math.min(maxAvail,Number(winVal)||100);
 const start=rows.length-total;
 const n=game==='mega'?45:55;
 btn.disabled=true;bar.style.display='block';fill.style.width='0%';out.replaceChildren();
 status.textContent='Đang kiểm chứng walk-forward '+total+' kỳ '+names[game]+' (0/'+total+')…';

 const mkAcc=()=>({draws:0,maxSum:0,totSum:0,h2:0,h3:0,h4:0,h5:0,t3:0,triples:0,nums:0});
 const v2=mkAcc(),v3=mkAcc();
 const chunk=12;
 let idx=start;

 function step(){
  const end=Math.min(rows.length,idx+chunk);
  for(;idx<end;idx++){
   const slice=rows.slice(0,idx+1);
   const target=rows[idx].result;
   const tSet=new Set(target.slice(0,6));

   const r2=VLT.replay(game,slice,state.seed);
   let m2=0,tot2=0,tk3_2=0;
   const trip2=new Set(),num2=new Set();
   for(const tk of r2.tickets){
    tot2+=tk.matches;if(tk.matches>m2)m2=tk.matches;if(tk.matches>=3)tk3_2++;
    const a=tk.numbers;
    for(let x=0;x<6;x++){num2.add(a[x]);for(let y=x+1;y<6;y++)for(let z=y+1;z<6;z++)trip2.add((a[x]<<12)|(a[y]<<6)|a[z]);}
   }
   v2.draws++;v2.maxSum+=m2;v2.totSum+=tot2;v2.t3+=tk3_2;v2.triples+=trip2.size;v2.nums+=num2.size;
   if(m2>=2)v2.h2++;if(m2>=3)v2.h3++;if(m2>=4)v2.h4++;if(m2>=5)v2.h5++;

   const r3=VLTv3.predict(game,slice,{mode:'replay',seed:state.seed,fast:total>200});
   v3.draws++;v3.maxSum+=r3.maxMatch;v3.totSum+=r3.totalMatches;v3.t3+=r3.prizeSummary.hit3;
   v3.triples+=r3.metrics.uniqueTriples;v3.nums+=r3.metrics.uniqueNums;
   if(r3.maxMatch>=2)v3.h2++;if(r3.maxMatch>=3)v3.h3++;if(r3.maxMatch>=4)v3.h4++;if(r3.maxMatch>=5)v3.h5++;
  }
  const done=idx-start,pct=Math.round((done/total)*100);
  fill.style.width=pct+'%';
  status.textContent='Đang kiểm chứng '+names[game]+': '+done+'/'+total+' kỳ ('+pct+'%)…';
  if(idx<rows.length){setTimeout(step,0);return;}

  state.backtestRunning=false;btn.disabled=false;
  status.textContent='Hoàn tất kiểm chứng '+total+' kỳ thực tế ('+rows[start].date+' → '+rows[rows.length-1].date+') · 0% rò rỉ dữ liệu tương lai.';
  const pctFmt=(c,d)=>((100*c)/d).toFixed(2)+'%';
  const delta=(a,b,suffix)=>{const d=+(a-b).toFixed(2);return (d>0?'+':'')+d+(suffix||'');};
  const p2_v2=+(100*v2.h2/v2.draws).toFixed(2),p2_v3=+(100*v3.h2/v3.draws).toFixed(2);
  const p3_v2=+(100*v2.h3/v2.draws).toFixed(2),p3_v3=+(100*v3.h3/v3.draws).toFixed(2);
  const avg2=+(v2.maxSum/v2.draws).toFixed(3),avg3=+(v3.maxSum/v3.draws).toFixed(3);

  const tblWrap=mk('div',undefined,'table-wrap');
  const tbl=mk('table');
  tbl.innerHTML='<thead><tr><th>Chỉ số kiểm chứng ('+total+' kỳ)</th><th>PILOT-02 (Bản gốc)</th><th>PILOT-03 (Nâng cấp V3)</th><th>Chênh lệch</th></tr></thead>';
  const tb=mk('tbody');
  const rowsData=[
   ['Tỷ lệ kỳ có vé trùng ≥2 số',pctFmt(v2.h2,v2.draws)+' ('+v2.h2+')',pctFmt(v3.h2,v3.draws)+' ('+v3.h2+')',delta(p2_v3,p2_v2,'%')],
   ['Tỷ lệ kỳ có vé trùng ≥3 số (Giải Ba+)',pctFmt(v2.h3,v2.draws)+' ('+v2.h3+')',pctFmt(v3.h3,v3.draws)+' ('+v3.h3+')',delta(p3_v3,p3_v2,'%')],
   ['Số kỳ có vé trùng ≥4 số',String(v2.h4),String(v3.h4),delta(v3.h4,v2.h4,' kỳ')],
   ['Tổng số vé trùng ≥3 số',String(v2.t3),String(v3.t3),delta(v3.t3,v2.t3,' vé')],
   ['Số trùng cao nhất TB / kỳ',avg2.toFixed(3),avg3.toFixed(3),delta(avg3,avg2,'')],
   ['Bộ ba độc lập TB / 400',(v2.triples/v2.draws).toFixed(1)+'/400',(v3.triples/v3.draws).toFixed(1)+'/400',delta(v3.triples/v3.draws,v2.triples/v2.draws,'')],
   ['Độ phủ dải số TB / '+n,(v2.nums/v2.draws).toFixed(1)+'/'+n,(v3.nums/v3.draws).toFixed(1)+'/'+n,delta(v3.nums/v3.draws,v2.nums/v2.draws,'')]
  ];
  rowsData.forEach(r=>{
   const tr=mk('tr');
   r.forEach((val,i)=>{
    const td=mk('td',val);
    if(i===3&&val.startsWith('+')&&val!=='+0'&&val!=='+0%'&&val!=='+0 kỳ'&&val!=='+0 vé')td.className='v3-delta-pos';
    tr.append(td);
   });
   tb.append(tr);
  });
  tbl.append(tb);tblWrap.append(tbl);out.append(tblWrap);
 }
 setTimeout(step,10);
}

/* 5. Offline Analytics Hub */
function renderAnalytics(){
 const host=$('v3-heatmap');if(!host)return;
 const data=active.data[state.analyticsGame];
 const a=VLTv3.analyze(state.analyticsGame,data,state.analyticsWindow);
 document.querySelectorAll('[data-an-game]').forEach(b=>b.classList.toggle('active',b.dataset.anGame===state.analyticsGame));
 document.querySelectorAll('[data-an-win]').forEach(b=>b.classList.toggle('active',Number(b.dataset.anWin)===state.analyticsWindow));
 document.querySelectorAll('[data-an-metric]').forEach(b=>b.classList.toggle('active',b.dataset.anMetric===state.heatmapMetric));

 const info=$('v3-an-summary');
 if(info)info.textContent=names[a.game]+' · Đang phân tích '+a.windowDraws+'/'+a.totalDraws+' kỳ gần nhất (đến #'+a.latest.id+' · '+a.latest.date+') · Tổng 6 số TB: '+a.avgSum;

 // Heatmap
 host.replaceChildren();
 const vals=a.numbers.map(x=>state.heatmapMetric==='freq'?x.freq:state.heatmapMetric==='gap'?x.gap:x.score);
 const minV=Math.min(...vals),maxV=Math.max(...vals),span=maxV-minV||1;
 a.numbers.forEach(item=>{
  const v=state.heatmapMetric==='freq'?item.freq:state.heatmapMetric==='gap'?item.gap:item.score;
  const ratio=(v-minV)/span;
  const cell=mk('button',undefined,'hm-cell'+(state.selectedNum===item.num?' selected':''));
  cell.type='button';
  const tier=ratio>=0.8?4:ratio>=0.6?3:ratio>=0.35?2:ratio>=0.15?1:0;
  cell.dataset.tier=String(tier);
  cell.append(mk('strong',pad(item.num)),mk('small',state.heatmapMetric==='freq'?item.freq+'l':state.heatmapMetric==='gap'?item.gap+'k':item.score+'đ'));
  cell.onclick=()=>{state.selectedNum=item.num;renderAnalytics();};
  host.append(cell);
 });

 // Number Inspector
 const insp=$('v3-num-inspector');
 if(insp){
  const chosen=a.numbers.find(x=>x.num===state.selectedNum)||a.topEnsemble[0];
  state.selectedNum=chosen.num;
  insp.replaceChildren();
  const left=mk('div',undefined,'insp-main');
  left.append(mk('span',pad(chosen.num),'ball insp-ball'));
  const desc=mk('div');
  desc.append(mk('strong','Số '+pad(chosen.num)+' · Điểm Ensemble V3: '+chosen.score+'/100'));
  desc.append(mk('p','Đã về '+chosen.freq+' lần (trong '+a.windowDraws+' kỳ) · Tổng '+chosen.totalFreq+' lần · Gan hiện tại: '+chosen.gap+' kỳ (TB '+chosen.avgGap+', max '+chosen.maxGap+').','sub'));
  const comp=mk('p','Hay đi cùng: '+chosen.companions.map(c=>pad(c.num)+' ('+c.count+' lần)').join(' · '),'sub');
  desc.append(comp);
  left.append(desc);
  const addBtn=mk('button','+ Đưa vào Dò vé','secondary');addBtn.type='button';
  addBtn.onclick=()=>{addToChecker(a.game,chosen.num);};
  insp.append(left,addBtn);
 }

 // Hot / Cold / Pairs / Distributions
 renderMiniBars('v3-hot-list',a.hot.map(x=>({label:pad(x.num),val:x.freq,text:x.freq+' lần',max:a.hot[0].freq})),'hot');
 renderMiniBars('v3-cold-list',a.cold.map(x=>({label:pad(x.num),val:x.gap,text:x.gap+' kỳ (TB '+x.avgGap+')',max:a.cold[0].gap||1})),'cold');
 renderMiniBars('v3-pair-list',a.topPairs.map(p=>({label:pad(p.a)+'-'+pad(p.b),val:p.count,text:p.count+' lần',max:a.topPairs[0].count||1})),'pair');

 const distHost=$('v3-dist-bars');
 if(distHost){
  distHost.replaceChildren();
  const maxSum=Math.max(...a.sumBuckets,1);
  a.sumBuckets.forEach((cnt,i)=>{
   const row=mk('div',undefined,'bar-row');
   const pct=Math.round(100*cnt/a.windowDraws);
   row.append(mk('span',a.sumLabels[i],'bar-lbl'));
   const track=mk('div',undefined,'bar-track');
   const fill=mk('div',undefined,'bar-fill dist');fill.style.width=Math.round(100*cnt/maxSum)+'%';
   track.append(fill);
   row.append(track,mk('span',pct+'%','bar-val'));
   distHost.append(row);
  });
 }
}

function renderMiniBars(id,items,cls){
 const host=$(id);if(!host)return;
 host.replaceChildren();
 items.forEach(it=>{
  const row=mk('div',undefined,'bar-row');
  row.append(mk('span',it.label,'bar-lbl mono'));
  const track=mk('div',undefined,'bar-track');
  const fill=mk('div',undefined,'bar-fill '+cls);
  fill.style.width=Math.max(8,Math.round(100*it.val/Math.max(1,it.max)))+'%';
  track.append(fill);
  row.append(track,mk('span',it.text,'bar-val'));
  host.append(row);
 });
}

function inspectNumberInAnalytics(game,num){
 state.analyticsGame=game;state.selectedNum=num;
 renderAnalytics();
 const p=$('analytics-panel');if(p)p.scrollIntoView({behavior:'smooth',block:'start'});
}

/* 6. Personal Ticket Checker */
function addToChecker(game,num){
 if(state.checkerGame!==game){state.checkerGame=game;state.checkerSelected=[];}
 if(!state.checkerSelected.includes(num)){
  if(state.checkerSelected.length>=6)state.checkerSelected.shift();
  state.checkerSelected.push(num);
  state.checkerSelected.sort((a,b)=>a-b);
 }
 renderChecker();
 showToast('Đã thêm số '+pad(num)+' vào bộ dò vé ('+state.checkerSelected.length+'/6)');
 const p=$('checker-panel');if(p)p.scrollIntoView({behavior:'smooth',block:'start'});
}

function renderChecker(){
 const padHost=$('v3-checker-pad');if(!padHost)return;
 const n=state.checkerGame==='mega'?45:55;
 document.querySelectorAll('[data-chk-game]').forEach(b=>b.classList.toggle('active',b.dataset.chkGame===state.checkerGame));
 state.checkerSelected=state.checkerSelected.filter(x=>x>=1&&x<=n).sort((a,b)=>a-b);

 padHost.replaceChildren();
 for(let i=1;i<=n;i++){
  const b=mk('button',pad(i),'pad-ball'+(state.checkerSelected.includes(i)?' active':''));
  b.type='button';
  b.onclick=()=>{
   const ix=state.checkerSelected.indexOf(i);
   if(ix>=0)state.checkerSelected.splice(ix,1);
   else if(state.checkerSelected.length<6)state.checkerSelected.push(i);
   else{showToast('Đã chọn đủ 6 số. Bấm vào số đang chọn để bỏ bớt.');return;}
   state.checkerSelected.sort((a,b)=>a-b);
   renderChecker();
  };
  padHost.append(b);
 }

 const picked=$('v3-checker-picked');picked.replaceChildren();
 for(let i=0;i<6;i++){
  const num=state.checkerSelected[i];
  picked.append(mk('span',num?pad(num):'??','ball'+(num?' picked':' empty')));
 }

 const out=$('v3-checker-result');out.replaceChildren();
 if(state.checkerSelected.length<6){
  out.append(mk('p','Chọn thêm '+(6-state.checkerSelected.length)+' số để tự động dò kỳ mới nhất & quét toàn bộ '+active.data[state.checkerGame].length+' kỳ lịch sử.','sub'));
  return;
 }

 const chk=VLTv3.checkTicket(state.checkerGame,state.checkerSelected,active.data[state.checkerGame]);
 const st=chk.stats;
 const q=mk('div',undefined,'v3-kpi-strip');
 [
  ['Kỳ mới nhất #'+chk.latest.id,chk.latest.matches+'/6 số'+(chk.latest.prize?' · '+chk.latest.prize:'')+(chk.latest.bonus_match?' (+ĐB)':''),chk.latest.date],
  ['Điểm cấu trúc V3',chk.score+'/100 · '+(st.valid?'Đạt chuẩn':'Ngoài dải chuẩn'),'Tổng '+st.sum+' · C/L '+st.evens+'/'+st.odds+' · AC '+st.ac],
  ['Lịch sử '+chk.history.scanned+' kỳ','3 số: '+chk.history.counts.m3+' · 4 số: '+chk.history.counts.m4,'5 số: '+chk.history.counts.m5+' · 6 số: '+chk.history.counts.m6]
 ].forEach(([l,v,s])=>{const c=mk('div',undefined,'v3-kpi');c.append(mk('small',l),mk('b',v),mk('span',s,'v3-kpi-sub'));q.append(c);});
 out.append(q);

 if(chk.history.bestHits.length){
  const tw=mk('div',undefined,'table-wrap');
  const tbl=mk('table');
  tbl.innerHTML='<thead><tr><th>Kỳ từng trùng</th><th>Ngày quay</th><th>Kết quả kỳ đó</th><th>Trùng</th></tr></thead>';
  const tb=mk('tbody');
  chk.history.bestHits.slice(0,8).forEach(h=>{
   const tr=mk('tr');
   [ '#'+h.id, h.date, h.result.slice(0,6).map(pad).join(' – ')+(chk.game==='power'?' + ['+pad(h.result[6])+']':''), h.matches+'/6'+(h.prize?' ('+h.prize+')':'') ].forEach(v=>tr.append(mk('td',v)));
   tb.append(tr);
  });
  tbl.append(tb);tw.append(tbl);out.append(tw);
 }
}

function bindEvents(){
 document.querySelectorAll('[data-v3-game]').forEach(b=>b.addEventListener('click',()=>runV3(b.dataset.v3Game,state.mode,true)));
 document.querySelectorAll('[data-v3-mode]').forEach(b=>b.addEventListener('click',()=>runV3(state.game,b.dataset.v3Mode,true)));
 document.querySelectorAll('[data-v3-filter]').forEach(b=>b.addEventListener('click',()=>{state.methodFilter=b.dataset.v3Filter;syncV3Controls();renderV3Tickets(false);}));
 const runBtn=$('v3-run-btn');if(runBtn)runBtn.addEventListener('click',()=>runV3(undefined,undefined,true));
 const seedInput=$('v3-seed');if(seedInput)seedInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runV3(undefined,undefined,true);}});
 const rndSeed=$('v3-seed-random');if(rndSeed)rndSeed.addEventListener('click',()=>{const s=10000+Math.floor(Math.random()*89999);$('v3-seed').value=String(s);runV3(undefined,undefined,true);});
 const cpAll=$('v3-copy-all');if(cpAll)cpAll.addEventListener('click',()=>exportV3('copy'));
 const dlCsv=$('v3-dl-csv');if(dlCsv)dlCsv.addEventListener('click',()=>exportV3('csv'));
 const dlJson=$('v3-dl-json');if(dlJson)dlJson.addEventListener('click',()=>exportV3('json'));
 const btBtn=$('v3-bt-run');if(btBtn)btBtn.addEventListener('click',runLiveBacktest);

 ['mega','power'].forEach(g=>{
  const cardBtn=$(g+'-run-v3');
  if(cardBtn)cardBtn.addEventListener('click',()=>{
   runV3(g,'next',true);
   const st=$('v3-studio');if(st)st.scrollIntoView({behavior:'smooth',block:'start'});
  });
 });

 document.querySelectorAll('[data-an-game]').forEach(b=>b.addEventListener('click',()=>{state.analyticsGame=b.dataset.anGame;state.selectedNum=null;renderAnalytics();}));
 document.querySelectorAll('[data-an-win]').forEach(b=>b.addEventListener('click',()=>{state.analyticsWindow=Number(b.dataset.anWin);renderAnalytics();}));
 document.querySelectorAll('[data-an-metric]').forEach(b=>b.addEventListener('click',()=>{state.heatmapMetric=b.dataset.anMetric;renderAnalytics();}));

 document.querySelectorAll('[data-chk-game]').forEach(b=>b.addEventListener('click',()=>{state.checkerGame=b.dataset.chkGame;state.checkerSelected=[];renderChecker();}));
 const chkClear=$('v3-chk-clear');if(chkClear)chkClear.addEventListener('click',()=>{state.checkerSelected=[];renderChecker();});
 const chkRand=$('v3-chk-rand');if(chkRand)chkRand.addEventListener('click',()=>{
  const n=state.checkerGame==='mega'?45:55;const s=new Set();
  while(s.size<6)s.add(1+Math.floor(Math.random()*n));
  state.checkerSelected=Array.from(s).sort((a,b)=>a-b);renderChecker();
 });
 const chkFromV3=$('v3-chk-v3');if(chkFromV3)chkFromV3.addEventListener('click',()=>{
  const res=VLTv3.predict(state.checkerGame,active.data[state.checkerGame],{mode:'next',seed:state.seed});
  state.checkerSelected=res.tickets[0].numbers.slice();renderChecker();
  showToast('Đã điền bộ số #01 từ PILOT-03!');
 });
}

function refresh(){
 renderAnalytics();
 renderChecker();
 if(state.lastV3)runV3(state.game,state.mode);
}

function init(){
 initTheme();
 bindEvents();
 tickCountdown();
 setInterval(tickCountdown,1000);
 renderAnalytics();
 renderChecker();
 runV3('mega','next');
}

window.VLTv3UI={runV3,refresh,copyText,showToast};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();
})();
