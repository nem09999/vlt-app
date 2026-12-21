'use strict';
const fs=require('fs');
const path=require('path');

const root=path.resolve(__dirname,'..');
const docsDir=path.join(root,'docs');
const indexPath=path.join(docsDir,'index.html');
const orig=fs.readFileSync(indexPath,'utf8');

// Extract immutable assets & legacy inline scripts from the original docs/index.html
const logos=Array.from(orig.matchAll(/<img class="logo" src="(data:image\/png;base64,[^"]+)"/g),m=>m[1]);
if(logos.length!==2)throw Error('Expected 2 base64 logos in docs/index.html, found '+logos.length);

const embeddedData=orig.match(/<script id="embedded-data" type="application\/json">([\s\S]*?)<\/script>/);
if(!embeddedData)throw Error('Missing #embedded-data');

const jackpotData=orig.match(/<script type="application\/json" id="jackpot-data">([\s\S]*?)<\/script>/);
if(!jackpotData)throw Error('Missing #jackpot-data');

let secondaryJackpotJson='{}';
try{
 const st=JSON.parse(fs.readFileSync(path.join(docsDir,'source-status.json'),'utf8'));
 if(st.jackpots_cross_checked)secondaryJackpotJson=JSON.stringify(st.jackpots_cross_checked);
}catch{}

const phoneDetails=orig.match(/<details class="panel" id="phone-check"[\s\S]*?<\/details>/);
if(!phoneDetails)throw Error('Missing #phone-check details');

const allScripts=Array.from(orig.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
// Locate legacy scripts by signature so re-running build-index.cjs is 100% idempotent
const findScript=(needle,label)=>{
 const hit=allScripts.find(s=>s.includes(needle));
 if(!hit)throw Error('Missing script: '+label);
 return hit;
};
const refreshJs=findScript('getElementById("refresh-page")','refresh');
const coreUiJs=findScript("const BUNDLE=JSON.parse(document.getElementById('embedded-data')",'core-ui');
const phoneJs=findScript("getElementById('phone-check-'+id)",'phone-check');

const selectionJs=fs.readFileSync(path.join(root,'lib/selection.cjs'),'utf8');
const dataJs=fs.readFileSync(path.join(root,'lib/data.cjs'),'utf8');
const onlineJs=fs.readFileSync(path.join(root,'scripts/online-ui.js'),'utf8');
const prospectiveJs=fs.readFileSync(path.join(root,'scripts/prospective-ui.js'),'utf8');
const jackpotJs=fs.readFileSync(path.join(root,'scripts/jackpot-ui.js'),'utf8');
const engineV3Js=fs.readFileSync(path.join(root,'lib/engine-v3.cjs'),'utf8');
const v3UiJs=fs.readFileSync(path.join(root,'scripts/v3-ui.js'),'utf8');

const css=`
:root{
  --bg:#f1f4f8;--surface:#ffffff;--surface-2:#f5f8fc;--border:#dfe5ee;--text:#17283e;--muted:#52647a;
  --hero-bg:linear-gradient(135deg,#0f233b 0%,#163254 55%,#1b406c 100%);
  --pill-bg:#e5edf7;--pill-text:#173556;--accent-blue:#163f68;--accent-blue-hover:#1f5285;
  --notice-bg:#fff7e7;--notice-border:#c49130;--notice-text:#4a3306;
  --ball-bg:radial-gradient(circle at 33% 20%,#fff 10%,#eff2fa 45%,#c6cede 86%);--ball-border:#b7c2d8;--ball-text:#111d3c;
  --shadow:0 6px 24px #1d355412;
  font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:var(--text);background:var(--bg);font-synthesis:none;
}
[data-theme="dark"]{
  --bg:#0b1220;--surface:#131e31;--surface-2:#1a2840;--border:#263754;--text:#e6eef8;--muted:#9eb2c9;
  --hero-bg:linear-gradient(135deg,#08111f 0%,#102542 55%,#16355c 100%);
  --pill-bg:#1e314f;--pill-text:#cbe0fa;--accent-blue:#2a6bb5;--accent-blue-hover:#377fd1;
  --notice-bg:#2a2212;--notice-border:#d49b35;--notice-text:#f6dfa9;
  --ball-bg:radial-gradient(circle at 33% 20%,#ffffff 8%,#d8e3f2 45%,#9db0cc 88%);--ball-border:#7d93b5;--ball-text:#0f1b30;
  --shadow:0 8px 28px #0000004d;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--text);transition:background .2s,color .2s}
button,input,select{font:inherit}
button,.file-button{cursor:pointer;min-height:44px;border:0;border-radius:10px;padding:10px 15px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;transition:transform .12s,filter .15s,background .15s}
button:active,.file-button:active{transform:translateY(1px)}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid #3b82f6;outline-offset:2px}
button:disabled{cursor:not-allowed;opacity:.6}
.shell{max-width:1160px;margin:auto;padding:22px 20px 64px}
.top{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
.brand{font-weight:900;letter-spacing:.04em;font-size:18px;display:flex;align-items:center;gap:8px}
.brand span{color:#cf2229}
[data-theme="dark"] .brand span{color:#ff5a60}
.top-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;border-radius:30px;padding:6px 12px;background:var(--pill-bg);color:var(--pill-text);font-size:12px;font-weight:750}
.pill.v3-badge{background:linear-gradient(135deg,#0f766e,#0d9488);color:#fff}

.hero{background:var(--hero-bg);color:#fff;border-radius:22px;margin:16px 0;padding:26px 30px;display:flex;gap:24px;justify-content:space-between;align-items:stretch;box-shadow:0 12px 30px #0d1d342b}
.hero-left{flex:1;min-width:0}
.hero h1{font-size:clamp(24px,4.2vw,38px);letter-spacing:-.02em;margin:8px 0 10px;line-height:1.18}
.hero p{color:#d4e2f3;max-width:650px;line-height:1.6;margin:0;font-size:14px}
.eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#93c5fd;font-weight:750}
.v3-countdown{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.cd-item{background:#ffffff14;border:1px solid #ffffff26;border-radius:12px;padding:8px 13px;font-size:12px;backdrop-filter:blur(6px)}
.cd-item span{display:block;color:#bfd8f5;font-size:11px}
.cd-item b{display:block;color:#fff;font-size:14px;font-variant-numeric:tabular-nums;margin-top:2px}
.stamp{min-width:190px;padding:14px 18px;border-left:1px solid #ffffff2b;font-size:13px;line-height:1.65;display:flex;flex-direction:column;justify-content:center}
.stamp b{font-size:17px;color:#fff}
.stamp span{color:#a9c7e8;font-size:12px}

.nav-sticky{position:sticky;top:8px;z-index:20;background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(10px);border:1px solid var(--border);border-radius:14px;padding:8px 10px;margin:14px 0 18px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;box-shadow:var(--shadow)}
.nav-sticky .file-button,.nav-sticky button{min-height:38px;padding:7px 12px;font-size:13px;margin:0;border-radius:9px;background:var(--surface-2);color:var(--text);border:1px solid var(--border)}
.nav-sticky .file-button:hover,.nav-sticky button:hover{background:var(--pill-bg);color:var(--pill-text)}
.nav-sticky .nav-cta{background:linear-gradient(135deg,#0f766e,#0d9488);color:#fff;border-color:transparent}
.nav-sticky .nav-cta:hover{filter:brightness(1.08);color:#fff}

.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:12px}
.game{
  --accent:#ae0824;--light:#ffdbe6;--line:#efbecd;--tint:#fff1f6;--dark:#790516;--shine:#e82448;
  --header:radial-gradient(ellipse at 12% 46%,#fff7f6 3%,#ff9ca0 21%,transparent 45%),linear-gradient(155deg,#f85469 4%,#b51331 54%,#810718 100%);
  display:flex;flex-direction:column;min-width:0;border:1px solid var(--border);border-radius:22px;overflow:hidden;
  background:var(--surface);box-shadow:0 11px 27px #29376c1f;
}
.game.power{
  --accent:#9c3703;--light:#ffebc5;--line:#efd29a;--tint:#fff8ea;--dark:#653500;--shine:#b16a08;
  --header:radial-gradient(ellipse at 12% 46%,#fff9cf 3%,#ffc768 23%,transparent 48%),linear-gradient(152deg,#ffbd53,#985407 57%,#754000);
}
[data-theme="dark"] .game{--tint:#251520;--line:#5b2435;--light:#491829;--accent:#ff6b81}
[data-theme="dark"] .game.power{--tint:#271e12;--line:#5c421e;--light:#4b3312;--accent:#fbbf24}
.game-top{position:relative;isolation:isolate;overflow:hidden;min-height:110px;display:flex;align-items:center;gap:14px;padding:10px 18px;background:var(--header);color:#fff;border-bottom:1px solid #ffffff30}
.game-top::before{content:"";position:absolute;z-index:-1;pointer-events:none;width:110%;height:75%;right:-25%;bottom:-59%;transform:rotate(-15deg);border-radius:50%;border-top:2px solid #fff9;background:#fff2}
.game .logo{width:clamp(74px,10vw,118px);height:86px;object-fit:contain;background:transparent;mix-blend-mode:multiply}
.game-heading{border-left:1px solid #fff9;padding-left:14px}
.game h2{font-size:clamp(20px,2.8vw,30px);line-height:1.1;margin:0 0 6px}
.game .game-subtitle{display:inline-block;margin:0;padding:3px 10px;border-radius:20px;background:#ffffffdd;color:#17283e;font-size:12px;font-weight:700}
.header-ball{margin-left:auto;flex:0 0 auto;display:grid;place-items:center;width:clamp(46px,5.5vw,66px);aspect-ratio:1;border-radius:50%;border:1px solid #fff9;color:#fff;font-size:clamp(15px,2vw,23px);font-style:italic;font-weight:850;text-shadow:0 1px 3px #0009;background:radial-gradient(circle at 32% 15%,#fffb 0%,var(--shine) 39%,var(--dark) 75%);box-shadow:inset 0 1px 5px #fff9,0 0 14px #fff6,0 7px 12px #3600004d}
.game-body{flex:1;display:flex;flex-direction:column;padding:16px 18px 20px}
.game .meta{display:grid;grid-template-columns:1.35fr 1fr auto;gap:10px;align-items:center;color:var(--muted);font-size:13px;line-height:1.5}
.game .meta>div+div{border-left:1px solid var(--border);padding-left:10px}
.game .meta b{color:var(--accent);display:block;font-size:16px}
.game .schedule strong{display:block;color:var(--text)}
.game .cutoff{padding-top:9px;margin:9px 0 0;border-top:1px solid var(--border);font-size:13px;color:var(--muted)}
.jackpot{flex:1;display:flex;flex-direction:column;margin:10px 0 14px;padding-top:6px}
.jackpot h3{font-size:clamp(15px,1.8vw,19px);margin:4px 0}
.jackpot h3::before,.jp-award>strong::before{content:"◆";color:var(--accent);margin-right:7px}
.jp-cross-card{border:1px solid var(--line);border-radius:16px;padding:13px 14px;background:var(--tint);margin-bottom:10px}
.jp-cross-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.jp-cross-head h3{margin:0;font-size:15px}
.jp-badge{font-size:12px;font-weight:800;padding:3px 9px;border-radius:20px;background:var(--surface);border:1px solid var(--line);color:var(--accent)}
.jp-cross-balls,.jp-balls{display:flex;align-items:center;gap:clamp(4px,.7vw,8px);margin:11px 0;flex-wrap:nowrap}
.cross-ball,.jp-balls .ball{flex:0 0 auto;width:clamp(28px,3.8vw,44px);height:auto;aspect-ratio:1;display:grid;place-items:center;border-radius:50%;border:1px solid var(--ball-border);color:var(--ball-text);font-weight:800;font-size:clamp(13px,1.7vw,18px);background:var(--ball-bg);box-shadow:inset 0 1px 3px #fff,0 4px 6px #27345330}
.cross-ball.special,.jp-balls .jp-special{color:#fff;border-color:#b16605;background:radial-gradient(circle at 29% 18%,#fff0ad,#b36c09 43%,#673501 90%);box-shadow:inset 0 1px 3px #fff9,0 4px 6px #7a450745}
.jp-plus{padding:0 1px;font-weight:800;color:var(--muted)}
.jp-cross-awards{display:grid;gap:8px;margin-top:6px}
.jp-cross-award{margin:0!important;background:var(--surface)!important}
.jp-verify-callout{margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--notice-bg);border:1px solid color-mix(in srgb,var(--notice-border) 55%,transparent);color:var(--notice-text);font-size:12.5px;line-height:1.55}
.jp-verify-callout p{margin:0 0 8px}
.jp-verify-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.jp-verify-btn{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:5px 12px;border-radius:9px;background:var(--accent);color:#fff!important;font-size:12.5px;font-weight:750;text-decoration:none}
.jp-verify-btn:hover{filter:brightness(1.1)}
.jp-verify-sec{min-height:34px;padding:5px 11px;border-radius:9px;background:var(--surface);border:1px solid var(--border);color:var(--text);font-size:12px;font-weight:700}
.jp-verify-sec:hover{background:var(--pill-bg)}
.jp-cross-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px;font-size:11.5px;color:var(--muted)}
.jp-cross-links{display:flex;gap:10px;font-weight:700}
.jp-draw{margin:4px 0;font-weight:750;font-size:14px}
.jp-source{font-size:12px;color:var(--muted);margin:3px 0}
.jackpot .jp-warning{margin:6px 0 8px;padding:7px 10px;border-radius:10px;background:var(--notice-bg);color:var(--notice-text);font-size:12.5px}
.jp-award{margin:0 0 9px;padding:10px 13px;border:1px solid var(--line);border-radius:14px;background:var(--tint)}
.jp-award>strong{display:block;color:var(--accent);font-size:17px}
.jp-metrics{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:10px;margin:5px 0}
.jp-metrics p{margin:0;font-size:13px}
.jp-metrics p+p{border-left:1px solid var(--line);padding-left:10px}
.jp-metrics b{display:block;color:var(--accent);font-size:clamp(15px,1.9vw,22px);line-height:1.2}
.jp-metrics .jp-amount,.jp-amount{font-variant-numeric:tabular-nums;color:var(--accent)}
.jp-award small{display:block;border-top:1px solid var(--line);padding-top:5px;color:var(--muted);font-size:11.5px}
.jackpot>a{align-self:flex-start;margin-top:auto;padding-top:6px;font-weight:750;font-size:13px}
.card-actions{display:grid;gap:8px;margin-top:auto}
.btn-v3-card{width:100%;min-height:48px;border-radius:13px;color:#fff;font-size:15.5px;background:linear-gradient(135deg,#0f766e,#0d9488);box-shadow:0 5px 14px #0f766e38}
.btn-v3-card:hover{filter:brightness(1.08)}
.game .game-body button.legacy-btn,.game.power .game-body button.legacy-btn{
  width:100%;margin-top:0;min-height:44px;border:1px solid var(--line);border-radius:12px;
  background:var(--surface-2);color:var(--text);font-size:14px;box-shadow:none;text-shadow:none;
}
.game .game-body button.legacy-btn:hover{background:var(--pill-bg)}

.panel{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:22px 24px;margin:18px 0;box-shadow:var(--shadow);scroll-margin-top:76px}
.panel h2{font-size:21px;margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.panel h3{font-size:16px;margin:12px 0 8px}
.sub{color:var(--muted);line-height:1.6;font-size:13.5px;margin:4px 0 10px}
.notice{border-left:4px solid var(--notice-border);background:var(--notice-bg);color:var(--notice-text);padding:12px 15px;border-radius:0 10px 10px 0;line-height:1.6;font-size:13.5px;margin:14px 0}
.secondary,.file-button{background:var(--surface-2);color:var(--text);border:1px solid var(--border);margin:4px 6px 0 0}
.secondary:hover,.file-button:hover{background:var(--pill-bg)}
.primary{background:var(--accent-blue);color:#fff;margin:4px 6px 0 0}
.primary:hover{background:var(--accent-blue-hover)}
.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
.status{min-height:24px;line-height:1.55;font-size:13.5px;color:#0f766e;font-weight:600;margin:8px 0}
[data-theme="dark"] .status{color:#2dd4bf}
.results-title{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}

/* V3 Studio, Analytics, Checker */
.v3-controls{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0}
.seg{display:inline-flex;background:var(--surface-2);border:1px solid var(--border);border-radius:11px;padding:3px;gap:3px;flex-wrap:wrap}
.seg button{min-height:36px;padding:6px 12px;border-radius:8px;background:transparent;color:var(--muted);font-size:13px;margin:0}
.seg button.active{background:var(--accent-blue);color:#fff}
.v3-seed-wrap{display:inline-flex;align-items:center;gap:6px;background:var(--surface-2);border:1px solid var(--border);border-radius:11px;padding:4px 10px;font-size:13px}
.v3-seed-wrap input{width:86px;border:0;background:transparent;color:var(--text);font-weight:750;text-align:center}
.v3-select{min-height:38px;padding:6px 10px;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);font-size:13px;font-weight:650}
.v3-kpi-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin:14px 0}
.v3-kpi{background:var(--surface-2);border:1px solid var(--border);border-radius:13px;padding:12px 14px}
.v3-kpi small{display:block;font-size:11.5px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.v3-kpi b{display:block;font-size:18px;color:var(--text);margin:4px 0 2px;font-variant-numeric:tabular-nums}
.v3-kpi-sub{display:block;font-size:11.5px;color:var(--muted)}
.v3-replay-banner{display:none;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border-radius:13px;background:var(--surface-2);border:1px solid #0d948866;margin:12px 0}
.v3-top-nums{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0 14px}
.v3-num-chip{min-height:36px;padding:4px 10px 4px 5px;border-radius:24px;background:var(--surface-2);border:1px solid var(--border);color:var(--text);font-size:12px}
.v3-num-chip:hover{border-color:#0d9488}
.chip-ball{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--accent-blue);color:#fff;font-weight:800;font-size:12px}
.v3-tickets-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
.v3-ticket{background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:9px;min-width:0}
.v3-ticket.win{border-color:#0d9488;box-shadow:0 0 0 2px #0d948830}
.v3-ticket-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.v3-ticket-right{display:flex;align-items:center;gap:6px}
.v3-method-tag{font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:20px;background:var(--pill-bg);color:var(--pill-text)}
.v3-method-tag.m-ensemble{background:#0f766e22;color:#0f766e}
.v3-method-tag.m-wheel{background:#7c3aed22;color:#6d28d9}
.v3-method-tag.m-cycle{background:#d9770622;color:#b45309}
.v3-method-tag.m-coverage{background:#2563eb22;color:#1d4ed8}
[data-theme="dark"] .v3-method-tag.m-ensemble{color:#5eead4}
[data-theme="dark"] .v3-method-tag.m-wheel{color:#c4b5fd}
[data-theme="dark"] .v3-method-tag.m-cycle{color:#fcd34d}
[data-theme="dark"] .v3-method-tag.m-coverage{color:#93c5fd}
.v3-score-badge,.v3-match-badge{font-size:11.5px;font-weight:800;padding:3px 8px;border-radius:16px;background:var(--surface);border:1px solid var(--border);color:var(--muted)}
.v3-match-badge.hot{background:#0d9488;color:#fff;border-color:transparent}
.v3-mini-btn{min-height:30px;padding:3px 8px;border-radius:8px;background:var(--surface);border:1px solid var(--border);color:var(--text);font-size:13px}
.v3-ticket-meta{font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums}

.balls{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.ball{width:34px;height:34px;display:grid;place-items:center;border:1px solid var(--ball-border);border-radius:50%;background:var(--ball-bg);color:var(--ball-text);font-weight:800;font-size:13.5px;box-shadow:inset 0 1px 2px #fff,0 2px 4px #1d355422}
.ball.hit{background:radial-gradient(circle at 30% 20%,#6ee7b7,#059669 55%,#065f46);color:#fff;border-color:#047857;box-shadow:0 0 10px #10b98166}
.ball.hit-bonus{background:radial-gradient(circle at 30% 20%,#fef08a,#d97706 55%,#92400e);color:#fff;border-color:#b45309}
.ball.picked{background:linear-gradient(135deg,#1d4ed8,#1e40af);color:#fff;border-color:#1e3a8a}
.ball.empty{background:transparent;border:1.5px dashed var(--border);color:var(--muted);box-shadow:none}

.v3-subcard{background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:15px 16px;margin:14px 0}
.v3-progress{display:none;height:10px;border-radius:99px;background:var(--border);overflow:hidden;margin:10px 0}
.v3-progress-fill{height:100%;width:0%;background:linear-gradient(90deg,#0f766e,#2563eb);transition:width .15s}
.v3-delta-pos{color:#059669;font-weight:800}
[data-theme="dark"] .v3-delta-pos{color:#34d399}

/* Heatmap & Analytics */
.hm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:6px;margin:12px 0}
.hm-cell{min-height:48px;padding:5px 2px;border-radius:10px;border:1px solid var(--border);flex-direction:column;gap:1px;color:var(--text)}
.hm-cell strong{font-size:14px;line-height:1.1}
.hm-cell small{font-size:10.5px;opacity:.85;font-weight:650}
.hm-cell[data-tier="0"]{background:var(--surface-2)}
.hm-cell[data-tier="1"]{background:#dbeafe;color:#1e3a8a}
.hm-cell[data-tier="2"]{background:#99f6e4;color:#115e59}
.hm-cell[data-tier="3"]{background:#fde68a;color:#78350f}
.hm-cell[data-tier="4"]{background:#fca5a5;color:#7f1d1d}
[data-theme="dark"] .hm-cell[data-tier="1"]{background:#1e3a5f;color:#bfdbfe}
[data-theme="dark"] .hm-cell[data-tier="2"]{background:#134e4a;color:#99f6e4}
[data-theme="dark"] .hm-cell[data-tier="3"]{background:#713f12;color:#fef08a}
[data-theme="dark"] .hm-cell[data-tier="4"]{background:#7f1d1d;color:#fecaca}
.hm-cell.selected{outline:3px solid #0d9488;transform:scale(1.04)}
.insp-card{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:13px 15px;border-radius:13px;background:var(--surface-2);border:1px solid var(--border);margin:12px 0}
.insp-main{display:flex;align-items:center;gap:14px;flex:1;min-width:220px}
.insp-ball{width:46px;height:46px;font-size:18px;flex:0 0 auto}
.an-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:12px}
.an-box{background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:14px 15px;min-width:0}
.an-box h3{margin:0 0 10px;font-size:15px}
.bar-row{display:grid;grid-template-columns:64px 1fr auto;gap:8px;align-items:center;margin:6px 0;font-size:12.5px}
.bar-lbl{font-weight:750;color:var(--text)}
.bar-track{height:10px;border-radius:99px;background:var(--border);overflow:hidden}
.bar-fill{height:100%;border-radius:99px}
.bar-fill.hot{background:linear-gradient(90deg,#f97316,#dc2626)}
.bar-fill.cold{background:linear-gradient(90deg,#38bdf8,#2563eb)}
.bar-fill.pair{background:linear-gradient(90deg,#8b5cf6,#ec4899)}
.bar-fill.dist{background:linear-gradient(90deg,#0d9488,#2563eb)}
.bar-val{color:var(--muted);font-variant-numeric:tabular-nums;font-size:12px}

/* Ticket Checker */
.pad-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(42px,1fr));gap:6px;margin:12px 0}
.pad-ball{min-height:40px;padding:0;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);color:var(--text);font-size:13.5px;font-weight:750}
.pad-ball.active{background:linear-gradient(135deg,#0f766e,#0d9488);color:#fff;border-color:transparent}

.ticket-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}
.ticket{padding:11px 0;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ticket small{color:var(--muted);font-size:12px;min-width:84px;font-weight:650}
.table-wrap{overflow-x:auto;margin-top:8px}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{padding:9px 11px;border-bottom:1px solid var(--border);text-align:left;white-space:nowrap}
th{background:var(--surface-2);font-weight:750}
details{margin-top:12px}
summary{cursor:pointer;font-weight:750;font-size:14px;padding:4px 0}
a{color:#2563eb}
[data-theme="dark"] a{color:#60a5fa}
footer{font-size:12px;line-height:1.7;color:var(--muted);margin-top:22px}
#pending,#result-panel,#empty-update{display:none}
.history-entry{padding:10px 0;border-bottom:1px solid var(--border);font-size:13.5px}
input[type=file]{max-width:100%;padding:9px;border:1px dashed var(--border);border-radius:9px;background:var(--surface-2);color:var(--text)}
#import-game{font:inherit;padding:9px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text)}
.mono{font-family:ui-monospace,monospace}
.v3-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.v3-toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(20px);background:#0f172a;color:#fff;padding:10px 18px;border-radius:99px;font-size:13px;font-weight:700;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:99;box-shadow:0 8px 24px #0004;max-width:92vw;text-align:center}
.v3-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
@keyframes v3Flash{0%{box-shadow:0 0 0 3px #0d948899;border-radius:12px}100%{box-shadow:0 0 0 0 transparent;border-radius:12px}}
.v3-flash{animation:v3Flash .7s ease-out}

@media(max-width:820px){
  .grid,.v3-tickets-grid,.an-grid,.ticket-list{grid-template-columns:minmax(0,1fr)}
  .hero{flex-direction:column;padding:22px 18px}
  .stamp{border-left:0;border-top:1px solid #ffffff2b;padding:12px 0 0;min-width:0;width:100%}
  .shell{padding:14px 12px 54px}
  .panel{padding:16px 14px}
  .game-top{min-height:92px;padding:8px 12px;gap:8px}
  .game .logo{width:76px;height:68px}
  .game-heading{padding-left:8px}
  .game-body{padding:14px 13px 16px}
  .game .meta{font-size:11.5px;gap:6px}
  .game .meta>div+div{padding-left:6px}
  .game .meta b{font-size:14.5px}
  .cross-ball,.jp-balls .ball{width:clamp(28px,8vw,40px);font-size:14.5px}
  .ball{width:30px;height:30px;font-size:12.5px}
  .hm-grid{grid-template-columns:repeat(5,minmax(0,1fr))}
  .pad-grid{grid-template-columns:repeat(5,minmax(0,1fr))}
}
@media(max-width:360px){
  .jp-metrics{grid-template-columns:1fr;gap:5px}
  .jp-metrics p+p{border-left:0;padding-left:0}
  .ball{width:27px;height:27px;font-size:12px}
  .nav-sticky .file-button,.nav-sticky button{font-size:12px;padding:6px 9px}
}
@media print{button,input,select,.actions,.nav-sticky,#pending{display:none!important}.hero{background:#fff;color:#111;border:1px solid #ccc}.hero p{color:#333}.shell{max-width:none}.panel,.game{break-inside:avoid}}
`;

const html=`<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self' https://raw.githubusercontent.com https://api.github.com; worker-src 'self'; base-uri 'none'; form-action 'none'">
<link rel="manifest" href="./manifest.webmanifest">
<meta name="theme-color" content="#142b46">
<title>VLT v3.0 • Mega &amp; Power — PILOT-03 Engine</title>
<style>${css}</style>
</head>
<body>
<main class="shell">
  <header class="top">
    <div class="brand"><span>VLT</span> / MEGA &amp; POWER</div>
    <div class="top-right">
      <span class="pill v3-badge">v3.0 · PILOT-03 ENGINE</span>
      <span class="pill">BẢN NGHIÊN CỨU CÁ NHÂN</span>
    </div>
  </header>

  <section class="hero">
    <div class="hero-left">
      <div class="eyebrow">PILOT-03 Ensemble &amp; Phủ Tổ Hợp · Offline-First · Xác minh SHA-256</div>
      <h1>VLT v3.0 — Mô Hình Dự Đoán &amp; Phân Tích Mega / Power</h1>
      <p>Nâng cấp toàn diện với động cơ <b>PILOT-03</b> (5 lớp tín hiệu thống kê + tối ưu phủ tổ hợp 400/400 bộ ba độc lập chống trùng lặp), kiểm chứng walk-forward trực tiếp trên ~800 kỳ thực tế, bản đồ nhiệt offline và công cụ dò vé thông minh.</p>
      <div id="v3-countdown" class="v3-countdown" aria-label="Đếm ngược kỳ quay"></div>
    </div>
    <div class="stamp">
      Dữ liệu cập nhật vào lúc:<br>
      <b id="asof"></b><br>
      <span id="data-trust"></span>
    </div>
  </section>

  <nav class="nav-sticky" aria-label="Truy cập nhanh">
    <a class="file-button nav-cta" href="#v3-studio">⚡ Dự đoán V3</a>
    <a class="file-button" href="#analytics-panel">📊 Thống kê 800 kỳ</a>
    <a class="file-button" href="#checker-panel">🎯 Dò vé</a>
    <a class="file-button" href="#prospective-panel">🔒 Bộ số khóa</a>
    <a class="file-button" href="#update-panel">🔄 Dữ liệu</a>
    <button type="button" class="file-button" id="refresh-page" aria-label="Làm mới trang VLT">↻ Làm mới</button>
    <button type="button" class="file-button" id="theme-toggle" aria-label="Đổi giao diện sáng tối">🌙 Tối</button>
  </nav>
  <script>${refreshJs}</script>

  <section class="grid" aria-label="Sản phẩm">
    <article class="game">
      <div class="game-top">
        <img class="logo" src="${logos[0]}" alt="Logo Mega 6/45">
        <div class="game-heading">
          <h2>Mega 6/45</h2>
          <p class="game-subtitle">Xổ số tự chọn Vietlott</p>
        </div>
        <span class="header-ball" aria-hidden="true">6⁄45</span>
      </div>
      <div class="game-body">
        <div class="meta">
          <div class="schedule"><strong>Thứ Tư · Sáu · Chủ nhật</strong>18:00 giờ Việt Nam</div>
          <div>Dữ liệu hiện có<b id="mega-count"></b></div>
          <div>Kỳ cuối dữ liệu<b id="mega-latest"></b></div>
        </div>
        <p class="cutoff" id="mega-cutoff"></p>
        <div id="mega-jackpot" class="jackpot" aria-live="polite"></div>
        <div class="card-actions">
          <button type="button" class="btn-v3-card" id="mega-run-v3">⚡ Tạo 20 bộ Mega V3 (PILOT-03)</button>
          <button type="button" class="legacy-btn" id="mega-run" onclick="runGame('mega')">Chạy thử PILOT-02 (Bản gốc lịch sử) →</button>
        </div>
      </div>
    </article>

    <article class="game power">
      <div class="game-top">
        <img class="logo" src="${logos[1]}" alt="Logo Power 6/55">
        <div class="game-heading">
          <h2>Power 6/55</h2>
          <p class="game-subtitle">Xổ số tự chọn Vietlott</p>
        </div>
        <span class="header-ball" aria-hidden="true">6⁄55</span>
      </div>
      <div class="game-body">
        <div class="meta">
          <div class="schedule"><strong>Thứ Ba · Năm · Bảy</strong>18:00 giờ Việt Nam</div>
          <div>Dữ liệu hiện có<b id="power-count"></b></div>
          <div>Kỳ cuối dữ liệu<b id="power-latest"></b></div>
        </div>
        <p class="cutoff" id="power-cutoff"></p>
        <div id="power-jackpot" class="jackpot" aria-live="polite"></div>
        <div class="card-actions">
          <button type="button" class="btn-v3-card" id="power-run-v3">⚡ Tạo 20 bộ Power V3 (PILOT-03)</button>
          <button type="button" class="legacy-btn" id="power-run" onclick="runGame('power')">Chạy thử PILOT-02 (Bản gốc lịch sử) →</button>
        </div>
      </div>
    </article>
  </section>

  <!-- NEW V3 PREDICTION STUDIO -->
  <section class="panel" id="v3-studio">
    <div class="results-title">
      <h2>⚡ Studio Dự Đoán V3 — PILOT-03 Ensemble &amp; Phủ Tổ Hợp</h2>
      <span class="pill v3-badge">400/400 BỘ BA ĐỘC LẬP</span>
    </div>
    <p class="sub">Kết hợp 5 lớp tín hiệu (EWMA 15/60/180 kỳ, tần suất, độ gan sống còn, chuyển tiếp Markov, tương hợp cặp) + bộ lọc cấu trúc thực tế (Tổng, Chẵn/Lẻ, Cao/Thấp, Vùng chục, AC ≥ 6) và <b>Bộ tối ưu phủ tổ hợp chống trùng lặp</b> giúp loại bỏ chồng lấn cặp/bộ ba giữa 20 vé — nâng tối đa xác suất tổ hợp có vé trúng ≥2 và ≥3 số trên mỗi kỳ quay.</p>

    <div class="v3-controls">
      <div class="seg" role="group" aria-label="Chọn sản phẩm V3">
        <button type="button" data-v3-game="mega" class="active">Mega 6/45</button>
        <button type="button" data-v3-game="power">Power 6/55</button>
      </div>
      <div class="seg" role="group" aria-label="Chọn chế độ V3">
        <button type="button" data-v3-mode="next" class="active">🔮 Kỳ sắp quay</button>
        <button type="button" data-v3-mode="replay">✅ Đối chiếu kỳ gần nhất</button>
      </div>
      <label class="v3-seed-wrap">Seed: <input id="v3-seed" type="number" min="1" max="4294967295" value="73100"></label>
      <button type="button" class="secondary" id="v3-seed-random" title="Đổi seed ngẫu nhiên">🎲 Đổi seed</button>
      <button type="button" class="primary" id="v3-run-btn">⚡ Chạy PILOT-03</button>
    </div>

    <p id="v3-status" class="status" role="status" aria-live="polite">Đang khởi tạo mô hình PILOT-03…</p>

    <div id="v3-output" style="display:none">
      <div id="v3-replay-banner" class="v3-replay-banner"></div>
      <div id="v3-kpis" class="v3-kpi-strip"></div>

      <div>
        <h3>Top 12 số điểm Ensemble V3 cao nhất <small class="sub">(bấm vào số để soi chi tiết)</small></h3>
        <div id="v3-top-nums" class="v3-top-nums"></div>
      </div>

      <div id="v3-tickets-anchor" class="v3-controls" style="justify-content:space-between;scroll-margin-top:80px">
        <div class="seg" role="group" aria-label="Lọc theo chiến lược">
          <button type="button" data-v3-filter="all" class="active">Tất cả (20)</button>
          <button type="button" data-v3-filter="ensemble">Ensemble (5)</button>
          <button type="button" data-v3-filter="wheel">Wheel Top (5)</button>
          <button type="button" data-v3-filter="cycle">Chu kỳ (5)</button>
          <button type="button" data-v3-filter="coverage">Phủ dải (5)</button>
        </div>
        <div class="actions" style="margin:0">
          <button type="button" class="secondary" id="v3-copy-all">📋 Copy 20 bộ</button>
          <button type="button" class="secondary" id="v3-dl-csv">⬇ CSV</button>
          <button type="button" class="secondary" id="v3-dl-json">⬇ JSON</button>
        </div>
      </div>

      <div id="v3-tickets" class="v3-tickets-grid"></div>
      <p id="v3-receipt-meta" class="sub mono"></p>
    </div>

    <div class="v3-subcard">
      <h3>📈 Kiểm chứng Walk-Forward trực tiếp: PILOT-03 (V3) vs PILOT-02 (Bản gốc)</h3>
      <p class="sub">Chạy lại từng kỳ lịch sử theo đúng trình tự thời gian (chỉ dùng dữ liệu trước mỗi kỳ, 0% rò rỉ tương lai) để so sánh công khai tỷ lệ kỳ có vé trúng ≥2 số, ≥3 số, ≥4 số và độ phủ tổ hợp giữa hai thuật toán.</p>
      <div class="v3-toolbar">
        <select id="v3-bt-game" class="v3-select" aria-label="Sản phẩm kiểm chứng">
          <option value="mega">Mega 6/45</option>
          <option value="power">Power 6/55</option>
        </select>
        <select id="v3-bt-window" class="v3-select" aria-label="Số kỳ kiểm chứng">
          <option value="50">50 kỳ gần nhất (~1 giây)</option>
          <option value="100" selected>100 kỳ gần nhất (~2 giây)</option>
          <option value="200">200 kỳ gần nhất (~4 giây)</option>
          <option value="all">Toàn bộ ~644 kỳ (~10 giây)</option>
        </select>
        <button type="button" class="primary" id="v3-bt-run">▶ Chạy kiểm chứng thực tế</button>
      </div>
      <div id="v3-bt-bar" class="v3-progress"><div id="v3-bt-fill" class="v3-progress-fill"></div></div>
      <p id="v3-bt-status" class="status" role="status"></p>
      <div id="v3-bt-out"></div>
    </div>

    <div class="notice"><strong>Minh bạch khoa học:</strong> Xổ số vật lý độc lập theo từng kỳ nên không thuật toán nào đảm bảo trúng độc đắc. Ưu thế thực chứng của <b>PILOT-03</b> đến từ <b>tối ưu phủ tổ hợp chống trùng lặp</b> (giảm trùng cặp/bộ ba giữa 20 vé về mức tối thiểu để tăng xác suất tổ hợp có ít nhất 1 vé trùng ≥2 hoặc ≥3 số) kết hợp phân tích đa tín hiệu thống kê và chuẩn hóa cấu trúc vé.</div>
  </section>

  <!-- LEGACY PILOT-02 RESULT PANEL (PRESERVED FOR FULL COMPATIBILITY) -->
  <p id="status" class="status" role="status" aria-live="polite">Sẵn sàng.</p>
  <section id="result-panel" class="panel">
    <div class="results-title">
      <h2 id="result-title"></h2>
      <span class="pill">PILOT-02 LỊCH SỬ · SEED 73100</span>
    </div>
    <p id="result-info" class="sub"></p>
    <div class="actions">
      <button class="secondary" onclick="exportRun('json')">Tải receipt JSON</button>
      <button class="secondary" onclick="exportRun('csv')">Tải bộ số CSV</button>
    </div>
    <div id="tickets" class="ticket-list"></div>
  </section>

  <!-- NEW OFFLINE ANALYTICS HUB -->
  <section class="panel" id="analytics-panel">
    <h2>📊 Trung Tâm Phân Tích Lịch Sử Offline</h2>
    <div class="v3-controls">
      <div class="seg" role="group" aria-label="Sản phẩm thống kê">
        <button type="button" data-an-game="mega" class="active">Mega 6/45</button>
        <button type="button" data-an-game="power">Power 6/55</button>
      </div>
      <div class="seg" role="group" aria-label="Cửa sổ thống kê">
        <button type="button" data-an-win="30">30 kỳ</button>
        <button type="button" data-an-win="100" class="active">100 kỳ</button>
        <button type="button" data-an-win="0">Toàn bộ</button>
      </div>
      <div class="seg" role="group" aria-label="Chỉ số bản đồ nhiệt">
        <button type="button" data-an-metric="score" class="active">Điểm V3</button>
        <button type="button" data-an-metric="freq">Tần suất</button>
        <button type="button" data-an-metric="gap">Độ gan</button>
      </div>
    </div>
    <p id="v3-an-summary" class="sub"></p>
    <div id="v3-heatmap" class="hm-grid" aria-label="Bản đồ nhiệt các số"></div>
    <div id="v3-num-inspector" class="insp-card"></div>
    <div class="an-grid">
      <div class="an-box"><h3>🔥 Top 8 số về nhiều nhất</h3><div id="v3-hot-list"></div></div>
      <div class="an-box"><h3>❄️ Top 8 số gan lâu nhất</h3><div id="v3-cold-list"></div></div>
      <div class="an-box"><h3>🔗 Top 8 cặp hay về cùng nhau</h3><div id="v3-pair-list"></div></div>
      <div class="an-box"><h3>📐 Phân bố tổng 6 số</h3><div id="v3-dist-bars"></div></div>
    </div>
  </section>

  <!-- NEW PERSONAL TICKET CHECKER -->
  <section class="panel" id="checker-panel">
    <h2>🎯 Công Cụ Dò Vé Cá Nhân &amp; Quét Lịch Sử</h2>
    <p class="sub">Chọn 6 số để tự động dò với kỳ gần nhất, chấm điểm cấu trúc theo chuẩn V3 và quét toàn bộ ~800 kỳ lịch sử xem bộ số đã từng trúng giải nào trước đây.</p>
    <div class="v3-controls">
      <div class="seg" role="group" aria-label="Sản phẩm dò vé">
        <button type="button" data-chk-game="mega" class="active">Mega 6/45</button>
        <button type="button" data-chk-game="power">Power 6/55</button>
      </div>
      <button type="button" class="secondary" id="v3-chk-v3">⚡ Lấy vé #01 từ V3</button>
      <button type="button" class="secondary" id="v3-chk-rand">🎲 Chọn ngẫu nhiên</button>
      <button type="button" class="secondary" id="v3-chk-clear">✕ Xóa chọn</button>
    </div>
    <div id="v3-checker-picked" class="balls" style="margin:10px 0"></div>
    <div id="v3-checker-pad" class="pad-grid" aria-label="Bàn phím chọn số"></div>
    <div id="v3-checker-result"></div>
  </section>

  <!-- UPGRADED PROSPECTIVE LOCKS -->
  <section class="panel" id="prospective-panel">
    <h2>🔒 Bộ số đã khóa theo kỳ trên GitHub</h2>
    <p class="sub">GitHub chỉ tạo bản khóa trước 17:45 giờ Việt Nam khi dữ liệu đủ điều kiện. Dùng quy tắc PILOT-01 với NumPy 2.3.5, seed 73100, kiểm tra SHA-256 và thời gian hoàn tất GitHub Actions. Nâng cấp v3.0: hiển thị bóng số, tô sáng số trúng thực tế và xem lại toàn bộ lịch sử các kỳ khóa.</p>
    <button class="primary" onclick="loadLocks()">Kiểm tra bộ số đã khóa</button>
    <p id="lock-status" class="status" role="status"></p>
    <div id="locked-records"></div>
  </section>

  <!-- DATA UPDATE PANEL -->
  <section class="panel" id="update-panel">
    <h2>🔄 Cập nhật &amp; quản lý dữ liệu</h2>
    <p class="sub">Dữ liệu nằm trong snapshot trên máy (offline hoàn toàn sau khi tải). Tự đồng bộ từ GitHub Actions sau giờ quay; lỗi nguồn không ghi đè bản tốt trước.</p>
    <button class="primary" onclick="syncOnline(true)">Cập nhật snapshot online</button>
    <p id="online-status" class="status" role="status">Đang kiểm tra snapshot…</p>
    <div class="notice">Tệp JSON/HTML anh tự nạp được kiểm tra cấu trúc và đối chiếu dữ liệu cũ; tệp nạp thủ công được gắn nhãn <strong>chưa xác minh độc lập</strong>.</div>
    <label for="data-file"><b>Nạp snapshot JSON hoặc trang kết quả HTML đã lưu</b></label>
    <p class="sub">Giới hạn 5 MiB. Lấy trang: <a href="https://vietlott.vn/vi/trung-thuong/ket-qua-trung-thuong/645" target="_blank" rel="noopener noreferrer">Mega chính thức</a> · <a href="https://vietlott.vn/vi/trung-thuong/ket-qua-trung-thuong/655" target="_blank" rel="noopener noreferrer">Power chính thức</a>.</p>
    <div class="v3-toolbar">
      <select id="import-game" aria-label="Sản phẩm của trang HTML"><option value="mega">Mega 6/45</option><option value="power">Power 6/55</option></select>
      <input id="data-file" type="file" accept=".json,.html,.htm,application/json,text/html" onchange="readImport(this)">
    </div>
    <div id="pending"><p id="pending-summary" class="sub"></p><button id="apply-import" class="primary" onclick="applyImport()">Áp dụng bản cập nhật</button><button class="secondary" onclick="cancelImport()">Hủy</button></div>
    <p id="import-status" class="status" role="status" aria-live="polite"></p>
    <div class="actions">
      <button class="secondary" onclick="exportSnapshot()">Tải snapshot đang dùng</button>
      <button class="secondary" onclick="exportHistory()">Sao lưu nhật ký</button>
      <button class="secondary" onclick="restoreBundled()">Dùng lại dữ liệu bản giao</button>
    </div>
  </section>

  <section class="panel">
    <h2>Đối soát ngày và mã kỳ</h2>
    <p id="coverage" class="sub"></p>
    <div class="table-wrap"><table><thead><tr><th>Sản phẩm</th><th>Trước cập nhật</th><th>Đã bổ sung</th><th>Hiện tại bản giao</th></tr></thead><tbody id="reconcile-summary"></tbody></table></div>
    <details><summary>Chi tiết các kỳ vừa bổ sung</summary><div class="table-wrap"><table><thead><tr><th>Sản phẩm</th><th>Mã kỳ</th><th>Ngày quay</th><th>Kết quả chính thức</th></tr></thead><tbody id="added-rows"></tbody></table></div></details>
    <details><summary>Những ngày lệch lịch định kỳ cần phân biệt</summary><p class="sub">Không tự tạo kết quả cho ngày chỉ xuất hiện trong lịch tuần. Bảng dưới đối chiếu các kỳ chính thức kề ngày đó.</p><div id="calendar-notes" class="sub"></div></details>
  </section>

  <section class="panel">
    <h2>Nhật ký trên thiết bị</h2>
    <p id="storage-status" class="sub"></p>
    <div id="history-list"></div>
  </section>

  <details class="panel">
    <summary>Nguồn và giới hạn của bản nghiên cứu</summary>
    <p class="sub">Logo do anh cung cấp. Đây là công cụ nghiên cứu cá nhân, không phải ứng dụng chính thức hay được Vietlott chứng nhận. PILOT-02 dùng xorshift32 (tương thích bản gốc); PILOT-03 bổ sung đa tín hiệu thống kê + tối ưu phủ tổ hợp chống trùng lặp. Bộ số khóa trên GitHub dùng NumPy 2.3.5 PILOT-01. Ứng dụng không mua vé và không cam kết trúng thưởng.</p>
    <p id="schedule-note" class="sub"></p>
    <button disabled id="official-run">Phát hành nghiệp vụ chính thức — không áp dụng</button>
    <p id="source-info" class="sub"></p>
  </details>

  <footer>Chỉ lưu trong trình duyệt khi được hỗ trợ. Anh nên tải snapshot và nhật ký định kỳ để sao lưu. VLT App v3.0 — PILOT-03 Engine.</footer>

  ${phoneDetails[0]}
</main>

<div id="v3-toast" class="v3-toast" role="status" aria-live="polite"></div>

<script id="embedded-data" type="application/json">${embeddedData[1]}</script>
<script>${selectionJs}</script>
<script>${dataJs}</script>
<script>${coreUiJs}</script>
<script>${onlineJs}</script>
<script>${prospectiveJs}</script>
<script type="application/json" id="jackpot-data">${jackpotData[1]}</script>
<script type="application/json" id="secondary-jackpot-data">${secondaryJackpotJson}</script>
<script>${jackpotJs}</script>
<script>${engineV3Js}</script>
<script>${v3UiJs}</script>
<script>${phoneJs}</script>
</body>
</html>
`;

fs.writeFileSync(indexPath,html,'utf8');
console.log('Built docs/index.html cleanly ('+Buffer.byteLength(html,'utf8')+' bytes)');
