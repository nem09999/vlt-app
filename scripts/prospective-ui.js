const LOCK_API='https://api.github.com/repos/nem09999/vlt-app/actions/runs/';
let viewedLocks={},lockIndexCache=null,lockEvalCache=[];
function renderLockSummary(host,records){
 if(!records.length)return;
 const wrap=document.createElement('section');wrap.className='v3-subcard';
 const h=document.createElement('h3');h.textContent='Tổng kết đánh giá các kỳ đã khóa ('+records.length+' kỳ có kết quả)';wrap.append(h);
 const byMethod={random:{t:0,m:0,h2:0,h3:0},balanced:{t:0,m:0,h2:0,h3:0},frequency:{t:0,m:0,h2:0,h3:0},decay:{t:0,m:0,h2:0,h3:0}};
 let drawsHit3=0,maxAll=0;
 for(const r of records){
  let dm=0;
  for(const tk of r.tickets||[]){
   const b=byMethod[tk.method];
   if(b){b.t++;b.m+=tk.matches;if(tk.matches>=2)b.h2++;if(tk.matches>=3)b.h3++;}
   if(tk.matches>dm)dm=tk.matches;
  }
  if(dm>=3)drawsHit3++;
  if(dm>maxAll)maxAll=dm;
 }
 const kpi=document.createElement('div');kpi.className='v3-kpi-strip';
 [
  ['Kỳ đã đối chiếu',String(records.length)],
  ['Kỳ có vé ≥3 số',drawsHit3+'/'+records.length+' ('+Math.round(100*drawsHit3/records.length)+'%)'],
  ['Trùng cao nhất',maxAll+'/6 số'],
  ['Tổng số vé khóa',String(records.length*20)]
 ].forEach(([l,v])=>{const c=document.createElement('div');c.className='v3-kpi';const a=document.createElement('small');a.textContent=l;const b=document.createElement('b');b.textContent=v;c.append(a,b);kpi.append(c);});
 wrap.append(kpi);
 const tw=document.createElement('div');tw.className='table-wrap';
 const tbl=document.createElement('table');
 tbl.innerHTML='<thead><tr><th>Phương pháp (PILOT-01)</th><th>Số vé</th><th>TB trùng/vé</th><th>Vé ≥2 số</th><th>Vé ≥3 số</th></tr></thead>';
 const tb=document.createElement('tbody');
 for(const [m,s] of Object.entries(byMethod)){
  const tr=document.createElement('tr');
  [m,String(s.t),(s.m/Math.max(1,s.t)).toFixed(2),String(s.h2),String(s.h3)].forEach(val=>{const c=document.createElement('td');c.textContent=val;tr.append(c);});
  tb.append(tr);
 }
 tbl.append(tb);tw.append(tbl);wrap.append(tw);
 host.append(wrap);
}
async function verifyAndRenderLock(entry,container,evalRecords){
 if(!/^(mega|power)-\d{5}\.json$/.test(entry.file)||entry.file!==entry.game+'-'+entry.target_id+'.json'||!/^[a-f0-9]{64}$/.test(entry.sha256))throw Error('Đường dẫn bản khóa không hợp lệ');
 const rr=await fetch(RAW+'locks/'+entry.file,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});if(!rr.ok)throw Error('Không đọc được bản khóa');const raw=await rr.text();if(raw.length>100000||await digest(raw)!==entry.sha256)throw Error('Mã kiểm tra bản khóa không khớp');
 const lock=JSON.parse(raw),n=entry.game==='mega'?45:55;
 if(lock.schema!=='vlt-prospective-lock-v1'||lock.mode!=='PROSPECTIVE_RESEARCH'||lock.game!==entry.game||lock.target.id!==entry.target_id||lock.target.date!==entry.target_date||lock.github_run_id!==entry.github_run_id||!Number.isSafeInteger(lock.github_run_id)||!VLTData.validDate(lock.target.date)||!Array.isArray(lock.tickets)||lock.tickets.length!==20||lock.tickets.some(t=>!Array.isArray(t.numbers)||t.numbers.length!==6||new Set(t.numbers).size!==6||t.numbers.some(x=>!Number.isInteger(x)||x<1||x>n)))throw Error('Nội dung khóa không hợp lệ');
 if(!Number.isSafeInteger(lock.github_run_attempt)||lock.github_run_attempt<1)throw Error('Thiếu lần chạy GitHub');const attemptAPI=LOCK_API+lock.github_run_id+'/attempts/'+lock.github_run_attempt;const ar=await fetch(attemptAPI,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});if(!ar.ok)throw Error('Chưa xác nhận được thời gian GitHub (HTTP '+ar.status+')');const run=await ar.json();
 const deadline=Date.parse(lock.target.date+'T17:45:00+07:00'),created=Date.parse(lock.created_at_runner),completed=Date.parse(run.updated_at),started=Date.parse(run.created_at);
 if(Date.parse(lock.target.lock_before)!==deadline||Date.parse(lock.target.draw_at)!==Date.parse(lock.target.date+'T18:00:00+07:00')||!VLTData.validDate(lock.training_cutoff)||lock.training_cutoff>=lock.target.date)throw Error('Hạn khóa hoặc ngày huấn luyện sai');
 if(![deadline,created,completed,started].every(Number.isFinite)||run.repository?.full_name!=='nem09999/vlt-app'||run.path!=='.github/workflows/lock-predictions.yml'||run.status!=='completed'||run.conclusion!=='success'||!(started<=created&&created<=completed&&completed<deadline))throw Error('Chưa có lượt GitHub thành công trước hạn khóa; không công nhận đã khóa');
 const jr=await fetch(attemptAPI+'/jobs',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});if(!jr.ok)throw Error('Chưa đọc được bằng chứng hash trong lượt GitHub');const jobs=await jr.json();
 const binding=(jobs.jobs||[]).find(j=>j.name?.startsWith('Lock SHA256 ')&&j.name.split(' ').includes(entry.sha256)&&j.status==='completed'&&j.conclusion==='success'&&Number.isFinite(Date.parse(j.completed_at))&&Date.parse(j.completed_at)<deadline);
 if(!binding)throw Error('Hash bộ số chưa được ràng buộc với lượt GitHub hoàn tất trước hạn');
 viewedLocks[entry.game]={lock,sha256:entry.sha256};
 const ev=evalRecords.find(r=>r.game===entry.game&&r.target_id===lock.target.id&&r.lock_sha256===entry.sha256);
 const actualMain=ev?new Set(ev.actual.result.slice(0,6)):null;
 const actualBonus=ev&&entry.game==='power'?ev.actual.result[6]:null;

 container.replaceChildren();
 const head=document.createElement('div');head.className='results-title';
 const title=document.createElement('h3');title.textContent=names[entry.game]+' · #'+lock.target.id+' · '+lock.target.date;
 const badge=document.createElement('span');badge.className='pill';badge.textContent='✓ Đã xác minh GitHub trước 17:45';
 head.append(title,badge);container.append(head);
 const note=document.createElement('p');note.className='sub';note.textContent='Lưu lúc '+new Date(completed).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' · Dữ liệu huấn luyện đến '+lock.training_cutoff+' · SHA-256: '+entry.sha256.slice(0,14)+'…';container.append(note);
 if(ev){
  const resBar=document.createElement('div');resBar.className='notice v3-lock-eval';
  const maxHit=Math.max(...ev.tickets.map(t=>t.matches));
  resBar.textContent='Kết quả thực tế #' + ev.target_id + ': ' + ev.actual.result.slice(0,6).map(x=>String(x).padStart(2,'0')).join(' – ') + (actualBonus!==null?' + ['+String(actualBonus).padStart(2,'0')+']':'') + ' · Trùng cao nhất: '+maxHit+'/6 · Nguồn: '+ev.source_verification;
  container.append(resBar);
 }
 const list=document.createElement('div');list.className='ticket-list';
 lock.tickets.forEach((t,idx)=>{
  const row=document.createElement('div');row.className='ticket';
  const matches=actualMain?t.numbers.filter(x=>actualMain.has(x)).length:null;
  const label=document.createElement('small');label.textContent='#'+(idx+1)+' '+t.method+(matches!==null?' · '+matches+'/6':'');
  const balls=document.createElement('div');balls.className='balls';
  for(const num of t.numbers){
   const b=document.createElement('span');
   const isHit=actualMain&&actualMain.has(num);
   const isBonus=actualBonus!==null&&num===actualBonus;
   b.className='ball'+(isHit?' hit':isBonus?' hit-bonus':'');
   b.textContent=String(num).padStart(2,'0');
   balls.append(b);
  }
  row.append(label,balls);list.append(row);
 });
 container.append(list);
 const act=document.createElement('div');act.className='actions';
 for(const [label,type]of [['Tải CSV','csv'],['Tải Receipt JSON','json']]){const b=document.createElement('button');b.className='secondary';b.textContent=label;b.onclick=()=>exportLocked(entry.game,type);act.append(b);}
 const copyBtn=document.createElement('button');copyBtn.className='secondary';copyBtn.textContent='📋 Copy 20 bộ';
 copyBtn.onclick=()=>{const txt=lock.tickets.map((t,i)=>(i+1)+'. ['+t.method+'] '+t.numbers.map(x=>String(x).padStart(2,'0')).join(' - ')).join('\n');if(window.VLTv3UI)window.VLTv3UI.copyText(txt,'Đã sao chép 20 bộ khóa '+names[entry.game]+' #'+lock.target.id);};
 act.append(copyBtn);
 const link=document.createElement('a');link.className='file-button';link.href='https://github.com/nem09999/vlt-app/actions/runs/'+lock.github_run_id;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Xem bằng chứng GitHub ↗';act.append(link);
 container.append(act);
}
async function loadLocks(){
 const host=el('locked-records');host.replaceChildren();viewedLocks={};text('lock-status','Đang kiểm tra bản khóa trên GitHub…');
 try{
  const [res,evalRes,manifest]=await Promise.all([
   fetch(RAW+'locks/index.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)}),
   fetch(RAW+'locks/evaluations.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)}).catch(()=>null),
   fetch(RAW+'latest.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).catch(()=>null)
  ]);
  if(!res.ok)throw Error('Chưa có bản khóa trên GitHub (HTTP '+res.status+')');const index=await res.json();
  if(index.schema!=='vlt-lock-index-v1'||!Array.isArray(index.records)||index.records.length>20000)throw Error('Danh mục khóa không hợp lệ');
  lockIndexCache=index.records;
  lockEvalCache=[];
  if(evalRes&&evalRes.ok){try{const ej=await evalRes.json();if(ej.schema==='vlt-lock-evaluations-v1')lockEvalCache=ej.records||[];}catch{}}
  const latest=['mega','power'].map(game=>{
   const local=active.data[game].at(-1);
   const date=manifest?.cutoffs?.[game];
   if(manifest?.schema==='vlt-manifest-v1'&&VLTData.validDate(date)&&date!==local.date)return {game,date};
   return {...local,game};
  });
  for(const draw of latest){
   if(index.records.some(r=>r.game===draw.game&&r.target_date===draw.date&&(!draw.id||r.target_id===draw.id)))continue;
   const notice=document.createElement('p');
   notice.className='notice';
   notice.textContent=names[draw.game]+(draw.id?' #'+draw.id:'')+' · '+draw.date+': danh mục GitHub chưa có bản khóa trước giờ quay. Mục dưới hiển thị bản khóa gần nhất có thể xác minh.';
   host.append(notice);
  }
  renderLockSummary(host,lockEvalCache);
  let verifiedCount=0;
  for(const game of ['mega','power']){
   const list=index.records.filter(r=>r.game===game).sort((a,b)=>b.target_date.localeCompare(a.target_date));
   if(!list.length)continue;
   const wrap=document.createElement('section');wrap.className='panel v3-lock-box';
   if(list.length>1){
    const bar=document.createElement('div');bar.className='v3-toolbar';
    const lbl=document.createElement('label');lbl.textContent='Chọn kỳ khóa '+names[game]+': ';lbl.htmlFor='lock-pick-'+game;
    const sel=document.createElement('select');sel.id='lock-pick-'+game;sel.className='v3-select';
    list.forEach((rec,i)=>{
     const ev=lockEvalCache.find(x=>x.game===game&&x.target_id===rec.target_id);
     const mx=ev?Math.max(...ev.tickets.map(t=>t.matches)):null;
     const opt=document.createElement('option');opt.value=String(i);
     opt.textContent='#'+rec.target_id+' · '+rec.target_date+(mx!==null?' (Max '+mx+'/6)':' (Chờ quay)');
     sel.append(opt);
    });
    const inner=document.createElement('div');
    sel.onchange=async()=>{
     inner.textContent='Đang xác minh bản khóa trên GitHub…';
     try{await verifyAndRenderLock(list[Number(sel.value)],inner,lockEvalCache);}catch(err){inner.textContent='Chưa xác minh được: '+err.message;}
    };
    bar.append(lbl,sel);wrap.append(bar,inner);host.append(wrap);
    await verifyAndRenderLock(list[0],inner,lockEvalCache);
   }else{
    const inner=document.createElement('div');wrap.append(inner);host.append(wrap);
    await verifyAndRenderLock(list[0],inner,lockEvalCache);
   }
   verifiedCount++;
  }
  text('lock-status',verifiedCount?'Các bản dưới đây được kiểm tra hash và lượt GitHub hoàn tất trước hạn 17:45 giờ Việt Nam. Không tạo lại bộ số khi bấm xem.':'Chưa có bản khóa hợp lệ.');
 }catch(e){text('lock-status','Chưa xác nhận bản khóa: '+e.message+'. Bản chạy thử lịch sử và mô hình V3 offline vẫn dùng được bình thường.');}
}
function exportLocked(game,type){const item=viewedLocks[game];if(!item)return;const r=item.lock;if(type==='json')blobDownload(JSON.stringify({lock:r,sha256:item.sha256,hash_scope:'canonical JSON bytes in GitHub record'},null,2),'VLT_KHOA_'+game+'_'+r.target.id+'.json','application/json');else blobDownload('\uFEFF'+['mode,game,target_id,target_date,method,n1,n2,n3,n4,n5,n6,seed',...r.tickets.map(t=>[r.mode,game,r.target.id,r.target.date,t.method,...t.numbers,r.seed].join(','))].join('\r\n'),'VLT_KHOA_'+game+'_'+r.target.id+'.csv','text/csv;charset=utf-8');}
loadLocks();
