(()=>{
const T0=Date.now(),G=()=>window.GW,C=()=>G().C,$=s=>document.querySelector(s),esc=s=>G().esc(s),BL=L.brief,O=L.opts;
const STEPS=BL.steps;
const LANGS="Arabic,English,French,Spanish,German,Italian,Portuguese,Russian,Turkish,Chinese (Simplified),Chinese (Traditional),Japanese,Korean,Hindi,Urdu,Bengali,Persian,Hebrew,Dutch,Swedish,Norwegian,Danish,Finnish,Polish,Czech,Slovak,Hungarian,Romanian,Bulgarian,Greek,Ukrainian,Serbian,Croatian,Slovenian,Lithuanian,Latvian,Estonian,Indonesian,Malay,Thai,Vietnamese,Filipino,Swahili,Amharic,Hausa,Yoruba,Zulu,Afrikaans,Tamil,Telugu,Marathi,Gujarati,Punjabi,Nepali,Sinhala,Kurdish,Pashto,Azerbaijani,Kazakh,Uzbek,Armenian,Georgian,Catalan,Icelandic,Irish,Albanian,Macedonian,Maltese".split(',');
const B=()=>G().B,ico=(n,w)=>G().ico(n,w);
const BF=BL.files,CF=()=>window.CulmeraFiles;
let FILES={logo:null,imgs:[]},FMSG='',FSEQ=0,FUP=false,acct=null,sent=null,STEP=1,OPEN={},banner=!!(()=>{try{const b=B();return Object.keys(b.items||{}).length||b.you||b.project}catch(e){return 0}})(),busy=false,errs=[],ferr={};
const ens=()=>{const b=B();b.project=b.project||{};b.you=b.you||{};b.refine=b.refine||{};};
const get=p=>p.split('.').reduce((o,k)=>o==null?o:o[k],B()),val=p=>get(p)??'';
const setP=(p,v)=>{const k=p.split('.'),l=k.pop();let o=B();for(const x of k){if(o[x]==null||typeof o[x]!=='object')o[x]={};o=o[x]}o[l]=v;G().save()};
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){return 'UTC'}};
const unsure=()=>(B().project||{}).intent==='unsure';
const REQ=()=>new Set(['you.name','you.email',...(goalReq()?['project.goal']:[])]),EM=/^[^@\s]+@[^@\s]+\.[^@\s]+$/,PH=/^[0-9+()\-.\s\u0660-\u0669]{5,40}$/;
const fe=p=>ferr[p]?`<span class="fe" role="alert">${esc(ferr[p])}</span>`:'',bad=p=>ferr[p]?'aria-invalid="true"':'',star=p=>REQ().has(p)?` <i class="rq" title="${esc(L.x.req)}">*</i>`:'';
const LTR=new Set(['email','tel','url','date','time','number']);
const inp=(p,l,t='text',x='',max=300)=>`<label><span>${l}${star(p)}</span><input data-p="${p}" type="${t}" value="${esc(val(p))}" maxlength="${max}" ${LTR.has(t)?'dir="ltr"':''} ${bad(p)} ${x}>${fe(p)}</label>`;
const sel=(p,l,o)=>`<label><span>${l}${star(p)}</span><select data-p="${p}"><option value="">${esc(L.x.select)}</option>${o.map(v=>`<option ${String(val(p))===v?'selected':''}>${esc(OL(v))}</option>`).join('')}</select></label>`;
const ms=(p,o)=>`<div class="chips" role="group">${o.map(v=>{const on=(get(p)||[]).includes(v);return `<button type="button" class="chip ${on?'on':''}" aria-pressed="${on}" data-ms="${p}" data-v="${esc(v)}">${esc(OL(v))}</button>`}).join('')}</div>`;
/* ---------- the goal field holds THREE parts (no new field, no migration) ----------
   the client's text, then "— Client specs —" with "• " points, then the assistant note (always last, so stripNote keeps working).
   A point the assistant wrote ends with " [drafted by assistant]" or " [completed by suggestion]"; the Specs box shows it without that tail and the tail is dropped when the client edits the point. */
const BW=L.bw,SPH='\u2014 Client specs \u2014',SFX={d:' [drafted by assistant]',c:' [completed by suggestion]'},NRE=/\n*\u2014 Assistant note[\s\S]*$/,SRE=/(?:^|\n)\u2014 Client specs \u2014[ \t]*(?:\n([\s\S]*))?$/,LIM={text:1000,pt:200,specs:1400,n:14,all:3300};
function gparts(goal){goal=String(goal||'');let note='';const m=NRE.exec(goal);if(m){note=m[0].replace(/^\n+/,'');goal=goal.slice(0,m.index)}
goal=goal.replace(/\s+$/,'');let text=goal,specs=[];const s=SRE.exec(goal);
if(s){text=goal.slice(0,s.index).replace(/\s+$/,'');specs=String(s[1]||'').split('\n').map(l=>l.replace(/^\s*(?:\u2022\s?)?/,'').trim()).filter(Boolean).map(l=>{for(const k of ['d','c'])if(l.endsWith(SFX[k]))return{t:l.slice(0,-SFX[k].length).trim(),m:k};return{t:l,m:''}}).filter(x=>x.t)}
return{text,specs,note}}
function gjoin(p){let text=String(p.text||'').replace(/\s+$/,''),sp=(p.specs||[]).map(x=>({t:x.t,m:x.m||''})),note=String(p.note||'').replace(/\s+$/,'');
const build=()=>[text,sp.length?SPH+'\n'+sp.map(x=>'\u2022 '+x.t+(x.m?SFX[x.m]:'')).join('\n'):'',note].filter(Boolean).join('\n\n');
let g=build();while(g.length>LIM.all&&sp.length){sp.pop();g=build()}
if(g.length>LIM.all){const room=Math.max(0,LIM.all-(g.length-text.length));text=text.slice(0,room).replace(/\s+$/,'');g=build()}
return g}
const GP=()=>{ens();return gparts(B().project.goal)},setGoal=pt=>{ens();B().project.goal=gjoin(pt);G().save()};
const hasText=()=>!!GP().text.trim(),svcN=()=>Object.keys(B().items||{}).length;
const goalReq=()=>{ens();return !B().project.intent&&!hasText()&&!svcN()};
const SPLIM=sp=>sp.length<=LIM.n&&sp.reduce((n,x)=>n+x.t.length+(x.m?SFX[x.m].length:0),0)<=LIM.specs;
/* ---------- the assistant note (English, for the team) ---------- */
const GOALEN={sell:'Sell online',showcase:'Present the organisation',bookings:'Take bookings',operate:'Improve internal operations',platform:'Launch a platform',ai:'Add AI or automation'},NH='\u2014 Assistant note (automatic, please review) \u2014';
const noteOn=()=>!!GP().note;
function buildNote(extra){ens();const b=B(),p=b.project,pt=GP(),text=pt.text.trim(),ks=Object.keys(b.items),kp=[...String(pt.note||'').split('\n').filter(l=>/^Suggested automatically/.test(l)),...(extra||[])].filter((v,i,a)=>a.indexOf(v)===i);
let n='';
if(text.length>=2)n=CA().noteBlock(CA().analyze(text),ks);
else{const l=[NH];if(GOALEN[p.intent])l.push('Chosen goal: '+GOALEN[p.intent]);if(ks.length)l.push('Chosen services: '+ks.map(s=>CA().en(s)).join('; '));if(p.custom)l.push('Outside the ready-made services: yes (see Custom request)');n=l.length>1?l.join('\n'):''}
return n?[n,...kp].join('\n'):''}
function renewNote(extra){const pt=GP();pt.note=buildNote(extra);setGoal(pt)}
/* the Back end refuses an empty goal, so a goal chosen by tile only gets the note on its own (the note says what the client chose) */
function fixGoal(){const pt=GP(),p=B().project;if(pt.text.trim()||pt.specs.length||pt.note)return;if((p.intent&&p.intent!=='unsure')||svcN()||p.custom)renewNote()}
const setIntent=s=>{const p=B().project;if(!p.intent||p.intent==='unsure'){const k=CA().intentOf((G().S[s]||{}).cat);if(k)p.intent=k}};
function addSvc(s){if(!G().S[s]||B().items[s])return;B().items[s]={};setIntent(s)}
/* ---------- starting points (ready-made packages live inside "Add another service") ---------- */
const pkI=()=>{const b=B(),p=b.project||{};if(p.intent&&p.intent!=='unsure'&&L.packs[p.intent])return p.intent;const f=Object.keys(b.items||{})[0];return f&&G().S[f]?CA().intentOf(G().S[f].cat):''};
const packs=()=>{const b=B(),a=b.refine||{},k=pkI();return (L.packs[k]||[]).map(([n,tag,ty,d],i)=>{let t=[...ty];if(a.who==='staff'&&i>0)t.push('internal-tools');if(a.who==='partners'&&i>0)t.push('integrations');if(a.login==='yes'&&i>0)t.push('portals');if((a.scale==='10\u2013100k'||a.scale==='100k+')&&i>0)t.push('admin-cms');if(a.scale==='100k+'&&i===2)t.push('multi-region');t=[...new Set(t)].filter(x=>G().S[x]);return{n,tag,t,d,i}})};
const CA=()=>window.CulmeraAssist,AS={t:'',a:null,tm:0,tt:0,hide:(()=>{try{return localStorage.getItem('culmera.bw.hide')==='1'}catch(e){return false}})()};
let BMSG='';
const resetAst=()=>{AS.t='';AS.a=null;BMSG=''};
/* ---------- smart layer (optional): /spec. It is OFF until /spec answers once without "off". A failure, a busy answer, a limit or a timeout = the local assistant carries on, silently ---------- */
const AI={on:false,off:false,until:0,nc:0,draft:false,cx:null,ct:0,gs:'',gk:'',gl:'',gdis:'',cmark:''};
let RV=0;
const AIL=()=>['en','ar','fr','de'].includes(L.lang)?L.lang:'en';
const specUrl=()=>{const u=String(C().api||'');return apiReady()&&/\/brief\/?$/.test(u)?u.replace(/\/brief\/?$/,'/spec'):''};
const privHTML=()=>AI.on?`<p class="note bwpriv">${esc(BW.privAI)}</p>`:'';
function aiFlip(){paintAst();const e=$('#spriv');if(e)e.innerHTML=privHTML()}
async function specPost(body,ms,ctl){const u=specUrl();if(!u||AI.off||Date.now()<AI.until)return null;const c=ctl||new AbortController(),t=setTimeout(()=>c.abort(),ms);
try{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:c.signal});
if(r.status===429){AI.until=Date.now()+60000;return null}
const j=await r.json().catch(()=>null);if(!r.ok||!j||j.ok!==true)return null;
if(j.off){AI.off=true;if(AI.on){AI.on=false;aiFlip()}return null}
if(j.busy)return null;
if(!AI.on){AI.on=true;aiFlip()}
return j}catch(e){return null}finally{clearTimeout(t)}}
/* ---------- custom request (a service that is not one of the ready-made ones) ----------
   The 3 short answers live in the local draft only (B()._cq, B()._cm: never sent, never saved to the account). What is sent is ONE text, project.custom (1500 characters at most),
   written with English labels so the team always reads the same layout; the client's own words stay as typed. */
const CQL=['What it is for: ','Who will use it: ','Similar site or app: '],CQK=['a','b','c'],CQM=[700,300,300];
const cqFlat=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
const cqGet=()=>{ens();const b=B();if(b._cq&&typeof b._cq==='object')return b._cq;const o={a:'',b:'',c:''};String(b.project.custom||'').split('\n').forEach(l=>CQL.forEach((x,i)=>{if(l.indexOf(x)===0)o[CQK[i]]=l.slice(x.length)}));return o};
const cqText=q=>CQK.map((k,i)=>{const v=cqFlat(q[k]).slice(0,CQM[i]);return v?CQL[i]+v:''}).filter(Boolean).join('\n');
/* custom mode is on while the assistant said "not a ready-made service" and no ready-made service is picked */
const cuOn=()=>{const b=B();return !!b._cm&&!Object.keys(b.items||{}).length};
const cuNeed=()=>cuOn()&&cqFlat(cqGet().a).length<CA().cuMin;
function cuForm(S){const q=cqGet(),pc=acct&&acct.role==='client',rq=cuOn()?` <i class="rq" title="${esc(L.x.req)}">*</i>`:'';
return `<div class="cuf" id="cuf"><label><span>${esc(S.cuQ1)}${rq}</span><textarea id="cq1" data-cq="a" rows="3" maxlength="${CQM[0]}" dir="auto" placeholder="${esc(S.cuQ1ph)}" ${bad('project.custom')}>${esc(q.a)}</textarea>${fe('project.custom')}</label><label><span>${esc(S.cuQ2)}</span><input data-cq="b" type="text" maxlength="${CQM[1]}" dir="auto" placeholder="${esc(S.cuQ2ph)}" value="${esc(q.b)}"></label><label><span>${esc(S.cuQ3)}</span><input data-cq="c" type="text" maxlength="${CQM[2]}" dir="auto" placeholder="${esc(S.cuQ3ph)}" value="${esc(q.c)}"></label><p class="note">${esc(pc?S.cuPicsC:S.cuPicsV)}</p>${CF()?`<p><button type="button" class="btn" data-cpick>${esc(S.cuPicBtn)}</button></p>`:''}</div>`}
const cuBlock=S=>`<h4 class="asrh">${esc(S.noneH)}</h4><p class="note">${esc(S.cuP)}</p>${cuForm(S)}`;
/* ---------- the assistant card (local, no network). It reads the same goal box the client types in; it never writes anything the client did not press ---------- */
const ana=()=>{const t=GP().text.trim();if(AS.t!==t){AS.t=t;AS.a=t.length>=6?CA().analyze(t):null}return AS.a&&AS.a.level!=='empty'?AS.a:null};
const say=t=>{BMSG=t||'';document.querySelectorAll('.bwmsg').forEach(e=>{e.textContent=BMSG})};
const grow=ta=>{ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight+2,620)+'px'};
const goalName=k=>(BL.goals.find(g=>g[0]===k)||[])[1]||'';
function qRow(k,title,opts){const R=B().refine||{};return `<div class="bwq"><h5>${esc(title)}</h5><div class="chips" role="group" aria-label="${esc(title)}">${opts.map(([v,l])=>`<button type="button" class="chip ${R[k]===v?'on':''}" aria-pressed="${R[k]===v}" data-ref="${k}|${esc(v)}">${esc(l)}</button>`).join('')}</div></div>`}
const refQs=()=>qRow('who',BL.users,BL.who.map(o=>[o[0],o[1]]))+qRow('scale',BL.scale,O.scale.map(v=>[v,OL(v)]))+qRow('login',L.x.accounts,BL.login.map(o=>[o[0],o[1]]));
const reviewNotes=()=>{const b=B(),pt=GP(),its=Object.values(b.items),o=[];
if(!(b.refine||{}).who)o.push(BW.rvWho);
if(!its.some(i=>(i.langs||[]).length)&&!pt.specs.some(s=>/^Languages?\b/i.test(s.t)))o.push(BW.rvLang);
if(!pt.specs.length)o.push(BW.rvSpecs);
if(!its.some(i=>Object.values(i.mods||{}).includes(1)))o.push(BW.rvCore);
if(pt.text.trim().length<40)o.push(BW.rvShort);
return o.slice(0,3)};
function astBody(){const s=STEP;
if(s===2)return `<p>${esc(BW.a2)}</p><p class="note bwmsg" role="status" aria-live="polite">${esc(BMSG)}</p>`;
if(s===3){const r=reviewNotes();return `<h4 class="bwrh">${esc(BW.rvH)}</h4>${r.length?`<ul class="m">${r.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:`<p>${esc(BW.rvOk)}</p>`}`}
const a=ana(),text=GP().text.trim(),p=B().project;let h='';
if(a&&a.custom)h=`<p>${esc(BW.a1custom)}</p>`;
else if(a){const nm=a.picks.slice(0,2).map(r=>G().S[r.slug]?G().S[r.slug].name:r.slug),sg=a.sig.map(x=>x.l[a.li]);h=`<p>${esc(G().fill(BW.a1got,{x:nm.join(', ')+(sg.length?' ('+sg.join(', ')+')':'')}))}</p>`;
const sug=a.picks.filter(r=>G().S[r.slug]&&!B().items[r.slug]);if(sug.length)h+=`<p class="note">${esc(BW.sugH)}</p><div class="chips" role="group" aria-label="${esc(BW.sugH)}">${sug.map(r=>`<button type="button" class="chip" data-sug="${esc(r.slug)}">+ ${esc(G().S[r.slug].name)}</button>`).join('')}</div>`}
else if(p.intent&&p.intent!=='unsure'&&goalName(p.intent))h=`<p>${esc(G().fill(BW.a1got,{x:goalName(p.intent)}))}</p>`;
else h=`<p>${esc(BW.a1empty)}</p>`;
if(text||p.intent)h+=`<h4 class="bwrh">${esc(BW.qH)}</h4>${refQs()}`;
return h+`<p><button type="button" class="btn" data-unsure>${esc(BW.unsureBtn)}</button></p><p class="note bwmsg" role="status" aria-live="polite">${esc(BMSG)}</p>`}
function astCard(){const hd=AS.hide;return `<div class="card cb bwa" role="region" aria-label="${esc(BW.aName)}"><div class="bwah"><b>${esc(BW.aName)}</b><button type="button" class="btn sm" data-ahide aria-expanded="${!hd}" aria-controls="bwab">${esc(hd?BW.aShow:BW.aHide)}</button></div><div id="bwab" ${hd?'hidden':''}>${astBody()}${privHTML()}</div></div>`}
const paintAst=()=>{const e=$('#bwast');if(e)e.innerHTML=astCard()};
/* "Not sure, suggest for me": fills ONLY the empty answers, adds the closest services if none, and says so in the note */
function suggestForMe(){ens();const b=B(),p=b.project,R=b.refine,text=GP().text.trim();
if(!text&&!(p.intent&&p.intent!=='unsure')){say(BW.unsureNeed);return}
const a=text.length>=6?CA().analyze(text):null,k=(p.intent&&p.intent!=='unsure')?p.intent:(a&&a.intent)||'';
if(!R.who)R.who=k==='showcase'?'public':k==='operate'?'staff':'customers';
if(!R.login)R.login=k==='showcase'?'no':k==='ai'?'maybe':'yes';
if(!R.scale)R.scale=(k==='showcase'||k==='bookings')?O.scale[0]:O.scale[1];
if(!svcN()&&a&&!a.custom)a.picks.forEach(r=>addSvc(r.slug));
if(!p.intent&&k)p.intent=k;
delete ferr._types;renewNote(['Suggested automatically: the client pressed \u00ABNot sure, suggest for me\u00BB']);keep(()=>zr('12'));say(BW.unsureDone)}
/* the type picker: while the visitor searches, ONE list ordered by closeness; otherwise collapsible groups with a count of what is selected */
function pickBody(){const b=B(),S=CA().strings(),q=String(val('_q')||'').trim();
const card=t=>{const on=!!b.items[t.slug];return `<button type="button" class="chip pick tcard ${on?'on':''}" aria-pressed="${on}" data-pick="${t.slug}"><b>${esc(t.name)}</b><span class="td">${esc(t.desc)}</span></button>`};
if(q.length>=2){const ts=CA().rank(q,{live:true,limit:8}).map(x=>G().S[x.slug]).filter(Boolean);
if(ts.length)return `<section class="srs" aria-labelledby="srh"><h4 class="srh" id="srh">${esc(S.sr)}</h4><div class="tg">${ts.map(card).join('')}</div><p><button type="button" class="btn" data-sclr>${esc(S.srClear)}</button></p></section>`;
return `<div class="card cb srn" role="status"><h4>${esc(S.srNone)}</h4><p>${esc(S.srNoneP)}</p><p><button type="button" class="btn p" data-askas>${esc(S.srAsk)}</button> <button type="button" class="btn" data-sclr>${esc(S.srClear)}</button></p></div>`}
return G().GR.map((g,gi)=>{const ts=G().T.filter(t=>g.cats.includes(t.cat)),n=ts.filter(t=>b.items[t.slug]).length,key='_g'+gi;
return `<details class="grp" data-t="${key}" ${(OPEN[key]??n>0)?'open':''}><summary><span class="gn">${esc(g.name)}</span><span class="gc">${n?`<i class="gsel">${n} ${esc(S.selected)}</i>`:''}<i>${esc(G().fill(S.count,{n:ts.length}))}</i></span></summary><div class="tg">${ts.map(card).join('')}</div></details>`}).join('')}
function z1(){ens();const b=B(),p=b.project,intent=p.intent,S=CA().strings(),pt=GP(),gx=BL.goalEx[intent]||BL.goalEx.none;
const tiles=BL.goals.map(o=>`<button type="button" class="wzt ${intent===o[0]?'on':''}" aria-pressed="${intent===o[0]}" data-goal="${o[0]}">${ico(o[2])}<b>${o[1]}</b><span>${o[3]}</span></button>`).join('');
return `<label class="gl"><span>${esc(BL.goalLabel)}${star('project.goal')}</span><textarea id="gtext" rows="5" maxlength="${LIM.text}" dir="auto" aria-describedby="gcnt gex" ${bad('project.goal')} placeholder="${esc(BL.goalPh)}">${esc(pt.text)}</textarea>${fe('project.goal')}</label><p class="note"><span id="gcnt">${pt.text.length}/${LIM.text}</span></p><div class="asex" role="group" aria-label="${esc(S.ex)}"><span class="note">${esc(S.ex)}:</span>${S.exs.map((x,i)=>`<button type="button" class="chip" data-ex="${i}">${esc(x)}</button>`).join('')}</div><p class="note ex" id="gex">${esc(gx)}</p>${cuOn()?cuBlock(S):''}<h3 class="wzq">${esc(BW.tilesH)}</h3><div class="wzg" role="group" aria-label="${esc(BW.tilesH)}">${tiles}</div>${intent==='unsure'?`<div class="card cb unsure" role="status"><h3>${BL.unsureH}</h3><p>${BL.unsureP}</p></div>`:''}`}
/* ---------- per-type details (advanced, optional) ---------- */
function item(s){const t=G().S[s],it=B().items[s],P='items.'+s+'.',mods=[...new Set([...t.core,...t.extra])],open=!!OPEN[s];
return `<details data-t="${s}" ${open?'open':''}><summary>${esc(t.name)}</summary>${t.r?`<p class="note">${esc(L.rnote)}</p>`:''}
<h4>${BL.users}</h4>${ms(P+'users',O.users)}${sel(P+'scale',BL.scale,O.scale)}
<h4>${BL.have}</h4>${ms(P+'have',O.have)}${inp(P+'haveLinks',BL.haveLinks)}
<h4>${BL.integ}</h4>${ms(P+'integ',O.integ)}${inp(P+'integOther',BL.integOther)}
<h4>${BL.langs}</h4><label>${BL.langAdd}<input data-lang="${s}" list="dl-lang" placeholder="${esc(L.x.typeSearch)}" dir="auto"></label><div class="chips">${(it.langs||[]).map(l=>`<button type="button" class="chip on" data-rmlang="${s}|${esc(l)}" aria-label="Remove ${esc(l)}">${esc(l)} ✕</button>`).join('')}</div><label><span><input type="checkbox" style="inline-size:auto" data-p="${P}rtl" ${it.rtl?'checked':''}> ${BL.rtl}</span></label>${inp(P+'countries',BL.countries)}
${sel(P+'threeD',BL.threeD,O.threeD)}
<h4>${BL.mood}</h4>${ms(P+'mood',O.mood)}${[0,1,2].map(i=>inp(P+'r'+i,BL.refLink+' '+(i+1),'url')).join('')}${inp(P+'avoid',BL.avoid)}
<label>${BL.describe}<textarea data-p="${P}text" data-cnt="c-${s}" maxlength="2000" rows="4">${esc(it.text||'')}</textarea><span class="note" id="c-${s}">${(it.text||'').length}/2000</span></label></details>`}
const types=()=>{const k=Object.keys(B().items);return k.length?k.map(item).join(''):`<p class="note">${BL.noTypes}</p>`};
/* ---------- time range (optional): stored as ONE short English text in project.launch (60 characters at most), e.g. "2–4 weeks" ---------- */
const DUS=['days','weeks','months'],LRE=/^(?:(From|Up to) )?(\d{1,3})(?:–(\d{1,3}))? (days|weeks|months)$/;
const parseL=v=>{v=String(v||'');if(v==='No fixed timeline')return{none:true,from:'',to:'',unit:'weeks'};const m=LRE.exec(v);if(!m)return{none:false,from:'',to:'',unit:'weeks'};const[,k,a,c,u]=m;return c?{none:false,from:a,to:c,unit:u}:k==='From'?{none:false,from:a,to:'',unit:u}:k==='Up to'?{none:false,from:'',to:a,unit:u}:{none:false,from:a,to:a,unit:u}};
const mkL=o=>{if(o.none)return 'No fixed timeline';const n=v=>{v=parseInt(v,10);return v>=1?Math.min(v,999):0};let f=n(o.from),t=n(o.to);const u=DUS.includes(o.unit)?o.unit:'weeks';if(f&&t&&f>t)[f,t]=[t,f];return f&&t?(f===t?`${f} ${u}`:`${f}–${t} ${u}`):f?`From ${f} ${u}`:t?`Up to ${t} ${u}`:''};
const durUI=()=>{const o=parseL(val('project.launch')),d=o.none?' disabled':'';return `<fieldset class="dur"><legend>${BL.launch}</legend><p class="note">${L.pref}</p><div class="durrow"><label><span>${BL.durFrom}</span><input data-dur="from" type="number" inputmode="numeric" min="1" max="999" step="1" dir="ltr" value="${esc(o.from)}"${d}></label><label><span>${BL.durTo}</span><input data-dur="to" type="number" inputmode="numeric" min="1" max="999" step="1" dir="ltr" value="${esc(o.to)}"${d}></label><label><span>${BL.durUnit}</span><select data-dur="unit"${d}>${DUS.map(u=>`<option value="${u}" ${o.unit===u?'selected':''}>${esc(BL.durU[u])}</option>`).join('')}</select></label></div><label class="chk"><input type="checkbox" data-dur="none" ${o.none?'checked':''}> <span>${BL.durNone}</span></label></fieldset>`};
function durSync(){const g=k=>document.querySelector('[data-dur="'+k+'"]'),none=g('none').checked;for(const k of ['from','to','unit'])g(k).disabled=none;const v=mkL({none,from:g('from').value,to:g('to').value,unit:g('unit').value});setP('project.launch',v);return v}
/* ---------- step 2: what you need ---------- */
const FQG={pay:['Payments','Payment gateways','Cart & checkout','Checkout screen','Local payments','Multi-currency','Online ordering','Subscription plans'],book:['Booking','Booking engine','Reservations','Appointments','Service booking','Class booking','Availability calendar'],acc:['Customer accounts','Accounts','Sign-up','Single sign-on']};
const CURS=['USD','EGP'],DURS=[15,30,45,60],LBL={cur:'Payment currencies',meth:'Payment methods',dur:'Booking duration',rem:'Booking reminders',sign:'Sign-in methods'};
/* each follow-up question group appears ONCE for the whole page, under the first feature the client marked */
function fqFirst(){const r={};for(const s of Object.keys(B().items)){const t=G().S[s];if(!t)continue;const md=B().items[s].mods||{};for(const m of [...t.core,...t.extra]){if(!md[m])continue;for(const g in FQG)if(!r[g]&&FQG[g].includes(m))r[g]=s+'|'+m}}return r}
const spVal=label=>{const x=GP().specs.find(s=>s.t.indexOf(label+':')===0);return x?x.t.slice(label.length+1).split(',').map(v=>v.trim()).filter(Boolean):[]};
function specsSet(fn){const pt=GP();if(fn(pt.specs)===false)return false;if(!SPLIM(pt.specs)){say(BW.specsFull);return false}setGoal(pt);return true}
function spPut(label,vals){return specsSet(sp=>{const i=sp.findIndex(s=>s.t.indexOf(label+':')===0);if(!vals.length){if(i>=0)sp.splice(i,1);return}const t=(label+': '+vals.join(', ')).slice(0,LIM.pt);if(i>=0)sp[i]={t,m:''};else sp.push({t,m:''})})}
const fqChips=(g,k,opts,cur)=>`<div class="chips" role="group">${opts.map(([v,l])=>`<button type="button" class="chip ${cur.includes(v)?'on':''}" aria-pressed="${cur.includes(v)}" data-fq="${g}|${k}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
function fqBlock(g){const q=BW;
if(g==='pay')return `<div class="fqb"><h5>${esc(q.fqPayT)}</h5><p class="note">${esc(q.fqCur)}</p>${fqChips(g,'cur',CURS.map(c=>[c,c]),spVal(LBL.cur))}<p class="note">${esc(q.fqMeth)}</p>${fqChips(g,'meth',q.fqMethods,spVal(LBL.meth))}</div>`;
if(g==='book')return `<div class="fqb"><h5>${esc(q.fqBookT)}</h5><p class="note">${esc(q.fqDur)}</p>${fqChips(g,'dur',DURS.map(d=>[String(d),G().fill(q.fqMin,{n:d})]),spVal(LBL.dur).map(v=>String(parseInt(v,10))))}<p class="note">${esc(q.fqRem)}</p>${fqChips(g,'rem',q.fqRemOpts,spVal(LBL.rem))}</div>`;
return `<div class="fqb"><h5>${esc(q.fqAccT)}</h5><p class="note">${esc(q.fqSign)}</p>${fqChips(g,'sign',q.fqSignOpts,spVal(LBL.sign))}</div>`}
function fqClick(v){const [g,k,x]=v.split('|'),q=BW;
if(k==='dur'){const cur=spVal(LBL.dur).map(a=>String(parseInt(a,10)));spPut(LBL.dur,cur.includes(x)?[]:[x+' minutes']);return}
const opts=k==='cur'?CURS:k==='meth'?q.fqMethods.map(a=>a[0]):k==='rem'?q.fqRemOpts.map(a=>a[0]):q.fqSignOpts.map(a=>a[0]),lab=LBL[k],cur=spVal(lab);
const nx=cur.includes(x)?cur.filter(a=>a!==x):[...cur,x];spPut(lab,opts.filter(o=>nx.includes(o)))}
function svcCard(s,fqf){const t=G().S[s],it=B().items[s],md=it.mods||{},core=t.core,extra=t.extra,anyEx=extra.some(m=>md[m]);
const row=m=>{const v=md[m]||0,id=s+'|'+m,g=Object.keys(fqf).find(k=>fqf[k]===id);
return `<li class="fxr"><span class="fxn">${esc(TR(m))}${core.includes(m)?` <i class="rec">${esc(BW.recBadge)}</i>`:''}</span><span class="fxb" role="group" aria-label="${esc(TR(m))}">${[[1,BW.fEss],[2,BW.fExt],[0,BW.fNo]].map(([n,l])=>`<button type="button" class="chip fm ${v===n?'on':''}" aria-pressed="${v===n}" data-fm="${esc(id)}|${n}">${esc(l)}</button>`).join('')}</span></li>${g?`<li class="fxq">${fqBlock(g)}</li>`:''}`};
return `<article class="sv2 card cb" data-svc="${esc(s)}"><div class="svh"><h4>${esc(t.name)}</h4><button type="button" class="btn sm" data-pick="${esc(s)}" aria-label="${esc(BW.svcRemove+': '+t.name)}">${esc(BW.svcRemove)}</button></div><p class="note">${esc(t.desc)}</p><p><button type="button" class="btn" data-userec="${esc(s)}">${esc(BW.useRec)}</button></p><ul class="frl">${core.map(row).join('')}</ul>${extra.length?`<details class="more" data-t="x|${esc(s)}" ${(OPEN['x|'+s]??anyEx)?'open':''}><summary>${esc(G().fill(BW.moreFeat,{n:extra.length}))}</summary><ul class="frl">${extra.map(row).join('')}</ul></details>`:''}</article>`}
function addBlock(){const ps=packs();return `<details class="more bpick" data-t="_pick" ${(OPEN._pick??!svcN())?'open':''}><summary>${esc(BW.addSvc)}</summary>${ps.length?`<h4>${esc(BW.packsH)}</h4><div class="wzr">${ps.map(p=>{const on=p.t.length>0&&p.t.every(x=>B().items[x]);return `<article class="wzk"><span class="wzt2">${esc(p.tag)}</span><h4>${esc(p.n)}</h4><p>${esc(p.d)}</p><ul>${p.t.map(x=>`<li>${esc(G().S[x].name)}</li>`).join('')}</ul><button type="button" class="btn ${on?'on':'p'}" aria-pressed="${on}" data-pack="${p.i}">${esc(on?BL.packIn:BL.packUse)}</button></article>`}).join('')}</div>`:''}<p class="note">${BL.pickP}</p><label>${esc(L.catalog.search)}<input id="bs" type="search" placeholder="${esc(CA().strings().sp)}" value="${esc(val('_q'))}" autocomplete="off"></label><div id="bsr">${pickBody()}</div></details>`}
function topics(){const sp=GP().specs,b=B(),its=Object.values(b.items),has=re=>sp.some(s=>re.test(s.t)),out=[];
const pay=Object.values(b.items).some(it=>Object.keys(it.mods||{}).some(m=>FQG.pay.includes(m)));
if(!its.some(i=>(i.langs||[]).length)&&!has(/^Languages?\b/i))out.push(['Languages',BW.topLang]);
if((pay||b.project.intent==='sell')&&!has(/^Payments?\b/i))out.push(['Payments',BW.topPay]);
if(!its.some(i=>i.r0||i.r1||i.r2)&&!has(/^Design reference/i))out.push(['Design reference',BW.topRef]);
if(!its.some(i=>(i.integ||[]).length||i.integOther)&&!has(/^Integrations?\b/i))out.push(['Integrations',BW.topInteg]);
return out.length?`<p class="note">${esc(BW.topicsH)}</p><div class="chips" role="group">${out.map(([k,l])=>`<button type="button" class="chip" data-topic="${esc(k)}">${esc(l)}</button>`).join('')}</div>`:''}
const specsBlock=()=>`<h3 class="wzq">${esc(BW.specsH)}</h3><p class="note">${esc(BW.specsP)}</p><p><button type="button" class="btn" data-draft>${esc(BW.draft)}</button></p><p class="note bwmsg" role="status" aria-live="polite">${esc(BMSG)}</p><div class="spw"><div class="spg" id="spg" aria-hidden="true" dir="auto"></div><textarea id="spt" class="spt" rows="4" dir="auto" aria-label="${esc(BW.specsH)}" placeholder="${esc(BW.specsPh)}">${esc(GP().specs.map(x=>'\u2022 '+x.t).join('\n'))}</textarea></div><p class="gaddp"><button type="button" class="btn sm" id="gadd" data-gadd hidden>${esc(BW.gAdd)}</button><span class="sr" id="glive" role="status" aria-live="polite"></span></p><div id="spriv">${privHTML()}</div><div id="bwtop">${topics()}</div>`;
const moreBody=()=>`<p class="note">${BL.advP}</p>${durUI()}${filesBox()}<h4>${esc(BL.refine)}</h4>${refQs()}<div class="two">${inp('project.industry',BL.industry,'text','',160)}${inp('project.success',BL.success,'text',`placeholder="${esc(BL.successPh)}"`,400)}</div><div class="two">${inp('project.systems',BL.systems,'text','',400)}${inp('project.stake',BL.stake,'number','min="1" max="999"')}</div><h3>${BL.perType}</h3>${types()}`;
function z2(){ens();const b=B(),ks=Object.keys(b.items),fqf=fqFirst(),err=ferr._types?`<p class="fe" role="alert">${esc(ferr._types)}</p>`:'';
const list=ks.length?ks.map(s=>svcCard(s,fqf)).join(''):(cuOn()?`<div class="card cb"><p class="note">${esc(BW.a1custom)}</p><blockquote class="asq2" dir="auto">${esc(b.project.custom||'')}</blockquote><p><button type="button" class="btn" data-go="1">${esc(BL.edit)}</button></p></div>`:`<p class="note">${esc(BL.noTypes)}</p>`);
return `<h3 class="wzq">${esc(BW.svcH)}</h3>${err}<div class="svcs">${list}</div>${addBlock()}${specsBlock()}<details class="more" data-t="_more" ${OPEN._more?'open':''}><summary>${esc(BW.moreD)}</summary>${moreBody()}</details>`}
/* ---------- step 3: review and send ---------- */
function sumBlocks(){const b=B(),pt=GP(),p=b.project,gl=goalName(p.intent),ks=Object.keys(b.items),ed=n=>`<button type="button" class="btn sm" data-go="${n}">${esc(BL.edit)}</button>`;
const sp=pt.specs.length?`<ul class="m">${pt.specs.map(s=>`<li dir="auto">${esc(s.t)}${s.m?` <i class="stag">${esc(BW.tagAsst)}</i>`:''}</li>`).join('')}</ul>`:`<p class="note">${esc(BW.sNone)}</p>`;
const none=!gl&&!pt.text.trim()&&!p.custom;
return `<div class="rvs"><section><h3>${esc(BW.sProject)} ${ed(1)}</h3>${gl?`<p><b>${esc(gl)}</b></p>`:''}${pt.text.trim()?`<blockquote class="asq2" dir="auto">${esc(pt.text)}</blockquote>`:''}${p.launch?`<p class="note">${esc(BL.launch)}: ${esc(p.launch)}</p>`:''}${p.custom?`<p dir="auto" style="white-space:pre-wrap">${esc(p.custom)}</p>`:''}${none?`<p class="note">${esc(BW.sNone)}</p>`:''}</section><section><h3>${esc(BW.sSvc)} ${ed(2)}</h3>${ks.length?`<ul class="m">${ks.map(s=>{const v=Object.values(b.items[s].mods||{});return `<li>${esc(G().S[s]?G().S[s].name:s)}${v.length?` <span class="note">\u00B7 ${esc(G().fill(BW.sEssExt,{a:v.filter(x=>x===1).length,b:v.filter(x=>x===2).length}))}</span>`:''}</li>`}).join('')}</ul>`:`<p class="note">${esc(BW.sNone)}</p>`}</section><section><h3>${esc(BW.sSpecs)} ${ed(2)}</h3>${sp}</section></div>`}
const youFields=()=>`<div class="two">${inp('you.name',BL.name,'text','autocomplete="name"',120)}${inp('you.email',BL.email,'email','autocomplete="email"',200)}</div><div class="two">${inp('you.company',BL.company,'text','autocomplete="organization"',160)}${inp('you.country',BL.country,'text','autocomplete="country-name"',100)}</div><div class="two">${inp('you.role',BL.role,'text','',120)}${inp('you.phone',BL.phone,'tel','autocomplete="tel"',40)}</div><label class="hp" aria-hidden="true">Website<input name="website" data-p="you.website" tabindex="-1" autocomplete="off"></label><label><span><input type="checkbox" style="inline-size:auto" data-p="you.consent" ${val('you.consent')?'checked':''} ${bad('you.consent')}> ${fillC()} <i class="rq" title="${esc(L.x.req)}">*</i></span>${fe('you.consent')}</label>`;
const z3=()=>sumBlocks()+(acct?'':youFields());
const fillC=()=>esc(BL.consent);
/* the Specs box (notes with "• " points) and the assistant's local draft */
function readSpecs(ta){const pt=GP(),old=new Map(pt.specs.map(s=>[s.t,s.m]));let tot=0,cl=false;const sp=[];
for(const l of ta.value.split('\n')){let t=l.replace(/^\s*(?:\u2022\s?)?/,'').replace(/\s+$/,'');if(!t)continue;if(t.length>LIM.pt){t=t.slice(0,LIM.pt);cl=true}
if(sp.length>=LIM.n){cl=true;break}if(tot+t.length>LIM.specs){t=t.slice(0,Math.max(0,LIM.specs-tot));cl=true;if(!t.trim())break}
let m=old.get(t)||'';if(!m&&AI.cmark&&t===AI.cmark){m='c';AI.cmark=''}tot+=t.length+(m?SFX[m].length:0);sp.push({t,m})}
pt.specs=sp;setGoal(pt);if(cl){ta.value=sp.map(x=>'\u2022 '+x.t).join('\n');say(BW.specsFull)}grow(ta);
clearTimeout(AS.tt);AS.tt=setTimeout(()=>{const e=$('#bwtop');if(e&&!e.contains(document.activeElement))e.innerHTML=topics()},400);
const s=$('#sum');if(s)s.innerHTML=side();const q=$('#sumtxt');if(q)q.textContent=sumText('')}
function cleanSpecs(){const pt=GP(),sp=pt.specs.filter(s=>s.t&&!/^[^:\n]{1,40}:\s*$/.test(s.t));if(sp.length!==pt.specs.length){pt.specs=sp;setGoal(pt)}
const ta=$('#spt');if(ta){ta.value=sp.map(x=>'\u2022 '+x.t).join('\n');grow(ta)}
setTimeout(()=>{const e=$('#bwtop');if(e&&!e.contains(document.activeElement))e.innerHTML=topics();const s=$('#sum');if(s)s.innerHTML=side()},250)}
/* ---------- Specs ghost completion: a faint suggestion after the text; Tab or the Add button accepts it, Escape hides it ---------- */
function ghostReset(){clearTimeout(AI.ct);if(AI.cx){try{AI.cx.abort()}catch(e){}AI.cx=null}AI.gs='';AI.gk='';AI.gl=''}
function curLine(ta){if(ta.selectionStart!==ta.selectionEnd)return null;const v=ta.value,c=ta.selectionStart,le=v.indexOf('\n',c);if(c!==(le<0?v.length:le))return null;const ls=c?v.lastIndexOf('\n',c-1)+1:0;return{t:v.slice(ls,c).replace(/^\s*(?:\u2022\s?)?/,''),c}}
function ghostPaint(){const ta=$('#spt'),g=$('#spg'),ad=$('#gadd'),lv=$('#glive');if(!g)return;
if(!ta||!AI.gs){g.innerHTML='';if(ad)ad.hidden=true;if(lv&&lv.textContent)lv.textContent='';return}
const sb=Math.max(0,ta.offsetWidth-ta.clientWidth-2);g.style.paddingInlineEnd=sb?'calc(1rem + '+sb+'px)':'';const v=ta.value,c=ta.selectionStart;g.innerHTML=esc(v.slice(0,c))+'<span class="gs">'+esc(AI.gs)+'</span>'+esc(v.slice(c))+'\u200b';g.scrollTop=ta.scrollTop;if(ad)ad.hidden=false;
const m=G().fill(BW.ghostSay,{s:AI.gs.trim()});if(lv&&lv.textContent!==m)lv.textContent=m}
/* local: the end of a feature name (of the chosen services) that starts like the last words typed, after 3 letters */
function ghostLocal(t){if(t.length<3)return '';const b=B(),names=new Set(),have=new Set(GP().specs.map(x=>x.t.toLowerCase()));
for(const s of Object.keys(b.items||{})){const x=G().S[s];if(x)for(const m of [...x.core,...x.extra])names.add(TR(m))}
const lo=t.toLowerCase(),st=[0];for(let i=1;i<t.length;i++)if(t[i-1]===' ')st.push(i);
for(const i of st){const tail=lo.slice(i);if(tail.length<3)break;for(const n of names)if(n.length>tail.length&&n.toLowerCase().startsWith(tail)&&!have.has(n.toLowerCase()))return n.slice(tail.length)}return ''}
async function ghostAsk(ta,line){if(!AI.on||AI.off||AI.nc>=40||document.activeElement!==ta)return;const cur=curLine(ta);if(!cur||cur.t!==line)return;
AI.nc++;const b=B(),pt=GP(),ks=Object.keys(b.items||{}),mods=[...new Set(ks.flatMap(x=>Object.keys(b.items[x].mods||{})))].slice(0,16),prev=pt.specs.map(x=>x.t).filter(x=>x!==line).slice(-8),ctl=new AbortController();AI.cx=ctl;
const j=await specPost({mode:'complete',text:line,lang:AIL(),goal:pt.text.slice(0,500),types:ks.slice(0,8),mods,prev},6000,ctl);
if(AI.cx!==ctl)return;AI.cx=null;if(!j||typeof j.s!=='string'||!j.s.trim())return;
const c2=$('#spt');if(c2!==ta||document.activeElement!==ta)return;const k=curLine(ta);if(!k||k.t!==line)return;
let x=j.s;if(/\s$/.test(line))x=x.replace(/^\s+/,'');if(line.length+x.length>LIM.pt)x=x.slice(0,Math.max(0,LIM.pt-line.length));if(!x.trim())return;
AI.gs=x;AI.gk='c';AI.gl=line;ghostPaint()}
function ghostInput(e,ta){clearTimeout(AI.ct);if(AI.cx){try{AI.cx.abort()}catch(x){}AI.cx=null}AI.gs='';AI.gk='';
if(e&&e.isComposing){ghostPaint();return}
const ln=curLine(ta);if(!ln||ln.t.length<3||ln.t===AI.gdis){ghostPaint();return}
const loc=ghostLocal(ln.t);if(loc){AI.gs=loc;AI.gk='l';AI.gl=ln.t;ghostPaint();return}
ghostPaint();if(AI.on&&!AI.off&&AI.nc<40&&specUrl()&&Date.now()>=AI.until){const line=ln.t;AI.ct=setTimeout(()=>ghostAsk(ta,line),900)}}
function ghostAccept(ta){if(!AI.gs)return;const s=AI.gs,kind=AI.gk,v=ta.value,c=ta.selectionStart;
ta.value=v.slice(0,c)+s+v.slice(c);const p=c+s.length;ta.setSelectionRange(p,p);
const k=curLine(ta);AI.gdis=k?k.t:'';if(kind==='c'&&k)AI.cmark=k.t.replace(/\s+$/,'');
ghostReset();ghostPaint();ta.dispatchEvent(new Event('input',{bubbles:true}))}
function draftLines(){const b=B(),a=b.refine||{},ks=Object.keys(b.items),ln=[];
const fit=(pre,arr)=>{let o=pre,n=0;for(const x of arr){const nx=o+(n?', ':'')+x;if(nx.length>LIM.pt)break;o=nx;n++}return n?o:''};
if(ks.length)ln.push(fit('Services: ',ks.map(s=>CA().en(s))));
ks.forEach(s=>{const md=b.items[s].mods||{},nm=CA().en(s),e=Object.keys(md).filter(m=>md[m]===1),x=Object.keys(md).filter(m=>md[m]===2);if(e.length)ln.push(fit(`Essential features (${nm}): `,e));if(x.length)ln.push(fit(`Extra features (${nm}): `,x))});
const WH={customers:'Customers',staff:'Internal team',public:'The public',partners:'Partners and vendors'},LG={yes:'Yes',no:'No, open to everyone',maybe:'Not sure yet'};
if(WH[a.who])ln.push('Who will use it: '+WH[a.who]);if(LG[a.login])ln.push('Accounts: '+LG[a.login]);if(a.scale)ln.push('Expected users per month: '+a.scale);
const lg=[...new Set(ks.flatMap(s=>b.items[s].langs||[]))];if(lg.length)ln.push(fit('Languages: ',lg));if(ks.some(s=>b.items[s].rtl))ln.push('Right-to-left layout: yes');
return ln.filter(Boolean)}
function draftSpecs(){const pt=GP(),lab=l=>l.split(':')[0].toLowerCase().trim(),have=new Set(pt.specs.map(s=>lab(s.t))),add=draftLines().filter(l=>!have.has(lab(l)));let n=0;
for(const l of add){const sp=[...pt.specs,{t:l,m:'d'}];if(!SPLIM(sp))break;pt.specs=sp;n++}
if(!n){say(add.length?BW.specsFull:BW.draftNone);return}
setGoal(pt);BMSG=G().fill(BW.drafted,{n});keep(()=>zr('2'))}
/* "Write my specs": asks /spec (mode draft) when it may be on; anything but good lines falls back to the local template above, with no message to the client */
function draftBody(){const b=B(),pt=GP(),ks=Object.keys(b.items),seen=new Set(),mods=[];
for(const s of ks){const md=b.items[s].mods||{};for(const m of Object.keys(md)){const v=md[m];if((v===1||v===2)&&!seen.has(m+'|'+v)){seen.add(m+'|'+v);mods.push({name:m,v})}}}
const a=b.refine||{},ans={};for(const k of ['who','login','scale'])if(a[k])ans[k]=String(a[k]);
return{mode:'draft',lang:AIL(),goal:pt.text.slice(0,LIM.text),types:ks.slice(0,8),mods:mods.slice(0,30),answers:ans,notes:pt.specs.map(x=>x.t).slice(0,LIM.n)}}
function addAiLines(lines){const pt=GP(),key=v=>String(v).toLowerCase().replace(/\s+/g,' ').replace(/[.,;:!?\u060c\u061b\u2026\-\u2013\u2014]+$/g,'').trim(),have=new Set(pt.specs.map(x=>key(x.t)));let n=0;
for(const raw of lines){const t=String(raw==null?'':raw).replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,LIM.pt).trim();if(!t||have.has(key(t)))continue;
const sp=[...pt.specs,{t,m:'d'}];if(!SPLIM(sp))break;pt.specs=sp;have.add(key(t));n++}
if(n)setGoal(pt);return n}
async function draftNow(){if(AI.draft)return;const body=draftBody();
if(!specUrl()||AI.off||Date.now()<AI.until||!(body.goal.trim().length>=3||body.types.length||body.mods.length)){draftSpecs();return}
AI.draft=true;const rv=RV;say(BW.drafting);document.querySelectorAll('[data-draft]').forEach(x=>{x.disabled=true});
const j=await specPost(body,8000);AI.draft=false;document.querySelectorAll('[data-draft]').forEach(x=>{x.disabled=false});
if(rv!==RV||sent)return;
const n=j&&Array.isArray(j.lines)?addAiLines(j.lines):0;
if(STEP!==2)return;
if(n){BMSG=G().fill(BW.drafted,{n});keep(()=>zr('2'));return}
draftSpecs()}
/* ---------- checks, validation (one page: everything is checked when the visitor presses send) ---------- */
/* ---------- checks, validation (3 steps; everything is checked again when the client presses send) ---------- */
const hasStart=()=>!!(hasText()||B().project.intent||svcN());
const checks=()=>{ens();const b=B(),y=b.you,c=BL.checks,r=[[c[0],hasStart()],...(goalReq()?[[c[1],hasText()]]:[])];if(!acct)r.push([c[2],!!(y.name||'').trim()],[c[3],EM.test(y.email||'')],[c[4],!!y.consent]);return r};
const need=()=>{ens();const b=B(),y=b.you,p=b.project,e={};
if(!svcN()&&!(cuOn()&&!cuNeed())&&p.intent!=='unsure')e._types=BW.needSvc;
if(goalReq())e['project.goal']=BL.goalMiss;
if(cuNeed())e['project.custom']=CA().strings().cuNeed;
if(!acct){if(!(y.name||'').trim()||y.name.trim().length<2)e['you.name']=L.x.e.name;if(!EM.test(y.email||''))e['you.email']=L.x.e.email;if((y.country||'').trim()&&y.country.trim().length<2)e['you.country']=L.x.e.country;if((y.phone||'').trim()&&!PH.test(y.phone.trim()))e['you.phone']=BL.phoneBad;if(!y.consent)e['you.consent']=L.x.e.consent}
return e};
const errStep=k=>k==='project.goal'||k==='project.custom'?1:k==='_types'?2:3;
/* the first step that has an error; moves the client there */
function jumpErr(){const s=Math.min(...Object.keys(ferr).map(errStep));if(s!==STEP){STEP=s;BMSG='';rr(false)}}
function goStep(n){STEP=n;BMSG='';rr();const t=$('#bt');t&&t.scrollIntoView({block:'start',behavior:G().reduced?'auto':'smooth'})}
function onNext(){ens();errs=[];ferr={};const b=B(),p=b.project;
if(STEP===1){const text=GP().text.trim();
/* the assistant has not run yet: run it quietly, fill the services and the note, tell the team it was automatic */
if(text&&!noteOn()&&!svcN()){const a=CA().analyze(text);
if(a.level!=='empty'){if(a.custom){if(!b._cm){b._cm=1;G().save();keep(()=>zr('1'));paintAst();const q=$('#cq1');q&&q.focus();return}}
else{a.picks.forEach(r=>addSvc(r.slug));if(!p.intent&&a.intent)p.intent=a.intent;renewNote(['Suggested automatically: services were matched from the client\'s text when he pressed Next'])}}}
if(text&&!noteOn())renewNote();fixGoal()}
const e=need(),ks=Object.keys(e).filter(k=>errStep(k)<=STEP);
if(ks.length){ferr={};ks.forEach(k=>{ferr[k]=e[k]});errs=[L.x.e.step];jumpErr();showErrs();return}
goStep(STEP+1)}
/* re-draw only the sections that changed, so the spam-check widget and what the visitor is typing are never touched; keyboard focus stays on the same control */
const FK=['goal','sug','unsure','ahide','ref','ms','rmlang','fpick','frm','fretry','pick','fm','userec','fq','draft','topic','pack','ex','sclr','askas','cq','cpick','go','back','next'],Z={1:z1,2:z2,3:z3};
function keep(fn){const a=document.activeElement;let sel='';if(a&&a.dataset){for(const k of FK)if(a.dataset[k]!==undefined){sel=`[data-${k}="${CSS.escape(a.dataset[k])}"]`+(k==='ms'?`[data-v="${CSS.escape(a.dataset.v||'')}"]`:'');break}}fn();if(sel){const e=$(sel);e&&e.focus({preventScroll:true})}}
function zr(ids='123'){if(ids.includes('2'))ghostReset();for(const n of ids){const e=$('#z'+n);if(e)e.innerHTML=Z[n]()}paintAst();const sp0=$('#spt');sp0&&grow(sp0);const s=$('#sum');if(s)s.innerHTML=side();const q=$('#sumtxt');if(q)q.textContent=sumText('');if(!Object.keys(ferr).length&&errs.length===1&&errs[0]===L.x.e.step){errs=[];const m=$('#err');m&&(m.textContent='')}}
function showErrs(){keep(()=>zr('123'));const e=$('#err');if(e)e.textContent=errs.join(' · ');const f=$('#bp .fe')||$('[aria-invalid="true"]');if(f){f.scrollIntoView({block:'center',behavior:G().reduced?'auto':'smooth'});if(f.matches('input,textarea,select'))f.focus({preventScroll:true})}else if(e)e.scrollIntoView({block:'center'});const cq=$('#cq1[aria-invalid="true"]');if(cq)cq.focus({preventScroll:true})}
function errShow(){const e=$('#err');if(e){e.textContent=errs.join(' · ');e.scrollIntoView({block:'center'})}}
const pct=()=>{const c=checks();return Math.round(c.filter(x=>x[1]).length/c.length*100)};
const mustCount=()=>Object.values(B().items).reduce((n,i)=>n+Object.values(i.mods||{}).filter(v=>v===1).length,0);
function side(){const k=Object.keys(B().items);return `${prev()}<h3>${BL.mine}</h3>${k.length?`<ul class="m">${k.map(s=>`<li>${esc(G().S[s]?.name||s)}</li>`).join('')}</ul>`:`<p class="note">${BL.noTypes}</p>`}<p class="note">${esc(G().fill(BL.typesN,{n:k.length}))} · ${esc(G().fill(L.x.mustN,{n:mustCount()}))}</p><div class="meter" role="progressbar" aria-label="${esc(BL.mine)}" aria-valuenow="${pct()}" aria-valuemin="0" aria-valuemax="100"><i style="inline-size:${pct()}%"></i></div><p class="note">${esc(G().fill(BL.complete,{n:pct()}))}</p><button type="button" class="btn" data-reset>${BL.reset}</button>`}
/* ---------- summary text (always English, for the studio) ---------- */
function goalLines(label,g){const pt=gparts(g),o=[label+' '+pt.text.trim()];if(pt.specs.length)o.push('',BW.sumSpecs,...pt.specs.map(x=>'  \u2022 '+x.t+(x.m?SFX[x.m]:'')));if(pt.note)o.push('',BW.sumNote,pt.note);return o}
function sumText(ref){ens();const b=B(),y=b.you,p=b.project,gl=(BL.goals.find(g=>g[0]===p.intent)||[])[1]||'',o=[`${L.x.sum.title}${ref?' '+ref:''}`,'',`${L.x.sum.name} ${y.name||''}`,`${L.x.sum.email} ${y.email||''}`,...(y.company||y.role?[`${L.x.sum.company} ${y.company||'-'}${y.role?' ('+y.role+')':''}`]:[]),...(y.country?[`${L.x.sum.country} ${y.country}`]:[]),...(y.phone?[`${L.x.sum.phone} ${y.phone}`]:[]),'',...(gl?[`${L.x.sum.start} ${gl}`]:[]),...goalLines(L.x.sum.goal,p.goal),...(p.launch?[`${L.x.sum.timing} ${p.launch}`]:[]),...(p.custom?['',L.x.sum.custom,p.custom]:[]),'',L.x.sum.types];
if(!Object.keys(b.items).length)o.push(L.x.sum.none);
for(const [s,i] of Object.entries(b.items)){o.push(`- ${G().S[s]?.name||s}`);const m=Object.entries(i.mods||{});if(m.length)o.push('  '+L.x.sum.modules+' '+m.map(([k,v])=>TR(k)+' '+(v===1?L.x.sum.mustTag:L.x.sum.niceTag)).join(', '));if(i.threeD)o.push('  '+L.x.sum.threeD+' '+OL(i.threeD));if(i.text)o.push('  '+L.x.sum.notes+' '+i.text)}
return o.join('\n')}
const z4=()=>`<details class="more" data-t="_sum"><summary>${BL.seeFull}</summary><pre class="card cb" id="sumtxt" dir="auto" style="white-space:pre-wrap">${esc(sumText(''))}</pre></details>${sendArea()}`;

/* ---------- logo and pictures (phase 2) ----------
   The pictures stay in this page's memory (never in the saved draft). A visitor's pictures are sent AFTER the brief, with the reference and the one-time secret the API returns;
   a signed-in client's go up as soon as they are chosen. Everything goes through the CULMERA API into a private store; only our team sees them. */
const all=()=>[...(FILES.logo?[FILES.logo]:[]),...FILES.imgs],sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fname=e=>e.kind==='logo'?BF.logoL:G().fill(BF.imgL,{n:FILES.imgs.indexOf(e)+1});
const fst=e=>esc(BF.st[e.st]||'')+(e.err?' · '+esc(e.err):'');
const fRow=e=>`<li class="frow" data-fid="${e.id}">${e.url?`<img src="${esc(e.url)}" alt="" width="56" height="56" referrerpolicy="no-referrer">`:'<span class="fph"></span>'}<span class="fn">${esc(fname(e))}</span><span class="fs" data-st="${e.st}">${fst(e)}</span><button type="button" class="btn" data-frm="${e.id}" aria-label="${esc(G().fill(BF.removeAria,{name:fname(e)}))}">${esc(BF.remove)}</button></li>`;
function filesBox(){const n=FILES.imgs.length;
return `<fieldset class="fup"><legend>${esc(BF.h)}</legend><p class="note">${esc(BF.note)}</p><p class="note">${esc(BF.priv)} ${esc(BF.shrink)}</p><div class="drop" id="fdrop" role="group" aria-label="${esc(BF.dropAria)}"><button type="button" class="btn" data-fpick="logo">${esc(FILES.logo?BF.logoChange:BF.logoAdd)}</button> <button type="button" class="btn" data-fpick="image" ${n>=6?'disabled':''}>${esc(BF.imgAdd)} (${n}/6)</button> <span class="note">${esc(BF.drop)}</span></div><p class="note" id="fmsg" role="status" aria-live="polite">${esc(FMSG)}</p>${all().length?`<ul class="flist">${all().map(fRow).join('')}</ul>`:''}</fieldset>`}
const HEX=/^#[0-9A-F]{6}$/;
function prev(){const lg=FILES.logo,y=B().you||{},cn=String(y.company||(B().project||{}).company||'').trim();if(!lg&&!cn)return '';const cols=((lg&&lg.colors)||[]).filter(c=>HEX.test(c));
return `<div class="bprev"><h3>${esc(BF.prevH)}</h3><div class="pv" ${cols[0]?`style="--pa:${cols[0]}"`:''}>${lg&&lg.url?`<img src="${esc(lg.url)}" alt="${esc(BF.logoL)}" referrerpolicy="no-referrer">`:''}<b dir="auto">${esc(cn||BF.prevName)}</b></div>${cols.length?`<p class="sw" role="img" aria-label="${esc(BF.prevColors)}: ${cols.join(', ')}">${cols.map(c=>`<i style="background:${c}"></i>`).join('')}</p>`:''}<p class="note">${esc(BF.prevNote)}</p></div>`}
function fmsg(t){FMSG=t;const e=$('#fmsg');if(e)e.textContent=t}
function paintRow(e){document.querySelectorAll('[data-fid="'+e.id+'"]').forEach(li=>{const f=li.querySelector('.fs');if(f){f.innerHTML=fst(e);f.dataset.st=e.st}})
const sm=$('#fdmsg');if(sm&&sent)sm.textContent=doneMsg();const rb=$('[data-fretry]');if(rb)rb.hidden=!all().some(x=>x.st==='failed')}
const errT=r=>{const c=r.j&&r.j.code,E=BF.e;return r.status===0?E.net:r.status===422?E.type:r.status===413?E.big:c==='limit'?E.limit:c==='locked'?E.locked:E.srv};
/* one addFiles at a time: the limit is checked before AND after the (slow) prepare, so two picks / a drop at once can never pass 6 */
let FQ=Promise.resolve(),FGEN=0;
const addFiles=(list,kind)=>{const p=FQ.then(()=>addFiles1(list,kind));FQ=p.catch(()=>{});return p};
async function addFiles1(list,kind){const fl=[...list];if(!fl.length||!CF())return;let msg='',n=0;const gen=FGEN;
for(const f of kind==='logo'?fl.slice(0,1):fl){if(kind==='image'&&FILES.imgs.length>=6){msg=BF.e.max;break}
const r=await CF().prepare(f,kind);if(!r.ok){msg=BF.e[r.why==='size'?'size':r.why==='big'?'big':r.why==='type'?'type':'decode'];continue}
if(gen!==FGEN){try{URL.revokeObjectURL(r.url)}catch(x){}return}
if(kind==='image'&&FILES.imgs.length>=6){try{URL.revokeObjectURL(r.url)}catch(x){}msg=BF.e.max;break}
const e={id:'f'+(++FSEQ),kind,blob:r.blob,mime:r.mime,url:r.url,colors:r.colors,st:'ready',err:'',remote:null};
if(kind==='logo'){if(FILES.logo&&FILES.logo.url&&!FILES.logo.remote)URL.revokeObjectURL(FILES.logo.url);FILES.logo=e}else FILES.imgs.push(e);n++}
FMSG=msg||(n?G().fill(BF.added,{n}):'');keep(()=>zr('2'));if(acct&&acct.role==='client')upAcct()}
function pickFiles(kind){if(!CF())return;const i=document.createElement('input');i.type='file';i.accept='image/jpeg,image/png,image/webp';i.multiple=kind==='image';i.style.display='none';document.body.appendChild(i);
i.addEventListener('change',()=>{const l=[...i.files];i.remove();addFiles(l,kind)});i.addEventListener('cancel',()=>i.remove());i.click()}
const bearer=async()=>{const s=await AU().session();return s?{bearer:s.access_token}:null};
async function rmFile(id){const e=all().find(x=>x.id===id);if(!e)return;
if(e.remote){const a=acct&&acct.role==='client'?await bearer():sent&&sent.up?{token:sent.up}:null;if(!a){fmsg(BF.e.srv);return}
const r=await CF().remove(a,e.remote,acct&&acct.role==='client'?acct.ref:undefined);if(!r.ok&&r.status!==404){fmsg(BF.e.srv);return}}
if(e.url&&!e.remote||e.blob)try{URL.revokeObjectURL(e.url)}catch(x){}
if(FILES.logo===e)FILES.logo=null;else FILES.imgs=FILES.imgs.filter(x=>x!==e);
fmsg(BF.removed);if(sent){const l=document.querySelector('#fdone');if(l)l.outerHTML=doneFiles()}else keep(()=>zr('2'));const sm=$('#fdmsg');if(sm&&sent)sm.textContent=doneMsg()}
function clearFiles(){FGEN++;for(const e of all())if(e.blob){try{URL.revokeObjectURL(e.url)}catch(x){}}FILES={logo:null,imgs:[]};FMSG=''}
async function upOne(e,a,ref){e.st='up';e.err='';paintRow(e);const r=await CF().send(a,ref,e.kind,e.blob);
if(r.ok&&r.j.file){e.st='sent';e.remote=r.j.file.id;e.err=''}else{e.st='failed';e.err=errT(r)}paintRow(e);return e.st==='sent'}
/* a signed-in client: make sure the draft exists (the pictures belong to it), then send what is ready, one at a time */
async function ensureAcctBrief(){while(sv.flight)await sleep(100);if(acct.id&&acct.ref)return true;fmsg(BF.wait);const s=await AU().session();if(!s)return false;
const ans=toAnswers(),r=await AU().restW('client_briefs',s,{prefer:'return=representation',body:{client_id:acct.uid,status:'draft',answers:ans,selected_types:Object.keys(ans.items),locale:pickLoc()}});
if(!(r.ok&&Array.isArray(r.data)&&r.data[0]))return false;acct.id=r.data[0].id;acct.ref=r.data[0].ref;fmsg('');return true}
async function upAcct(){if(FUP){while(FUP)await sleep(100);}FUP=true;try{if(!all().some(e=>e.st==='ready'))return;
if(!(await ensureAcctBrief())){for(const e of all())if(e.st==='ready'){e.st='failed';e.err=BF.e.srv;paintRow(e)}return}
for(const e of all()){if(e.st!=='ready')continue;const a=await bearer();if(!a){e.st='failed';e.err=BF.e.srv;paintRow(e);continue}await upOne(e,a,acct.ref)}}finally{FUP=false}}
/* pictures already stored for this brief (a draft opened again): signed links, redrawn when they run out */
let lrAt=0;
async function loadRemote(){if(!acct||acct.role!=='client'||!acct.ref||!CF()||Date.now()-lrAt<4000)return;lrAt=Date.now();const a=await bearer();if(!a)return;const r=await CF().list(a,acct.ref);if(!r.ok||!Array.isArray(r.j.files))return;
const byId=new Map(all().filter(e=>e.remote).map(e=>[e.remote,e])),keepL=all().filter(e=>!e.remote);let logo=null,imgs=[];
for(const f of r.j.files){let e=byId.get(f.id);if(!e)e={id:'f'+(++FSEQ),kind:f.kind,blob:null,mime:f.mime,url:f.url,colors:[],st:'sent',err:'',remote:f.id};else if(!e.blob)e.url=f.url;if(f.kind==='logo')logo=e;else imgs.push(e)}
for(const e of keepL){if(e.kind==='logo'){if(!logo)logo=e}else imgs.push(e)}FILES={logo,imgs:imgs.slice(0,6)};if($('#bp')&&!sent)keep(()=>zr('2'))}
/* a visitor: after the brief is saved */
function doneMsg(){const a=all();return a.some(e=>e.st==='up'||e.st==='ready')?BF.keep:a.some(e=>e.st==='failed')?BF.some:BF.all}
function doneFiles(){if(!sent||!sent.saved||!all().length)return '';return `<div id="fdone" class="fup"><h2 class="h2s">${esc(BF.doneH)}</h2>${sent.up?'':`<p class="err" role="alert">${esc(BF.noUp)}</p>`}<ul class="flist">${all().map(fRow).join('')}</ul><p class="note" id="fdmsg" role="status" aria-live="polite">${esc(sent.up?doneMsg():'')}</p><p><button type="button" class="btn" data-fretry ${all().some(e=>e.st==='failed')?'':'hidden'}>${esc(BF.retry)}</button></p></div>`}
async function upVisitor(){if(FUP)return;FUP=true;try{for(const e of all()){if(e.st==='sent')continue;e.st='ready'}
for(const e of all())if(e.st==='ready')await upOne(e,{token:sent.up},sent.ref)}finally{FUP=false}const sm=$('#fdmsg');if(sm)sm.textContent=doneMsg()}
function afterSend(){if(!sent||!sent.saved||!all().length)return;if(!sent.up){for(const e of all()){e.st='failed';e.err=''}const b=$('[data-fretry]');if(b)b.hidden=true;return}upVisitor()}
function retryFiles(){if(sent&&sent.up)upVisitor();else if(acct&&acct.role==='client'){for(const e of all())if(e.st==='failed')e.st='ready';upAcct()}}
document.addEventListener('dragover',e=>{const z=e.target.closest&&e.target.closest('#fdrop');if(z){e.preventDefault();z.classList.add('over')}});
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('#fdrop');if(z)z.classList.remove('over')});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('#fdrop');if(!z)return;e.preventDefault();z.classList.remove('over');addFiles(e.dataTransfer?e.dataTransfer.files:[],'image')});
document.addEventListener('error',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&t.closest&&t.closest('.frow')&&!t.dataset.rt){t.dataset.rt='1';lrAt=0;loadRemote()}},true);
/* ---------- result screens ---------- */
function done(){const r=sent,ref=r.ref||'',em=C().email;const sub=encodeURIComponent(G().fill(L.x.sum.subject,{ref:ref||L.x.sum.unsaved,company:B().you.company||B().you.name||''})),body=encodeURIComponent(sumText(ref).slice(0,1500)+'\n\n'+L.x.sum.attach);
const why=r.reason==='offline'?L.offline:r.reason==='config'?L.notConnected:BL.serverErr;
const acts=`<p style="display:flex;gap:.8rem;flex-wrap:wrap;max-inline-size:none">${r.saved?'':`<button type="button" class="btn p" data-retry>${BL.retry}</button>`}<a class="btn ${r.saved?'p':''}" href="mailto:${esc(em)}?subject=${sub}&body=${body}">${BL.emailBrief}</a> <button type="button" class="btn" data-act="pdf">${BL.pdf}</button></p><p class="note" id="amsg" aria-live="polite">${r.saved?BL.pdfHint:BL.pdfHintFail}</p>`;
return `<section class="wrap pad tight hdrline done" style="max-inline-size:960px"><h1 class="h1s" tabindex="-1" id="dh">${r.saved?BL.doneH:BL.failH}</h1>${r.saved?`<p class="lead-p">${BL.doneP}</p><p class="note" style="margin-block-end:.2rem">${BL.refNo}</p><div class="ref" dir="ltr" aria-label="${esc(BL.refNo)} ${esc(ref)}">${esc(ref)}</div><p>${r.client==='sent'?BL.confirmSent:BL.confirmNone}</p>${doneFiles()}<h2 class="h2s">${BL.nextH}</h2><ol class="next">${BL.nextSteps.map(s=>`<li><b>${s[0]}</b>${s[1]}</li>`).join('')}</ol><h2 class="h2s">${BL.contactH}</h2><p>${BL.contactP.replace('{email}',`<a href="mailto:${esc(em)}">${esc(em)}</a>`)}</p>`:`<p class="err errsum" role="alert">${esc(why)} ${esc(L.notSaved)}</p>`}${acts}<button type="button" class="btn" data-reset>${BL.newBrief}</button></section>`}
function lay(){ens();if(sent)return sent.acct?doneAcct():done();const gate=gateView();if(gate)return gate;
const n=STEP,pc=Math.round(n/3*100),so=esc(G().fill(BL.stepOf,{n,t:3}));
const main=`<p class="bwstep" id="bws">${so}</p><div class="meter bwm" role="progressbar" aria-label="${so}" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><i style="inline-size:${pc}%"></i></div><h2 class="bsh bwh" id="bh" tabindex="-1">${esc(BW.steps[n-1])}</h2><div id="bwast">${astCard()}</div><div id="z${n}">${Z[n]()}</div>${n===3?`<section class="bs" id="z4" aria-label="${esc(BL.send)}">${z4()}</section>`:`<p class="err" id="err" role="alert">${errs.map(esc).join(' \u00B7 ')}</p>`}<div class="bwnav">${n>1?`<button type="button" class="btn" data-back>${esc(BL.back)}</button>`:''}${n<3?`<button type="button" class="btn p" data-next>${esc(BL.nextBtn)}</button>`:''}</div>`;
return `<section class="wrap pad tight hdrline" id="bp"><h1 class="h1s" id="bt" tabindex="-1">${BL.title}</h1>${top()}${banner&&!signed()?`<div class="card cb" role="status" style="margin-block-end:1.5rem"><p>${BL.resume}</p><button type="button" class="btn" data-resume>${BL.continue}</button> <button type="button" class="btn" data-reset>${BL.startOver}</button></div>`:''}<p class="lead-p bwo">${esc(BW.open)}</p><p class="note">${BL.required}</p><div class="bl one"><div class="bmain">${main}</div><aside class="sum" id="sum" aria-label="${esc(BL.mine)}">${side()}</aside></div><datalist id="dl-lang">${LANGS.map(l=>`<option value="${l}">`).join('')}</datalist></section>`}
const rr=(f=true)=>{ghostReset();const a=$('#app');a.innerHTML=lay();if(f){const h=$('#bh')||$('#dh')||$('#bt');h&&h.focus({preventScroll:true})}const sp=$('#spt');sp&&grow(sp);G().upd();if(!sent&&!signed()&&STEP===3)tsRender('#ts')};
/* ---------- spam check ---------- */
let tsId=null;
function tsRender(sel){if(!C().turnstileSiteKey||!$(sel))return;const go=()=>{const e=$(sel);if(!e||e.dataset.r||!window.turnstile)return;e.dataset.r=1;try{tsId=turnstile.render(sel,{sitekey:C().turnstileSiteKey,theme:'dark',language:((window.LANGS||{})[L.lang]||{}).ts||'en'})}catch(x){}};if(window.turnstile)return go();if(!window.__tsl){window.__tsl=1;const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>go();document.head.appendChild(s)}else{const t=setInterval(()=>{if(window.turnstile){clearInterval(t);go()}},200);setTimeout(()=>clearInterval(t),15000)}}
const tsToken=()=>{try{return window.turnstile&&tsId!=null?(turnstile.getResponse(tsId)||''):''}catch(e){return ''}};
const tsReset=()=>{try{window.turnstile&&tsId!=null&&turnstile.reset(tsId)}catch(e){}};
function srcOf(m){ens();const b=B(),x=m||{you:b.you,project:b.project,items:b.items},it=x.items;return{y:x.you||{},p:x.project||{},ents:(Array.isArray(it)?it.filter(i=>i&&typeof i==='object').map(i=>[i.slug,i]):Object.entries(it||{})).filter(e=>e[0])}}
function pdfDoc(ref,m,full){const {y,p,ents}=srcOf(m),S=L.x.sum,lb=k=>String(S[k]||'').replace(/[:：]\s*$/,''),gl=(BL.goals.find(g=>g[0]===p.intent)||[])[1]||'',gp=gparts(p.goal),goal=gp.text.trim(),
dt=(()=>{try{return new Date().toLocaleDateString(L.lang==='ar'?'ar-EG-u-nu-latn':L.lang,{day:'numeric',month:'long',year:'numeric'})}catch(e){return new Date().toISOString().slice(0,10)}})(),
row=(k,v,ltr)=>v?`<div class="f"><span>${esc(lb(k))}</span><b${ltr?' dir="ltr"':' dir="auto"'}>${esc(v)}</b></div>`:'',
mark='<svg width="40" height="40" viewBox="0 0 32 32"><path d="M6 27 16 7l10 20" fill="none" stroke="#B08D4C" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 30V3M13.2 6 16 3l2.8 3" fill="none" stroke="#B08D4C" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
items=ents.map(([sl,i])=>{const m=Object.entries(i.mods||{});return `<div class="svc"><h3>${esc(G().S[sl]?.name||sl)}</h3>${m.length?`<p class="mods"><span class="lab">${esc(lb('modules'))}</span> ${m.map(([k,v])=>`<i class="${v===1?'must':'nice'}">${esc(TR(k))} <small>${esc(v===1?S.mustTag:S.niceTag)}</small></i>`).join('')}</p>`:''}${i.threeD?`<p><span class="lab">${esc(lb('threeD'))}</span> ${esc(OL(i.threeD))}</p>`:''}${i.text?`<p><span class="lab">${esc(lb('notes'))}</span> <span dir="auto">${esc(i.text)}</span></p>`:''}</div>`}).join('')||`<p class="none">${esc(String(S.none||'').replace(/^-\s*/,''))}</p>`,
css='@page{size:A4;margin:14mm 15mm}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:13px/1.65 system-ui,"Segoe UI",Tahoma,Arial,sans-serif;color:#1b1b1f;margin:0}'
+'.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-block-end:14px;border-block-end:2px solid #B08D4C}.brand{display:flex;align-items:center;gap:12px}.wm b{display:block;font:600 24px Georgia,"Times New Roman",serif;letter-spacing:.3em;color:#14141a;line-height:1}.wm small{display:block;font-size:10px;letter-spacing:.5em;color:#B08D4C;margin-block-start:5px;text-transform:lowercase}[dir=rtl] .wm b,[dir=rtl] .wm small{letter-spacing:.12em}'
+'.meta{text-align:end;font-size:11px;color:#6b6b73;line-height:1.5}.meta b{display:block;font-size:13px;color:#14141a;letter-spacing:.04em}'
+'h1{font:600 22px Georgia,"Times New Roman",serif;margin:22px 0 2px;color:#14141a}.for{margin:0 0 18px;color:#6b6b73;font-size:13px}.for b{color:#14141a}'
+'h2{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#B08D4C;margin:20px 0 8px;padding-block-end:5px;border-block-end:1px solid #e6e1d6}[dir=rtl] h2{letter-spacing:0;font-size:13px}'
+'.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 22px}.f{display:flex;flex-direction:column;padding:6px 0;border-block-end:1px dotted #e0e0e4;break-inside:avoid}.f span{font-size:10.5px;color:#7a7a83}.f b{font-weight:600;overflow-wrap:anywhere}'
+'.goal{white-space:pre-wrap;overflow-wrap:anywhere;background:#faf8f3;border-inline-start:3px solid #B08D4C;padding:10px 14px;border-radius:4px;margin:0 0 10px}.lab{color:#7a7a83;font-size:11px}.specs{margin:0 0 10px;padding-inline-start:20px}.specs li{margin:3px 0}.specs small{color:#7a7a83;font-size:10px}'
+'.svc{border:1px solid #e6e1d6;border-radius:6px;padding:10px 14px;margin-block-end:8px;break-inside:avoid}.svc h3{margin:0 0 4px;font-size:14px;color:#14141a}.svc p{margin:3px 0}.mods i{font-style:normal;display:inline-block;margin:2px 3px;padding:1px 9px;border-radius:99px;font-size:11.5px;border:1px solid #d8d2c2}.mods i.must{background:#f3ead7;border-color:#B08D4C}.mods small{color:#7a7a83;font-size:10px}.none{color:#6b6b73}'
+'.foot{margin-block-start:26px;padding-block-start:10px;border-block-start:1px solid #e6e1d6;font-size:10.5px;color:#7a7a83;display:flex;justify-content:space-between;gap:12px}';
return '<!doctype html><html lang="'+esc(L.lang)+'" dir="'+esc(document.documentElement.dir||'ltr')+'"><head><meta charset="utf-8"><title>'+esc((C().brand||'CULMERA')+'-brief-'+(ref||'draft'))+'</title><style>'+css+'</style></head><body>'
+'<header class="top"><div class="brand">'+mark+'<div class="wm"><b>'+esc(C().brand||'CULMERA')+'</b><small>'+esc(C().sub||'solutions')+'</small></div></div><div class="meta">'+(ref?'<b dir="ltr">'+esc(ref)+'</b>':'')+esc(dt)+'</div></header>'
+'<h1>'+esc(S.title)+'</h1>'+(y.company||y.name?'<p class="for">'+esc(lb('company'))+': <b dir="auto">'+esc(y.company||y.name)+'</b></p>':'')
+'<div class="grid" style="margin-block-start:6px">'+row('name',y.name)+row('email',y.email,1)+row('company',(y.company||'')+(y.role?' ('+y.role+')':''))+row('country',y.country)+row('phone',y.phone,1)+'</div>'
+'<h2>'+esc(lb('goal'))+'</h2>'+(gl?'<div class="grid">'+row('start',gl)+row('timing',p.launch)+'</div>':(p.launch?'<div class="grid">'+row('timing',p.launch)+'</div>':''))+(goal?'<p class="goal" dir="auto">'+esc(goal)+'</p>':'')+(gp.specs.length?'<h2>'+esc(String(BW.sumSpecs).replace(/[:：]\s*$/,''))+'</h2><ul class="specs">'+gp.specs.map(x=>'<li dir="auto">'+esc(x.t)+(full&&x.m?' <small>'+esc(BW.tagAsst)+'</small>':'')+'</li>').join('')+'</ul>':'')+(full&&gp.note?'<p class="goal" dir="auto">'+esc(gp.note)+'</p>':'')
+(String(p.custom||'').trim()?'<h2>'+esc(lb('custom'))+'</h2><p class="goal" dir="auto">'+esc(String(p.custom).trim())+'</p>':'')
+'<h2>'+esc(lb('types'))+'</h2>'+items
+'<div class="foot"><span>'+esc(C().brand||'CULMERA')+' · '+esc(C().email||'')+'</span><span dir="ltr">'+esc(ref||'')+'</span></div></body></html>'}
function pdf(ref,m,full){const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;inline-size:0;block-size:0;border:0;opacity:0';document.body.appendChild(f);const w=f.contentWindow,d=w.document;d.open();d.write(pdfDoc(ref,m,full));d.close();w.onafterprint=()=>f.remove();setTimeout(()=>{try{w.focus();w.print()}catch(e){f.remove()}},300);setTimeout(()=>f.remove(),120000)}
function textFrom(ref,m){const {y,p,ents}=srcOf(m),S=L.x.sum,gl=(BL.goals.find(g=>g[0]===p.intent)||[])[1]||'',o=[`${S.title}${ref?' '+ref:''}`,'',`${S.name} ${y.name||''}`,`${S.email} ${y.email||''}`,...(y.company||y.role?[`${S.company} ${y.company||'-'}${y.role?' ('+y.role+')':''}`]:[]),...(y.country?[`${S.country} ${y.country}`]:[]),...(y.phone?[`${S.phone} ${y.phone}`]:[]),'',...(gl?[`${S.start} ${gl}`]:[]),...goalLines(S.goal,p.goal),...(p.launch?[`${S.timing} ${p.launch}`]:[]),...(p.custom?['',S.custom,p.custom]:[]),'',S.types];
if(!ents.length)o.push(S.none);
for(const [sl,i] of ents){o.push(`- ${G().S[sl]?.name||sl}`);const mm=Object.entries(i.mods||{});if(mm.length)o.push('  '+S.modules+' '+mm.map(([k,v])=>TR(k)+' '+(v===1?S.mustTag:S.niceTag)).join(', '));if(i.threeD)o.push('  '+S.threeD+' '+OL(i.threeD));if(i.text)o.push('  '+S.notes+' '+i.text)}
return o.join('\n')}
/* for the Founder's screens (js/team.js): same PDF layout and same text, built from a saved brief. The model has the same shape as the visitor's own state. */
window.CulmeraBriefDoc={pdf:(ref,m)=>pdf(ref,m,true),text:(ref,m)=>textFrom(ref,m),
fromPayload:(p,row)=>{p=p&&typeof p==='object'?p:{};row=row||{};return{you:{name:row.name,email:row.email,company:row.company,country:row.country,role:p.role,phone:p.phone},project:p.project||{},items:Array.isArray(p.items)?p.items:[]}},
fromAnswers:(a,row)=>{a=a&&typeof a==='object'?a:{};row=row||{};return{you:{name:row.name,email:row.email,company:row.company,country:row.country,role:row.role,phone:row.phone},project:{...(a.refine||{}),...(a.project||{})},items:a.items||{}}}};
/* ---------- API: a save is only reported when the API confirms it ---------- */
const apiReady=()=>{const u=C().api;return !!u&&!/\.example(\/|$)/.test(u)};
async function postApi(b){if(!apiReady())return{ok:false,reason:'config'};const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
try{const r=await fetch(C().api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal:c.signal}),j=await r.json().catch(()=>null);
if(r.ok&&j&&j.ok===true&&j.saved===true&&/^(BR|CT)-[A-Z0-9]{6}$/.test(String(j.ref||'')))return{ok:true,j};
const fixable=r.status===400||r.status===429||r.status===413;return{ok:false,reason:fixable?'fixable':'server',error:j&&typeof j.error==='string'?j.error:''}}
catch(e){return{ok:false,reason:'offline'}}finally{clearTimeout(t)}}
/* the Partner / Director whose link brought this visitor (js/auth.js stores it): sent with the brief, the database decides who it is */
const refCode=()=>{let v='';try{v=sessionStorage.getItem('culmera.ref')||''}catch(e){}try{v=v||localStorage.getItem('culmera.ref')||''}catch(e){}return /^[A-Z0-9-]{3,20}$/.test(v)?v:''};
async function send(btn){fixGoal();errs=[];ferr=need();
if(Object.keys(ferr).length){errs=[L.x.e.step];jumpErr();showErrs();return}
const tk=tsToken();if(C().turnstileSiteKey&&!tk){errs=[BL.tsMissing];errShow();return}
busy=true;btn.disabled=true;btn.textContent=BL.sending;
const b=B(),y=b.you,items=Object.entries(b.items).map(([slug,i])=>({slug,...i,refs:[i.r0,i.r1,i.r2].filter(Boolean)}));
const res=await postApi({type:'brief',...(refCode()?{partner_code:refCode()}:{}),website:y.website||'',elapsed:Math.round((Date.now()-T0)/1000),turnstile:tk,name:y.name,email:y.email,company:y.company||'',role:y.role,country:y.country||'',phone:y.phone,timezone:tz(),locale:L.lang,project:{...b.project,company:b.project.company||y.company||''},items});
busy=false;
if(res.ok){const n=(res.j.notifications||{});sent={saved:true,ref:res.j.ref,client:n.client,up:res.j.upload&&/^[0-9a-f]{64}$/.test(String(res.j.upload.token||''))?res.j.upload.token:null};rr();afterSend();return}
if(res.reason==='fixable'){btn.disabled=false;btn.textContent=BL.send;errs=[res.error||BL.serverErr];tsReset();errShow();return}
sent={saved:false,reason:res.reason};rr()}

/* ---------- signed-in clients: autosaving brief (Phase 3, step 2) ----------
   Working copy = the same draft object the public wizard uses (G().B). Saved to public.client_briefs through the user's own token,
   so access rules decides what is allowed. Answers are stored as slugs and option values, which are identical in every language. */
const AU=()=>window.CulmeraAuth,PB=L.pb,enc=encodeURIComponent,signed=()=>!!(AU()&&AU().has());
const SYNC='culmera.brief.sync',LOCALES=['en','fr','de','ar'],pickLoc=()=>LOCALES.includes(L.lang)?L.lang:'en';
const lget=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lset=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const hash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return String(h)};
let sv={st:'idle',at:null,t:null,pend:false,flight:false,tries:0};
/* whitelist + trim: used both when saving and when loading, so stored data is always clean */
const TS=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'',IN=(v,a)=>typeof v==='string'&&a.includes(v),AIN=(v,a)=>Array.isArray(v)?[...new Set(v.filter(x=>IN(x,a)))]:[];
function cleanItem(s,i){const t=G().S[s],mods=new Set([...t.core,...t.extra]),o={},m={};
for(const [k,v] of Object.entries(i.mods||{}))if(mods.has(k)&&(v===1||v===2))m[k]=v;if(Object.keys(m).length)o.mods=m;
const A=(k,a)=>{const x=AIN(i[k],a);if(x.length)o[k]=x},S=(k,n)=>{const x=TS(i[k],n);if(x)o[k]=x};
A('users',O.users);if(IN(i.scale,O.scale))o.scale=i.scale;A('have',O.have);S('haveLinks',300);A('integ',O.integ);S('integOther',300);
const lg=Array.isArray(i.langs)?[...new Set(i.langs.map(x=>TS(x,60)).filter(Boolean))].slice(0,70):[];if(lg.length)o.langs=lg;
if(i.rtl)o.rtl=true;S('countries',300);if(IN(i.threeD,O.threeD))o.threeD=i.threeD;A('mood',O.mood);['r0','r1','r2'].forEach(k=>S(k,500));S('avoid',300);S('text',2000);return o}
function clean(a){a=a&&typeof a==='object'?a:{};const p=a.project||{},r=a.refine||{},pr={},rf={};
if(IN(p.intent,O.intents))pr.intent=p.intent;if(typeof p.launch==='string'&&p.launch.length<=60&&(LRE.test(p.launch)||p.launch==='No fixed timeline'||IN(p.launch,O.launch)))pr.launch=p.launch;
[['goal',3300],['custom',1500],['industry',160],['success',400],['systems',400]].forEach(([k,n])=>{const x=TS(p[k],n);if(x)pr[k]=x});const st=TS(String(p.stake??''),4);if(/^[1-9]\d{0,2}$/.test(st))pr.stake=st;
if(IN(r.who,BL.who.map(x=>x[0])))rf.who=r.who;if(IN(r.scale,O.scale))rf.scale=r.scale;if(IN(r.login,BL.login.map(x=>x[0])))rf.login=r.login;
const items={};for(const [s,i] of Object.entries(a.items||{}))if(G().S[s]&&i&&typeof i==='object')items[s]=cleanItem(s,i);return{project:pr,refine:rf,items}}
const toAnswers=()=>{ens();const b=B();return{v:1,...clean({project:b.project,refine:b.refine,items:b.items})}};
const apply=c=>{const b=B();b.project=c.project;b.refine=c.refine;b.items=c.items;G().rawSave()};
const merge=(srv,loc)=>({project:{...loc.project,...srv.project},refine:{...loc.refine,...srv.refine},items:{...loc.items,...srv.items}});
const mark=id=>lset(SYNC,JSON.stringify({id,h:hash(JSON.stringify(toAnswers()))}));
const fillYou=()=>{if(!acct||!acct.me)return;const b=B();b.you={name:acct.me.name,email:acct.me.email,company:acct.me.company,country:acct.me.country,phone:acct.me.phone||'',consent:true}};
/* ---------- status line and saving ---------- */
const svText=()=>sv.st==='saving'?PB.saving:sv.st==='saved'&&sv.at?G().fill(PB.savedAt,{t:new Intl.DateTimeFormat(L.locale,{timeStyle:'short'}).format(sv.at)}):sv.st==='error'?(sv.big?PB.big:PB.notSaved):'';
function setSv(st,x){sv.st=st;if(st!=='error')sv.big=false;Object.assign(sv,x||{});const e=$('#svst'),b=$('#svretry');if(e)e.textContent=svText();if(b)b.hidden=sv.st!=='error'||!!sv.big}
function queueSave(){if(!acct||acct.role!=='client'||acct.locked)return;sv.pend=true;clearTimeout(sv.t);sv.t=setTimeout(flush,1200);setSv('saving')}
async function flush(){if(!acct||acct.role!=='client'||acct.locked||sv.flight||!sv.pend)return;
const ans=toAnswers(),js=JSON.stringify(ans);if(js.length>190000){sv.pend=false;setSv('error',{big:true});return}
if(!acct.id&&!Object.keys(ans.items).length&&!Object.keys(ans.project).length&&!Object.keys(ans.refine).length){sv.pend=false;setSv('idle');return}
sv.flight=true;sv.pend=false;const s=await AU().session();if(!s){sv.flight=false;sv.pend=true;setSv('error');return}
const body={answers:ans,selected_types:Object.keys(ans.items),locale:pickLoc()},ka=document.hidden&&js.length<60000;
const r=acct.id?await AU().restW('client_briefs?id=eq.'+enc(acct.id),s,{method:'PATCH',prefer:'return=representation',body,keepalive:ka}):await AU().restW('client_briefs',s,{method:'POST',prefer:'return=representation',body:{client_id:acct.uid,status:'draft',...body},keepalive:ka});
sv.flight=false;
if(r.ok&&Array.isArray(r.data)&&r.data[0]){const row=r.data[0];acct.id=row.id;acct.ref=row.ref;acct.status=row.status;lset(SYNC,JSON.stringify({id:row.id,h:hash(js)}));sv.tries=0;sv.zero=0;sv.at=new Date();setSv(sv.pend?'saving':'saved');if(sv.pend)sv.t=setTimeout(flush,300);return}
if(r.ok){/* nothing updated: the team has moved this brief on, so the database no longer lets the client edit it */sv.zero=(sv.zero||0)+1;sv.pend=false;if(sv.zero>2){setSv('error');return}await initAcct();return}
sv.pend=true;sv.tries++;setSv('error');if(sv.tries<=4)sv.t=setTimeout(flush,Math.min(30000,2000*2**sv.tries))}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&acct&&sv.pend){clearTimeout(sv.t);flush()}});
addEventListener('online',()=>{if(acct&&sv.pend){sv.tries=0;flush()}});
/* ---------- loading the account, the brief, and reconciling with this device ---------- */
async function initAcct(){const s=await AU().session();if(!s){if(signed()){acct={err:true,uid:null};if($('#bp'))rr(false)}else{acct=null;if(/^#\/?brief/.test(location.hash))location.hash='#/signin'}return}
const uid=s.user.id,rest=p=>AU().rest(p,s);
const pr=await rest('profiles?select=full_name,role,status,email&id=eq.'+enc(uid));
if(!pr.ok||!pr.data[0]){acct={err:true,uid};if($('#bp'))rr(false);return}
const me=pr.data[0];if(me.status!=='active'){await AU().signOut();location.hash='#/signin';location.reload();return}
if(me.role!=='client'){acct={uid,role:me.role,staff:true};if($('#bp'))rr(false);return}
const NEWF=lget('culmera.brief.new')==='1';if(NEWF)lset('culmera.brief.new',null);
const BQ='client_briefs?select=id,ref,status,answers,updated_at,submitted_at&order=updated_at.desc&limit=1';
const [cl,br]=await Promise.all([rest('clients?select=company,country,phone&profile_id=eq.'+enc(uid)),rest(BQ+'&status='+(NEWF?'eq.draft':'in.(draft,submitted)'))]);
if(br.ok&&!br.data[0]&&!NEWF){const b2=await rest(BQ);if(b2.ok)br.data=b2.data}
if(!br.ok){acct={err:true,uid};if($('#bp'))rr(false);return}
const c=(cl.ok&&cl.data[0])||{},b0=br.data[0]||null;
acct={uid,role:'client',me:{name:me.full_name||'',email:me.email||s.user.email||'',company:c.company||'',country:c.country||'',phone:c.phone||''},id:null,ref:null,status:null,locked:false,submittedAt:null};
if(!G().rawSave){const raw=G().save;G().rawSave=raw;G().save=()=>{raw();queueSave()}}
ens();fillYou();banner=false;
const loc=toAnswers(),lh=hash(JSON.stringify(loc)),hasLoc=Object.keys(loc.items).length||loc.project.intent||loc.project.goal;
let mk=null;try{mk=JSON.parse(lget(SYNC)||'null')}catch(e){}
if(!b0){if(NEWF){startNew();return}if(hasLoc)queueSave()}
else{acct.id=b0.id;acct.ref=b0.ref;acct.status=b0.status;acct.submittedAt=b0.submitted_at;const srv=clean(b0.answers);
if(!['draft','submitted'].includes(b0.status)){acct.locked=true;apply(srv);mark(b0.id)}
else if(mk&&mk.id===b0.id){if(mk.h!==lh)queueSave();else{apply(srv);mark(b0.id)}}
else if(!hasLoc){apply(srv);mark(b0.id)}
else{apply(merge(srv,loc));queueSave()}}
if(acct&&acct.id)loadRemote();if($('#bp')&&location.hash.replace(/^#\/?/,'')==='brief')rr(false)}
function startNew(){if(!acct||acct.role!=='client')return;RV++;clearFiles();acct.id=null;acct.ref=null;acct.status=null;acct.locked=false;acct.submittedAt=null;sent=null;STEP=1;ferr={};errs=[];OPEN={};
const b=B();for(const k of Object.keys(b))delete b[k];b.items={};fillYou();resetAst();G().rawSave();lset(SYNC,null);sv={st:'idle',at:null,t:null,pend:false,flight:false,tries:0};rr()}
/* ---------- views ---------- */
const shell=(h,p,x='')=>`<section class="wrap pad tight hdrline" id="bp" style="max-inline-size:760px"><h1 class="h1s">${esc(BL.title)}</h1><h2 class="h2s" id="bh" tabindex="-1">${esc(h)}</h2>${p?`<p>${p}</p>`:''}${x}</section>`;
function gateView(){if(!signed())return '';
if(!acct)return shell(PB.loading,'');
if(acct.err)return shell(PB.loadErr,'',`<p><button type="button" class="btn p" data-acctretry>${esc(PB.tryAgain)}</button></p>`);
if(acct.staff)return shell(PB.staffH,esc(G().fill(PB.staffP,{role:L.auth.roles[acct.role]||acct.role})),`<p><a class="btn" href="#/account">${esc(L.auth.account)}</a></p>`);
if(acct.locked){const em=C().email;return `<section class="wrap pad tight hdrline" id="bp" style="max-inline-size:960px"><h1 class="h1s">${esc(BL.title)}</h1><h2 class="h2s" id="bh" tabindex="-1">${esc(PB.lockedH)}</h2><p>${esc(G().fill(PB.lockedP,{status:L.auth.st[acct.status]||acct.status,email:em}))}</p><div class="ref" dir="ltr">${esc(acct.ref||'')}</div><pre class="card cb" dir="auto" style="white-space:pre-wrap">${esc(sumText(acct.ref||''))}</pre><p><button type="button" class="btn p" data-newbrief>${esc(PB.another)}</button> <a class="btn" href="#/account">${esc(L.auth.account)}</a></p></section>`}
return ''}
function top(){if(!signed())return `<div class="card cb" role="note" style="margin-block-end:1.5rem"><h2 class="h2s" style="margin-block-start:0">${esc(PB.hintH)}</h2><p>${esc(PB.hintP)}</p><p><a class="btn p" href="#/signup">${esc(PB.hintUp)}</a> <a class="btn" href="#/signin">${esc(PB.hintIn)}</a></p></div>`;
if(!acct||acct.role!=='client')return '';
const d=acct.submittedAt?new Intl.DateTimeFormat(L.locale,{dateStyle:'medium'}).format(new Date(acct.submittedAt)):'';
return `${acct.status==='submitted'?`<p class="note" role="status">${esc(G().fill(PB.subNote,{d}))}</p>`:''}<p class="note" id="svrow"><span id="svst" role="status" aria-live="polite">${esc(svText())}</span> <button type="button" class="btn" id="svretry" data-svretry ${sv.st==='error'&&!sv.big?'':'hidden'}>${esc(PB.saveNow)}</button></p>`}
function sendArea(){const line=`<p class="note offer">${esc(BL.offerLine)}</p>`;
if(acct&&acct.role==='client')return `<p class="err" id="err" role="alert">${errs.map(esc).join(' · ')}</p>${acct.status==='submitted'?`<p class="note" role="status">${esc(PB.subDone)}</p><p><a class="btn p" href="#/account">${esc(PB.viewAcct)}</a> <button type="button" class="btn" data-newbrief>${esc(L.pj.add)}</button></p>`:`<button type="button" class="btn p big" data-send>${esc(PB.submit)}</button>${line}`}`;
return `${C().turnstileSiteKey?`<p class="note">${BL.tsHint}</p><div id="ts"></div>`:''}<p class="err" id="err" role="alert">${errs.map(esc).join(' · ')}</p><button type="button" class="btn p big" data-send>${BL.send}</button>${line}`}
const doneAcct=()=>{const r=sent;return `<section class="wrap pad tight hdrline done" style="max-inline-size:960px"><h1 class="h1s" tabindex="-1" id="dh">${esc(PB.doneH)}</h1><p class="lead-p">${esc(PB.doneP)}</p><p class="note" style="margin-block-end:.2rem">${BL.refNo}</p><div class="ref" dir="ltr" aria-label="${esc(BL.refNo)} ${esc(r.ref)}">${esc(r.ref)}</div><p>${esc(G().fill(PB.doneNext,{email:acct.me.email}))}</p><h2 class="h2s">${BL.nextH}</h2><ol class="next">${PB.nextSteps.map(x=>`<li><b>${esc(x[0])}</b>${esc(x[1])}</li>`).join('')}</ol><h2 class="h2s">${BL.contactH}</h2><p>${BL.contactP.replace('{email}',`<a href="mailto:${esc(C().email)}">${esc(C().email)}</a>`)}</p><p><a class="btn p" href="#/account">${esc(PB.viewAcct)}</a> <button type="button" class="btn" data-newbrief>${esc(PB.another)}</button></p></section>`};
/* ---------- submit: the only status change a client may make is draft -> submitted ---------- */
async function submitAcct(btn){fixGoal();errs=[];ferr=need();if(Object.keys(ferr).length){errs=[L.x.e.step];jumpErr();showErrs();return}
if(all().length){busy=true;btn.disabled=true;for(const e of all())if(e.st==='failed')e.st='ready';await upAcct();busy=false;btn.disabled=false;if(all().some(e=>e.st!=='sent')){errs=[BF.some];errShow();return}}
busy=true;btn.disabled=true;btn.textContent=PB.submitting;clearTimeout(sv.t);while(sv.flight)await new Promise(r=>setTimeout(r,100));
const ans=toAnswers(),js=JSON.stringify(ans),fail=()=>{busy=false;errs=[PB.submitErr];rr(false);const e=$('#err');e&&e.scrollIntoView({block:'center'})};
if(js.length>190000){busy=false;errs=[PB.big];rr(false);return}
const s=await AU().session();if(!s)return fail();const body={answers:ans,selected_types:Object.keys(ans.items),locale:pickLoc()};
if(!acct.id){const r=await AU().restW('client_briefs',s,{prefer:'return=representation',body:{client_id:acct.uid,status:'draft',...body}});if(!(r.ok&&Array.isArray(r.data)&&r.data[0]))return fail();acct.id=r.data[0].id;acct.ref=r.data[0].ref}
const r=await AU().restW('client_briefs?id=eq.'+enc(acct.id),s,{method:'PATCH',prefer:'return=representation',body:{...body,status:'submitted'}});
if(!(r.ok&&Array.isArray(r.data)&&r.data[0]))return fail();
const row=r.data[0];acct.status=row.status;acct.submittedAt=row.submitted_at;acct.ref=row.ref;sv.pend=false;mark(row.id);busy=false;sent={saved:true,ref:row.ref,acct:true};try{AU().notify&&AU().notify('brief_submitted',row.id)}catch(e){}rr()}
/* ---------- info pages ---------- */
const html=(t,b)=>`<section class="wrap pad tight hdrline" style="max-inline-size:900px"><h1 class="h1s">${t}</h1>${b}</section>`;

const howp=()=>html(L.nav.how,`<p class="lead-p">${esc(L.engage.lead)}</p>${G().how()}<h2 class="h2s">${esc(L.ready.h)}</h2><p>${esc(L.ready.lead)}</p><div class="pgrid">${L.ready.items.map(i=>`<article class="pr"><h3>${esc(i[0])}</h3><p>${esc(i[1])}</p></article>`).join('')}</div><h2 class="h2s">${esc(L.x.discH)}</h2>${L.hfaq.map(q=>`<details><summary>${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join('')}<p><a class="btn p" href="#/brief">${esc(L.cta.brief)}</a></p>`);
const about=()=>html(L.about.h,`<p class="lead-p">${esc(L.about.p)}</p><h2 class="h2s">${esc(L.x.valuesH)}</h2><ul class="m">${L.values.map(v=>`<li>${esc(v)}</li>`).join('')}</ul><h2 class="h2s">${esc(L.about.big)}</h2><p>${esc(L.about.bigP)}</p><h2 class="h2s">${esc(L.team.h)}</h2><p>${esc(L.team.lead)}</p><div class="pgrid">${L.team.items.map(i=>`<article class="pr"><h3>${esc(i[0])}</h3><p>${esc(i[1])}</p></article>`).join('')}</div><p><a class="btn p" href="#/brief">${esc(L.cta.brief)}</a></p>`);
const LC=L.contact;
const contact=()=>{setTimeout(()=>tsRender('#cts'),0);return html(LC.h,`<p class="lead-p">${esc(LC.lead)}</p><p>${esc(L.x.emailLine)} <a href="mailto:${esc(C().email)}">${esc(C().email)}</a>${C().phone?` · <span dir="ltr">${esc(C().phone)}</span>`:''}</p>${apiReady()?'':`<p class="note" role="status">${esc(L.notConnected)}</p>`}<div class="cform"><label>${LC.name}<input id="cn" autocomplete="name" maxlength="120"></label><label>${LC.email}<input id="ce" type="email" dir="ltr" autocomplete="email" maxlength="200"></label><label>${LC.message}<textarea id="cm" rows="5" maxlength="4000"></textarea></label><label class="hp" aria-hidden="true">Website<input id="cw" tabindex="-1" autocomplete="off"></label>${C().turnstileSiteKey?'<div id="cts"></div>':''}<p><button type="button" class="btn p" data-contact>${LC.send}</button></p><p id="cs" role="status" aria-live="polite"></p></div><p><a class="btn" href="#/brief">${esc(L.cta.brief)}</a></p>`)};
document.addEventListener('click',async e=>{const x=e.target.closest('button');if(!x)return;const d=x.dataset;
if(d.contact!==undefined){const g=i=>($('#'+i)||{}).value||'',s=$('#cs');if(g('cn').trim().length<2||!EM.test(g('ce').trim())||!g('cm').trim()){s.textContent=LC.fillAll;return}
if(C().turnstileSiteKey&&!tsToken()){s.textContent=BL.tsMissing;return}
x.disabled=true;x.textContent=LC.sending;s.textContent='';
const res=await postApi({type:'contact',name:g('cn'),email:g('ce'),message:g('cm'),website:g('cw'),turnstile:tsToken(),elapsed:Math.round((Date.now()-T0)/1000)});
x.disabled=false;x.textContent=LC.send;
if(res.ok){s.textContent=LC.ok;['cn','ce','cm'].forEach(i=>{$('#'+i).value=''});tsReset()}
else{tsReset();const why=res.reason==='offline'?L.offline:res.reason==='config'?L.notConnected:res.reason==='fixable'&&res.error?res.error:BL.serverErr;s.innerHTML=`${esc(LC.notSent)} ${esc(why)} <a href="mailto:${esc(C().email)}?subject=Message&body=${encodeURIComponent(g('cm').slice(0,1500))}">${esc(LC.emailInstead)}</a>.`}return}
if(d.act==='pdf'){try{await pdf(sent&&sent.ref)}catch(er){$('#amsg').textContent=BL.pdfErr}return}
if(!$('#bp')&&!sent)return;
if(d.fpick){pickFiles(d.fpick);return}if(d.frm){rmFile(d.frm);return}if(d.fretry!==undefined){retryFiles();return}
if(d.svretry!==undefined){sv.tries=0;sv.pend=true;flush();return}if(d.newbrief!==undefined){startNew();return}if(d.acctretry!==undefined){acct=null;initAcct();return}
if(d.cpick!==undefined){pickFiles('image');return}
if(d.ahide!==undefined){AS.hide=!AS.hide;try{localStorage.setItem('culmera.bw.hide',AS.hide?'1':'0')}catch(e){}paintAst();const h=$('[data-ahide]');h&&h.focus();return}
if(d.go){goStep(+d.go);return}
if(d.back!==undefined){goStep(Math.max(1,STEP-1));return}
if(d.next!==undefined){onNext();return}
if(d.ex!==undefined){const t=(CA().strings().exs[+d.ex]||'').slice(0,LIM.text),pt=GP();pt.text=t;setGoal(pt);delete ferr['project.goal'];if(noteOn())renewNote();keep(()=>zr('1'));const ta=$('#gtext');ta&&ta.focus();return}
if(d.sug){addSvc(d.sug);delete ferr._types;renewNote();keep(()=>zr('1'));return}
if(d.unsure!==undefined){suggestForMe();return}
if(d.sclr!==undefined){setP('_q','');const i=$('#bs'),r=$('#bsr');if(i)i.value='';if(r)r.innerHTML=pickBody();i&&i.focus();return}
if(d.askas!==undefined){const q=String(val('_q')||'').trim().slice(0,LIM.text);setP('_q','');const pt=GP();if(!pt.text.trim()&&q){pt.text=q;setGoal(pt)}goStep(1);const ta=$('#gtext');ta&&ta.focus();return}
if(d.goal){const p=B().project;p.intent=p.intent===d.goal?'':d.goal;if(!p.intent)delete p.intent;delete ferr._types;delete ferr['project.goal'];if(noteOn())renewNote();G().save();keep(()=>zr('12'));return}
if(d.ref){const [k,v]=d.ref.split('|'),r=B().refine;r[k]=r[k]===v?'':v;G().save();keep(()=>zr('12'));return}
if(d.pick){delete ferr._types;const b=B();if(b.items[d.pick])delete b.items[d.pick];else addSvc(d.pick);OPEN._pick=true;if(noteOn())renewNote();G().save();keep(()=>zr('12'));return}
if(d.pack!==undefined){const p=packs()[+d.pack];if(p){p.t.forEach(addSvc);delete ferr._types;OPEN._pick=true;if(noteOn())renewNote();G().save();keep(()=>zr('12'))}return}
if(d.fm){const i1=d.fm.indexOf('|'),i2=d.fm.lastIndexOf('|'),s=d.fm.slice(0,i1),m=d.fm.slice(i1+1,i2),v=+d.fm.slice(i2+1),it=B().items[s];if(it){it.mods=it.mods||{};if(v)it.mods[m]=v;else delete it.mods[m];if(!Object.keys(it.mods).length)delete it.mods;G().save();keep(()=>zr('2'))}return}
if(d.userec){const t=G().S[d.userec],it=B().items[d.userec];if(t&&it){it.mods=it.mods||{};t.core.forEach(m=>{it.mods[m]=1});G().save();keep(()=>zr('2'))}return}
if(d.fq){fqClick(d.fq);keep(()=>zr('2'));return}
if(d.gadd!==undefined){const ta=$('#spt');if(ta){ta.focus({preventScroll:true});ghostAccept(ta)}return}
if(d.draft!==undefined){draftNow();return}
if(d.topic){const ta=$('#spt');if(!ta)return;let v=ta.value;if(!v.trim()||v.trim()==='\u2022')v='';const n0=GP().specs.length;ta.value=v+(v&&!v.endsWith('\n')?'\n':'')+'\u2022 '+d.topic+': ';readSpecs(ta);if(GP().specs.length===n0)say(BW.specsFull);const e=$('#bwtop');if(e)e.innerHTML=topics();ta.focus();const c=ta.value.length;ta.setSelectionRange(c,c);return}
if(d.ms){const a=get(d.ms)||[];setP(d.ms,a.includes(d.v)?a.filter(v=>v!==d.v):[...a,d.v]);keep(()=>zr('2'));return}
if(d.rmlang){const [s,l]=d.rmlang.split('|'),it=B().items[s];it.langs=(it.langs||[]).filter(v=>v!==l);G().save();keep(()=>zr('2'));return}
if(d.resume!==undefined){banner=false;rr(false);return}
if(d.retry!==undefined){sent=null;errs=[];rr();return}
if(d.reset!==undefined){if(confirm(acct?L.pb.confirmClear:BL.confirmReset)){RV++;const b=B();for(const k of Object.keys(b))delete b[k];b.items={};if(acct)fillYou();G().save();clearFiles();resetAst();sent=null;STEP=1;ferr={};banner=false;errs=[];OPEN={};rr();G().upd()}return}
if(d.send!==undefined&&!busy){acct&&acct.role==='client'?submitAcct(x):send(x)}});
const sync=e=>{const t=e.target;if(!$('#bp'))return;
if(t.id==='gtext'){ens();const pt=GP();pt.text=t.value;setGoal(pt);const c=$('#gcnt');if(c)c.textContent=t.value.length+'/'+LIM.text;
if(ferr['project.goal']&&t.value.trim()){delete ferr['project.goal'];t.removeAttribute('aria-invalid');document.querySelectorAll('#z1 label.gl .fe').forEach(x=>x.remove());if(!Object.keys(ferr).length&&errs.length===1&&errs[0]===L.x.e.step){errs=[];const m=$('#err');m&&(m.textContent='')}}
clearTimeout(AS.tm);AS.tm=setTimeout(()=>{if(!$('#gtext'))return;if(noteOn())renewNote();paintAst()},500);const s2=$('#sum');if(s2)s2.innerHTML=side();const q2=$('#sumtxt');if(q2)q2.textContent=sumText('');return}
if(t.id==='spt'){if(BMSG)say('');readSpecs(t);if(e.type==='input')ghostInput(e,t);return}
if(t.dataset&&t.dataset.cq){ens();const b=B(),q={...cqGet(),[t.dataset.cq]:t.value};b._cq=q;const ct=cqText(q);if(ct)b.project.custom=ct;else delete b.project.custom;G().save();
if(ferr['project.custom']&&cqFlat(q.a).length>=CA().cuMin){delete ferr['project.custom'];const a1=$('#cq1');a1&&a1.removeAttribute('aria-invalid');document.querySelectorAll('#cuf .fe').forEach(x=>x.remove());if(!Object.keys(ferr).length&&errs.length===1&&errs[0]===L.x.e.step){errs=[];const m=$('#err');m&&(m.textContent='')}}
const s2=$('#sum');if(s2)s2.innerHTML=side();const q2=$('#sumtxt');if(q2)q2.textContent=sumText('');return}
if(t.dataset&&t.dataset.dur){const v=durSync();if(e.type==='change'&&v){const n=parseL(v),f=document.querySelector('[data-dur="from"]'),to=document.querySelector('[data-dur="to"]');if(!n.none){f.value=n.from;to.value=n.to}}{const s=$('#sum');if(s)s.innerHTML=side();const q=$('#sumtxt');if(q)q.textContent=sumText('')}return}if(t.id==='bs'){if(String(val('_q')||'')===t.value)return;/* blur fires 'change' with the same text: redrawing here replaced the clicked button before mouseup, so its click never happened */setP('_q',t.value);const r=$('#bsr');if(r)r.innerHTML=pickBody();return}
if(t.dataset.lang&&e.type==='change'){const v=t.value.trim();if(v){const it=B().items[t.dataset.lang];it.langs=[...new Set([...(it.langs||[]),v])];G().save();rr(false)}return}
if(!t.dataset.p)return;setP(t.dataset.p,t.type==='checkbox'?t.checked:t.value);if(ferr[t.dataset.p]&&(t.type==='checkbox'?t.checked:t.value.trim())){delete ferr[t.dataset.p];t.removeAttribute('aria-invalid');const f=t.closest('label');f&&f.querySelectorAll('.fe').forEach(x=>x.remove());if(!Object.keys(ferr).length){const q=$('.errsum');q&&q.remove()}}
if(t.dataset.cnt)document.getElementById(t.dataset.cnt).textContent=t.value.length+'/2000';
{const s=$('#sum');if(s)s.innerHTML=side();const q=$('#sumtxt');if(q)q.textContent=sumText('');if(!Object.keys(ferr).length&&errs.length===1&&errs[0]===L.x.e.step){errs=[];const m=$('#err');m&&(m.textContent='')}}};
/* Specs box: Enter opens the next point (never two empty points), a blank box starts with a point, leaving it tidies the list */
document.addEventListener('keydown',e=>{const t=e.target;if(!t||t.id!=='spt'||e.isComposing)return;
if(e.key==='Tab'&&!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&AI.gs){e.preventDefault();ghostAccept(t);return}
if(e.key==='Escape'&&AI.gs){e.preventDefault();const k=curLine(t);AI.gdis=k?k.t:'';ghostReset();ghostPaint();return}
if(e.key!=='Enter')return;e.preventDefault();
const v=t.value,s=t.selectionStart,en=t.selectionEnd,ls=s?v.lastIndexOf('\n',s-1)+1:0,le=v.indexOf('\n',s),line=v.slice(ls,le<0?v.length:le);
if(/^\s*\u2022?\s*$/.test(line))return;t.value=v.slice(0,s)+'\n\u2022 '+v.slice(en);const c=s+3;t.setSelectionRange(c,c);t.dispatchEvent(new Event('input',{bubbles:true}))});
document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.id==='spt'&&!t.value.trim()){t.value='\u2022 ';t.setSelectionRange(2,2)}});
document.addEventListener('focusout',e=>{const t=e.target;if(!t||t.id!=='spt')return;const rt=e.relatedTarget;if(!(rt&&rt.dataset&&rt.dataset.gadd!==undefined)){ghostReset();ghostPaint()}cleanSpecs()});
const ghostCaret=e=>{const t=e.target;if(!t||t.id!=='spt'||!AI.gs)return;const ln=curLine(t);if(!ln||ln.t!==AI.gl){ghostReset();ghostPaint()}};
document.addEventListener('keyup',ghostCaret);document.addEventListener('click',ghostCaret);
document.addEventListener('compositionend',e=>{const t=e.target;if(t&&t.id==='spt')ghostInput(null,t)});
document.addEventListener('mousedown',e=>{if(e.target.closest&&e.target.closest('[data-gadd]'))e.preventDefault()});
document.addEventListener('scroll',e=>{if(e.target&&e.target.id==='spt'){const g=$('#spg');if(g)g.scrollTop=e.target.scrollTop}},true);
document.addEventListener('input',sync);document.addEventListener('change',sync);
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.t){OPEN[d.dataset.t]=d.open;if(d.dataset.t==='_sum'&&d.open){const q=$('#sumtxt');q&&(q.textContent=sumText(''))}}},true);
window.PAGES={brief:()=>{setTimeout(()=>{if(!sent&&!signed())tsRender('#ts')},0);
if(signed()){const pk=AU().peek();if(acct&&(!pk||acct.uid!==pk.user.id))acct=null;if(sent&&sent.acct){sent=null;STEP=1;ferr={};errs=[];BMSG=''}if(!acct||acct.err){acct=null;setTimeout(initAcct,0)}}else{acct=null;if(sent&&sent.acct)sent=null}
return lay()},'how-we-work':howp,about,contact};
window.PAGES.title={brief:BL.title,'how-we-work':L.nav.how,about:L.about.h,contact:LC.h};
})();
