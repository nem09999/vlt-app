'use strict';
const tidy=s=>s.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ').trim();
const numeric=(raw, currency=false)=>{
 const s=tidy(raw).replace(currency?/\s*(?:đ|₫|đồng|VND)$/i:/(?!)/,'').trim();
 if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:,\d{3})+)$/.test(s))return null;
 const n=Number(s.replace(/[.,]/g,''));return Number.isSafeInteger(n)?n:null;
};
const names=game=>game==='mega'?['Jackpot']:['Jackpot 1','Jackpot 2'];
function extract(html,game,provider,draw){
 const [y,m,d]=draw.date.split('-'),sep=provider==='MINH_NGOC'?'/':'-',date=d+sep+m+sep+y;
 // These headings attach the table to the actual result, not the next estimated jackpot.
 const anchor=provider==='MINH_NGOC'
  ?new RegExp('Kỳ vé:\\s*<span[^>]*>#'+draw.id+'</span>\\s*\\|\\s*Ng(?:&agrave;|à)y quay thưởng\\s*'+date,'giu')
  :new RegExp('Kỳ\\s+0*'+Number(draw.id)+':[^<]{0,90},\\s*'+date,'giu');
 const hits=[...html.matchAll(anchor)];
 if(hits.length!==1)return {};
 const tail=html.slice(hits[0].index+hits[0][0].length,hits[0].index+22000);
 const headingEnd=tail.search(/Kỳ\s+(?:vé:|\d{1,5}:)/i);
 const section=headingEnd<0?tail:tail.slice(0,headingEnd);
 const table=section.match(/<thead\b[^>]*>([\s\S]{0,2500}?)(?:<\/thead>)?\s*<tbody\b[^>]*>([\s\S]{0,14000}?)<\/table>/i);
 if(!table||!(/Số\s+lượng\s+giải/i.test(tidy(table[1]))&&/Gi(?:á|&aacute;)\s+trị\s+giải/i.test(tidy(table[1]))))return {};
 const awards={};
 for(const name of names(game)){
  const found=[...table[2].matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|$)/gi)].map(m=>[...m[1].matchAll(/<td\b[^>]*>([\s\S]*?)(?=<td\b|<\/td>|<\/tr>|<\/tbody>|$)/gi)].map(x=>x[1])).filter(c=>c.length===4&&tidy(c[0]).toLowerCase()===name.toLowerCase());
  if(found.length!==1)continue;
  const winners=numeric(found[0][2]),publishedAmount=numeric(found[0][3],true);
  if(winners!==null&&publishedAmount!==null&&publishedAmount>0)awards[name]={winners,publishedAmount};
 }
 return awards;
}
function agree(game,left={},right={}){
 const out={};for(const name of names(game)){const a=left[name],b=right[name];if(a&&b&&Number.isSafeInteger(a.winners)&&a.winners>=0&&Number.isSafeInteger(a.publishedAmount)&&a.publishedAmount>0&&a.winners===b.winners&&a.publishedAmount===b.publishedAmount)out[name]=a;}
 return out;
}
module.exports={extract,agree};
