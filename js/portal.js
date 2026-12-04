/* CULMERA client portal (Phase 3: meetings by invitation only). No library.
   - #/meeting no longer exists: the old address sends the visitor to #/account, so old links and bookmarks keep working.
   - A client never asks for a call. Only the Project Manager invites (time, length, link). The client can ACCEPT or DECLINE an
     invitation, and CANCEL a confirmed call, through his own token (the database allows nothing else; see migration 013).
     The meeting link is shown only after he accepts (or the Project Manager confirms for him).
   - account extras: status timeline, "how pricing works", the conversation with the team.
   Nothing is deleted automatically. All strings live in L.mt, L.cv and L.dr. */
(()=>{
const M=L.mt,R=L.dr,A=L.auth,CV=L.cv,PJ=L.pj,$=s=>document.querySelector(s),G=()=>window.GW,C=()=>G().C,esc=s=>G().esc(s),fill=(s,o)=>G().fill(s,o),AU=()=>window.CulmeraAuth,enc=encodeURIComponent;
/* ---------- time helpers ---------- */
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}};
const studio=()=>C().ownerTimezone||'UTC';
const zl=d=>{try{const p=new Intl.DateTimeFormat('en',{timeZone:studio(),timeZoneName:'shortOffset'}).formatToParts(d?new Date(d):new Date()).find(x=>x.type==='timeZoneName');return p?p.value:'UTC'}catch(e){return 'UTC'}};
const fmt=(d,z)=>{try{return new Intl.DateTimeFormat(L.locale,{dateStyle:'full',timeStyle:'short',timeZone:z}).format(d)}catch(e){return ''}};
const CLOSED=['won','lost','archived','rejected','cancelled'],OPENB=['submitted','in_review','scheduled','in_discussion'];
const MQ='meetings?select=id,starts_at,timezone,duration_min,status,teams_url&status=in.(invited,confirmed,done)&order=starts_at.desc&limit=1',mqB=id=>MQ+'&brief_id=eq.'+enc(id);
const UUIDRE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pill=s=>`<span class="pill ${esc(s)}">${esc(M.mst[s]||s)}</span>`;
/* ---------- the old #/meeting address ---------- */
const meeting=()=>{setTimeout(()=>{if(/^#\/meeting/.test(location.hash))location.replace('#/account')},0);return `<section class="wrap pad tight hdrline" style="max-inline-size:980px"><h1 class="h1s">${esc(M.title)}</h1><p>${esc(M.moved)}</p><p><a class="btn p" href="#/account">${esc(M.back)}</a></p></section>`};

/* ---------- the conversation on the brief ----------
   The Project Manager's replies (and the price, if he wrote one) arrive here and by email. The client answers from this page with a message.
   When the Project Manager invites him to a call, the invitation shows here as well (and in the call card on top of the page, and by email):
   he accepts or declines it with one button. The client's message goes straight to public.brief_messages (access rules: own open brief,
   only after the Project Manager wrote first, 10 per hour). Every text from a person is escaped with esc() before it is shown, and a link
   is used only if it is a safe https address. */
const safeUrl=u=>{if(typeof u!=='string'||u.length>500||!/^https:\/\/[^\s]+$/.test(u))return '';try{const x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password?u:''}catch(e){return ''}};
const teamsLink=m=>{if(!m||m.status!=='confirmed')return '';const u=safeUrl(m.teams_url);return u?`<p><a class="btn p" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(CV.teamsBtn)}</a></p>`:`<p class="note">${esc(CV.teamsWait)}</p>`};
const uuid=()=>{try{if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')}catch(e){return null}};
const when=(s,z)=>{try{return new Intl.DateTimeFormat(L.locale,{dateStyle:'medium',timeStyle:'short',timeZone:z}).format(new Date(s))}catch(e){return ''}};
let CS={ctx:null,msgs:[],mts:[],busy:false,msg:'',ok:false,body:'',rid:uuid()};
/* the call card (account page) and the invitation answers: ask = the confirmed call the client is about to cancel; last = the call the card shows */
let MS={ask:null,busy:'',msg:'',ok:false,last:null};
const cvOpen=()=>!!CS.ctx&&!CS.ctx.err&&OPENB.includes(CS.ctx.brief.status)&&CS.msgs.some(x=>x.sender==='founder');
const ivBtns=(id,q)=>`<p><button type="button" class="btn p" data-iv="accept" data-id="${esc(id)}" ${MS.busy?'disabled':''}>${esc(M.accept)}</button> <button type="button" class="btn" data-iv="decline" data-id="${esc(id)}" ${MS.busy?'disabled':''}>${esc(M.decline)}</button></p>`;
const cvTimes=(mt,d)=>`<p class="cvmr">${esc(fill(CV.callAt,{t:window.CulmeraChat.stamp(d,tz())}))} <span class="note" dir="ltr">(${esc(tz())})</span></p><p class="cvmr">${esc(fill(CV.studioAt,{t:window.CulmeraChat.stamp(d,studio())}))} <span class="note" dir="ltr">(${esc(zl(d))})</span></p>`;
function cvMsg(m){const CC=window.CulmeraChat,mine=m.sender==='client',mt=m.meeting_id?CS.mts.find(x=>x.id===m.meeting_id):null,nm=mine?((CS.ctx&&CS.ctx.name)||CV.you):CV.team;
let h=`<article class="cvm ${mine?'me':''}">${CC.avatar(nm,mine)}<div class="cvbub"><p class="cvh"><b>${esc(mine?CV.you:CV.team)}</b> <span class="note">${esc(CC.stamp(m.created_at,tz()))}</span></p>`;
if(m.kind==='meeting_confirmed'){h+=`<div class="cvmeet"><p class="cvmt"><b>${esc(CV.confirmedH)}</b></p>`;if(mt){h+=cvTimes(mt,new Date(mt.starts_at))+teamsLink(mt)}h+='</div>'}
else if(m.kind==='meeting_invited'){h+=`<div class="cvmeet"><p class="cvmt"><b>${esc(CV.invitedH)}</b></p>`;if(mt){const d=new Date(mt.starts_at);h+=cvTimes(mt,d)+`<p class="cvmr">${pill(mt.status)} <span class="note">${esc(fill(M.min,{n:mt.duration_min}))}</span></p>`;
if(mt.status==='invited'&&d.getTime()>Date.now())h+=`<p class="note">${esc(CV.invitedNote)}</p>${ivBtns(mt.id)}`;else if(mt.status==='invited')h+=`<p class="note">${esc(M.invPast)}</p>`;else if(mt.status==='confirmed')h+=teamsLink(mt)}h+='</div>'}
if(m.body)h+=`<p class="cvb" dir="auto">${esc(m.body)}</p>`;
if(!mine&&m.price_text)h+=CC.price(CV.price,m.price_text);
return h+'</div></article>'}
function cvForm(){if(!CS.ctx||CS.ctx.err)return '';const b=CS.ctx.brief;
if(CLOSED.includes(b.status))return `<p class="note">${esc(fill(CV.closed,{email:C().email}))}</p>`;
if(!cvOpen())return '';
return `<h3 class="wzq" style="font-size:1.3rem;margin-block-start:1.6rem">${esc(CV.replyH)}</h3><div class="cform"><label>${esc(CV.msgL)}<textarea id="cvbody" rows="5" maxlength="4000" placeholder="${esc(CV.msgPh)}">${esc(CS.body)}</textarea><span class="note" id="cvcnt">${esc(fill(CV.count,{n:CS.body.length}))}</span></label>
<p class="err" id="cverr" role="alert"></p><p><button type="button" class="btn p big" id="cvsend" data-cv="send" ${CS.busy?'disabled':''}>${esc(CS.busy?CV.sending:CV.send)}</button></p></div>`}
let CURB='';
function cvPaint(){const box=$('#cv');if(!box)return;const c=CS.ctx;
if(!c){box.innerHTML=`<p>${esc(CV.loading)}</p>`;return}
if(c.err){box.innerHTML=`<p role="alert">${esc(CV.loadErr)}</p><p><button type="button" class="btn p" data-cv="retry">${esc(M.tryAgain)}</button></p>`;return}
box.innerHTML=`<p class="cvinfo" role="note">${esc(CV.lead)}</p>${CS.msg?`<p class="${CS.ok?'note okm':'err'}" role="${CS.ok?'status':'alert'}" id="cvmsg">${esc(CS.msg)}</p>`:''}${CS.msgs.length?`<div class="cvl">${window.CulmeraChat.list(CS.msgs,tz(),cvMsg)}</div>`:`<p>${esc(CV.empty)}</p>`}${cvForm()}`}
async function cvLoad(){const box=$('#cv');if(!box)return;CS.ctx=null;cvPaint();
const s=await AU().session();if(!$('#cv')||!s)return;
const sel=window.CulmeraPortal&&window.CulmeraPortal.sel,want=UUIDRE.test(sel||'')?sel:UUIDRE.test(CURB||'')?CURB:'',br=await AU().rest('client_briefs?select=id,ref,status&'+(want?'id=eq.'+enc(want):'order=created_at.desc&limit=1'),s);if(!$('#cv'))return;
if(!br.ok||!Array.isArray(br.data)){CS.ctx={err:true};cvPaint();return}
const b=br.data[0];if(!b||b.status==='draft'){box.innerHTML='';const h=box.previousElementSibling;if(h&&h.classList.contains('cvt'))h.hidden=true;return}
ofLoad(b,s);const q=enc(b.id),[ms,mt]=await Promise.all([AU().rest('brief_messages?select=id,sender,kind,body,price_text,meeting_id,created_at&brief_id=eq.'+q+'&order=created_at.asc&limit=200',s),AU().rest('meetings?select=id,starts_at,timezone,duration_min,status,teams_url&brief_id=eq.'+q+'&order=starts_at.desc&limit=20',s)]);
if(!$('#cv'))return;if(!ms.ok||!mt.ok||!Array.isArray(ms.data)||!Array.isArray(mt.data)){CS.ctx={err:true};cvPaint();return}
CS.ctx={uid:s.user.id,brief:b,name:String((s.user.user_metadata&&s.user.user_metadata.full_name)||'').trim()};CS.msgs=ms.data;CS.mts=mt.data;cvPaint()}
const cvWhy=r=>{const m=String((r.data&&r.data.message)||'');if(r.offline||r.status===0)return CV.errOffline;if(r.status===401)return CV.errAuth;if(/too many/i.test(m))return CV.errRate;return CV.errGeneric};
function cvFail(t){CS.busy=false;const b=$('#cvsend');if(b){b.disabled=false;b.textContent=CV.send}const e=$('#cverr');if(e){e.textContent=t;e.scrollIntoView({block:'center'})}}
async function cvSend(){if(CS.busy||!CS.ctx||!cvOpen())return;if(!CS.body.trim()){const e=$('#cverr');e&&(e.textContent=CV.errEmpty);return}
CS.busy=true;const btn=$('#cvsend');btn&&(btn.disabled=true,btn.textContent=CV.sending);const er=$('#cverr');er&&(er.textContent='');
const s=await AU().session();if(!s)return cvFail(CV.errAuth);const c=CS.ctx;
const r2=await AU().restW('brief_messages',s,{prefer:'return=representation',body:{brief_id:c.brief.id,client_id:c.uid,sender:'client',kind:'reply',body:CS.body.trim(),...(CS.rid?{req_id:CS.rid}:{})}});
const dup=!r2.ok&&!!(r2.data&&r2.data.code==='23505')&&!!CS.rid;
if((r2.ok&&Array.isArray(r2.data)&&r2.data[0])||dup){const row=r2.ok?r2.data[0]:null;if(row){try{AU().notify&&AU().notify('client_reply',row.id)}catch(e){}}
CS.busy=false;CS.body='';CS.rid=uuid();CS.msg=CV.okSent;CS.ok=true;await cvLoad();return}
cvFail(cvWhy(r2))}
document.addEventListener('click',e=>{const x=e.target.closest('button');if(!x||x.dataset.cv===undefined||!$('#cv'))return;const a=x.dataset.cv;
if(a==='send')cvSend();else if(a==='retry')cvLoad()});
document.addEventListener('input',e=>{const t=e.target;if(!$('#cv'))return;if(t.id==='cvbody'){CS.body=t.value;const c=$('#cvcnt');c&&(c.textContent=fill(CV.count,{n:t.value.length}))}});
const convo=()=>{OF=ofFresh();OFN++;CS={...CS,ctx:null,msgs:[],mts:[],busy:false,msg:'',ok:false,body:'',rid:uuid()};return cvLoad()};
/* ---------- the call card on the account page ---------- */
function card(mt){MS.last=mt||null;let h=`<h2>${esc(A.meetH)}</h2>`;
const msg=MS.msg?`<p class="${MS.ok?'note okm':'err'}" role="${MS.ok?'status':'alert'}" id="mcmsg" tabindex="-1">${esc(MS.msg)}</p>`:'';
if(!mt)return `<div id="mcard">${h}<p>${esc(A.meetNone)}</p>${msg}</div>`;
const d=new Date(mt.starts_at),past=d.getTime()<=Date.now();
h+=`<p><b>${esc(fmt(d,tz()))}</b></p><p class="note">${esc(M.yourZone)}: <span dir="ltr">${esc(tz())}</span></p><p class="note">${esc(M.studioTime)}: ${esc(fmt(d,studio()))} (<span dir="ltr">${esc(zl(d))}</span>)</p><p>${pill(mt.status)} <span class="note">${esc(fill(M.min,{n:mt.duration_min}))}</span></p>`;
if(mt.status==='invited')h+=past?`<p class="note">${esc(M.invPast)}</p>`:`<p class="note">${esc(M.invitedNote)}</p>${ivBtns(mt.id)}`;
else if(mt.status==='confirmed'){h+=teamsLink(mt);
h+=MS.ask===mt.id?`<div class="card cb" role="group" aria-label="${esc(M.cancelAsk)}"><p style="color:var(--ivory)">${esc(M.cancelAsk)}</p><button type="button" class="btn p" data-iv="cancel-yes" data-id="${esc(mt.id)}" ${MS.busy?'disabled':''}>${esc(M.cancelYes)}</button> <button type="button" class="btn" data-iv="cancel-no" data-id="${esc(mt.id)}">${esc(M.cancelNo)}</button></div>`
:past?'':`<p><button type="button" class="btn" data-iv="cancel" data-id="${esc(mt.id)}">${esc(M.cancel)}</button></p>`}
else if(mt.status==='done')h+=`<p class="note">${esc(M.doneNote)}</p>`;
return `<div id="mcard">${h}${msg}</div>`}
const repaintCard=()=>{const e=$('#mcard');if(e)e.outerHTML=card(MS.last)};
async function cardRefresh(s){if(!$('#mcard'))return;const sb=window.CulmeraPortal&&window.CulmeraPortal.sel;if(!UUIDRE.test(sb||''))return;const r=await AU().rest(mqB(sb),s);const e=$('#mcard');if(!e||!r.ok||!Array.isArray(r.data))return;e.outerHTML=card(r.data[0]||null)}
/* accept / decline an invitation, cancel a confirmed call: one PATCH of the status on the client's own row. The database refuses everything else. */
async function answer(id,to){if(MS.busy)return;MS.busy=id;MS.msg='';MS.ok=false;repaintCard();
const s=await AU().session();
if(!s){MS.busy='';MS.msg=M.errAuth;repaintCard();return}
const r=await AU().restW('meetings?id=eq.'+enc(id)+'&status=eq.'+(to==='cancelled'?'confirmed':'invited'),s,{method:'PATCH',prefer:'return=representation',body:{status:to}});
MS.busy='';MS.ask=null;
if(r.ok&&Array.isArray(r.data)&&r.data[0]){try{AU().notify&&AU().notify('meeting',r.data[0].id)}catch(e){}MS.msg=to==='confirmed'?M.okAccepted:to==='declined'?M.okDeclined:M.okCancelled;MS.ok=true}
else if(r.ok){MS.msg=M.errChanged}   /* no row changed: the team changed this call meanwhile */
else MS.msg=(r.offline||r.status===0)?M.errOffline:r.status===401?M.errAuth:M.errGeneric;
await cardRefresh(s);if($('#cv'))await cvLoad();
const m=$('#mcmsg');m&&m.focus()}
document.addEventListener('click',e=>{const x=e.target.closest('button[data-iv]');if(!x||!(x.closest('#mcard')||x.closest('#cv')))return;const a=x.dataset.iv,id=x.dataset.id||'';if(!UUIDRE.test(id))return;
if(a==='accept')answer(id,'confirmed');else if(a==='decline')answer(id,'declined');else if(a==='cancel-yes')answer(id,'cancelled');
else if(a==='cancel'){MS.ask=id;MS.msg='';repaintCard();const k=$('[data-iv="cancel-no"]');k&&k.focus()}
else if(a==='cancel-no'){MS.ask=null;repaintCard();const k=$('[data-iv="cancel"]');k&&k.focus()}});
/* ---------- the written offer (Phase 4) ----------
   The Founder writes an offer (price in USD, what is included, duration). The client reads it here (table brief_offers, his own rows only) and answers it
   with ONE PATCH of status (+ his reason) on the open offer; then the page tells /api/notify. The browser never sends an amount, a date or any other column.
   The duration is built from the structured columns (the server stores English text only). The project amount (client_projects.amount_usd) is never read here.
   No date is promised anywhere. All strings live in L.of and L.pg. */
const OFT=L.of,PG=L.pg;
const OQ='brief_offers?select=id,price_usd,duration_text,dur_unit,dur_min_days,dur_max_days,scope,terms,status,answer_note,created_at&brief_id=eq.';
const ofFresh=()=>({b:null,offers:[],stage:'',ok:true,hide:false,busy:false,ask:'',askId:'',note:'',msg:'',good:false});
let OF=ofFresh(),OFN=0;
const UD={days:1,weeks:7,months:30},iso=s=>L.dir==='rtl'?'\u2066'+s+'\u2069':s;
const money=n=>{const v=Number(n);try{return new Intl.NumberFormat(L.locale,{style:'currency',currency:'USD',currencyDisplay:'code',minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2}).format(v)}catch(e){return 'USD '+n}};
function durOf(o){const k=UD[o.dur_unit],a=Number(o.dur_min_days),z=Number(o.dur_max_days);
if(!k||!Number.isInteger(a/k)||!Number.isInteger(z/k)||a<k||z<a)return String(o.duration_text||'');
const f=a/k,t=z/k,u=OFT.u[o.dur_unit],u1=(OFT.u1||{})[o.dur_unit]||{};let c;try{c=new Intl.PluralRules(L.lang).select(t)}catch(e){c='other'}
if(f===t)return u1[c]||`${iso(String(t))} ${u[c]||u.other}`;
if(c==='two'||c==='one'||c==='zero')c='few';   /* a range never takes the singular or the dual */
return `${iso(f+'–'+t)} ${u[c]||u.other}`}
const ofLatest=()=>OF.offers.find(o=>o.status==='sent'||o.status==='accepted'||o.status==='declined')||null;
const ofStL=s=>OFT.st[s]||s,ofPill=s=>`<span class="pill of-${esc(s)}">${esc(ofStL(s))}</span>`;
const ofFocus=()=>{const m=$('#ofmsg');m&&m.focus()};
function ofActs(o){const dis=OF.busy?'disabled':'';
if(OF.askId===o.id&&OF.ask==='accept')return `<div class="card cb" role="group" aria-label="${esc(OFT.accept)}"><p style="color:var(--ivory)">${esc(OFT.askAccept).replace('{price}',`<bdi dir="ltr">${esc(money(o.price_usd))}</bdi>`)}</p><p><button type="button" class="btn p" data-of="accept-yes" data-id="${esc(o.id)}" ${dis}>${esc(OFT.yes)}</button> <button type="button" class="btn" data-of="back" id="ofback">${esc(OFT.back)}</button></p></div>`;
if(OF.askId===o.id&&OF.ask==='decline')return `<div class="card cb" role="group" aria-label="${esc(OFT.decline)}"><label style="color:var(--ivory)">${esc(OFT.reasonL)}<textarea id="ofnote" rows="4" maxlength="1000" dir="auto" placeholder="${esc(OFT.reasonPh)}">${esc(OF.note)}</textarea><span class="note" id="ofcnt">${esc(fill(OFT.count,{n:OF.note.length}))}</span></label><p><button type="button" class="btn p" data-of="decline-yes" data-id="${esc(o.id)}" ${dis}>${esc(OFT.declineYes)}</button> <button type="button" class="btn" data-of="back" id="ofback">${esc(OFT.back)}</button></p></div>`;
return `<p class="ofc-acts"><button type="button" class="btn p" data-of="accept" data-id="${esc(o.id)}" ${dis}>${esc(OFT.accept)}</button> <button type="button" class="btn" data-of="decline" data-id="${esc(o.id)}" ${dis}>${esc(OFT.decline)}</button></p>`}
function ofCard(o){let h=`<article class="ofc-card o-${esc(o.status)}"><p class="ofc-top">${ofPill(o.status)}</p><dl class="ofc-dl"><div><dt>${esc(OFT.price)}</dt><dd dir="ltr">${esc(money(o.price_usd))}</dd></div><div><dt>${esc(OFT.dur)}</dt><dd dir="auto">${esc(durOf(o))}</dd></div></dl><p class="note">${esc(OFT.priceNote)}</p>`;
h+=`<h3 class="ofc-h">${esc(OFT.scope)}</h3><p class="ofc-tx" dir="auto">${esc(o.scope)}</p>`;
if(o.terms&&String(o.terms).trim())h+=`<h3 class="ofc-h">${esc(OFT.terms)}</h3><p class="ofc-tx" dir="auto">${esc(o.terms)}</p>`;
if(o.status==='declined'&&o.answer_note&&String(o.answer_note).trim())h+=`<h3 class="ofc-h">${esc(OFT.reason)}</h3><p class="ofc-tx" dir="auto">${esc(o.answer_note)}</p>`;
if(o.status==='sent')h+=ofActs(o);return h+'</article>'}
function ofPaint(){const b=$('#of');if(!b)return;
if(OF.hide){b.innerHTML='';return}
const head=`<h2 class="cvt" id="ofh" style="margin-block-start:2.5rem">${esc(OFT.h)}</h2>`;
if(!OF.ok){b.innerHTML=`<section class="ofc" aria-labelledby="ofh">${head}<p role="alert">${esc(OFT.loadErr)}</p><p><button type="button" class="btn p" data-of="retry">${esc(M.tryAgain)}</button></p></section>`;return}
if(!OF.offers.length){b.innerHTML='';return}   /* no offer: no heading, no section */
const cur=ofLatest(),old=OF.offers.filter(x=>x!==cur);
const msg=OF.msg?`<p class="${OF.good?'note okm':'err'}" role="${OF.good?'status':'alert'}" id="ofmsg" tabindex="-1">${esc(OF.msg)}</p>`:'';
b.innerHTML=`<section class="ofc" aria-labelledby="ofh">${head}${cur&&cur.status==='sent'?`<p class="note">${esc(OFT.lead)}</p>`:''}${msg}${cur?ofCard(cur):''}${old.length?`<h3 class="ofc-h">${esc(OFT.older)}</h3><ul class="rl">${old.map(x=>`<li>${ofPill(x.status)} <span class="note"><span dir="ltr">${esc(money(x.price_usd))}</span> · <span dir="auto">${esc(durOf(x))}</span></span></li>`).join('')}</ul>`:''}</section>`}
/* the follow-up bar: no dates. submitted 0 · reading 1 · open offer 2 · accepted offer or "won" 3 · building 4 · delivered 5. A declined offer lifts nothing. */
function pgIndex(st){let i=st==='submitted'?0:(st==='in_review'||st==='scheduled'||st==='in_discussion')?1:st==='won'?3:0;const c=ofLatest();
if(c&&c.status==='sent')i=Math.max(i,2);if(c&&c.status==='accepted')i=Math.max(i,3);if(OF.stage==='building')i=Math.max(i,4);if(OF.stage==='delivered')i=Math.max(i,5);return i}
function trackInner(st,ref){const i=pgIndex(st);return `<h2 style="margin-block-start:2.5rem">${esc(R.statusH)}</h2><p class="note">${esc(R.statusLead)} <span dir="ltr">${esc(ref)}</span></p><ol class="tl">${PG.steps.map((x,k)=>`<li class="${k<i?'dn':k===i?'nw':''}" ${k===i?'aria-current="step"':''}><span class="tk" aria-hidden="true">${k<i?'✓':k+1}</span><div><b>${esc(x[0])}</b> <span class="sr">(${esc(k<i?R.stepsDone:k===i?R.stepsNow:R.stepsNext)})</span><span class="note">${esc(x[1])}</span></div></li>`).join('')}</ol>`}
const pgPaint=()=>{const e=$('#pgt');if(e&&OF.b)e.innerHTML=trackInner(OF.b.status,OF.b.ref)};
async function ofLoad(b,s){OF.b=b;if(PC.for!==b.id){PC.for=b.id;PC.ask=false;PC.msg='';PC.good=false}const t=++OFN;
const [o,p]=await Promise.all([AU().rest(OQ+enc(b.id)+'&order=created_at.desc&limit=10',s),AU().rest('my_project_stage?select=stage,brief_id&brief_id=eq.'+enc(b.id)+'&limit=1',s)]);
if(t!==OFN||(!$('#of')&&!$('#pgt')))return;
if(o.ok&&Array.isArray(o.data)){OF.offers=o.data;OF.ok=true;OF.hide=false}
else if(o.offline||o.status===0){OF.ok=false;OF.hide=false}   /* connection lost: say so, with Retry */
else{OF.hide=true;OF.offers=[]}                                /* table missing (migration not run) or refused: hide the section, say nothing */
OF.stage=p.ok&&Array.isArray(p.data)&&p.data[0]&&(p.data[0].stage==='building'||p.data[0].stage==='delivered')?p.data[0].stage:'';
ofPaint();pgPaint();pjPaint();pjlLoad(b,s)}
async function ofAnswer(id,to){if(OF.busy)return;const o=OF.offers.find(x=>x.id===id);if(!o||o.status!=='sent')return;
OF.busy=true;OF.msg='';OF.good=false;ofPaint();
const s=await AU().session();
if(!s){OF.busy=false;OF.ask='';OF.msg=OFT.errAuth;ofPaint();ofFocus();return}
const body=to==='accepted'?{status:'accepted'}:{status:'declined',answer_note:OF.note.trim().slice(0,1000)};
const r=await AU().restW('brief_offers?id=eq.'+enc(id)+'&status=eq.sent',s,{method:'PATCH',prefer:'return=representation',body});
OF.busy=false;OF.ask='';OF.askId='';
if(r.ok&&Array.isArray(r.data)&&r.data[0]){try{AU().notify&&AU().notify('offer',r.data[0].id)}catch(e){}OF.msg=to==='accepted'?OFT.okAccepted:OFT.okDeclined;OF.good=true;OF.note=''}
else if(r.ok)OF.msg=OFT.errChanged;   /* zero rows: the offer is no longer open (withdrawn, replaced or answered). Do not retry. */
else OF.msg=(r.offline||r.status===0)?OFT.errOffline:r.status===401?OFT.errAuth:OFT.errGeneric;
if(r.ok&&OF.b)await ofLoad(OF.b,s);else ofPaint();
ofFocus()}
document.addEventListener('click',e=>{const x=e.target.closest('button[data-of]');if(!x||!x.closest('#of'))return;const a=x.dataset.of,id=x.dataset.id||'';
if(a==='retry'){if(OF.b){AU().session().then(s=>s&&ofLoad(OF.b,s))}return}
if(a==='back'){const was=OF.ask;OF.ask='';OF.askId='';ofPaint();const k=$('[data-of="'+was+'"]');k&&k.focus();return}
if(!UUIDRE.test(id))return;
if(a==='accept'||a==='decline'){OF.ask=a;OF.askId=id;OF.msg='';ofPaint();const k=a==='decline'?$('#ofnote'):$('#ofback');k&&k.focus()}
else if(a==='accept-yes')ofAnswer(id,'accepted');else if(a==='decline-yes')ofAnswer(id,'declined')});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='ofnote'&&$('#of')){OF.note=t.value;const c=$('#ofcnt');c&&(c.textContent=fill(OFT.count,{n:t.value.length}))}});
/* cancel a project request: allowed from "submitted" until the Founder sets the stage to building (the database enforces the same rule) */
const PC={ask:false,busy:false,msg:'',good:false,for:''},CANCELLABLE=['submitted','in_review','scheduled','in_discussion'];
/* Phase 5 (part 2): a client may have several briefs. Numbered by CREATION date, same number as the team sees (Project n). Read-only list: choosing a brief stays where it was. */
const CLOSEDP=['lost','rejected','cancelled','archived'];
async function pjlLoad(b,s){const e=$('#pjl');if(!e)return;const r=await AU().rest('client_briefs?select=id,ref,status,created_at&status=neq.draft&order=created_at.asc&limit=50',s);
if(!$('#pjl')||!r.ok||!Array.isArray(r.data)||r.data.length<2){const x=$('#pjl');x&&(x.innerHTML='');return}
const l=r.data,i=l.findIndex(x=>x.id===b.id),prev=i>0?l[i-1]:null,nw=prev&&CLOSEDP.includes(prev.status);
$('#pjl').innerHTML=nw?`<p class="note">${esc(fill(PJ.newNote,{ref:prev.ref}))}</p>`:''}
function pjPaint(){const e=$('#pjc');if(!e)return;const b=OF.b,msg=PC.msg?`<p class="${PC.good?'note okm':'err'}" role="${PC.good?'status':'alert'}" id="pjmsg">${esc(PC.msg)}</p>`:'';
if(!b||!CANCELLABLE.includes(b.status)){e.innerHTML=msg;return}
if(OF.stage){e.innerHTML=msg+`<p class="note">${esc(PJ.cancelLocked)}</p>`;return}
e.innerHTML=msg+(PC.ask?`<div class="card cb" role="group"><p>${esc(fill(PJ.cancelAsk,{ref:b.ref}))}</p><p><button class="btn p" type="button" data-pjc="yes"${PC.busy?' disabled':''}>${esc(PJ.cancelYes)}</button> <button class="btn" type="button" data-pjc="no"${PC.busy?' disabled':''}>${esc(PJ.cancelNo)}</button></p></div>`:`<p><button class="btn" type="button" data-pjc="ask">${esc(PJ.cancel)}</button></p>`)}
async function pjCancel(){const b=OF.b;if(!b||PC.busy)return;PC.busy=true;pjPaint();const s=await AU().session();
if(!s){PC.busy=false;PC.ask=false;PC.good=false;PC.msg=OFT.errAuth;pjPaint();return}
const r=await AU().restW('client_briefs?id=eq.'+enc(b.id)+'&status=in.(submitted,in_review,scheduled,in_discussion)',s,{method:'PATCH',prefer:'return=representation',body:{status:'cancelled'}});
PC.busy=false;PC.ask=false;
if(r.ok&&Array.isArray(r.data)&&r.data[0]){try{AU().notify&&AU().notify('brief_cancelled',r.data[0].id)}catch(e){}PC.good=true;PC.msg=PJ.cancelDone;document.dispatchEvent(new CustomEvent('culmera:acct',{detail:{id:b.id}}));return}
PC.good=false;PC.msg=/work has started/i.test(String((r.data&&r.data.message)||''))?PJ.cancelLocked:r.ok?OFT.errChanged:(r.offline||r.status===0)?OFT.errOffline:r.status===401?OFT.errAuth:PJ.cancelErr;pjPaint()}
document.addEventListener('click',e=>{const x=e.target.closest('button[data-pjc]');if(!x||!x.closest('#pjc'))return;const a=x.dataset.pjc;
if(a==='ask'){PC.ask=true;PC.msg='';pjPaint();const k=$('[data-pjc="no"]');k&&k.focus()}
else if(a==='no'){PC.ask=false;pjPaint();const k=$('[data-pjc="ask"]');k&&k.focus()}
else if(a==='yes')pjCancel()});
function timeline(br){if(!br)return '';const st=br.status,i=R.steps.findIndex(x=>x[0]===st);
if(i<0)return `<h2 style="margin-block-start:2.5rem">${esc(R.statusH)}</h2><p><span dir="ltr">${esc(br.ref)}</span> · <span class="pill">${esc(A.st[st]||st)}</span></p><p class="note">${esc(fill(st==='lost'?R.closedNote:st==='rejected'?R.rejectedNote:st==='cancelled'?R.cancelledNote:R.archivedNote,{email:C().email}))}</p>`;
return `<h2 style="margin-block-start:2.5rem">${esc(R.statusH)}</h2><p class="note">${esc(R.statusLead)} <span dir="ltr">${esc(br.ref)}</span></p><ol class="tl">${R.steps.map((x,k)=>`<li class="${k<i?'dn':k===i?'nw':''}" ${k===i?'aria-current="step"':''}><span class="tk" aria-hidden="true">${k<i?'✓':k+1}</span><div><b>${esc(x[1])}</b> <span class="sr">(${esc(k<i?R.stepsDone:k===i?R.stepsNow:R.stepsNext)})</span><span class="note">${esc(x[2])}</span></div></li>`).join('')}</ol>`}
const pricing=()=>`<details class="acd"><summary>${esc(R.priceH)}</summary><div class="pgrid">${R.price.map(p=>`<article class="pr"><h3>${esc(p[0])}</h3><p>${esc(p[1])}</p></article>`).join('')}</div><p class="note">${esc(R.priceNote)}</p></details>`;
const live=br=>!!br&&br.status!=='draft'&&br.status!=='lost'&&br.status!=='archived'&&br.status!=='rejected'&&br.status!=='cancelled';
/* one project, in the order a client needs it: where it stands, the offer, the call, the conversation, then cancel; the pricing note is folded away */
const extras=(br,callHtml)=>(CURB=br&&br.id||'',(br&&br.status!=='draft'?'<div id="pjl"></div>':'')+`<div id="pst">${live(br)?`<div id="pgt">${trackInner(br.status,br.ref)}</div>`:timeline(br)}</div>`+(br&&br.status!=='draft'?'<div id="of"></div>':'')+(callHtml||'')+(br&&br.status!=='draft'?`<h2 class="cvt" style="margin-block-start:2.5rem">${esc(CV.h)}</h2><div id="cv" aria-live="polite"><p>${esc(CV.loading)}</p></div><div id="pjc"></div>`:''))+pricing();
/* ---------- data export / deletion requests ---------- */
let DR={list:[],ok:true,ask:false,msg:'',good:false,busy:false};
const kindL=k=>k==='export'?R.kindExport:R.kindDeletion,pend=k=>DR.list.find(x=>x.kind===k&&(x.status==='open'||x.status==='in_progress'));
const dd=s=>{try{return new Intl.DateTimeFormat(L.locale,{dateStyle:'medium'}).format(new Date(s))}catch(e){return ''}};
function drPaint(){const b=$('#dr');if(!b)return;const mail=C().email;
b.innerHTML=`<p>${esc(R.dataP)}</p>${DR.ok?'':`<p class="err" role="alert">${esc(R.loadErr)} <a href="mailto:${esc(mail)}">${esc(mail)}</a></p>`}
${DR.list.length?`<ul class="rl">${DR.list.map(x=>`<li><span>${esc(kindL(x.kind))}</span><span class="note">${esc(fill(R.received,{d:dd(x.created_at)}))} · ${esc(R.rst[x.status]||x.status)}</span></li>`).join('')}</ul>`:''}
${DR.ask?`<div class="card cb" role="group" aria-label="${esc(R.delAsk)}"><p style="color:var(--ivory)">${esc(R.delAsk)}</p><button type="button" class="btn p" data-dr="deletion-yes" ${DR.busy?'disabled':''}>${esc(R.delYes)}</button> <button type="button" class="btn" data-dr="deletion-no" id="drkeep">${esc(R.delNo)}</button></div>`
:DR.ok?`<p>${pend('export')?`<span class="note">${esc(R.kindExport)}: ${esc(R.pending)}</span>`:`<button type="button" class="btn" data-dr="export" ${DR.busy?'disabled':''}>${esc(R.reqExport)}</button>`} ${pend('deletion')?`<span class="note">${esc(R.kindDeletion)}: ${esc(R.pending)}</span>`:`<button type="button" class="btn" data-dr="deletion" ${DR.busy?'disabled':''}>${esc(R.reqDelete)}</button>`}</p>`:''}
<p class="${DR.good?'note okm':'err'}" id="drm" role="status" aria-live="polite">${esc(DR.msg)}</p>`}
async function pull(){const s=await AU().session();if(!s)return null;const r=await AU().rest('data_requests?select=id,kind,status,created_at&order=created_at.desc&limit=20',s);DR.ok=r.ok&&Array.isArray(r.data);DR.list=DR.ok?r.data:[];return s}
async function rights(){if(!$('#dr'))return;DR={list:[],ok:true,ask:false,msg:'',good:false,busy:false};await pull();if(!$('#dr'))return;drPaint()}
async function dr(a){if(DR.busy)return;
if(a==='deletion'){DR.ask=true;DR.msg='';drPaint();const k=$('#drkeep');k&&k.focus();return}
if(a==='deletion-no'){DR.ask=false;drPaint();return}
const kind=a==='export'?'export':a==='deletion-yes'?'deletion':'';if(!kind)return;
DR.busy=true;DR.msg='';drPaint();const s=await AU().session();
const r=s?await AU().restW('data_requests',s,{prefer:'return=representation',body:{client_id:s.user.id,kind}}):{ok:false,status:401,data:{}};
DR.busy=false;DR.ask=false;
if(r.ok&&Array.isArray(r.data)&&r.data[0]){DR.good=true;DR.msg=R.sent;DR.list=[r.data[0],...DR.list];drPaint();return}
DR.good=false;if(r.data&&r.data.code==='23505'){DR.msg=R.dup;await pull()}else DR.msg=fill(R.err,{email:C().email});
if(!$('#dr'))return;drPaint()}
/* ---------- #/my-projects: the client's page of projects and price offers (read only) ----------
   One card per sent project: what he asked for (services + his own summary), status, work stage, and EVERY offer written for it (latest first).
   Reads only his own rows (client_briefs, brief_offers, my_project_stage). Answering an offer stays on the account page (one place, one set of rules). */
const MP=L.mp;
const mpSummary=a=>{let g=a&&a.project&&typeof a.project.goal==='string'?a.project.goal:'';g=g.replace(/\n*\u2014 Assistant note[\s\S]*$/,'').replace(/(?:^|\n)\u2014 Client specs \u2014[\s\S]*$/,'').replace(/ \[(?:drafted by assistant|completed by suggestion)\]/g,'').trim();return g.length>700?g.slice(0,700)+'…':g};
const mpDate=s=>{try{return new Intl.DateTimeFormat(L.locale,{dateStyle:'medium'}).format(new Date(s))}catch(e){return ''}};
function mpOffer(o,cur){let h=`<article class="ofc-card o-${esc(o.status)}"><p class="ofc-top">${ofPill(o.status)} <span class="note">${esc(MP.sentOn)} ${esc(mpDate(o.created_at))}${o.status==='accepted'||o.status==='declined'?' · '+esc(MP.answeredOn)+' '+esc(mpDate(o.updated_at||o.created_at)):''}</span></p><dl class="ofc-dl"><div><dt>${esc(OFT.price)}</dt><dd dir="ltr">${esc(money(o.price_usd))}</dd></div><div><dt>${esc(OFT.dur)}</dt><dd dir="auto">${esc(durOf(o))}</dd></div></dl>`;
h+=`<h4 class="ofc-h">${esc(OFT.scope)}</h4><p class="ofc-tx" dir="auto">${esc(o.scope)}</p>`;
if(o.terms&&String(o.terms).trim())h+=`<h4 class="ofc-h">${esc(OFT.terms)}</h4><p class="ofc-tx" dir="auto">${esc(o.terms)}</p>`;
if(o.status==='declined'&&o.answer_note&&String(o.answer_note).trim())h+=`<h4 class="ofc-h">${esc(OFT.reason)}</h4><p class="ofc-tx" dir="auto">${esc(o.answer_note)}</p>`;
if(o.status==='sent')h+=`<p class="note">${esc(MP.waiting)}</p><p><a class="btn p" href="#/account">${esc(MP.answer)}</a></p>`;
return h+'</article>'}
function mpProject(b,n,offers,stage){const types=(b.selected_types||[]).map(t=>{const z=window.GW&&window.GW.S&&window.GW.S[t];return {name:z&&z.name?z.name:t,desc:z&&z.desc?z.desc:''}});
const sum=mpSummary(b.answers),st=A.st[b.status]||b.status,ol=offers.filter(x=>x.brief_id===b.id).sort((x,y)=>String(y.created_at).localeCompare(String(x.created_at)));
const shown=ol.filter(x=>x.status!=='replaced'||true),first=shown[0]||null,rest=shown.slice(1);
return `<section class="pcur mpc pc${(n-1)%6}" aria-labelledby="mp${n}"><h2 id="mp${n}">${esc(fill(L.pj.projN,{n}))} · ${esc(types.map(x=>x.name).join(', ')||'—')}</h2>
<p class="note"><span dir="ltr">${esc(b.ref)}</span> · <span class="pill ${esc(b.status)}">${esc(st)}</span>${stage?` · <span class="pill">${esc(MP.stage[stage]||stage)}</span>`:''}</p>
<h3 class="ofc-h">${esc(MP.about)}</h3>
${types.length?`<ul class="mpsv">${types.map(x=>`<li><b>${esc(x.name)}</b>${x.desc?`<span class="note"> — ${esc(x.desc)}</span>`:''}</li>`).join('')}</ul>`:''}
<p class="ofc-tx" dir="auto">${sum?esc(sum):`<span class="note">${esc(MP.noSummary)}</span>`}</p>
<h3 class="ofc-h">${esc(MP.offersH)}</h3>
${first?`<p class="note">${esc(MP.current)}</p>${mpOffer(first)}${rest.length?`<details class="acd"><summary>${esc(MP.older)} (${rest.length})</summary>${rest.map(x=>mpOffer(x)).join('')}</details>`:''}`:`<p class="note">${esc(MP.noOffer)}</p>`}</section>`}
async function mpLoad(){const box=$('#mp');if(!box)return;const s=await AU().session();if(!s){location.hash='#/signin';return}
const [b,o,p]=await Promise.all([AU().rest('client_briefs?select=id,ref,status,created_at,selected_types,answers&status=neq.draft&order=created_at.asc&limit=50',s),AU().rest('brief_offers?select=id,brief_id,price_usd,duration_text,dur_unit,dur_min_days,dur_max_days,scope,terms,status,answer_note,created_at,updated_at&order=created_at.desc&limit=200',s),AU().rest('my_project_stage?select=stage,brief_id&limit=50',s)]);
if(!$('#mp'))return;
if(!b.ok||!Array.isArray(b.data)){box.innerHTML=`<p role="alert">${esc(MP.loadErr)}</p><p><button type="button" class="btn p" data-mp="retry">${esc(M.tryAgain)}</button></p>`;return}
if(!b.data.length){box.innerHTML=`<p>${esc(MP.none)}</p><p><a class="btn p" href="#/brief">${esc(MP.start)}</a></p>`;return}
const offers=o.ok&&Array.isArray(o.data)?o.data:[],stg=new Map((p.ok&&Array.isArray(p.data)?p.data:[]).map(x=>[x.brief_id,x.stage]));
box.innerHTML=b.data.map((x,i)=>mpProject(x,i+1,offers,stg.get(x.id)==='building'||stg.get(x.id)==='delivered'?stg.get(x.id):'')).reverse().join('')+`<details class="acd" open><summary>${esc(MP.howH)}</summary><ul>${MP.how.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`}
document.addEventListener('click',e=>{const x=e.target.closest('button[data-mp]');if(x&&$('#mp')&&x.dataset.mp==='retry')mpLoad()});
const myProjects=()=>{setTimeout(mpLoad,0);return `<section class="wrap pad tight hdrline" style="max-inline-size:980px"><h1 class="h1s">${esc(MP.title)}</h1><p class="lead-p">${esc(MP.lead)}</p><p><a class="btn" href="#/account">${esc(MP.back)}</a></p><div id="mp" aria-live="polite"><p>${esc(MP.loading)}</p></div></section>`};
/* ---------- registration ---------- */
window.PAGES=window.PAGES||{};window.PAGES.meeting=meeting;window.PAGES['my-projects']=myProjects;window.PAGES.title=Object.assign(window.PAGES.title||{},{meeting:M.title,'my-projects':MP.title});
window.CulmeraPortal={card,extras,rights,convo,fmt,tz,query:MQ};
})();
