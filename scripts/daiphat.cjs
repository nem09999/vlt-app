'use strict';
const P=require('../lib/secondary-prizes.cjs'),D=require('../lib/data.cjs'),crypto=require('node:crypto');
const URLS={mega:'https://xosodaiphat.com/xs-mega-xo-so-mega-645.html',power:'https://xosodaiphat.com/xs-power-xo-so-power-655.html'};
const ident={mega:['645',/Mega\s*6\/45/i],power:['655',/Power\s*6\/55/i]};
function parse(html,game){
 const spec=ident[game],h=html.match(/<h1\b[^>]*>([^<]+)<\/h1>/i)?.[1]||'';
 if(!spec||!spec[1].test(h))throw Error('Đại Phát: sai trang sản phẩm');
 const detail=game==='mega'?'mega-detail':'power-detail';
 const rx=new RegExp('<p\\s+class=(?:"para text-black-bold"|\'para text-black-bold\')>\\s*Kỳ\\s+(\\d{1,5}):[^<]{0,90},\\s*(\\d{2})-(\\d{2})-(\\d{4})\\s*(?:<\\/p>\\s*)?<div\\s+class=(?:"'+detail+'"|\''+detail+'\'|'+detail+')>\\s*<ul>([\\s\\S]{0,400}?)<\\/ul>','giu');
 const rows=new Map();
 for(const m of html.matchAll(rx)){
  const list=m[5],slots=[...list.matchAll(/<li\s*>\s*(\d{2})\s*(?:<\/li>)?\s*/gi)],count=game==='mega'?6:7;
  if(slots.length!==count||list.replace(/<li\s*>\s*\d{2}\s*(?:<\/li>)?\s*/gi,'').trim())continue;
  const nums=slots.map(x=>+x[1]),ordered=nums.slice(0,6).sort((a,b)=>a-b).concat(nums.slice(6));
  const r=D.row(game,{id:m[1].padStart(5,'0'),date:m[4]+'-'+m[3]+'-'+m[2],result:ordered});
  if(rows.has(r.id)&&JSON.stringify(rows.get(r.id))!==JSON.stringify(r))throw Error('Đại Phát: kết quả trùng mã nhưng khác dữ liệu');
  rows.set(r.id,r);
 }
 if(!rows.size)throw Error('Đại Phát: không đọc được kỳ hoàn tất');
 return [...rows.values()];
}
async function collect(request=fetch){
 const out=await Promise.allSettled(Object.entries(URLS).map(async ([game,url])=>{
  const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Đại Phát HTTP '+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());if(bytes.length>3*1024*1024)throw Error('Đại Phát: phản hồi quá lớn');
  const html=bytes.toString('utf8'),rows=parse(html,game),awards=Object.fromEntries(rows.map(r=>[r.id,P.extract(html,game,'DAI_PHAT',r)]));
  return [game,rows,{provider:'DAI_PHAT',url,method:'GET',collected_at:new Date().toISOString(),sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length},awards];
 }));
 return Object.fromEntries(out.filter(x=>x.status==='fulfilled').map(x=>[x.value[0],{rows:x.value[1],evidence:x.value[2],awards:x.value[3]}]));
}
module.exports={parse,collect,URLS};
