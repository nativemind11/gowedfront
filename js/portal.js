/* CULMERA client portal (Phase 3: meetings by invitation only). No library.
   - #/meeting no longer exists: the old address sends the visitor to #/account, so old links and bookmarks keep working.
   - A client never asks for a call. Only the Project Manager invites (time, length, link). The client can ACCEPT or DECLINE an
     invitation, and CANCEL a confirmed call, through his own token (the database allows nothing else; see migration 013).
     The meeting link is shown only after he accepts (or the Project Manager confirms for him).
   - account extras: status timeline, "how pricing works", the conversation with the team.
   Nothing is deleted automatically. All strings live in L.mt, L.cv and L.dr. */
(()=>{
const M=L.mt,R=L.dr,A=L.auth,CV=L.cv,$=s=>document.querySelector(s),G=()=>window.GW,C=()=>G().C,esc=s=>G().esc(s),fill=(s,o)=>G().fill(s,o),AU=()=>window.CulmeraAuth,enc=encodeURIComponent;
/* ---------- time helpers ---------- */
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}};
const studio=()=>C().ownerTimezone||'UTC';
const zl=d=>{try{const p=new Intl.DateTimeFormat('en',{timeZone:studio(),timeZoneName:'shortOffset'}).formatToParts(d?new Date(d):new Date()).find(x=>x.type==='timeZoneName');return p?p.value:'UTC'}catch(e){return 'UTC'}};
const fmt=(d,z)=>{try{return new Intl.DateTimeFormat(L.locale,{dateStyle:'full',timeStyle:'short',timeZone:z}).format(d)}catch(e){return ''}};
const CLOSED=['won','lost','archived'],OPENB=['submitted','in_review','scheduled','in_discussion'];
const MQ='meetings?select=id,starts_at,timezone,duration_min,status,teams_url&status=in.(invited,confirmed,done)&order=starts_at.desc&limit=1';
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
function cvMsg(m){const mine=m.sender==='client',mt=m.meeting_id?CS.mts.find(x=>x.id===m.meeting_id):null;let h=`<article class="cvm ${mine?'me':''}"><p class="cvh"><b>${esc(mine?CV.you:CV.team)}</b> <span class="note">${esc(when(m.created_at,tz()))}</span></p>`;
if(m.kind==='meeting_confirmed'){h+=`<p><b>${esc(CV.confirmedH)}</b></p>`;if(mt){const d=new Date(mt.starts_at);h+=`<p class="note">${esc(fill(CV.callAt,{t:fmt(d,tz())}))} (<span dir="ltr">${esc(tz())}</span>)</p><p class="note">${esc(fill(CV.studioAt,{t:fmt(d,studio())}))} (<span dir="ltr">${esc(zl(d))}</span>)</p>${teamsLink(mt)}`}}
else if(m.kind==='meeting_invited'){h+=`<p><b>${esc(CV.invitedH)}</b></p>`;if(mt){const d=new Date(mt.starts_at);h+=`<p class="note">${esc(fill(CV.callAt,{t:fmt(d,tz())}))} (<span dir="ltr">${esc(tz())}</span>)</p><p class="note">${esc(fill(CV.studioAt,{t:fmt(d,studio())}))} (<span dir="ltr">${esc(zl(d))}</span>)</p><p>${pill(mt.status)} <span class="note">${esc(fill(M.min,{n:mt.duration_min}))}</span></p>`;
if(mt.status==='invited'&&d.getTime()>Date.now())h+=`<p class="note">${esc(CV.invitedNote)}</p>${ivBtns(mt.id)}`;else if(mt.status==='invited')h+=`<p class="note">${esc(M.invPast)}</p>`;else if(mt.status==='confirmed')h+=teamsLink(mt)}}
if(m.body)h+=`<p class="cvb" dir="auto">${esc(m.body)}</p>`;
if(!mine&&m.price_text)h+=`<p><span class="note">${esc(CV.price)}</span> <b dir="auto">${esc(m.price_text)}</b></p>`;
return h+'</article>'}
function cvForm(){if(!CS.ctx||CS.ctx.err)return '';const b=CS.ctx.brief;
if(CLOSED.includes(b.status))return `<p class="note">${esc(fill(CV.closed,{email:C().email}))}</p>`;
if(!cvOpen())return '';
return `<h3 class="wzq" style="font-size:1.3rem;margin-block-start:1.6rem">${esc(CV.replyH)}</h3><div class="cform"><label>${esc(CV.msgL)}<textarea id="cvbody" rows="5" maxlength="4000" placeholder="${esc(CV.msgPh)}">${esc(CS.body)}</textarea><span class="note" id="cvcnt">${esc(fill(CV.count,{n:CS.body.length}))}</span></label>
<p class="err" id="cverr" role="alert"></p><p><button type="button" class="btn p big" id="cvsend" data-cv="send" ${CS.busy?'disabled':''}>${esc(CS.busy?CV.sending:CV.send)}</button></p></div>`}
function cvPaint(){const box=$('#cv');if(!box)return;const c=CS.ctx;
if(!c){box.innerHTML=`<p>${esc(CV.loading)}</p>`;return}
if(c.err){box.innerHTML=`<p role="alert">${esc(CV.loadErr)}</p><p><button type="button" class="btn p" data-cv="retry">${esc(M.tryAgain)}</button></p>`;return}
box.innerHTML=`<p class="note">${esc(CV.lead)}</p>${CS.msg?`<p class="${CS.ok?'note okm':'err'}" role="${CS.ok?'status':'alert'}" id="cvmsg">${esc(CS.msg)}</p>`:''}${CS.msgs.length?`<div class="cvl">${CS.msgs.map(cvMsg).join('')}</div>`:`<p>${esc(CV.empty)}</p>`}${cvForm()}`}
async function cvLoad(){const box=$('#cv');if(!box)return;CS.ctx=null;cvPaint();
const s=await AU().session();if(!$('#cv')||!s)return;
const br=await AU().rest('client_briefs?select=id,ref,status&order=updated_at.desc&limit=1',s);if(!$('#cv'))return;
if(!br.ok||!Array.isArray(br.data)){CS.ctx={err:true};cvPaint();return}
const b=br.data[0];if(!b||b.status==='draft'){box.innerHTML='';const h=box.previousElementSibling;if(h&&h.classList.contains('cvt'))h.hidden=true;return}
const q=enc(b.id),[ms,mt]=await Promise.all([AU().rest('brief_messages?select=id,sender,kind,body,price_text,meeting_id,created_at&brief_id=eq.'+q+'&order=created_at.asc&limit=200',s),AU().rest('meetings?select=id,starts_at,timezone,duration_min,status,teams_url&brief_id=eq.'+q+'&order=starts_at.desc&limit=20',s)]);
if(!$('#cv'))return;if(!ms.ok||!mt.ok||!Array.isArray(ms.data)||!Array.isArray(mt.data)){CS.ctx={err:true};cvPaint();return}
CS.ctx={uid:s.user.id,brief:b};CS.msgs=ms.data;CS.mts=mt.data;cvPaint()}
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
const convo=()=>{CS={...CS,ctx:null,msgs:[],mts:[],busy:false,msg:'',ok:false,body:'',rid:uuid()};return cvLoad()};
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
async function cardRefresh(s){if(!$('#mcard'))return;const r=await AU().rest(MQ,s);const e=$('#mcard');if(!e||!r.ok||!Array.isArray(r.data))return;e.outerHTML=card(r.data[0]||null)}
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
function timeline(br){if(!br)return '';const st=br.status,i=R.steps.findIndex(x=>x[0]===st);
if(i<0)return `<h2 style="margin-block-start:2.5rem">${esc(R.statusH)}</h2><p><span dir="ltr">${esc(br.ref)}</span> · <span class="pill">${esc(A.st[st]||st)}</span></p><p class="note">${esc(fill(st==='lost'?R.closedNote:R.archivedNote,{email:C().email}))}</p>`;
return `<h2 style="margin-block-start:2.5rem">${esc(R.statusH)}</h2><p class="note">${esc(R.statusLead)} <span dir="ltr">${esc(br.ref)}</span></p><ol class="tl">${R.steps.map((x,k)=>`<li class="${k<i?'dn':k===i?'nw':''}" ${k===i?'aria-current="step"':''}><span class="tk" aria-hidden="true">${k<i?'✓':k+1}</span><div><b>${esc(x[1])}</b> <span class="sr">(${esc(k<i?R.stepsDone:k===i?R.stepsNow:R.stepsNext)})</span><span class="note">${esc(x[2])}</span></div></li>`).join('')}</ol>`}
const pricing=()=>`<h2 style="margin-block-start:2.5rem">${esc(R.priceH)}</h2><div class="pgrid">${R.price.map(p=>`<article class="pr"><h3>${esc(p[0])}</h3><p>${esc(p[1])}</p></article>`).join('')}</div><p class="note">${esc(R.priceNote)}</p>`;
const extras=br=>(br&&br.status!=='draft'?`<h2 class="cvt" style="margin-block-start:2.5rem">${esc(CV.h)}</h2><div id="cv" aria-live="polite"><p>${esc(CV.loading)}</p></div>`:'')+timeline(br)+pricing();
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
/* ---------- registration ---------- */
window.PAGES=window.PAGES||{};window.PAGES.meeting=meeting;window.PAGES.title=Object.assign(window.PAGES.title||{},{meeting:M.title});
window.CulmeraPortal={card,extras,rights,convo,fmt,tz,query:MQ};
})();
