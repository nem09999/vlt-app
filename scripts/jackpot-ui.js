/* v3.0.0-jackpot: active presentation adapter — shows latest cross-checked draw when Vietlott auto-fetch is blocked, with direct Vietlott verification links. */
(function(){'use strict';
 const KEY='vlt-jackpots-cache-v1',SEC_KEY='vlt-secondary-jackpots-v1',money=n=>Number.isSafeInteger(n)&&n>0?n.toLocaleString('vi-VN')+' ₫':'Chưa xác minh';
 let cache=null,secondary={},networkError=false;
 const officialUrl=g=>'https://vietlott.vn/vi/trung-thuong/ket-qua-trung-thuong/'+(g==='mega'?'645':'655');
 function validRecord(r,g){
  if(!r||r.game!==g||r.verification!=='OFFICIAL_HTTPS'||!VLTData.officialURL(r.source_url)||!/^\d{5}$/.test(r.id)||!VLTData.validDate(r.date)||!/^\d{4}-\d{2}-\d{2}T/.test(r.checked_at)||!Number.isFinite(Date.parse(r.checked_at))||Date.parse(r.checked_at)>Date.now()+300000||!/^[a-f0-9]{64}$/.test(r.source_sha256))return false;
  try{VLTData.row(g,r);const u=new URL(r.source_url);if(!['vietlott.vn','www.vietlott.vn'].includes(u.hostname)||u.pathname!=='/vi/trung-thuong/ket-qua-trung-thuong/'+(g==='mega'?'645':'655')||r.date>new Date(Date.parse(r.checked_at)+7*3600000).toISOString().slice(0,10))return false;}catch{return false;}
  return (g==='mega'?['Jackpot']:['Jackpot 1','Jackpot 2']).every(k=>{const a=r.awards?.[k];return a&&[a.winners,a.publishedAmount,a.totalAmount,a.perTicketAmount].every(n=>n===null||(Number.isSafeInteger(n)&&n>=0))&&['published_unspecified','total','per_ticket'].includes(a.valueBasis);});
 }
 function node(tag,value,cls){const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;}
 const sources=g=>({
  MINH_NGOC:'https://www.minhngoc.net.vn/ket-qua-xo-so/dien-toan-vietlott/'+(g==='mega'?'mega-6x45.html':'power-6x55.html'),
  DAI_PHAT:'https://xosodaiphat.com/'+(g==='mega'?'xs-mega-xo-so-mega-645.html':'xs-power-xo-so-power-655.html')
 });
 function jumpImportHtml(g){
  const sel=document.getElementById('import-game');if(sel)sel.value=g;
  const panel=document.getElementById('update-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'});
  if(window.VLTv3UI)window.VLTv3UI.showToast('Chọn tệp HTML đã lưu từ trang Vietlott '+(g==='mega'?'Mega 6/45':'Power 6/55')+' để nạp.');
 }
 function renderCrossCheckedPrimary(box,g,official,latest){
  const record=secondary[g],marker=(active.pending_official_records||[]).find(x=>x.game===g&&x.id===latest.id&&x.date===latest.date&&x.verification==='MINH_NGOC_DAI_PHAT_MATCH');
  const urls=sources(g),checks=record?.source_checks;
  let valid=false;
  try{VLTData.row(g,record);valid=record.game===g&&record.verification==='MINH_NGOC_DAI_PHAT_MATCH'&&Array.isArray(checks)&&checks.length===2&&Object.keys(urls).every(key=>checks.some(c=>c.provider===key&&c.url===urls[key]&&/^[a-f0-9]{64}$/.test(c.sha256)&&Number.isFinite(Date.parse(c.collected_at))&&Date.parse(c.collected_at)>=Date.parse(record.date+'T18:30:00+07:00')&&Date.parse(c.collected_at)<=Date.now()+300000));}catch{}
  const detail=valid&&((+record.id>+latest.id&&record.date>latest.date)||(record.id===latest.id&&record.date===latest.date&&record.result.join(',')===latest.result.join(',')))?record:null;
  const current=detail||((marker&&!(valid&&record.id===latest.id))?latest:null);
  if(!current||(official&&(+official.id>=+current.id||official.date>=current.date)))return false;

  const sub=node('section',undefined,'jp-cross-card');
  const head=node('div',undefined,'jp-cross-head');
  head.append(node('h3','Kết quả kỳ gần nhất · Khớp 2 nguồn'));
  head.append(node('span','#'+current.id+' · '+current.date,'jp-badge'));
  sub.append(head);

  const balls=node('div',undefined,'balls jp-balls jp-cross-balls');
  current.result.slice(0,6).forEach(n=>balls.append(node('span',String(n).padStart(2,'0'),'ball cross-ball')));
  if(g==='power'){
   balls.append(node('span','+','jp-plus'));
   const extra=node('span',String(current.result[6]).padStart(2,'0'),'ball cross-ball jp-special special');
   extra.setAttribute('aria-label','Số đặc biệt '+current.result[6]);
   balls.append(extra);
  }
  sub.append(balls);

  const awardsWrap=node('div',undefined,'jp-cross-awards');
  for(const name of g==='mega'?['Jackpot']:['Jackpot 1','Jackpot 2']){
   const a=detail?.awards?.[name];
   const card=node('div',undefined,'jp-award jp-cross-award');
   card.append(node('strong',name));
   const metrics=node('div',undefined,'jp-metrics');
   if(a&&Number.isSafeInteger(a.winners)&&a.winners>=0&&Number.isSafeInteger(a.publishedAmount)&&a.publishedAmount>0){
    const w=node('p',a.winners===0?'Không có vé trúng · 0':'Có trúng · '+a.winners+' bộ số/vé trúng');
    const wb=node('b',String(a.winners));wb.setAttribute('aria-hidden','true');w.append(wb);
    const p=node('p','Giá trị công bố: ');p.append(node('b',money(a.publishedAmount),'jp-amount'));
    metrics.append(w,p);
   }else{
    metrics.append(node('p','Số bộ số/vé trúng: Chưa đối chiếu đủ'),node('p','Giá trị công bố: Chưa xác minh'));
   }
   card.append(metrics);
   awardsWrap.append(card);
  }
  sub.append(awardsWrap);

  const verifyBox=node('div',undefined,'jp-verify-callout');
  const errCode=cache?.errors?.[g];
  const noteText=node('p',
   'Nguồn tự động từ Vietlott hiện tạm không truy cập được'+(errCode?' ('+errCode+')':'')+
   '. Đang hiển thị kỳ mới nhất đã đối chiếu khớp 2 nguồn Minh Ngọc + Đại Phát — anh cần đối chứng lại trực tiếp tại trang Vietlott.'
  );
  verifyBox.append(noteText);
  const act=node('div',undefined,'jp-verify-actions');
  const vLink=node('a','🔗 Đối chứng tại Vietlott ↗','jp-verify-btn');
  vLink.href=official?.source_url||officialUrl(g);vLink.target='_blank';vLink.rel='noopener noreferrer';
  const impBtn=node('button','📥 Nạp HTML Vietlott','jp-verify-sec');
  impBtn.type='button';impBtn.onclick=()=>jumpImportHtml(g);
  act.append(vLink,impBtn);
  verifyBox.append(act);
  sub.append(verifyBox);

  const foot=node('div',undefined,'jp-cross-foot');
  const checkedStr=checks?.[0]?.collected_at?new Date(checks[0].collected_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false}):'';
  foot.append(node('span',(checkedStr?'Kiểm tra 2 nguồn: '+checkedStr:'Đối chiếu Minh Ngọc + Đại Phát')+(official?' · Vietlott tự động gần nhất: #'+official.id+' ('+official.date+')':''),'jp-cross-note'));
  const links=node('span',undefined,'jp-cross-links');
  for(const [label,link] of [['Minh Ngọc ↗',urls.MINH_NGOC],['Đại Phát ↗',urls.DAI_PHAT]]){
   const a=node('a',label);a.href=link;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  foot.append(links);
  sub.append(foot);

  box.append(sub);
  return true;
 }
 function render(){for(const g of ['mega','power']){
  const box=document.getElementById(g+'-jackpot');if(!box)continue;box.replaceChildren();
  const candidate=cache?.games?.[g],official=validRecord(candidate,g)?candidate:null,latest=active.data[g].at(-1),r=official;
  if(renderCrossCheckedPrimary(box,g,official,latest))continue;

  box.append(node('h3','Kỳ gần nhất VLT lấy được từ Vietlott'));
  const newer=official&&(+latest.id>+r.id||latest.date>r.date),aged=official&&Date.now()-Date.parse(r.checked_at)>36*3600000;
  if(official){
   box.append(node('p','#'+r.id+' · '+r.date,'jp-draw'));
   const balls=node('div',undefined,'balls jp-balls');r.result.slice(0,6).forEach(n=>balls.append(node('span',String(n).padStart(2,'0'),'ball')));
   if(g==='power'){balls.append(node('span','+','jp-plus'));const extra=node('span',String(r.result[6]).padStart(2,'0'),'ball jp-special');extra.setAttribute('aria-label','Số đặc biệt '+r.result[6]);balls.append(extra);}box.append(balls);
  }
  if(official)box.append(node('p','VLT đọc nguồn Vietlott lần cuối: '+new Date(r.checked_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),'jp-source'));
  if(!official)box.append(node('p','Jackpot chưa xác minh: chờ kết quả chính thức từ Vietlott.','jp-warning'));
  else if(newer)box.append(node('p','Bản Vietlott của ngày xổ '+r.date+' · VLT chưa đối chiếu được kỳ mới hơn.','jp-warning'));
  else if(!navigator.onLine||networkError||aged||cache.errors?.[g])box.append(node('p','Bản lưu theo ngày nguồn '+r.date+' · chưa xác nhận có phải kỳ mới nhất hiện tại.','jp-warning'));
  else box.append(node('p','Đã đọc nguồn Vietlott · kiểm tra '+new Date(r.checked_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),'jp-source'));
  for(const name of g==='mega'?['Jackpot']:['Jackpot 1','Jackpot 2']){
   const a=official?.awards?.[name],section=node('div',undefined,'jp-award');section.append(node('strong',name));
   const count=a?.winners;
   const metrics=node('div',undefined,'jp-metrics');
   const winners=node('p',count===0?'Không có bộ số/vé trúng · 0':Number.isSafeInteger(count)?'Có trúng · '+count+' bộ số/vé trúng':'Số bộ số/vé trúng: Chưa xác minh');
   if(Number.isSafeInteger(count)){
    const countDisplay=node('b',String(count));
    countDisplay.setAttribute('aria-hidden','true');
    winners.append(countDisplay);
   }
   metrics.append(winners);
   const published=node('p','Giá trị nguồn công bố: ');
   published.append(node('b',money(a?.publishedAmount),'jp-amount'));
   metrics.append(published);
   section.append(metrics);
   if(a?.totalAmount!=null)section.append(node('p','Tổng quỹ Jackpot: '+money(a.totalAmount)));
   if(a?.perTicketAmount!=null)section.append(node('p','Giá trị mỗi bộ số/vé: '+money(a.perTicketAmount)));
   if(a&&a.totalAmount==null&&a.perTicketAmount==null)section.append(node('small','Nguồn chưa phân định tổng quỹ/giá trị mỗi vé; không tự chia thưởng.'));
   box.append(section);
  }
  const a=node('a','Nguồn Vietlott ↗');a.href=official?.source_url||officialUrl(g);a.target='_blank';a.rel='noopener noreferrer';box.append(a);
  box.append(node('small','Số lượng theo nguồn công bố, không suy thành số người.','jp-source'));
 }}
 function accept(v){
  if(v?.schema!=='vlt-jackpots-v1'||!v.games||typeof v.games!=='object'||Array.isArray(v.games))throw Error('Sai gói Jackpot');
  for(const g of Object.keys(v.games)){
   const r=v.games[g],old=cache?.games?.[g];
   if(!['mega','power'].includes(g)||!validRecord(r,g))throw Error('Sai dữ liệu Jackpot');
   if(old&&(+r.id<+old.id||r.date<old.date))throw Error('Nguồn cũ hơn bản tốt hiện có');
   if(old&&r.id===old.id&&(r.date!==old.date||JSON.stringify(r.result)!==JSON.stringify(old.result)||JSON.stringify(r.awards)!==JSON.stringify(old.awards)))throw Error('Nguồn xung đột; giữ bản tốt');
  }
  cache={...v,games:{...cache?.games,...v.games}};
 }
 function mergeSecondary(incoming){
  if(!incoming||typeof incoming!=='object')return;
  for(const g of ['mega','power']){
   const r=incoming[g],old=secondary[g];
   if(!r||r.game!==g||r.verification!=='MINH_NGOC_DAI_PHAT_MATCH')continue;
   if(old&&(+r.id<+old.id||r.date<old.date))continue;
   secondary[g]=r;
  }
 }
 try{const seed=document.getElementById('jackpot-data');if(seed)accept(JSON.parse(seed.textContent));}catch{}
 try{const secSeed=document.getElementById('secondary-jackpot-data');if(secSeed)mergeSecondary(JSON.parse(secSeed.textContent));}catch{}
 try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v)accept(v);}catch{}
 try{const sv=JSON.parse(localStorage.getItem(SEC_KEY)||'null');if(sv)mergeSecondary(sv);}catch{}
 render();
 const prior=updateCards;updateCards=function(){prior();render();if(window.VLTv3UI)window.VLTv3UI.refresh();};
 async function sync(){try{const res=await fetch(RAW+'source-status.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('HTTP');const text=await res.text();if(text.length>512000)throw Error('Too large');const state=JSON.parse(text);if(state.jackpots_cross_checked){mergeSecondary(state.jackpots_cross_checked);try{localStorage.setItem(SEC_KEY,JSON.stringify(secondary));}catch{}}if(!state.jackpots?.games)throw Error('Chưa có dữ liệu Jackpot Vietlott');accept(state.jackpots);networkError=false;try{localStorage.setItem(KEY,JSON.stringify(cache));}catch{}}catch{networkError=true;}render();}
 const baseSync=syncOnline;syncOnline=async function(...args){await baseSync(...args);await sync();};
 window.addEventListener('offline',render);window.addEventListener('online',sync);sync();
 window.VLTJackpot={validRecord,render,accept,money};
})();
