/* CULMERA team consoles (Phase 4). No library. One private route, #/team, that adapts to the signed-in role:
   Partner  : personal code and link, the NAMES of his clients, how many, the project each one asked for, Playbook. Nothing else.
   Director : READ ONLY. His partners, each partner's clients, the project each client asked for, each client's brief status and
              answers, the calls, Playbook. He changes nothing (no status, calls, partners, invitations).
   Project Manager  : everything, plus status changes, call confirmation, partners on/off, invitations, reassigning clients, roles,
              suspend / delete, data requests, activity log and CSV export.
   Every read and write uses the signed-in user's own token, so access rules decides what each role can see and do
   (Partner and Director read through the read-only views of update 07); this page only hides buttons that would be refused. People management that needs the service key (invite, suspend, delete) goes
   through the API (/api/admin), which checks the role again on the server. All strings live in L.tm.
   Phase 2 (Project Manager only): the conversation with each client (reply + optional price) and the invitation to a call (Phase 3: only the Project Manager starts a call), confirming a call with a Teams link
   pasted by hand, the public (visitor) briefs with an email-only reply. Every write goes through POST /api/reply with a fresh req_id per press.
   Partner and Director never ask for, and never see, any message, price or link (those tables are not readable by them). */
(()=>{
const T=L.tm,PJ=L.pj,A=L.auth,M=L.mt,$=s=>document.querySelector(s),G=()=>window.GW,C=()=>G().C,esc=s=>G().esc(s),fill=(s,o)=>G().fill(s,o),AU=()=>window.CulmeraAuth,enc=encodeURIComponent;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,CAP=1000,WEEK=7*864e5;
const PST=['pending','building','delivered'],PJS=['pending','closed','agreed','building','delivered'];
/* Phase 7: ONE status list for a project. It is the brief status plus the stage written for that brief, shown as a single choice:
   before the agreement (submitted ... in discussion) | the project (agreed, in progress, delivered) | closed (rejected, cancelled, archived). Nothing new in the database. */
const U3=['agreed','building','delivered'];
const curSt=(b,x)=>b.status==='won'?(x&&(x.stage==='building'||x.stage==='delivered')?x.stage:'agreed'):b.status;
const stLabel=k=>k==='agreed'?T.pjs.agreed:(k==='building'||k==='delivered')?T.pst[k]:(A.st[k]||k);
/* Phase 5: ONE rule for what everybody reads (the same as private.project_status in migration 016): the brief status + the stage written for that brief. */
const pjStatus=(bs,st)=>['lost','rejected','cancelled'].includes(bs)?'closed':(bs==='won'||bs==='archived')&&(st==='building'||st==='delivered')?st:bs==='won'?'agreed':bs==='archived'?'closed':'pending';
/* Phase 4B: the written offer. LRE is the same pattern as js/brief.js (the client's own time range, stored as one English text). */
const TOF=L.tof,OFT=L.of,UD={days:1,weeks:7,months:30},LRE=/^(?:(From|Up to) )?(\d{1,3})(?:–(\d{1,3}))? (days|weeks|months)$/;
const lmax=v=>{const m=LRE.exec(String(v||''));if(!m)return null;const[,k,a,c,u]=m;return k==='From'?null:Number(c||a)*UD[u]};
const BST=['submitted','in_review','scheduled','in_discussion','won','lost','archived','rejected','cancelled'];
const TABS={partner:['overview','clients','playbook'],director:['overview','clients','team','playbook'],founder:['overview','clients','public','meetings','team','requests','announcements','audit','playbook']};
const fresh=()=>({me:null,tab:'overview',open:null,ask:null,f:{q:'',st:'',p:'',ms:'active',tb:'',lk:'home'},lim:100,det:null,aud:null,audLim:200,state:'load',msg:'',ok:false,fs:{}});
let S=fresh(),D=null;
/* ---------- helpers ---------- */
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}};
const studio=()=>C().ownerTimezone||'UTC';
const zl=d=>{try{const p=new Intl.DateTimeFormat('en',{timeZone:studio(),timeZoneName:'shortOffset'}).formatToParts(d?new Date(d):new Date()).find(x=>x.type==='timeZoneName');return p?p.value:'UTC'}catch(e){return 'UTC'}};
const LOCS={ar:'ar-EG-u-nu-latn',de:'de-DE',fr:'fr-FR',en:'en-GB'},loc=()=>((window.LANGS||{})[L.lang]||{}).l||LOCS[L.lang]||L.locale;
/* dates: the locale comes from the language, so the month is in the page's language (Arabic never showed "Nov 2026 1"); a short date is day + month name + year */
const when=(d,z,short)=>{try{return new Intl.DateTimeFormat(loc(),short?{day:'numeric',month:'short',year:'numeric',timeZone:z||undefined}:{dateStyle:'full',timeStyle:'short',timeZone:z||undefined}).format(new Date(d))}catch(e){return ''}};
const pill=(s,l)=>`<span class="pill ${esc(s)}">${esc(l)}</span>`;
const bpill=s=>pill(s,A.st[s]||s),mpill=s=>pill(s,M.mst[s]||s);
/* project status of a client (update 09): pending / building / delivered, plus the amount in USD once delivered */
const usd=n=>{try{return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n)}catch(e){return '$'+n}};
const pstPill=s=>pill('p-'+s,(T.pjs&&T.pjs[s])||(T.pst&&T.pst[s])||s);
/* a person with no name and no visible email (a Director sees names only): "Partner without a name · CODE" instead of a bare dash */
const nm=p=>{if(!p)return T.unknown;if(p.full_name||p.email)return p.full_name||p.email;if(p.role==='partner'){const x=typeof D!=='undefined'&&D&&D.pa&&D.pa.get(p.id);return T.unnamedP+(x&&x.code?' · '+x.code:'')}return '—'};
const site=()=>C().siteUrl.replace(/\/$/,'');
const adminUrl=()=>String(C().api||'').replace(/\/brief\/?$/,'/admin');
const replyUrl=()=>String(C().api||'').replace(/\/brief\/?$/,'/reply');
const uuid=()=>{try{if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')}catch(e){return null}};
const HTTPS=/^https:\/\/[^\s]+$/;
const say=(t,ok)=>{S.msg=t||'';S.ok=!!ok;const e=$('#tmmsg');if(e){e.textContent=S.msg;e.style.color=ok?'':'#f0a3a3'}};
/* the message of a button that sits inside a box: shown right under that button (not at the top of the page) */
const sayAt=(id,t,ok)=>{const b=$('#'+id);if(!b)return say(t,ok);say('');let p=b.querySelector('.tm-local');if(!p){p=document.createElement('p');p.className='note tm-local';p.setAttribute('role','status');p.setAttribute('aria-live','polite');b.appendChild(p)}p.textContent=t||'';p.style.color=ok?'':'#f0a3a3'};
const role=()=>S.me&&S.me.role;
const isF=()=>role()==='founder',isDir=()=>role()==='director',isP=()=>role()==='partner',canManage=()=>isF(),seesOwner=()=>isF()||isDir();
/* ---------- data ---------- */
async function admin(action,body,url){const s=await AU().session();if(!s)return{ok:false,data:{code:'auth'}};const U=url||adminUrl();if(!U)return{ok:false,data:{code:'noApi'}};
const ac=new AbortController(),t=setTimeout(()=>ac.abort(),20000);
try{const r=await fetch(U,{method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.access_token},body:JSON.stringify({action,...body})});let d={};try{d=await r.json()}catch(e){}return{ok:r.ok&&d.ok!==false,status:r.status,data:d}}
catch(e){return{ok:false,data:{code:'offline'}}}finally{clearTimeout(t)}}
const why=r=>T.err[(r.data&&r.data.code)||'']||T.err.generic;
/* the reply API: Project Manager only, every press carries its own req_id (a double click can never send twice) */
const rpl=(action,body)=>admin(action,body,replyUrl());
const rwhy=r=>{const c=(r.data&&r.data.code)||'';if(c==='claimed')return T.g.claimed;return T.rp.err[c]||T.err[c]||T.err.generic};
async function rd(path){const s=await AU().session();if(!s)return{ok:false,auth:true};const r=await AU().rest(path,s);return r.ok&&Array.isArray(r.data)?{ok:true,rows:r.data}:{ok:false,status:r.status}}
/* write with the user's token; n = number of rows really changed (zero rows means access rules refused it) */
async function mut(path,body,method,prefer){const s=await AU().session();if(!s)return{ok:false,n:0};const r=await AU().restW(path,s,{method:method||'PATCH',body,prefer:prefer||'return=representation'});
return{ok:r.ok,n:r.ok&&Array.isArray(r.data)?r.data.length:0,status:r.status,rows:Array.isArray(r.data)?r.data:[]}}
/* a view with the update 09 columns; if update 09 is not applied yet the old columns are read, so nothing breaks */
async function rdv(view,base,extra){const r=await rd(view+'?select='+base+','+extra+'&limit='+CAP);return r.ok?r:rd(view+'?select='+base+'&limit='+CAP)}
/* 018: visitor briefs with their owner, stage and commissions; if update 018 is not applied yet the old columns are read, so nothing breaks */
async function rdPub(){const base='briefs?select=ref,created_at,name,email,company,country,timezone,items_count,payload,status',tail='&order=created_at.desc&limit=300';
const r=await rd(base+',partner_id,code_used,stage,partner_amount_usd,director_amount_usd,updated_at,claimed_at,claimed_brief_id'+tail);return r.ok?{...r,g:true}:rd(base+tail)}
const stg=x=>PST.includes(x.project_stage)?x.project_stage:'pending',amtOf=x=>x.amount_usd==null||x.amount_usd===''?null:Number(x.amount_usd);
async function load(){const s=await AU().session();if(!$('#tm'))return;if(!s){location.hash='#/signin';return}
const pr=await rd('profiles?select=id,full_name,email,role,status,locale,created_at&order=created_at.desc&limit='+CAP);if(!$('#tm'))return;
if(!pr.ok){S.state='err';paint();return}
const me=pr.rows.find(x=>x.id===s.user.id);
if(!me){S.state='paused';paint();return}
if(me.status!=='active'){await AU().signOut();location.hash='#/signin';location.reload();return}
if(me.role==='client'){location.hash='#/account';return}
const EMPTY={ok:true,rows:[]};let gv=null;const pbq=()=>rd('playbook?select=key,sort,title,body&order=sort.asc'),named=(rows,r)=>rows.map(x=>({id:x.profile_id,full_name:x.full_name||'',email:'',role:r,status:'active',locale:'en',created_at:x.created_at}));
let people=pr.rows,pa,cl,br,ms,iv,pb,rq,types=null,ex=null,pjv=null;
if(me.role==='founder'){
[pa,cl,br,ms,iv,pb,rq]=await Promise.all([rd('partners?select=profile_id,code,director_id,active&limit='+CAP),rd('clients?select=profile_id,partner_id,code_used,company,country,phone,created_at&limit='+CAP),
rd('client_briefs?select=id,ref,client_id,status,locale,selected_types,created_at,updated_at,submitted_at&order=updated_at.desc&limit='+CAP),rd('meetings?select=id,brief_id,client_id,starts_at,timezone,duration_min,status,note,answered_at&order=starts_at.desc&limit='+CAP),
rd('invitations?select=id,email,role,director_id,invited_by,expires_at,accepted_at,created_at&accepted_at=is.null&order=created_at.desc&limit=200'),
pbq(),Promise.resolve(EMPTY)]);
const [xm,xv,xp,xt,xj]=await Promise.all([rd('brief_messages?select=id,brief_id,client_id,sender,kind,body,price_text,proposes_meeting,meeting_id,email_status,email_at,created_at&order=created_at.asc&limit='+CAP),
rd('visitor_replies?select=id,brief_ref,body,price_text,proposes_meeting,email_status,email_at,created_at&order=created_at.asc&limit='+CAP),
rdPub(),
rd('meetings?select=id,teams_url&teams_url=not.is.null&limit='+CAP),rd('brief_projects?select=brief_id,client_id,stage,partner_amount_usd,director_amount_usd,updated_at&limit='+CAP)]);
const xa=await rd('announcements?select=id,title,body,starts_at,expires_at,created_at&order=created_at.desc&limit=200');
/* Phase 4B: written offers (Project Manager only: Partner and Director never read this table). null when migration 014 is not applied. */
const xo=await rd('brief_offers?select=id,brief_id,client_id,brief_ref,price_usd,duration_text,dur_unit,dur_min_days,dur_max_days,scope,terms,status,answer_note,answered_at,email_status,email_at,created_at&order=created_at.desc&limit='+CAP);
/* Phase 2: which briefs have a logo or pictures (metadata only: no path, no link). null when migration 012 is not applied. */
const xf=await rd('brief_files?select=id,public_ref,client_brief_id,client_id,kind,mime,bytes,width,height,created_at&order=created_at.asc&limit='+CAP);
ex={g018:!!xp.g,files:xf.ok?xf.rows:null,offers:xo.ok?xo.rows:null,ann:xa.ok?xa.rows:null,msgs:xm.ok?xm.rows:null,vis:xv.ok?xv.rows:null,pub:xp.ok?xp.rows:null,tu:xt.ok?xt.rows:null,proj:xj.ok?xj.rows:null}}
else if(me.role==='director'){
/* read-only views of update 07: names only, no contact details, no notes */
const [p1,tm,c1,b1,m1,pb1]=await Promise.all([rd('partners?select=profile_id,code,director_id,active&limit='+CAP),rd('director_team?select=profile_id,full_name,director_id,active,created_at&limit='+CAP),
rd('director_clients?select=profile_id,partner_id,full_name,created_at&limit='+CAP),rd('director_briefs?select=id,ref,client_id,status,locale,selected_types,created_at,updated_at,submitted_at&order=updated_at.desc&limit='+CAP),
Promise.resolve(EMPTY),pbq()]);
if(![p1,tm,c1,b1,m1].every(x=>x.ok)){if(!$('#tm'))return;S.state='err';paint();return}
/* Phase 5: one row per project with the Director's own commission. null when migration 016 is not applied (the page then shows the old per-client stage). */
pjv=await rd('director_projects?select=profile_id,partner_id,brief_id,n,selected_types,created_at&order=n.asc&limit='+CAP);
gv=await rd('director_guests?select=id,partner_id,full_name,selected_types,created_at&order=created_at.desc&limit='+CAP);
people=[...pr.rows,...named(tm.rows,'partner'),...named(c1.rows,'client')];
pa={ok:true,rows:[...new Map([...tm.rows.map(x=>({profile_id:x.profile_id,code:'',director_id:x.director_id,active:x.active})),...p1.rows].map(x=>[x.profile_id,x])).values()]};
cl={ok:true,rows:c1.rows.map(x=>({profile_id:x.profile_id,partner_id:x.partner_id,code_used:null,company:'',country:'',phone:null,created_at:x.created_at,stage:stg(x),amt:amtOf(x)}))};
br=b1;ms=m1;iv=EMPTY;pb=pb1;rq=EMPTY}
else{
/* partner: only the names of his clients and the project each asked for */
const [p1,c1,pb1]=await Promise.all([rd('partners?select=profile_id,code,director_id,active&limit='+CAP),rd('partner_clients?select=profile_id,full_name,selected_types,created_at&limit='+CAP),pbq()]);
if(![p1,c1].every(x=>x.ok)){if(!$('#tm'))return;S.state='err';paint();return}
/* Phase 5: one row per project with the Partner's own commission (no brief id, no Director amount). null when migration 016 is not applied. */
pjv=await rd('partner_projects?select=profile_id,n,selected_types,created_at&order=n.asc&limit='+CAP);
gv=await rd('partner_guests?select=id,full_name,selected_types,created_at&order=created_at.desc&limit='+CAP);
people=[...pr.rows,...named(c1.rows,'client')];types=new Map(c1.rows.map(x=>[x.profile_id,x.selected_types||[]]));
pa=p1;cl={ok:true,rows:c1.rows.map(x=>({profile_id:x.profile_id,partner_id:me.id,code_used:null,company:'',country:'',phone:null,created_at:x.created_at,stage:stg(x),amt:amtOf(x)}))};
br=EMPTY;ms=EMPTY;iv=EMPTY;pb=pb1;rq=EMPTY}
if(!$('#tm'))return;if(![pa,cl,br,ms,iv].every(x=>x.ok)){S.state='err';paint();return}
S.me=me;D={guests:gv&&gv.ok?gv.rows:[],profiles:people,pm:new Map(people.map(x=>[x.id,x])),partners:pa.rows,pa:new Map(pa.rows.map(x=>[x.profile_id,x])),clients:cl.rows,briefs:br.rows,meetings:ms.rows,inv:iv.rows,pb:pb.ok?pb.rows:null,req:rq.ok?rq.rows:[],types,ex,pjrows:pjv&&pjv.ok?pjv.rows:null};
D.cap=[pr,pa,cl,br,ms].some(x=>x.rows.length>=CAP);index();S.state='ok';paint();{const g=window.CulmeraGo&&window.CulmeraGo.take('team');if(g)goTo(g)}}

/* Phase 5 (part 2): a client can have several briefs. Each non-draft brief gets a number by CREATION date (Project 1, 2, ...), the same number as in the Partner / Director lists.
   D.lb = the brief shown by default: the newest OPEN one (submitted ... won), else the newest sent one, else the newest draft. It no longer jumps when a brief is edited (updated_at is not used). */
const OPENB=['submitted','in_review','scheduled','in_discussion','won'],CLOSEDB=['lost','rejected','cancelled','archived'];
function index(){D.lb=new Map();D.bb=new Map();D.num=new Map();D.prevClosed=new Map();for(const b of D.briefs){(D.bb.get(b.client_id)||D.bb.set(b.client_id,[]).get(b.client_id)).push(b)}
for(const [cid,l] of D.bb){l.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)));let n=0,prev=null;
for(const b of l){if(b.status==='draft')continue;D.num.set(b.id,++n);if(prev&&CLOSEDB.includes(prev.status))D.prevClosed.set(b.id,prev);prev=b}
const nd=l.filter(b=>b.status!=='draft'),op=nd.filter(b=>OPENB.includes(b.status));D.lb.set(cid,(op.length?op:nd.length?nd:l).slice(-1)[0])}
D.mc=new Map();for(const m of D.meetings){(D.mc.get(m.client_id)||D.mc.set(m.client_id,[]).get(m.client_id)).push(m)}
D.cm=new Map(D.clients.map(x=>[x.profile_id,x]));
pjIndex();
D.mm=new Map();D.vm=new Map();D.tu=new Map();D.oref=new Map();
if(D.ex){for(const x of D.ex.msgs||[]){(D.mm.get(x.brief_id)||D.mm.set(x.brief_id,[]).get(x.brief_id)).push(x)}
for(const x of D.ex.vis||[]){(D.vm.get(x.brief_ref)||D.vm.set(x.brief_ref,[]).get(x.brief_ref)).push(x)}
for(const x of D.ex.tu||[])D.tu.set(x.id,x.teams_url);
const bidRef=new Map(D.briefs.map(b=>[b.id,b.ref]));   /* an account offer has brief_id (brief_ref is null): key it by the brief's ref, like a visitor offer */
for(const x of D.ex.offers||[]){const k=typeof x.brief_ref==='string'?x.brief_ref:bidRef.get(x.brief_id);if(k)(D.oref.get(k)||D.oref.set(k,[]).get(k)).push(x)}}
fIndex()}
/* Phase 5: the projects of each client (one per non-draft brief). Founder: built from the briefs + brief_projects. Partner/Director: the rows of their own view (their own commission only). null = migration 016 not applied. */
function pjIndex(){D.pj=null;D.bp=new Map();
if(D.ex){if(!D.ex.proj)return;D.bp=new Map(D.ex.proj.map(x=>[x.brief_id,x]));D.pj=new Map();
for(const c of D.clients){const l=(D.bb.get(c.profile_id)||[]).filter(b=>b.status!=='draft').sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)));
D.pj.set(c.profile_id,l.map((b,i)=>{const x=D.bp.get(b.id),st=x&&PST.includes(x.stage)?x.stage:'pending',ps=pjStatus(b.status,st),dl=ps==='delivered'&&x;return{n:i+1,bid:b.id,ref:b.ref,types:b.selected_types||[],status:ps,pa:dl&&x.partner_amount_usd!=null?Number(x.partner_amount_usd):null,da:dl&&x.director_amount_usd!=null?Number(x.director_amount_usd):null}}))}}
else if(D.pjrows){D.pj=new Map();for(const x of D.pjrows){const l=D.pj.get(x.profile_id)||D.pj.set(x.profile_id,[]).get(x.profile_id);l.push({n:Number(x.n)||l.length+1,bid:x.brief_id||'',types:x.selected_types||[],status:PJS.includes(x.project_status)?x.project_status:'pending',amt:x.amount_usd==null||x.amount_usd===''?null:Number(x.amount_usd)})}}}
/* files by brief reference (BR-… for a visitor's brief, CB-… for a client's) */
function fIndex(){D.fb=new Map();if(!D.ex||!D.ex.files)return;const rb=new Map(D.briefs.map(b=>[b.id,b.ref]));for(const x of D.ex.files){const k=x.public_ref||rb.get(x.client_brief_id);if(!k)continue;(D.fb.get(k)||D.fb.set(k,[]).get(k)).push(x)}}
const pickB=cid=>{const l=D.bb.get(cid)||[],w=S.bsel&&S.bsel[cid];return l.find(x=>x.id===w)||D.lb.get(cid)};
const reqN=b=>b&&D.num.get(b.id)?fill(T.pjN,{n:D.num.get(b.id)}):'';
const newTag=b=>b&&D.prevClosed.has(b.id)?` <span class="pill p-new">${esc(T.pjNew)}</span>`:'';
const sentOf=cid=>(D.bb.get(cid)||[]).filter(x=>x.status!=='draft');
/* the Brief column: ONE line per project when the client has more than one */
const briefCell=c=>{const l=sentOf(c.profile_id);if(l.length<2){const b=D.lb.get(c.profile_id);return b?`<span dir="ltr">${esc(b.ref)}</span><br>${bpill(b.status)}`:`<span class="note">${esc(T.fNoBrief)}</span>`}
return l.map(x=>`<div class="pj-line"><span class="note">${esc(reqN(x))}</span> <span dir="ltr">${esc(x.ref)}</span> ${bpill(x.status)}${newTag(x)}</div>`).join('')};
const callOf=(cid,bid)=>{const a=(D.mc.get(cid)||[]).filter(m=>!bid||m.brief_id===bid);return a.filter(m=>m.status==='invited'||m.status==='confirmed').sort((x,y)=>String(x.starts_at).localeCompare(String(y.starts_at)))[0]||a.find(m=>m.status==='done')||null};
const pjList=c=>(D.pj&&D.pj.get(c.profile_id))||null;
const pjPills=c=>{const l=pjList(c);if(!l)return pstPill(c.stage||'pending');if(!l.length)return pstPill('pending');return l.length===1?pstPill(l[0].status):l.map(x=>`<div class="pj-line"><span class="note">${esc(fill(T.pjN,{n:x.n}))}</span> ${pstPill(x.status)}</div>`).join('')};
/* the Partner / Director: ONLY their own commission, one line per delivered project */
const amtCell=c=>{const l=pjList(c);if(!l)return c.stage==='delivered'&&c.amt!=null?`<b dir="ltr" class="tm-amt">${esc(usd(c.amt))}</b><br><span class="note">${esc(isDir()?T.amtToYou:T.amtToDir)}</span>`:'—';
const r=l.filter(x=>x.status==='delivered'&&x.amt!=null);if(!r.length)return '—';
return r.map(x=>`<div>${l.length>1?`<span class="note">${esc(fill(T.pjN,{n:x.n}))}</span> `:''}<b dir="ltr" class="tm-amt">${esc(usd(x.amt))}</b></div>`).join('')+`<span class="note">${esc(T.amtToYou)}</span>`};
/* the Project Manager: both commissions of every delivered project */
const fAmts=c=>{const l=pjList(c);if(!l)return c.stage==='delivered'&&c.amt!=null?`<br><b dir="ltr" class="tm-amt">${esc(usd(c.amt))}</b>`:'';
return l.filter(x=>x.status==='delivered'&&(x.pa!=null||x.da!=null)).map(x=>`<div>${l.length>1?`<span class="note">${esc(fill(T.pjN,{n:x.n}))}</span> `:''}${x.pa!=null?`<span class="note">${esc(T.cmP)}</span> <b dir="ltr" class="tm-amt">${esc(usd(x.pa))}</b>`:''}${x.pa!=null&&x.da!=null?' · ':''}${x.da!=null?`<span class="note">${esc(T.cmD)}</span> <b dir="ltr" class="tm-amt">${esc(usd(x.da))}</b>`:''}</div>`).join('')};
const servicesCell=c=>{const l=pjList(c);if(l&&l.length>1)return l.map(x=>`<div><span class="note">${esc(fill(T.pjN,{n:x.n}))}</span> ${esc(projText(x.types)||'—')}</div>`).join('');return esc(projText(projOf(c.profile_id))||'—')};
const projOf=cid=>D.types?(D.types.get(cid)||[]):((D.lb.get(cid)||{}).selected_types||[]);
const projText=a=>(a||[]).map(x=>{const t=G().S[x];return t?t.name:x}).join(', ');
const ownerLabel=c=>{if(!c.partner_id)return T.direct;if(c.partner_id===S.me.id)return T.fYou;return nm(D.pm.get(c.partner_id))};
const dirLabel=c=>{if(!c.partner_id)return T.direct;const o=D.pm.get(c.partner_id);if(o&&o.role==='director')return nm(o);const x=D.pa.get(c.partner_id);return x&&x.director_id?nm(D.pm.get(x.director_id)):T.direct};
const myCode=()=>{const p=D.pa.get(S.me.id);return p&&p.code||''};
const linkFor=()=>{const c=myCode(),b=site()+'/'+(c?'?ref='+enc(c):'');return S.f.lk==='signup'?b+'#/signup':b};
/* ---------- 018: clients WITHOUT an account (guests): their own section everywhere account clients are listed ---------- */
const gStat=g=>g.status==='new'?'submitted':g.status,gKey=g=>curSt({status:gStat(g)},{stage:g.stage});
const gPill=g=>pill('u-'+gKey(g),stLabel(gKey(g))),gTag=()=>` <span class="pill g-tag">${esc(T.g.tag)}</span>`;
const gTypes=g=>((g.payload&&Array.isArray(g.payload.items)&&g.payload.items)||[]).map(i=>i&&i.slug).filter(Boolean);
/* every guest this person may see. Founder: the visitor briefs (a guest who made an account has moved to the accounts). Partner / Director: the rows of their own view (name and services only). */
const guests=()=>isF()?((D.ex&&D.ex.pub)||[]).filter(g=>!g.claimed_at&&g.status!=='spam').map(g=>({...g,types:gTypes(g),owner:g.partner_id||null,full:g.name}))
:(D.guests||[]).map(g=>({...g,types:g.selected_types||[],owner:g.partner_id||(isP()?S.me.id:null),full:g.full_name}));
const guestsOf=id=>guests().filter(g=>g.owner===id);
function guestsShown(){const q=S.f.q.trim().toLowerCase();return guests().filter(g=>{if(q&&!((g.full||'')+' '+(g.email||'')+' '+(g.company||'')).toLowerCase().includes(q))return false;
if(isF()&&S.f.st&&(S.f.st==='none'||gKey(g)!==S.f.st))return false;if(seesOwner()&&S.f.p&&(S.f.p==='direct'?(isF()?!!g.owner:g.owner!==S.me.id):g.owner!==S.f.p))return false;return true})}
const gAmts=g=>isF()&&g.stage==='delivered'?itemFAmt({status:'delivered',pa:g.partner_amount_usd!=null?Number(g.partner_amount_usd):null,da:g.director_amount_usd!=null?Number(g.director_amount_usd):null}):'';
function guestSection(){const rows=guestsShown();if(!rows.length)return '';
const head=`<h2 class="h2s g-h">${esc(T.g.h)} <span class="note">(${rows.length})</span></h2><p class="note">${esc(isF()?T.g.lead:T.g.leadStaff)}</p>`;
if(!isF())return head+`<div class="tw"><table class="tm slim g-list"><caption class="sr">${esc(T.g.h)}</caption><thead><tr><th scope="col">${esc(T.colClient)}</th><th scope="col">${esc(PJ.projectsH)}</th></tr></thead><tbody>${rows.slice(0,S.lim).map(g=>`<tr><th scope="row"><b>${esc(g.full)}</b>${gTag()}</th><td>${esc(projText(g.types)||'—')}</td></tr>`).join('')}</tbody></table></div>`;
return head+`<div class="tw"><table class="tm fl g-list"><caption class="sr">${esc(T.g.h)}</caption><thead><tr><th scope="col">${esc(T.colClient)}</th><th scope="col">${esc(PJ.projectsH)}</th><th scope="col">${esc(T.colOwner)}</th></tr></thead><tbody>${rows.slice(0,S.lim).map(g=>{const o={partner_id:g.owner};return `<tr><th scope="row"><b>${esc(g.full)}</b>${gTag()}${g.company?`<br><span class="note">${esc(g.company)}</span>`:''}<br><span class="note">${esc(when(g.created_at,undefined,true))}</span></th><td class="pjs"><div class="pjrow pc0"><div class="pjmain"><b>${esc(projText(g.types)||'—')}</b><span class="note" dir="ltr">${esc(g.ref)}</span></div><div class="pjmeta">${gPill(g)}</div>${gAmts(g)}<button class="btn" type="button" data-tm="openp" data-id="${esc(g.ref)}">${esc(T.open)}</button></div></td><td>${esc(ownerLabel(o))}<br><span class="note">${esc(T.rp.directorH)}: ${esc(dirLabel(o))}</span></td></tr>`}).join('')}</tbody></table></div>`}
/* the accounts list and, under it, the guests. With guests on screen the accounts get their own heading. */
function bothLists(acc,n){const g=guestSection();if(!g)return acc;return (n?`<h2 class="h2s g-h">${esc(T.g.acc)} <span class="note">(${n})</span></h2>`+acc:'')+g}
/* the Project Manager's page of one guest: status, commissions, emails and owner, as for an account client (answers go by email only) */
function guestAdmin(g){if(!D.ex.g018)return `<p class="note" role="status">${esc(T.g.noDb)}</p>`;
if(g.claimed_at){const cb=D.briefs.find(x=>x.id===g.claimed_brief_id);return `<div class="tm-box"><p role="status">${esc(T.g.claimed)}</p>${cb?`<p><button class="btn p" type="button" data-tm="openc" data-id="${esc(cb.client_id)}" data-v="${esc(cb.id)}">${esc(T.open)}</button></p>`:''}</div>`}
const c={partner_id:g.partner_id},x={stage:g.stage,partner_amount_usd:g.partner_amount_usd,director_amount_usd:g.director_amount_usd},st=g.stage||'pending';
let h=`<h2 class="h2s">${esc(T.ct.status)} ${gPill(g)}</h2>`+statusBlock(g.ref,c,{id:g.ref,status:gStat(g)},x);
if(g.status==='won'||g.status==='archived'){h+=`<div class="tm-box" id="tmstage"><p class="note">${esc(TOF.stage.hint)}</p>${st==='pending'?`<p class="note">${esc(TOF.stage.pending)}</p>`:`<p><button class="btn" type="button" data-tm="ostage" data-ref="${esc(g.ref)}">${esc(TOF.stage.btn)}</button></p>`}</div>`;
if(st==='delivered'&&(g.partner_amount_usd!=null||g.director_amount_usd!=null))h+=`<div class="tm-box" id="tmcomm"><p class="note">${esc(TOF.comm.hint)}</p><p><button class="btn" type="button" data-tm="ocomm" data-ref="${esc(g.ref)}">${esc(TOF.comm.btn)}</button></p></div>`}
return h+`<form class="cform tmform" novalidate data-form="greassign" data-ref="${esc(g.ref)}"><p class="note">${esc(T.ownerH)}: <b>${esc(ownerLabel(c))}</b> · ${esc(T.rp.directorH)}: ${esc(dirLabel(c))}${g.code_used?` · ${esc(T.usedCode)}: <span dir="ltr">${esc(g.code_used)}</span>`:''}</p><label>${esc(T.reassign)}<select id="gro">${ownerOpts(g.partner_id||'',false)}</select></label><p><button class="btn" type="submit">${esc(T.reassign)}</button></p></form>`}
/* ---------- shell ---------- */
const page=()=>`<section class="wrap pad tight hdrline" style="max-inline-size:1180px"><h1 class="h1s">${esc(T.title)}</h1><div id="tm"><p>${esc(T.loading)}</p></div></section>`;
function paint(){const box=$('#tm');if(!box)return;
if(S.state==='err'){box.innerHTML=`<p role="alert">${esc(T.loadErr)}</p>`;return}
if(S.state==='paused'){box.innerHTML=`<p role="alert">${esc(T.paused)}</p><p><button class="btn" type="button" data-tm="signout">${esc(T.signOut)}</button></p>`;return}
if(S.state!=='ok')return;
const tabs=TABS[role()];if(!tabs.includes(S.tab))S.tab='overview';
box.innerHTML=`<p class="lead-p">${esc(fill(T.hi,{name:nm(S.me)}))} <span class="pill active">${esc(A.roles[role()]||role())}</span></p>${D.cap?`<p class="note">${esc(T.cap)}</p>`:''}
<div class="tm-tabs" role="tablist" aria-label="${esc(T.title)}">${tabs.map(t=>`<button type="button" role="tab" id="tt-${t}" aria-selected="${S.tab===t}" aria-controls="tmbody" tabindex="${S.tab===t?0:-1}" data-tm="tab" data-v="${t}">${esc(t==='public'?T.rp.tabPublic:T.tabs[t])}</button>`).join('')}</div>
<p id="tmmsg" role="status" aria-live="polite" class="note"></p><div id="tmbody" role="tabpanel" aria-labelledby="tt-${S.tab}" tabindex="-1">${body()}</div>
<p style="margin-block-start:2.5rem"><button class="btn" type="button" data-tm="signout">${esc(T.signOut)}</button></p>`;
say(S.msg,S.ok);fWake();if(S.tab==='audit'&&!S.open&&!S.aud)loadAudit()}
const paintBody=()=>{const b=$('#tmbody');if(b){b.innerHTML=body();fWake()}};
function body(){if(S.open&&S.open.k==='pub'&&isF())return pubView(S.open.id);if(S.open&&S.open.k==='client')return clientView(S.open.id);if(S.open&&S.open.k==='user')return userView(S.open.id);
return({overview,clients:clientsTab,meetings:meetingsTab,team:teamTab,requests:requestsTab,announcements:annTab,audit:auditTab,playbook:playbookTab,public:publicTab}[S.tab]||overview)()}
/* ---------- overview ---------- */
/* ---------- the Project Manager's numbers (read only; nothing new in the database) ----------
   agreed / booked = accepted offers by the day the client answered. delivered / income / commissions = projects whose stage is "delivered", by the day the project was last saved.
   Income = the price of the project's accepted offer (a project with no accepted offer adds 0). The site does not record whether a commission was paid. */
const GOAL=1000;
const mkey=d=>{const x=new Date(d);return isNaN(x.getTime())?'':x.getFullYear()+'-'+x.getMonth()};
function fNums(){if(!isF()||!D.bp)return '';const F=TOF.fn,now=new Date(),cur=now.getFullYear()+'-'+now.getMonth(),pv=new Date(now.getFullYear(),now.getMonth()-1,1),prev=pv.getFullYear()+'-'+pv.getMonth();
const offers=(D.ex&&D.ex.offers)||[],acc=offers.filter(o=>o.status==='accepted'),by=new Map();for(const o of acc){const k=o.brief_id||o.brief_ref;if(k&&!by.has(k))by.set(k,o)}
const dl=[...D.bp.values(),...guests().map(g=>({brief_id:g.ref,stage:g.stage,partner_amount_usd:g.partner_amount_usd,director_amount_usd:g.director_amount_usd,updated_at:g.updated_at}))].filter(x=>x.stage==='delivered');
const col=k=>{const ia=acc.filter(o=>!k||mkey(o.answered_at||o.created_at)===k),id=dl.filter(x=>!k||mkey(x.updated_at)===k);
let inc=0,cm=0;for(const x of id){const o=by.get(x.brief_id);if(o)inc+=Number(o.price_usd)||0;cm+=(Number(x.partner_amount_usd)||0)+(Number(x.director_amount_usd)||0)}
return{ag:ia.length,bk:ia.reduce((t,o)=>t+(Number(o.price_usd)||0),0),dv:id.length,inc,cm,net:inc-cm}};
const cs=[col(cur),col(prev),col('')],row=(l,f,b)=>`<tr><th scope="row">${esc(l)}</th>${cs.map(c=>`<td dir="ltr">${b?'<b>':''}${esc(f(c))}${b?'</b>':''}</td>`).join('')}</tr>`,n=x=>String(x);
const tot=cs[2].dv;
return `<h2 class="h2s">${esc(F.h)}</h2><div class="tw fnums"><table class="tm"><caption class="sr">${esc(F.h)}</caption><thead><tr><th scope="col"></th><th scope="col">${esc(F.m)}</th><th scope="col">${esc(F.pm)}</th><th scope="col">${esc(F.all)}</th></tr></thead><tbody>`
+row(F.agreed,c=>n(c.ag))+row(F.booked,c=>money(c.bk))+row(F.deliv,c=>n(c.dv),1)+row(F.income,c=>money(c.inc),1)+row(F.comm,c=>money(c.cm))+row(F.net,c=>money(c.net),1)
+`</tbody></table></div><p class="note">${esc(fill(F.goal,{n:GOAL}))}: <b dir="ltr">${tot} / ${GOAL}</b></p><progress max="${GOAL}" value="${Math.min(tot,GOAL)}" aria-label="${esc(fill(F.goal,{n:GOAL}))}">${tot}</progress>`
+(D.ex&&D.ex.offers?'':`<p class="note" role="status">${esc(F.noOffers)}</p>`)+`<p class="note">${esc(F.note)}</p>`}
function stat(n,l){return `<div><b class="tm-n">${esc(n)}</b><span class="note">${esc(l)}</span></div>`}
function overview(){const cl=D.clients;let h='';
if(D.pa.has(S.me.id)){const c=myCode();h+=`<div class="tm-box"><h2>${esc(T.codeH)}</h2><p class="note">${esc(T.codeP)}</p><p>${esc(T.code)}: <b dir="ltr" class="tm-code" id="tmcode">${esc(c)}</b> <button class="btn" type="button" data-tm="copy" data-v="${esc(c)}">${esc(T.copy)}</button></p>
<div class="cform" style="max-inline-size:none"><label>${esc(T.linkTo)}<select id="lnkp"><option value="home"${S.f.lk==='home'?' selected':''}>${esc(T.toHome)}</option><option value="signup"${S.f.lk==='signup'?' selected':''}>${esc(T.toSignup)}</option></select></label>
<label>${esc(T.link)}<input id="lnk" readonly dir="ltr" value="${esc(linkFor())}"></label><p><button class="btn p" type="button" data-tm="copylink">${esc(T.copy)}</button></p></div></div>`}
if(!isF()){h+=`<h2 class="h2s">${esc(T.tabs.clients)}</h2><div class="tm-cards">${stat(cl.length,T.stClients)}${stat(guests().length,T.g.h)}${isDir()?stat(D.partners.filter(p=>p.profile_id!==S.me.id).length,T.stPartners):''}</div>`;return h}
const bs={};let nb=0;for(const c of cl){if(!(D.bb.get(c.profile_id)||[]).length)nb++}for(const b of D.briefs)if(D.cm.has(b.client_id))bs[b.status]=(bs[b.status]||0)+1
const week=cl.filter(c=>Date.now()-new Date(c.created_at).getTime()<WEEK).length;
h+=fNums();
h+=`<h2 class="h2s">${esc(T.statsH)}</h2><div class="tm-cards">${stat(cl.length,T.stClients)}${stat(week,T.stNew)}${stat(nb,T.stNoBrief)}${stat(guests().length,T.g.h)}${['draft',...BST].map(k=>stat(bs[k]||0,A.st[k])).join('')}</div>`;
if(isDir())h+=`<div class="tm-cards">${stat(D.partners.filter(p=>p.profile_id!==S.me.id).length,T.stPartners)}</div>`;
if(canManage()){const parts=D.partners.filter(p=>p.profile_id!==S.me.id);h+=`<div class="tm-cards">${stat(parts.length,T.stPartners)}${stat(D.inv.length,T.stInv)}</div>`;
const sub=D.briefs.filter(b=>b.status==='submitted'&&D.cm.has(b.client_id)).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
const gn=guests().filter(g=>g.status==='new').slice(0,6);
if(gn.length)h+=`<h2 class="h2s">${esc(T.g.todoH)}</h2><ul class="tm-list">${gn.map(g=>`<li>${esc(T.todoBrief)}: <b>${esc(g.full)}</b>${gTag()} <button class="btn" type="button" data-tm="openp" data-id="${esc(g.ref)}">${esc(T.open)}</button></li>`).join('')}</ul>`;
h+=`<h2 class="h2s">${esc(T.todoH)}</h2>`+(sub.length?`<ul class="tm-list">${sub.slice(0,6).map(b=>`<li>${esc(T.todoBrief)}: <b>${esc(nm(D.pm.get(b.client_id)))}</b>${sentOf(b.client_id).length>1?` <span class="note">${esc(reqN(b))}</span>${newTag(b)}`:''} <button class="btn" type="button" data-tm="openc" data-id="${esc(b.client_id)}" data-v="${esc(b.id)}">${esc(T.open)}</button></li>`).join('')}</ul>`:`<p>${esc(T.todoNone)}</p>`)}
return h}
/* ---------- clients ---------- */
function filtered(){const q=S.f.q.trim().toLowerCase();return D.clients.filter(c=>{const p=D.pm.get(c.profile_id),bl=D.bb.get(c.profile_id)||[];
if(q&&!((p?p.full_name+' '+p.email:'')+' '+c.company).toLowerCase().includes(q))return false;
if(S.f.st==='none'?bl.length>0:S.f.st&&!bl.some(x=>curSt(x,D.bp&&D.bp.get(x.id))===S.f.st))return false;
if(S.f.p==='direct'?!!c.partner_id:S.f.p&&c.partner_id!==S.f.p)return false;return true}).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))}
function ownerOpts(sel,withDirect){const ppl=D.partners.map(x=>D.pm.get(x.profile_id)).filter(Boolean).sort((a,b)=>nm(a).localeCompare(nm(b)));
return `<option value="">${esc(withDirect?T.fAll:T.fDirect)}</option>${withDirect?`<option value="direct"${sel==='direct'?' selected':''}>${esc(T.fDirect)}</option>`:''}${ppl.map(p=>`<option value="${esc(p.id)}"${sel===p.id?' selected':''}>${esc(p.id===S.me.id?T.fYou:nm(p))}</option>`).join('')}`}
function clientsTab(){return `<div class="tmf"><label>${esc(isF()?T.q:T.colName)}<input type="search" data-f="q" value="${esc(S.f.q)}" maxlength="80" autocomplete="off"></label>
${!isF()?'':`<label>${esc(T.fStatus)}<select data-f="st"><option value="">${esc(T.fAll)}</option><option value="none"${S.f.st==='none'?' selected':''}>${esc(T.fNoBrief)}</option>${[[T.sg.a,['draft','submitted','in_review','scheduled','in_discussion']],[T.sg.b,U3],[T.sg.c,['rejected','cancelled','archived','lost']]].map(([l,ks])=>`<optgroup label="${esc(l)}">${ks.map(k=>`<option value="${k}"${S.f.st===k?' selected':''}>${esc(stLabel(k))}</option>`).join('')}</optgroup>`).join('')}</select></label>`}
${seesOwner()?`<label>${esc(T.fPartner)}<select data-f="p">${ownerOpts(S.f.p,true)}</select></label>`:''}</div>${isF()?exportBar():''}<div id="tmlist">${clientList()}</div>`}
/* Partner and Director: ONLY the client's name and the project's name (the services asked for). No status, amount, call, date or answers. */
function slimList(){const q=S.f.q.trim().toLowerCase(),nmOf=c=>nm(D.pm.get(c.profile_id));
let rows=D.clients.filter(c=>!q||nmOf(c).toLowerCase().includes(q));
if(isDir()&&S.f.p)rows=rows.filter(c=>S.f.p==='direct'?!c.partner_id:c.partner_id===S.f.p);
rows.sort((a,b)=>nmOf(a).localeCompare(nmOf(b)));
if(!rows.length)return guestSection()||`<p>${esc(T.noMatch)}</p>`;
const projCell=c=>{const l=pjList(c);if(l&&l.length>1)return l.map(x=>`<div class="pj-line pc${(x.n-1)%6}"><span class="pjn">${x.n}</span> ${esc(projText(x.types)||'—')}</div>`).join('');return esc(projText(l&&l.length?l[0].types:projOf(c.profile_id))||'—')};
return bothLists(`<p class="note">${esc(T.stClients)}: ${rows.length}</p><div class="tw"><table class="tm slim"><caption class="sr">${esc(T.tabs.clients)}</caption><thead><tr><th scope="col">${esc(T.colClient)}</th><th scope="col">${esc(PJ.projectsH)}</th></tr></thead><tbody>${rows.slice(0,S.lim).map(c=>`<tr data-cid="${esc(c.profile_id)}"><th scope="row"><b>${esc(nmOf(c))}</b></th><td>${projCell(c)}</td></tr>`).join('')}</tbody></table></div>${rows.length>S.lim?`<p><button class="btn" type="button" data-tm="more">${esc(T.more)} (${rows.length-S.lim})</button></p>`:''}`,rows.length)}
/* Phase 6: ONE ROW PER PROJECT. A client with 2 or more projects gets one table row for each project, so the status, the amount, the brief, the services and the call of a project sit on ONE line
   and each project is clearly separate from the next. The client, the owner, the join date and the button span all the rows of that client (rowspan). One project or an old database (no migration 016): the old single row. */
const pjItems=c=>{const l=pjList(c);if(!l||l.length<2)return null;const bl=sentOf(c.profile_id);return l.map(x=>({x,b:(x.bid&&bl.find(y=>y.id===x.bid))||null}))};
const pjTag=x=>`<span class="pj-tag">${esc(fill(T.pjN,{n:x.n}))}</span>`;
const itemAmt=x=>x.status==='delivered'&&x.amt!=null?`<b dir="ltr" class="tm-amt">${esc(usd(x.amt))}</b><span class="note pj-mailnote">${esc(T.amtToYou)}</span>`:'—';
const itemFAmt=x=>x.status==='delivered'&&(x.pa!=null||x.da!=null)?`<div class="pj-cm">${x.pa!=null?`<div><span class="note">${esc(T.cmP)}</span> <b dir="ltr" class="tm-amt">${esc(usd(x.pa))}</b></div>`:''}${x.da!=null?`<div><span class="note">${esc(T.cmD)}</span> <b dir="ltr" class="tm-amt">${esc(usd(x.da))}</b></div>`:''}</div>`:'';
const itemBrief=it=>it.b?`<span dir="ltr">${esc(it.b.ref)}</span><br>${bpill(it.b.status)}${newTag(it.b)}<br><button class="btn pj-open" type="button" data-tm="openc" data-id="${esc(it.b.client_id)}" data-v="${esc(it.b.id)}">${esc(T.open)}</button>`:(it.x.ref?`<span dir="ltr">${esc(it.x.ref)}</span>`:'—');
const itemCall=it=>{const m=it.b?callOf(it.b.client_id,it.b.id):null;return m?`${mpill(m.status)}<br><span class="note">${esc(when(m.starts_at,tz(),true))}</span>`:'—'};
function clientRows(c){const p=D.pm.get(c.profile_id),l=sentOf(c.profile_id),pl=pjList(c);
const line=b=>{const x=pl&&pl.find(y=>y.bid===b.id),m=callOf(c.profile_id,b.id),act=m&&(m.status==='invited'||m.status==='confirmed');
return `<div class="pjrow ${pcC(b)}">${pcN(b)}<div class="pjmain"><b>${esc(projText(b.selected_types)||'—')}</b><span class="note">${l.length>1?esc(reqN(b))+' · ':''}<span dir="ltr">${esc(b.ref)}</span></span></div><div class="pjmeta">${uPill(b)}${newTag(b)}${act?` ${mpill(m.status)}`:''}</div>${x?itemFAmt(x):''}<button class="btn" type="button" data-tm="openc" data-id="${esc(c.profile_id)}" data-v="${esc(b.id)}">${esc(T.open)}</button></div>`};
const body=l.length?l.map(line).join(''):`<div class="pjrow"><div class="pjmain"><span class="note">${esc(T.fNoBrief)}</span></div><button class="btn" type="button" data-tm="openc" data-id="${esc(c.profile_id)}">${esc(T.open)}</button></div>`;
return `<tr data-cid="${esc(c.profile_id)}"><th scope="row"><b>${esc(nm(p))}</b>${c.company?`<br><span class="note">${esc(c.company)}</span>`:''}<br><span class="note">${esc(when(c.created_at,undefined,true))}</span></th><td class="pjs">${body}</td><td>${esc(ownerLabel(c))}<br><span class="note">${esc(T.rp.directorH)}: ${esc(dirLabel(c))}</span></td></tr>`}
function clientList(){if(!isF())return slimList();const rows=filtered();if(!rows.length)return guestSection()||`<p>${esc(T.noMatch)}</p>`;const shown=rows.slice(0,S.lim);
return bothLists(`<div class="tw"><table class="tm fl"><caption class="sr">${esc(T.tabs.clients)}</caption><thead><tr><th scope="col">${esc(T.colClient)}</th><th scope="col">${esc(PJ.projectsH)}</th><th scope="col">${esc(T.colOwner)}</th></tr></thead><tbody>${shown.map(clientRows).join('')}</tbody></table></div>${rows.length>S.lim?`<p><button class="btn" type="button" data-tm="more">${esc(T.more)} (${rows.length-S.lim})</button></p>`:''}`,rows.length)}
const paintList=()=>{const l=$('#tmlist');if(l)l.innerHTML=S.tab==='meetings'?meetList():S.tab==='public'?publicList():clientList()};
/* ---------- client detail ---------- */
/* Phase 7: every project has its own colour (by its number for that client). The same colour is on its card, its panel, its answers and its row in the list. */
const pcC=b=>'pc'+((((b&&D.num.get(b.id))||1)-1)%6);
const uKey=b=>curSt(b,D.bp&&D.bp.get(b.id));
const uPill=b=>b.status==='draft'?bpill('draft'):pill('u-'+uKey(b),stLabel(uKey(b)));
const pcN=b=>`<span class="pjn" aria-hidden="true">${(b&&D.num.get(b.id))||'·'}</span>`;
function statusBlock(id,c,b,gx){if(b.status==='draft')return `<p class="note">${esc(T.draftNote)}</p>`;
const hasP=gx?true:!!(D.ex&&D.ex.proj),x=gx||(D.bp&&D.bp.get(b.id))||{},cur=curSt(b,x),hp=hasPartner(c),hd=hasDirector(c);
const grp=[[T.sg.a,['submitted','in_review','scheduled','in_discussion']],[T.sg.b,hasP?U3:['agreed']],[T.sg.c,['rejected','cancelled','archived',...(cur==='lost'?['lost']:[])]]];
const chips=grp.map(([l,ks])=>`<div class="stgrp"><span class="stgl">${esc(l)}</span><div class="stchips">${ks.map(k=>`<button type="button" class="stchip u-${k}${k===cur?' on':''}" data-tm="stpick" data-v="${k}" aria-pressed="${k===cur}">${esc(stLabel(k))}</button>`).join('')}</div></div>`).join('');
return `<form class="cform tmform stform" novalidate data-form="${gx?'gstatus':'status'}" data-id="${esc(b.id)}" data-cid="${esc(id)}"><fieldset class="stpick"><legend>${esc(T.stOneL)}</legend><input type="hidden" id="st" value="${cur}">${chips}</fieldset><div id="pjw"${cur==='delivered'?'':' hidden'}>`
+`<div class="amts">`+(hp?`<div class="amt"><label>${esc(T.amtPL)}<input id="pja" type="text" inputmode="decimal" dir="ltr" autocomplete="off" maxlength="14" value="${amtVal(x.partner_amount_usd)}"></label><p class="note">${esc(T.amtPHint)}</p></div>`:'')
+(hd?`<div class="amt"><label>${esc(T.amtDL)}<input id="pjd" type="text" inputmode="decimal" dir="ltr" autocomplete="off" maxlength="14" value="${amtVal(x.director_amount_usd)}"></label><p class="note">${esc(T.amtDHint)}</p></div>`:'')+`</div>`
+(!hp&&!hd?`<p class="note">${esc(T.amtNone)}</p>`:'')
+((hp||hd)?`<p class="note">${esc(TOF.comm.auto)}</p>`:'')+`</div>${hasP?`<p class="note">${esc(T.projReset)}</p>`:`<p class="note">${esc(T.projNoTable)}</p>`}<p><button class="btn p" type="submit">${esc(T.saveStatus)}</button></p></form>`}
const CTX=['status','calls','answers','chat','offer','client'];
const ctabs=()=>isF()?CTX:['calls','answers','client'];
function clientTab(tab,id,c,p,b,bl,ml,dt){
if(tab==='status')return (canManage()?statusBlock(id,c,b):'')+(isF()?projBlock(id,c,b):'');
if(tab==='calls')return `<div id="tmcalls">${ml.length?ml.map(m=>meetCard(m)).join(''):`<p class="note">${esc(T.callNone)}</p>`}</div>`+(isF()&&b.status!=='draft'?inviteForm(b):'');
if(tab==='answers')return `<div id="tmbrief" tabindex="-1">${docBar(b.ref,'client')}<div class="tm-box ans-box ${pcC(b)}" id="tmans">${dt&&dt.answers!==undefined?answers(dt.answers,b):`<p class="note">${esc(T.answersLoad)}</p>`}</div></div>`+(isF()?clientFiles(bl,b):'');
if(tab==='chat')return b.status==='draft'?`<p class="note">${esc(T.draftNote)}</p>`:convBlock(b);
if(tab==='offer')return b.status==='draft'?`<p class="note">${esc(T.draftNote)}</p>`:'<div id="tmoffer"></div>'+offerSection(b,false);
let h=`<div class="acct cl-acct"><div><h2>${esc(T.infoH)}</h2><dl class="tm-dl">${isF()?`<dt>${esc(T.email)}</dt><dd dir="ltr">${p?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`:'—'}</dd><dt>${esc(T.phone)}</dt><dd dir="ltr">${esc(c.phone||'—')}</dd>`:''}<dt>${esc(T.joined)}</dt><dd>${esc(when(c.created_at,undefined,true))}</dd>${isF()?`<dt>${esc(T.usedCode)}</dt><dd dir="ltr">${esc(c.code_used||'—')}</dd><dt>${esc(T.lang)}</dt><dd>${esc(p?p.locale:'—')}</dd>`:''}<dt>${esc(T.ownerH)}</dt><dd>${esc(ownerLabel(c))}</dd>${isF()?`<dt>${esc(T.rp.directorH)}</dt><dd>${esc(dirLabel(c))}</dd>`:''}</dl></div>`;
if(isF())h+=`<div><form class="cform tmform" novalidate data-form="reassign"><label>${esc(T.reassign)}<select id="ro">${ownerOpts(c.partner_id||'',false)}</select></label><p class="note">${esc(T.reassignHint)}</p><p><button class="btn" type="submit">${esc(T.reassign)}</button></p></form>${acctActions(id,p)}</div>`;
h+=`</div>`;
if(isF())h+=`<h2 class="h2s">${esc(T.notesH)}</h2><p class="note">${esc(T.notesHint)}</p><form class="cform tmform" novalidate data-form="note" data-id="${esc(id)}"><label>${esc(T.noteLabel)}<textarea id="nb" rows="3" maxlength="4000"></textarea></label><p><button class="btn p" type="submit">${esc(T.noteAdd)}</button></p></form><div id="tmnotes">${dt&&dt.notes?notes(dt.notes):''}</div>`;
return h}
function clientView(id){const c=D.cm.get(id),p=D.pm.get(id);if(!c)return `<p>${esc(T.none)}</p><p><button class="btn" type="button" data-tm="back">${esc(T.back)}</button></p>`;
const bl=D.bb.get(id)||[],b=pickB(id),ml=D.mc.get(id)||[],dt=S.det&&S.det.id===id?S.det:null,nSent=sentOf(id).length;
const tabs=b?ctabs():['client'],tab=tabs.includes(S.ctab)?S.ctab:tabs[0];
let h=`<p><button class="btn" type="button" data-tm="back">${esc(T.back)}</button></p><div class="cl-head"><h2 class="h2s" id="tmh" tabindex="-1">${esc(nm(p))}</h2><p class="note">${[c.company,c.country].filter(Boolean).map(esc).join(' · ')}</p>${isF()&&p&&p.email?`<p class="cl-contact" dir="ltr"><a href="mailto:${esc(p.email)}">${esc(p.email)}</a>${c.phone?` <span>${esc(c.phone)}</span>`:''}</p>`:''}</div>`;
if(bl.length>1)h+=`<h3 class="cl-sub">${esc(PJ.projectsH)}</h3><div class="pjcards">${bl.map(x=>`<button type="button" class="pcard ${pcC(x)}${b&&x.id===b.id?' on':''}" data-tm="bpick" data-id="${esc(id)}" data-v="${esc(x.id)}"${b&&x.id===b.id?' aria-current="true"':''}>${pcN(x)}<span class="pjt"><b>${esc(projText(x.selected_types)||'—')}</b><span class="note" dir="ltr">${esc(x.ref)}</span></span>${uPill(x)}${newTag(x)}</button>`).join('')}</div>`;
if(!b)h+=`<p>${esc(T.briefNone)}</p>`;
const nmsg=isF()&&b&&D.ex&&D.ex.msgs?(D.mm.get(b.id)||[]).length:0,cnt={calls:ml.length,chat:nmsg};
const bar=`<div class="ct-tabs" role="tablist" aria-label="${esc(T.ct.aria)}">${tabs.map(k=>`<button type="button" role="tab" class="ct-tab" id="ct-${k}" aria-selected="${k===tab}" aria-controls="tmctab" tabindex="${k===tab?0:-1}" data-tm="ctab" data-v="${k}">${esc(T.ct[k])}${cnt[k]?`<span class="ct-n">${cnt[k]}</span>`:''}</button>`).join('')}</div>`;
const inner=`<div class="ct-body" id="tmctab" role="tabpanel" aria-labelledby="ct-${tab}">${clientTab(tab,id,c,p,b,bl,ml,dt)}</div>`;
if(!b)return h+`<section class="pjpanel nopj">${bar}${inner}</section>`;
return h+`<section class="pjpanel ${pcC(b)}" id="tmpanel" tabindex="-1"><div class="pp-top">${pcN(b)}<div class="pp-t"><h3>${esc(projText(b.selected_types)||'—')}</h3><p class="note">${D.num.has(b.id)&&nSent>1?`${esc(fill(T.pjOf,{n:D.num.get(b.id),m:nSent}))} · `:''}<span dir="ltr">${esc(b.ref)}</span></p></div><div>${uPill(b)}${newTag(b)}</div></div>`
+(D.prevClosed.has(b.id)?`<p class="note">${esc(fill(T.pjNewNote,{p:reqN(D.prevClosed.get(b.id)),st:A.st[D.prevClosed.get(b.id).status]||D.prevClosed.get(b.id).status}))}</p>`:'')+bar+inner+`</section>`}
/* Phase 5: the project belongs to ONE brief (the selected one). The Founder types the Partner's and the Director's commission by hand. */
const ownRole=c=>{const o=c.partner_id&&D.pm.get(c.partner_id);return o?o.role:''};
const hasPartner=c=>ownRole(c)==='partner';
const hasDirector=c=>{if(!c.partner_id)return false;if(ownRole(c)==='director')return true;const x=D.pa.get(c.partner_id);return !!(x&&x.director_id)};
const amtVal=v=>v!=null&&v!==''?esc(String(v)):'';
function projBlock(id,c,b){if(!D.ex||!D.ex.proj||!b||(b.status!=='won'&&b.status!=='archived'))return '';return stageMailBox(id,c)+commBox(id,c)}
function acctActions(id,p){const st=p&&p.status;let h=`<h2 style="margin-block-start:1.4rem">${esc(T.accountH)}</h2>`;
if(S.ask&&S.ask.id===id)return h+`<p role="alert">${esc(S.ask.act==='delete'?T.askDelete:T.askSuspend)}</p><p><button class="btn p" type="button" data-tm="confirm">${esc(T.confirm)}</button> <button class="btn" type="button" data-tm="noask">${esc(T.cancel)}</button></p>`;
return h+`<p>${st==='suspended'?`<button class="btn" type="button" data-tm="restore" data-id="${esc(id)}">${esc(T.restore)}</button>`:`<button class="btn" type="button" data-tm="suspend" data-id="${esc(id)}">${esc(T.suspend)}</button>`} <button class="btn" type="button" data-tm="delete" data-id="${esc(id)}">${esc(T.delete)}</button></p>`}
function meetCard(m,full){const c=D.cm.get(m.client_id),b=D.briefs.find(x=>x.id===m.brief_id),act=m.status==='invited'||m.status==='confirmed';
return `<div class="tm-meet"><p>${mpill(m.status)} ${esc(fill(T.min,{n:m.duration_min}))}${full?` · <b>${esc(nm(D.pm.get(m.client_id)))}</b>`:''}${b?` · ${sentOf(m.client_id).length>1&&reqN(b)?`${esc(reqN(b))} · `:''}<span dir="ltr">${esc(b.ref)}</span>`:''}</p>
<div class="zn"><div><span class="note">${esc(T.yourTime)}</span><b>${esc(when(m.starts_at,tz()))}</b><span class="note" dir="ltr">${esc(tz())}</span></div><div><span class="note">${esc(T.studioTime)}</span><b>${esc(when(m.starts_at,studio()))}</b><span class="note" dir="ltr">${esc(zl(m.starts_at))}</span></div></div>
<p class="note">${esc(T.clientZone)}: <span dir="ltr">${esc(m.timezone)}</span> — ${esc(when(m.starts_at,m.timezone))}</p>${m.note?`<p class="tm-pre">${esc(m.note)}</p>`:''}${isF()?teamsLine(D.tu.get(m.id)):''}
${canManage()&&act?`<p>${m.status==='invited'?``:`<button class="btn p" type="button" data-tm="mset" data-id="${esc(m.id)}" data-v="done">${esc(T.doneCall)}</button> `}<button class="btn" type="button" data-tm="mset" data-id="${esc(m.id)}" data-v="cancelled">${esc(m.status==='invited'?T.rp.cancelInv:T.cancelCall)}</button>${full&&c?` <button class="btn" type="button" data-tm="openc" data-id="${esc(m.client_id)}">${esc(T.open)}</button>`:''}</p>`:(full&&c?`<p><button class="btn" type="button" data-tm="openc" data-id="${esc(m.client_id)}">${esc(T.open)}</button></p>`:'')}${canManage()&&act?confirmForm(m):''}</div>`}
/* ---------- Phase 2: conversation with the client, confirming a call, public briefs (Project Manager only) ---------- */
const teamsLine=u=>typeof u==='string'&&HTTPS.test(u)?`<p><b>${esc(T.rp.teamsLink)}:</b> <a href="${esc(u)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(u)}</a></p>`:'';
const mailPill=st=>st?pill(st==='sent'?'won':st==='failed'?'lost':'requested',T.rp.mail[st]||st):'';
const canResend=m=>m.email_status==='failed'||m.email_status==='skipped'||(m.email_status==='sending'&&Date.now()-new Date(m.email_at).getTime()>5*60*1000);
function msgLine(m,ref,who){const CC=window.CulmeraChat,mine=m.sender==='founder',mt=m.meeting_id?D.meetings.find(x=>x.id===m.meeting_id):null,nm=mine?((S.me&&S.me.full_name)||T.rp.you):(who||T.rp.client);
const meet=m.kind==='meeting_confirmed'||m.kind==='meeting_invited'?`<div class="cvmeet"><p class="cvmt">${m.kind==='meeting_confirmed'?pill('confirmed',T.rp.confirmedH):pill('invited',T.rp.invitedH)}${mt&&m.kind==='meeting_invited'?' '+mpill(mt.status):''}</p>${mt?`<p class="cvmr">${esc(fill(T.rp.callAt,{t:CC.stamp(mt.starts_at,tz())}))} <span class="note" dir="ltr">(${esc(tz())})</span></p><p class="cvmr">${esc(T.studioTime)}: ${esc(CC.stamp(mt.starts_at,studio()))} <span class="note" dir="ltr">(${esc(zl(mt.starts_at))})</span></p>${mt.teams_url?teamsLine(mt.teams_url):(D.tu&&D.tu.get(mt.id)?teamsLine(D.tu.get(mt.id)):'')}`:''}</div>`:'';
return `<div class="cvm${mine?' me':''}">${CC.avatar(nm,mine)}<div class="cvbub"><div class="cvh"><b>${esc(mine?T.rp.you:T.rp.client)}</b><span class="note">${esc(CC.stamp(m.created_at,tz()))}</span></div>`
+meet+(m.body?`<p class="cvb" dir="auto">${esc(m.body)}</p>`:'')+(m.price_text?CC.price(T.rp.priceL,m.price_text):'')
+(mine&&m.email_status?`<p class="cvmail" data-st="${esc(m.email_status)}"><i aria-hidden="true"></i><span>${esc(T.rp.mail[m.email_status]||m.email_status)}</span>${canResend(m)?` <button class="cvres" type="button" data-tm="resend" data-id="${esc(m.id)}" data-ref="${esc(ref)}">${esc(T.rp.resend)}</button>`:''}</p>`:'')+`</div></div>`}
function replyForm(id,ref,k){const vis=k==='vreply';
return `<form class="cform tmform" novalidate data-form="${k}" data-id="${esc(id)}" data-ref="${esc(ref)}"><h3>${esc(vis?T.rp.replyVisH:T.rp.replyH)}</h3>${vis?`<p class="note">${esc(T.rp.visNote)}</p>`:''}
<label>${esc(T.rp.msgL)}<textarea name="rb" rows="5" maxlength="4000"></textarea></label>
<label>${esc(T.rp.priceOpt)}<input name="rp" maxlength="120" autocomplete="off" placeholder="${esc(T.rp.pricePh)}"></label>
<p><button class="btn p" type="submit">${esc(T.rp.send)}</button></p></form>`}
function convBlock(b){const ok=D.ex&&D.ex.msgs,list=ok?(D.mm.get(b.id)||[]):[];
let h=`<p class="cvinfo" role="note">${esc(T.rp.convLead)}</p>`;
if(!ok)return h+`<p role="alert">${esc(T.rp.msgsErr)}</p>`;
return h+`<div class="cvl" id="tmconv">${list.length?window.CulmeraChat.list(list,tz(),m=>msgLine(m,b.ref,nm(D.pm.get(b.client_id)))):`<p class="note">${esc(T.rp.convNone)}</p>`}</div>`+replyForm(b.client_id,b.ref,'reply')}
/* The Project Manager invites an ACCOUNT client to a call: time, length, https link, optional note. He types the time in his own time zone;
   the client sees it in his. One open invitation per brief: a new one replaces it; a confirmed call has to be cancelled or finished first. */
function inviteForm(b){const open=D.meetings.find(m=>m.brief_id===b.id&&(m.status==='invited'||m.status==='confirmed'));
let h=`<h2 class="h2s">${esc(T.rp.inviteH)}</h2><p class="note">${esc(T.rp.inviteLead)}</p>`;
if(!D.ex||!D.ex.msgs)return h+`<p role="alert">${esc(T.rp.msgsErr)}</p>`;
if(open&&open.status==='confirmed')return h+`<p class="note">${esc(T.rp.inviteConfirmed)}</p>`;
const pad=n=>String(n).padStart(2,'0'),lt=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
return h+(open?`<p class="note" role="status">${esc(T.rp.inviteReplace)}</p>`:'')+`<form class="cform tmform" novalidate data-form="callinv" data-ref="${esc(b.ref)}"><div class="three"><label><span>${esc(T.rp.ivWhen)}</span><input name="ivt" type="datetime-local" dir="ltr" min="${lt(Date.now()+6*6e4)}" max="${lt(Date.now()+399*864e5)}"></label><label><span>${esc(T.rp.ivLen)}</span><select name="ivd" dir="ltr">${[15,30,45].map(v=>`<option value="${v}"${v===30?' selected':''}>${esc(fill(T.min,{n:v}))}</option>`).join('')}</select></label></div><p class="note">${esc(fill(T.rp.ivHint,{tz:tz()}))}</p>
<label>${esc(T.rp.teamsL)}<input name="ivl" type="url" dir="ltr" autocomplete="off" maxlength="500" placeholder="https://"></label>
<label>${esc(T.rp.noteL)}<textarea name="ivn" rows="3" maxlength="1000"></textarea></label>
<p><button class="btn p" type="submit">${esc(open?T.rp.ivReplaceBtn:T.rp.ivSend)}</button></p></form>`}
function confirmForm(m){const b=D.briefs.find(x=>x.id===m.brief_id);if(!b||!D.ex||!D.ex.msgs)return '';const cf=m.status==='confirmed';
return `<details class="tm-cf"><summary>${esc(cf?T.rp.updateCall:T.rp.confirmCall)}</summary><form class="cform tmform" novalidate data-form="confirm" data-id="${esc(m.id)}" data-ref="${esc(b.ref)}">
<label>${esc(T.rp.teamsL)}<input name="tl" type="url" dir="ltr" maxlength="500" autocomplete="off" placeholder="https://" value="${esc(D.tu.get(m.id)||'')}"></label>
<label>${esc(T.rp.noteL)}<textarea name="nt" rows="3" maxlength="4000"></textarea></label>
<label>${esc(T.rp.moveL)}<input name="st" type="datetime-local"></label><p class="note">${esc(T.rp.moveHint)}</p>
<p><button class="btn p" type="submit">${esc(cf?T.rp.updateBtn:T.rp.confirmBtn)}</button></p></form></details>`}
/* public (visitor) briefs: read with the Project Manager's own token, answered by email only */
function publicList(){const P=(D.ex&&D.ex.pub)||[];if(!P.length)return `<p>${esc(T.rp.pubNone)}</p>`;
return `<div class="tw"><table class="tm"><caption class="sr">${esc(T.rp.tabPublic)}</caption><thead><tr><th scope="col">${esc(T.rp.colRef)}</th><th scope="col">${esc(T.colName)}</th><th scope="col">${esc(T.rp.colCompany)}</th><th scope="col">${esc(T.rp.colReplies)}</th><th scope="col">${esc(T.ct.status)}</th><th scope="col">${esc(T.colWhen)}</th><th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${P.slice(0,S.lim).map(b=>`<tr><th scope="row" dir="ltr">${esc(b.ref)}</th><td>${esc(b.name)}</td><td>${esc(b.company)}</td><td>${(D.vm.get(b.ref)||[]).length}</td><td>${b.claimed_at?pill('active',T.g.hasAcct):gPill(b)}</td><td>${esc(when(b.created_at,undefined,true))}</td><td><button class="btn" type="button" data-tm="openp" data-id="${esc(b.ref)}">${esc(T.open)}</button></td></tr>`).join('')}</tbody></table></div>${P.length>S.lim?`<p><button class="btn" type="button" data-tm="more">${esc(T.more)} (${P.length-S.lim})</button></p>`:''}`}
function publicTab(){if(!isF())return '';if(!D.ex||!D.ex.pub)return `<p role="alert">${esc(T.rp.pubErr)}</p>`;return `<p class="note">${esc(T.rp.pubLead)}</p><div id="tmlist">${publicList()}</div>${exportBar(['guests','files','offers'])}`}
/* Founder only: the brief as the same PDF / text the client gets (js/brief.js CulmeraBriefDoc). Partner and Director never get these buttons. */
const docBar=(ref,kind)=>isF()&&window.CulmeraBriefDoc?`<p class="tm-docbar"><button class="btn" type="button" data-tm="bpdf" data-v="${kind}" data-ref="${esc(ref)}">${esc(L.brief.pdf)}</button> <button class="btn" type="button" data-tm="btxt" data-v="${kind}" data-ref="${esc(ref)}">${esc(L.brief.copy)}</button></p>`:'';
function docModel(kind,ref){const BD=window.CulmeraBriefDoc;if(!isF()||!BD)return null;
if(kind==='pub'){const r=((D.ex&&D.ex.pub)||[]).find(x=>x.ref===ref);return r?BD.fromPayload(r.payload,r):null}
const b=D.briefs.find(x=>x.ref===ref),an=S.det&&S.det.answers;if(!b||!an||typeof an!=='object')return null;const pr=D.pm.get(b.client_id)||{},cl=(D.clients||[]).find(x=>x.profile_id===b.client_id)||{};return BD.fromAnswers(an,{name:nm(pr),email:pr.email,company:cl.company,country:cl.country,phone:cl.phone})}
function pubView(ref){const back=`<p><button class="btn" type="button" data-tm="back">${esc(T.back)}</button></p>`,b=((D.ex&&D.ex.pub)||[]).find(x=>x.ref===ref);if(!b)return `<p>${esc(T.none)}</p>`+back;
const p=b.payload&&typeof b.payload==='object'?b.payload:{},pr=p.project&&typeof p.project==='object'?p.project:{};
const kv=o=>Object.entries(o||{}).filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${esc(lab(k))}</dt><dd class="tm-pre">${esc(val(v))}</dd>`).join('');
const items=(Array.isArray(p.items)?p.items:[]).filter(i=>i&&typeof i==='object').map(i=>{const t=G().S[i.slug],o={...i};delete o.slug;return `<div class="tm-item"><h3>${esc(t?t.name:String(i.slug||''))}</h3><dl class="tm-dl">${kv(o)}</dl></div>`}).join('');
const rl=D.vm.get(b.ref)||[];
return back+`<h2 class="h2s" id="tmh" tabindex="-1">${esc(b.name)} <span class="note" dir="ltr">${esc(b.ref)}</span>${b.claimed_at?'':gTag()}</h2><div class="acct"><div><h2>${esc(T.infoH)}</h2><dl class="tm-dl"><dt>${esc(T.email)}</dt><dd dir="ltr"><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd><dt>${esc(T.company)}</dt><dd>${esc(b.company||'—')}</dd><dt>${esc(T.country)}</dt><dd>${esc(b.country||'—')}</dd><dt>${esc(T.phone)}</dt><dd dir="ltr">${esc(p.phone||'—')}</dd><dt>${esc(T.rp.roleL)}</dt><dd>${esc(p.role||'—')}</dd><dt>${esc(T.rp.tzL)}</dt><dd dir="ltr">${esc(b.timezone||'—')}</dd><dt>${esc(T.lang)}</dt><dd>${esc(p.locale||'—')}</dd><dt>${esc(T.joined)}</dt><dd>${esc(when(b.created_at,undefined,true))}</dd></dl></div></div>`
+guestAdmin(b)+`<h2 class="h2s">${esc(T.answersH)}</h2>${docBar(b.ref,'pub')}<div class="tm-box">${typeof pr.custom==='string'&&pr.custom?`<div class="tm-item tm-cust"><h3>${esc(lab('custom'))}</h3><p class="tm-pre">${esc(pr.custom)}</p></div>`:''}<dl class="tm-dl">${kv(Object.fromEntries(Object.entries(pr).filter(([k])=>k!=='custom')))}</dl>${items?`<h3>${esc(T.ans.packs)}</h3>${items}`:''}</div>`
+`<h2 class="h2s">${esc(T.fl.h)}</h2><div class="tm-box" data-flbox="${esc(b.ref)}">${fBox(b.ref)}</div>`
+`<h2 class="h2s">${esc(T.rp.repliesH)}</h2>`+(b.claimed_at?'':D.ex.vis?`<div class="cvl">${rl.length?window.CulmeraChat.list(rl.map(v=>({...v,sender:'founder',kind:'reply'})),tz(),m=>msgLine(m,b.ref)):`<p class="note">${esc(T.rp.convNone)}</p>`}</div>`+replyForm(b.ref,b.ref,'vreply')+offerSection(b,true):`<p role="alert">${esc(T.rp.msgsErr)}</p>`)}
/* answers are untrusted text: everything is escaped, nothing is rendered as HTML */
const lab=k=>T.ans[k]||k;
function val(v){if(Array.isArray(v))return v.map(val).filter(Boolean).join(', ');if(v===true)return T.ans.yes;if(v&&typeof v==='object')return Object.entries(v).map(([k,x])=>(x===1||x===2?lab(k):lab(k)+': '+val(x))).join(', ');return String(v??'')}
function answers(a,b){if(!a||typeof a!=='object'||!Object.keys(a).length)return `<p>${esc(T.answersNone)}</p>`;
const kv=o=>Object.entries(o||{}).filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${esc(lab(k))}</dt><dd class="tm-pre">${esc(val(v))}</dd>`).join('');
const items=Object.entries(a.items||{}).map(([s,i])=>{const t=G().S[s];return `<div class="ans-card"><h4>${esc(t?t.name:s)}</h4><dl class="tm-dl ans-dl">${kv(i)}</dl></div>`}).join('');
const pj={...(a.project||{})},cu=typeof pj.custom==='string'?pj.custom:'';delete pj.custom;const ov=kv(pj)+kv(a.refine);
return `<div class="ans-wrap">${cu?`<div class="ans-quote"><h3>${esc(lab('custom'))}</h3><p class="tm-pre">${esc(cu)}</p></div>`:''}${ov?`<section class="ans-sec"><h3>${esc(T.ans.overview||T.briefH)}</h3><dl class="tm-dl ans-dl">${ov}</dl></section>`:''}${items?`<section class="ans-sec"><h3>${esc(T.ans.packs)}</h3><div class="ans-cards">${items}</div></section>`:''}</div>`}
function notes(list){if(!list.length)return `<p class="note">${esc(T.noteNone)}</p>`;
return `<ul class="tm-list">${list.map(n=>{const a=D.pm.get(n.author_id),b=n.brief_id?D.briefs.find(x=>x.id===n.brief_id):null;return `<li><span class="note">${esc(n.author_id===S.me.id?T.you:(a?nm(a):T.teamMember))} · ${esc(when(n.created_at,tz(),false))}${b?` · ${sentOf(b.client_id).length>1&&reqN(b)?`${esc(reqN(b))} · `:''}${esc(fill(T.noteBrief,{ref:b.ref}))}`:''}</span><span class="tm-pre">${esc(n.body)}</span></li>`}).join('')}</ul>`}
async function openClient(id,toBrief){S.open={k:'client',id};S.ask=null;S.det={id};say('');paintBody();const h=$(toBrief&&$('#tmpanel')?'#tmpanel':'#tmh');if(h){h.focus({preventScroll:true});h.scrollIntoView({block:'start'})}
const b=pickB(id),[an,nt]=await Promise.all([b?rd((isF()?'client_briefs':'director_briefs')+'?select=answers&id=eq.'+enc(b.id)):{ok:true,rows:[]},isF()?rd('notes?select=id,author_id,body,brief_id,created_at&client_id=eq.'+enc(id)+'&order=created_at.desc&limit=200'):{ok:true,rows:[]}]);
if(!S.open||S.open.id!==id)return;S.det={id,answers:an.ok&&an.rows[0]?an.rows[0].answers||{}:(an.ok?{}:null),notes:nt.ok?nt.rows:[]};
const a=$('#tmans');if(a)a.innerHTML=S.det.answers===null?`<p role="alert">${esc(T.err.generic)}</p>`:answers(S.det.answers,b);const n=$('#tmnotes');if(n)n.innerHTML=notes(S.det.notes);
if(isF()&&b){const fm=document.querySelector('form[data-form="offer"]');if(fm){fm.dataset.max=String(clientMax(b)||'');warnUpdate(fm)}paintOffers(b.ref)}}
/* ---------- calls ---------- */
function meetList(){const all=S.f.ms==='all',rows=D.meetings.filter(m=>all||m.status==='invited'||m.status==='confirmed').sort((a,b)=>all?String(b.starts_at).localeCompare(String(a.starts_at)):String(a.starts_at).localeCompare(String(b.starts_at)));
return rows.length?rows.slice(0,S.lim).map(m=>meetCard(m,true)).join('')+(rows.length>S.lim?`<p><button class="btn" type="button" data-tm="more">${esc(T.more)}</button></p>`:''):`<p>${esc(T.meetNone)}</p>`}
function meetingsTab(){return `<div class="tmf"><label>${esc(T.meetFilter)}<select data-f="ms"><option value="active"${S.f.ms==='active'?' selected':''}>${esc(T.meetActive)}</option><option value="all"${S.f.ms==='all'?' selected':''}>${esc(T.meetAll)}</option></select></label></div>${isF()?exportBar('meetings'):''}<div id="tmlist">${meetList()}</div>`}
/* ---------- team: people and invitations ---------- */
function teamRO(){const byName=(a,b)=>nm(D.pm.get(a.profile_id)).localeCompare(nm(D.pm.get(b.profile_id))),mine=id=>D.clients.filter(c=>c.partner_id===id).sort(byName);
const blk=(title,list,tag,gs)=>`<section class="tm-box"><h2>${esc(title)} <span class="note">(${list.length+gs.length})</span>${tag||''}</h2>${list.length||gs.length?`<ul class="tm-list">${list.map(c=>`<li><b>${esc(nm(D.pm.get(c.profile_id)))}</b> — ${esc(projText(projOf(c.profile_id))||'—')}</li>`).join('')}${gs.map(g=>`<li><b>${esc(g.full)}</b>${gTag()} — ${esc(projText(g.types)||'—')}</li>`).join('')}</ul>`:`<p class="note">${esc(T.none)}</p>`}</section>`;
const ppl=D.partners.filter(x=>x.profile_id!==S.me.id&&D.pm.get(x.profile_id)).sort((a,b)=>nm(D.pm.get(a.profile_id)).localeCompare(nm(D.pm.get(b.profile_id))));
return `<h2 class="h2s" style="margin-block-start:.5rem">${esc(T.teamH)}</h2>`+(ppl.length?ppl.map(x=>blk(nm(D.pm.get(x.profile_id)),mine(x.profile_id),' '+(x.active?pill('active',T.active):pill('lost',T.inactive)),guestsOf(x.profile_id))).join(''):`<p>${esc(T.teamNone)}</p>`)+(mine(S.me.id).length||guestsOf(S.me.id).length?blk(T.fYou,mine(S.me.id),'',guestsOf(S.me.id)):'')}
function teamTab(){if(!isF())return teamRO();const ppl=D.partners.map(x=>({x,p:D.pm.get(x.profile_id)})).filter(r=>r.p&&r.p.id!==S.me.id).sort((a,b)=>nm(a.p).localeCompare(nm(b.p)));
const cnt=id=>{const a=D.clients.filter(c=>c.partner_id===id).length,g=guestsOf(id).length;return g?`${a} + ${g} ${esc(T.g.tag)}`:a};
const stat=(p,x)=>p.status==='suspended'?pill('suspended',T.suspended):x.active?pill('active',T.active):pill('lost',T.inactive),pcnt=id=>D.partners.filter(r=>r.director_id===id&&D.pm.get(r.profile_id)).length;
/* the Founder sees the Directors and the Partners in two separate tables */
const tbl=(rows,cap,isDir,none)=>rows.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(cap)}</caption><thead><tr><th scope="col">${esc(T.colName)}</th><th scope="col">${esc(isDir?T.partsH:T.colGroup)}</th><th scope="col">${esc(T.colCode)}</th><th scope="col">${esc(T.colClients)}</th><th scope="col">${esc(T.colStatus)}</th><th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${rows.map(({x,p})=>`<tr><th scope="row"><b>${esc(nm(p))}</b><br><span class="note" dir="ltr">${esc(p.email)}</span></th><td>${isDir?pcnt(p.id):esc(x.director_id?nm(D.pm.get(x.director_id)):'—')}</td><td dir="ltr">${esc(x.code)}</td><td>${cnt(p.id)}</td><td>${stat(p,x)}</td><td><button class="btn" type="button" data-tm="openu" data-id="${esc(p.id)}">${esc(T.open)}</button></td></tr>`).join('')}</tbody></table></div>`:`<p>${esc(none)}</p>`;
let h=`<h2 class="h2s" style="margin-block-start:.5rem">${esc(T.teamH)}</h2><h3>${esc(T.dirsH)} <span class="note">(${ppl.filter(r=>r.p.role==='director').length})</span></h3>`+tbl(ppl.filter(r=>r.p.role==='director'),T.dirsH,true,T.dirsNone)+`<h3>${esc(T.partsH)} <span class="note">(${ppl.filter(r=>r.p.role!=='director').length})</span></h3>`+tbl(ppl.filter(r=>r.p.role!=='director'),T.partsH,false,T.teamNone);
h+=`<h2 class="h2s">${esc(T.invH)}</h2><p class="note">${esc(T.invP)}</p><form class="cform tmform" novalidate data-form="invite"><label>${esc(T.invEmail)}<input id="ive" type="email" dir="ltr" autocomplete="off" maxlength="200"></label>`;
if(isF()){const dirs=D.partners.filter(x=>D.pm.get(x.profile_id)&&D.pm.get(x.profile_id).role==='director').map(x=>D.pm.get(x.profile_id));
h+=`<label>${esc(T.invRole)}<select id="ivr"><option value="partner">${esc(T.rolePartner)}</option><option value="director">${esc(T.roleDirector)}</option></select></label><label>${esc(T.invGroup)}<select id="ivg"><option value="">${esc(T.invNoGroup)}</option>${dirs.map(d=>`<option value="${esc(d.id)}">${esc(nm(d))}</option>`).join('')}</select></label>`}
h+=`<p><button class="btn p" type="submit">${esc(T.invSend)}</button></p></form><h2 class="h2s">${esc(T.invH2)}</h2>`;
h+=D.inv.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(T.invH2)}</caption><thead><tr><th scope="col">${esc(T.colEmail)}</th><th scope="col">${esc(T.colRole)}</th>${isF()?`<th scope="col">${esc(T.colGroup)}</th>`:''}<th scope="col">${esc(T.colExpires)}</th><th scope="col">${esc(T.colStatus)}</th><th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${D.inv.map(i=>{const ex=new Date(i.expires_at).getTime()<Date.now();return `<tr><th scope="row" dir="ltr">${esc(i.email)}</th><td>${esc(i.role==='director'?T.roleDirector:T.rolePartner)}</td>${isF()?`<td>${esc(i.director_id?nm(D.pm.get(i.director_id)):'—')}</td>`:''}<td>${esc(when(i.expires_at,undefined,true))}</td><td>${ex?pill('lost',T.invExpired):pill('requested',T.invPending)}</td><td><button class="btn" type="button" data-tm="reinv" data-id="${esc(i.id)}">${esc(T.invAgain)}</button> <button class="btn" type="button" data-tm="revoke" data-id="${esc(i.id)}">${esc(T.invRevoke)}</button></td></tr>`}).join('')}</tbody></table></div>`:`<p>${esc(T.invNone)}</p>`;
return h}
/* ---------- one person (partner or director) ---------- */
const stat2=(p,x)=>p.status==='suspended'?pill('suspended',T.suspended):x.active?pill('active',T.active):pill('lost',T.inactive);
function userView(id){const p=D.pm.get(id),x=D.pa.get(id);if(!p||!x)return `<p>${esc(T.none)}</p><p><button class="btn" type="button" data-tm="back">${esc(T.back)}</button></p>`;
const dirs=D.partners.filter(r=>D.pm.get(r.profile_id)&&D.pm.get(r.profile_id).role==='director'&&r.profile_id!==id).map(r=>D.pm.get(r.profile_id));
let h=`<p><button class="btn" type="button" data-tm="back">${esc(T.back)}</button></p><h2 class="h2s" id="tmh" tabindex="-1">${esc(nm(p))}</h2><div class="acct"><div><h2>${esc(T.infoH)}</h2><dl class="tm-dl"><dt>${esc(T.email)}</dt><dd dir="ltr"><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></dd><dt>${esc(T.colRole)}</dt><dd>${esc(A.roles[p.role]||p.role)}</dd><dt>${esc(T.colCode)}</dt><dd dir="ltr">${esc(x.code)}</dd><dt>${esc(T.colGroup)}</dt><dd>${esc(x.director_id?nm(D.pm.get(x.director_id)):'—')}</dd><dt>${esc(T.colClients)}</dt><dd>${D.clients.filter(c=>c.partner_id===id).length}${guestsOf(id).length?` + ${guestsOf(id).length} ${esc(T.g.tag)}`:''}</dd><dt>${esc(T.colStatus)}</dt><dd>${p.status==='suspended'?pill('suspended',T.suspended):x.active?pill('active',T.active):pill('lost',T.inactive)}</dd><dt>${esc(T.joined)}</dt><dd>${esc(when(p.created_at,undefined,true))}</dd></dl></div>
<div><h2>${esc(x.active?T.deactivate:T.activate)}</h2><p class="note">${esc(T.deactHint)}</p><p><button class="btn ${x.active?'':'p'}" type="button" data-tm="toggle" data-id="${esc(id)}">${esc(x.active?T.deactivate:T.activate)}</button></p></div>`;
if(isF()){h+=`<div><h2>${esc(T.roleH)}</h2><form class="cform tmform" novalidate data-form="role" data-id="${esc(id)}"><label>${esc(T.colRole)}<select id="rl"><option value="partner"${p.role==='partner'?' selected':''}>${esc(T.rolePartner)}</option><option value="director"${p.role==='director'?' selected':''}>${esc(T.roleDirector)}</option></select></label><p class="note">${esc(T.roleHint)}</p><p><button class="btn" type="submit">${esc(T.setRole)}</button></p></form>`+(p.role==='partner'?`<form class="cform tmform" novalidate data-form="group" data-id="${esc(id)}"><label>${esc(T.groupH)}<select id="gr"><option value="">${esc(T.invNoGroup)}</option>${dirs.map(d=>`<option value="${esc(d.id)}"${x.director_id===d.id?' selected':''}>${esc(nm(d))}</option>`).join('')}</select></label><p><button class="btn" type="submit">${esc(T.setGroup)}</button></p></form>`:'')+`</div><div><h2>${esc(T.accountH)}</h2>${acctActions(id,p).replace(/<h2[^>]*>.*?<\/h2>/,'')}</div>`}
h+=`</div>`;
if(isF()){
  const byN=(a,b)=>nm(D.pm.get(a.profile_id)).localeCompare(nm(D.pm.get(b.profile_id)));
  const cliT=(list,cap,by)=>list.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(cap)}</caption><thead><tr><th scope="col">${esc(T.colName)}</th><th scope="col">${esc(T.colEmail)}</th>${by?`<th scope="col">${esc(T.refBy)}</th>`:''}<th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${list.map(c=>{const q=D.pm.get(c.profile_id)||null;return `<tr><th scope="row"><b>${esc(nm(q))}</b></th><td dir="ltr">${esc(q&&q.email||'')}</td>${by?`<td>${esc(nm(D.pm.get(c.partner_id)))}</td>`:''}<td><button class="btn" type="button" data-tm="openc" data-id="${esc(c.profile_id)}">${esc(T.open)}</button></td></tr>`}).join('')}</tbody></table></div>`:`<p class="note">${esc(T.none)}</p>`;
  if(p.role==='director'){
    const kids=D.partners.filter(r=>r.director_id===id&&D.pm.get(r.profile_id)).sort(byN),ids=new Set(kids.map(r=>r.profile_id)),own=D.clients.filter(c=>c.partner_id===id||ids.has(c.partner_id)).sort(byN);
    h+=`<h3 style="margin-block-start:1.8rem">${esc(T.partsH)} <span class="note">(${kids.length})</span></h3>`+(kids.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(T.partsH)}</caption><thead><tr><th scope="col">${esc(T.colName)}</th><th scope="col">${esc(T.colEmail)}</th><th scope="col">${esc(T.colClients)}</th><th scope="col">${esc(T.colStatus)}</th><th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${kids.map(r=>{const q=D.pm.get(r.profile_id);return `<tr><th scope="row"><b>${esc(nm(q))}</b></th><td dir="ltr">${esc(q.email||'')}</td><td>${D.clients.filter(c=>c.partner_id===r.profile_id).length}${guestsOf(r.profile_id).length?` + ${guestsOf(r.profile_id).length} ${esc(T.g.tag)}`:''}</td><td>${stat2(q,r)}</td><td><button class="btn" type="button" data-tm="openu" data-id="${esc(r.profile_id)}">${esc(T.open)}</button></td></tr>`}).join('')}</tbody></table></div>`:`<p class="note">${esc(T.teamNone)}</p>`)
      +`<h3 style="margin-block-start:1.8rem">${esc(T.colClients)} <span class="note">(${own.length})</span></h3>`+cliT(own,T.colClients,true);
  }else{
    const mine=D.clients.filter(c=>c.partner_id===id).sort(byN);
    h+=`<h3 style="margin-block-start:1.8rem">${esc(T.colClients)} <span class="note">(${mine.length})</span></h3>`+cliT(mine,T.colClients,false);
  }
  const ids2=new Set([id,...(p.role==='director'?D.partners.filter(r=>r.director_id===id).map(r=>r.profile_id):[])]),gs=guests().filter(g=>ids2.has(g.owner));
  if(gs.length)h+=`<h3 style="margin-block-start:1.8rem">${esc(T.g.h)} <span class="note">(${gs.length})</span></h3><ul class="tm-list">${gs.map(g=>`<li><b>${esc(g.full)}</b> ${gPill(g)} <span class="note">${esc(ownerLabel({partner_id:g.owner}))}</span> <button class="btn" type="button" data-tm="openp" data-id="${esc(g.ref)}">${esc(T.open)}</button></li>`).join('')}</ul>`;
}
return h}
/* ---------- data requests (Project Manager) ---------- */
function requestsTab(){const r=D.req;return `<p class="note">${esc(T.reqNote)}</p>`+(r.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(T.reqH)}</caption><thead><tr><th scope="col">${esc(T.colClient)}</th><th scope="col">${esc(T.colKind)}</th><th scope="col">${esc(T.colStatus)}</th><th scope="col">${esc(T.colWhen)}</th><th scope="col"><span class="sr">${esc(T.colAction)}</span></th></tr></thead><tbody>${r.map(q=>{const c=q.client_id&&D.cm.get(q.client_id),open=q.status==='open'||q.status==='in_progress';
return `<tr><th scope="row">${q.client_id?esc(nm(D.pm.get(q.client_id))):esc(T.deleted)}</th><td>${esc(q.kind==='export'?T.reqExport:T.reqDeletion)}</td><td>${pill(q.status==='done'?'won':q.status==='open'?'requested':'lost',T.reqSet[q.status]||q.status)}</td><td>${esc(when(q.created_at,undefined,true))}</td><td>${c?`<button class="btn" type="button" data-tm="openc" data-id="${esc(q.client_id)}">${esc(T.open)}</button> `:''}${open?`${q.status==='open'?`<button class="btn" type="button" data-tm="rset" data-id="${esc(q.id)}" data-v="in_progress">${esc(T.markProgress)}</button> `:''}<button class="btn p" type="button" data-tm="rset" data-id="${esc(q.id)}" data-v="done">${esc(T.markDone)}</button> <button class="btn" type="button" data-tm="rset" data-id="${esc(q.id)}" data-v="rejected">${esc(T.markRejected)}</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`:`<p>${esc(T.reqNone)}</p>`)}
/* ---------- activity log (Project Manager) ---------- */
async function loadAudit(){const r=await rd('audit_log?select=id,at,actor,action,table_name,row_id,changed&order=at.desc&limit='+S.audLim);if(S.tab!=='audit'||S.open)return;S.aud=r.ok?r.rows:[];if(!r.ok)say(T.err.generic);paintBody()}
function auditTab(){if(!S.aud)return `<p>${esc(T.loading)}</p>`;const tbls=[...new Set(S.aud.map(a=>a.table_name))].sort(),rows=S.aud.filter(a=>!S.f.tb||a.table_name===S.f.tb);
return `<p class="note">${esc(T.audNote)}</p><div class="tmf"><label>${esc(T.colTable)}<select data-f="tb"><option value="">${esc(T.audTable)}</option>${tbls.map(t=>`<option value="${esc(t)}"${S.f.tb===t?' selected':''}>${esc(t)}</option>`).join('')}</select></label></div>`+(rows.length?`<div class="tw"><table class="tm"><caption class="sr">${esc(T.audH)}</caption><thead><tr><th scope="col">${esc(T.colWhen)}</th><th scope="col">${esc(T.colWho)}</th><th scope="col">${esc(T.colAction)}</th><th scope="col">${esc(T.colTable)}</th><th scope="col">${esc(T.colChanged)}</th></tr></thead><tbody>${rows.map(a=>`<tr><td>${esc(when(a.at,undefined,false))}</td><td>${a.actor?esc(nm(D.pm.get(a.actor)||(a.actor===S.me.id?S.me:null))):esc(T.system)}</td><td>${esc(a.action)}</td><td>${esc(a.table_name)}<br><span class="note" dir="ltr">${esc(String(a.row_id||'').slice(0,8))}</span></td><td dir="ltr">${esc((a.changed||[]).join(', '))}</td></tr>`).join('')}</tbody></table></div>`:`<p>${esc(T.none)}</p>`)+(S.aud.length>=S.audLim&&S.audLim<CAP?`<p><button class="btn" type="button" data-tm="moreaud">${esc(T.more)}</button></p>`:'')}
/* ---------- playbook (read from the database: only staff can read it) ---------- */
function playbookTab(){if(!D.pb||!D.pb.length)return `<p>${esc(T.pbNone)}</p>`;const link=site()+'/'+(myCode()?'?ref='+enc(myCode()):''),sub=s=>s.replace(/\{link\}/g,link).replace(/\{code\}/g,myCode());
const blk=b=>{if(!b||typeof b!=='object')return '';const x=typeof b.x==='string'?b.x:'';
if(b.t==='h')return `<h3>${esc(x)}</h3>`;if(b.t==='p')return `<p>${esc(x)}</p>`;
if(b.t==='ul')return `<ul class="tm-list">${(Array.isArray(b.items)?b.items:[]).filter(i=>typeof i==='string').map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`;
if(b.t==='copy'){const t=sub(x);return `<blockquote class="tm-copy"><p class="tm-pre">${esc(t)}</p><button class="btn" type="button" data-tm="copy" data-v="${esc(t)}">${esc(T.copy)}</button></blockquote>`}return ''};
return `<p class="note">${esc(T.pbNote)}</p>`+D.pb.map(s=>`<section class="tm-box"><h2>${esc(s.title)}</h2>${(Array.isArray(s.body)?s.body:[]).map(blk).join('')}</section>`).join('')}
/* ---------- announcements (Project Manager): a notice shown to every visitor, top right (js/announce.js) ---------- */
const AN=()=>T.an;
function annTab(){const a=AN(),rows=D.ex&&D.ex.ann;
if(!rows)return `<div class="tm-box"><h2>${esc(a.title)}</h2><p role="alert">${esc(a.noTable)}</p></div>`;
const now=Date.now(),live=x=>new Date(x.starts_at).getTime()<=now&&new Date(x.expires_at).getTime()>now;
const row=x=>`<article class="tm-box ann-row"><p>${live(x)?pill('active',a.live):pill('lost',a.ended)} <span class="note">${esc(fill(a.until,{date:when(x.expires_at,undefined,true)}))}</span></p><h3>${esc(x.title)}</h3><p class="tm-pre">${esc(x.body)}</p>`
+(S.ask&&S.ask.act==='ann'&&S.ask.id===x.id?`<p class="note">${esc(a.askDel)}</p><p><button class="btn p" type="button" data-tm="confirm" data-id="${esc(x.id)}">${esc(a.yesDel)}</button> <button class="btn" type="button" data-tm="noask">${esc(T.cancel||a.no)}</button></p>`
:`<p><button class="btn" type="button" data-tm="anndel" data-id="${esc(x.id)}">${esc(a.del)}</button></p>`)+`</article>`;
const on=rows.filter(live),off=rows.filter(x=>!live(x));
return `<p class="note">${esc(a.lead)}</p>
<form class="cform tmform" novalidate data-form="ann"><h2 class="h2s">${esc(a.newH)}</h2>
<label>${esc(a.fTitle)}<input id="ant" type="text" maxlength="120" autocomplete="off"></label>
<label>${esc(a.fBody)}<textarea id="anb" rows="4" maxlength="600"></textarea></label>
<label>${esc(a.fDays)}<input id="and" type="number" min="1" max="365" step="1" value="7" inputmode="numeric" dir="ltr" style="max-inline-size:8rem"></label>
<p><button class="btn p" type="submit">${esc(a.publish)}</button></p></form>
<h2 class="h2s">${esc(a.liveH)} (${on.length})</h2>${on.length?on.map(row).join(''):`<p>${esc(a.none)}</p>`}
${off.length?`<h2 class="h2s">${esc(a.pastH)} (${off.length})</h2>${off.map(row).join('')}`:''}`}
async function annSave(t,b,d){const a=AN();if(!t||!b)return say(a.errEmpty);if(t.length>120||b.length>600)return say(a.errLong);
if(!Number.isInteger(d)||d<1||d>365)return say(a.errDays);
const now=Date.now(),r=await mut('announcements',{title:t,body:b,starts_at:new Date(now).toISOString(),expires_at:new Date(now+d*864e5).toISOString()},'POST');
if(!r.ok||!r.n)return say(r.ok?T.rowsNone:T.err.generic);say(a.saved,true);await refresh()}
async function annDel(id){const a=AN(),r=await mut('announcements?id=eq.'+enc(id),null,'DELETE');if(!r.ok)return say(T.err.generic);if(!r.n)return stale();S.ask=null;say(a.gone,true);await refresh()}
/* ---------- logo and pictures of a brief (Project Manager only) ----------
   Which briefs have files comes from brief_files (read with his own token). The pictures themselves are fetched ONLY when he presses "Show pictures", through
   /api/upload (signed links that work 5 minutes, renewed before they run out). No picture address is stored anywhere; every <img> and link has no referrer. */
const REFOK=/^(BR-[A-Z0-9]{6}|CB-[A-Z0-9]{8})$/,FTTL=240000;
const kb=n=>Math.max(1,Math.round(Number(n)/1024))+' KB';
function fBox(ref){const f=T.fl;if(!isF()||!REFOK.test(ref))return '';if(!D.ex||!D.ex.files)return `<p role="alert">${esc(f.err)}</p>`;
const rows=D.fb.get(ref)||[];if(!rows.length)return `<p class="note">${esc(f.none)}</p>`;
const st=S.fs[ref],on=!!(st&&st.on);
return `<p>${esc(fill(f.n,{n:rows.length}))} <button class="btn" type="button" data-tm="fshow" data-ref="${esc(ref)}" aria-expanded="${on}">${esc(on?f.hide:f.show)}</button></p>`+(on?fInner(ref,st)+`<p class="note">${esc(f.note)}</p>`:'')}
function fInner(ref,st){const f=T.fl;if(st.st==='load')return `<p class="note" role="status">${esc(f.load)}</p>`;if(st.st==='err')return `<p role="alert">${esc(f.err)}</p>`;
let n=0;return `<ul class="flgrid">${(st.files||[]).map(x=>{const lg=x.kind==='logo',name=lg?f.logo:f.img+' '+(++n),ask=S.ask&&S.ask.act==='file'&&S.ask.id===x.id,ok=typeof x.url==='string'&&/^https:\/\//.test(x.url);
return `<li class="fli"><figure class="flf">${ok?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"><img data-fimg="${esc(ref)}" src="${esc(x.url)}" alt="${esc(name)}" referrerpolicy="no-referrer" loading="lazy" decoding="async"></a>`:`<span class="note">—</span>`}<figcaption><b>${esc(name)}</b><br><span class="note" dir="ltr">${esc(kb(x.bytes))} · ${esc(String(x.width))}×${esc(String(x.height))}</span></figcaption></figure>`
+(ask?`<p class="note" role="alert">${esc(f.delAsk)}</p><p><button class="btn p" type="button" data-tm="fyes" data-id="${esc(x.id)}" data-ref="${esc(ref)}">${esc(f.yes)}</button> <button class="btn" type="button" data-tm="fno" data-ref="${esc(ref)}">${esc(T.cancel)}</button></p>`:`<p><button class="btn" type="button" data-tm="fdel" data-id="${esc(x.id)}" data-ref="${esc(ref)}" aria-label="${esc(f.del+': '+name)}">${esc(f.del)}</button></p>`)+`</li>`}).join('')}</ul>`}
/* a client page shows every brief that has files; with none, the newest brief says there are none */
function clientFiles(bl,b){if(!D.ex)return '';const withF=bl.filter(x=>(D.fb.get(x.ref)||[]).length),list=withF.length?withF:[b];
return list.map(x=>`<h2 class="h2s">${esc(T.fl.h)}${list.length>1?` <span class="note" dir="ltr">${esc(x.ref)}</span>`:''}</h2><div class="tm-box" data-flbox="${esc(x.ref)}">${fBox(x.ref)}</div>`).join('')}
/* only the box of that brief is redrawn: whatever is typed in a form on the page stays */
function paintFiles(ref){if(!REFOK.test(ref))return;const el=document.querySelector('[data-flbox="'+ref+'"]');if(el)el.innerHTML=fBox(ref);return el}
async function fload(ref,quiet){if(!isF()||!REFOK.test(ref))return;const old=S.fs[ref];if(old&&old.t)clearTimeout(old.t);const st=S.fs[ref]={on:true,st:quiet&&old&&old.st==='ok'?'ok':'load',files:quiet&&old?old.files:[],at:quiet&&old?old.at:0,t:0};if(!quiet)paintFiles(ref);
const s=await AU().session(),r=s&&window.CulmeraFiles?await window.CulmeraFiles.list({bearer:s.access_token},ref):{ok:false};if(S.fs[ref]!==st||!$('#tm'))return;
if(r.ok&&Array.isArray(r.j.files)){st.st='ok';st.files=r.j.files;st.at=Date.now();st.t=setTimeout(()=>{if(S.fs[ref]===st&&st.on&&$('#tm')&&document.querySelector('[data-flbox="'+ref+'"]'))fload(ref,true)},FTTL)}
else if(!quiet||st.st!=='ok'){st.st='err';st.files=[]}
paintFiles(ref)}
/* after a redraw: a shown box whose links have run out gets fresh ones (quietly: the pictures stay on screen meanwhile) */
function fWake(){if(!isF())return;for(const ref of Object.keys(S.fs)){const st=S.fs[ref];if(st&&st.on&&st.st==='ok'&&Date.now()-st.at>FTTL&&document.querySelector('[data-flbox="'+ref+'"]'))fload(ref,true)}}
async function fileDel(id,ref){const f=T.fl;if(!UUID.test(id)||!REFOK.test(ref))return;const s=await AU().session();if(!s||!window.CulmeraFiles)return say(f.delErr);
const r=await window.CulmeraFiles.remove({bearer:s.access_token},id,/^CB-/.test(ref)?ref:undefined);if(!r.ok&&r.status!==404){S.ask=null;paintFiles(ref);return say(f.delErr)}
S.ask=null;if(D.ex&&D.ex.files)D.ex.files=D.ex.files.filter(x=>x.id!==id);fIndex();const st=S.fs[ref];if(st&&st.files)st.files=st.files.filter(x=>x.id!==id);say(f.deleted,true);paintFiles(ref)}
/* ---------- Phase 4B: the written offer (Project Manager only) ----------
   A form and a list for an account brief (CB-…) and for a visitor brief (BR-…). Every write goes through POST /api/reply
   (offer, offer_status, offer_resend, stage_mail). Errors are branched on the code and the HTTP status, never on the English "error" text.
   Partner and Director never read brief_offers and never call /reply. The site promises no date: the duration is what the Project Manager types. */
const iso=x=>L.dir==='rtl'?'\u2066'+x+'\u2069':x;
const money=n=>{const v=Number(n);try{return new Intl.NumberFormat(L.locale,{style:'currency',currency:'USD',currencyDisplay:'code',minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2}).format(v)}catch(e){return 'USD '+n}};
function durOf(o){const k=UD[o.dur_unit],a=Number(o.dur_min_days),z=Number(o.dur_max_days);
if(!k||!Number.isInteger(a/k)||!Number.isInteger(z/k)||a<k||z<a)return String(o.duration_text||'');
const f=a/k,t=z/k,u=OFT.u[o.dur_unit],u1=(OFT.u1||{})[o.dur_unit]||{};let c;try{c=new Intl.PluralRules(L.lang).select(t)}catch(e){c='other'}
if(f===t)return u1[c]||`${iso(String(t))} ${u[c]||u.other}`;
if(c==='two'||c==='one'||c==='zero')c='few';
return `${iso(f+'–'+t)} ${u[c]||u.other}`}
/* Ready packages (Project Manager only): they only FILL the offer form. Every field stays editable and nothing is sent until the Project Manager presses Send.
   Edit this list to change a name, price, duration or the text. unit is days | weeks | months. Payment terms are left empty on purpose: the Project Manager writes them. */
const PKG=[
{n:'Landing page',price:150,from:5,to:7,unit:'days',scope:'One-page website: hero, services, contact form and WhatsApp button, mobile-friendly design, one round of revisions.'},
{n:'Company website',price:300,from:1,to:2,unit:'weeks',scope:'Company website of up to 5 pages, mobile-friendly design, contact form and WhatsApp button, basic search-engine setup, two rounds of revisions.'},
{n:'Online store',price:800,from:3,to:4,unit:'weeks',scope:'Online store: product catalogue, cart and checkout, payment setup, order notifications, a panel to manage products and orders, mobile-friendly design, two rounds of revisions.'},
{n:'Booking or management system',price:1500,from:4,to:6,unit:'weeks',scope:'A system for bookings or daily management: client accounts, a dashboard, notifications, mobile-friendly design, two rounds of revisions. The exact features are agreed with the client.'},
{n:'Custom system',price:3000,from:8,to:12,unit:'weeks',scope:'A custom platform or app built around the client\u2019s brief. Starting price: the final scope and price are confirmed after a short discovery call.'}];
const OFT_BAD=['closed','not_found','open_offer','draft','not_resendable'];
const owhy=r=>{const d=r.data||{},c=d.code||({404:'not_found',413:'too_large',429:'rate_limited'}[r.status])||'';return c==='claimed'?T.g.claimed:TOF.err[c]||rwhy(r)};
const launchOf=b=>{try{if(/^BR-/.test(b.ref)){const p=b.payload&&typeof b.payload==='object'?b.payload:{};return p.project&&p.project.launch}
const a=S.det&&S.det.id===b.client_id?S.det.answers:null;return a&&a.project&&a.project.launch}catch(e){return null}};
const clientMax=b=>lmax(launchOf(b))||0;
const canResendO=o=>o.status==='sent'&&(o.email_status==='failed'||o.email_status==='skipped'||(o.email_status==='sending'&&Date.now()-new Date(o.email_at).getTime()>5*60*1000));
const omail=o=>o.email_status?pill(o.email_status==='sent'?'won':o.email_status==='failed'?'lost':'requested',TOF.mail[o.email_status]||o.email_status):'';
const longer=(o,mx)=>mx>0&&(o.status==='sent'||o.status==='accepted'||o.status==='declined')&&Number(o.dur_max_days)>mx;
function briefByRef(ref){return /^BR-/.test(ref)?((D.ex&&D.ex.pub)||[]).find(x=>x.ref===ref):D.briefs.find(x=>x.ref===ref)}
function warnUpdate(f){const w=f.querySelector('[data-warn]');if(!w)return;const mx=Number(f.dataset.max)||0,el=f.elements,fr=String(el.of.value).trim(),to=String(el.ot.value).trim(),u=UD[el.ou.value];
const a=/^\d{1,4}$/.test(fr)?Number(fr):0,z=/^\d{1,4}$/.test(to)?Number(to):a,bad=!!(mx>0&&a>0&&u&&Math.max(a,z)*u>mx);w.hidden=!bad;w.textContent=bad?fill(TOF.warn,{n:mx}):''}
function offerRows(ref,mx){const rows=D.oref.get(ref)||[];if(!rows.length)return `<p class="note">${esc(TOF.none)}</p>`;
return rows.map(o=>{const st=['sent','accepted','declined','withdrawn','replaced'].includes(o.status)?o.status:'replaced',ask=S.ask&&S.ask.id===o.id?S.ask:null,vis=/^BR-/.test(ref),r=esc(ref),i=esc(o.id);
let h=`<article class="tm-meet ofrow" data-oid="${i}"><p>${pill('of-'+st,TOF.st[st])}${st==='sent'||st==='accepted'||st==='declined'?' '+omail(o):''}${longer(o,mx)?` <span class="ofwarn" role="status">${esc(fill(TOF.warnRow,{n:mx}))}</span>`:''}</p>`
+`<dl class="tm-dl"><dt>${esc(TOF.price)}</dt><dd dir="ltr">${esc(money(o.price_usd))}</dd><dt>${esc(TOF.dur)}</dt><dd>${esc(durOf(o))}</dd><dt>${esc(TOF.scope)}</dt><dd class="tm-pre" dir="auto">${esc(o.scope)}</dd>`
+(o.terms?`<dt>${esc(TOF.terms)}</dt><dd class="tm-pre" dir="auto">${esc(o.terms)}</dd>`:'')
+(o.answer_note?`<dt>${esc(TOF.answer)}</dt><dd class="tm-pre" dir="auto">${esc(o.answer_note)}</dd>`:'')
+`<dt>${esc(TOF.created)}</dt><dd>${esc(when(o.created_at,tz(),false))}</dd>`+(o.answered_at?`<dt>${esc(TOF.answered)}</dt><dd>${esc(when(o.answered_at,tz(),false))}</dd>`:'')+`</dl>`;
if(st==='sent'){
if(ask&&ask.act==='owd')h+=`<p class="note" role="alert">${esc(TOF.withdrawAsk)}</p><p><button class="btn p" type="button" data-tm="owy" data-id="${i}" data-ref="${r}">${esc(TOF.withdrawYes)}</button> <button class="btn" type="button" data-tm="onoask" data-ref="${r}">${esc(T.cancel)}</button></p>`;
else if(ask&&ask.act==='omk')h+=`<p class="note" role="alert">${esc(ask.v==='accepted'?TOF.markAskAcc:TOF.markAskDec)}</p><p><button class="btn p" type="button" data-tm="omy" data-id="${i}" data-ref="${r}">${esc(TOF.markYes)}</button> <button class="btn" type="button" data-tm="onoask" data-ref="${r}">${esc(T.cancel)}</button></p>`;
else h+=`<p>${vis?`<button class="btn" type="button" data-tm="omk" data-v="accepted" data-id="${i}" data-ref="${r}">${esc(TOF.markAcc)}</button> <button class="btn" type="button" data-tm="omk" data-v="declined" data-id="${i}" data-ref="${r}">${esc(TOF.markDec)}</button> `:''}${canResendO(o)?`<button class="btn" type="button" data-tm="ores" data-id="${i}" data-ref="${r}">${esc(TOF.resend)}</button> `:''}<button class="btn" type="button" data-tm="owd" data-id="${i}" data-ref="${r}">${esc(TOF.withdraw)}</button></p>`}
return h+`</article>`}).join('')}
function paintOffers(ref){if(!REFOK.test(ref))return;const el=document.querySelector('[data-ofbox="'+ref+'"]'),b=briefByRef(ref);if(el&&b)el.innerHTML=offerRows(ref,clientMax(b));return el}
function pkgBox(){return `<div class="pkgs"><h3>${esc(TOF.pk.h)}</h3><p class="note">${esc(TOF.pk.lead)}</p><div class="pkgrow">${PKG.map((p,i)=>`<button type="button" class="pkgchip" data-tm="pkg" data-v="${i}" aria-pressed="false"><b dir="auto">${esc(p.n)}</b><span class="note" dir="ltr">${esc(money(p.price))}</span></button>`).join('')}</div></div>`}
function offerSection(b,vis){const ref=b.ref;let h=`<h2 class="h2s">${esc(TOF.h)}</h2>`;
if(!D.ex||!D.ex.offers)return h+`<p class="note">${esc(TOF.noTable)}</p>`;
const open=(D.oref.get(ref)||[]).some(o=>o.status==='sent'),mx=clientMax(b);
h+=`<p class="note">${esc(TOF.lead)}</p><form class="cform tmform ofform" novalidate data-form="${vis?'voffer':'offer'}" data-ref="${esc(ref)}" data-max="${mx||''}">${pkgBox()}${vis?`<p class="note">${esc(TOF.visNote)}</p>`:''}${open?`<p class="note" role="status">${esc(TOF.openNote)}</p>`:''}
<label>${esc(TOF.priceL)}<input name="op" type="text" inputmode="decimal" dir="ltr" autocomplete="off" maxlength="12"></label><p class="note">${esc(TOF.priceHint)}</p>
<div class="three"><label><span>${esc(TOF.durFrom)}</span><input name="of" type="text" inputmode="numeric" dir="ltr" autocomplete="off" maxlength="4"></label><label><span>${esc(TOF.durTo)}</span><input name="ot" type="text" inputmode="numeric" dir="ltr" autocomplete="off" maxlength="4"></label><label><span>${esc(TOF.durUnit)}</span><select name="ou">${Object.keys(UD).map(u=>`<option value="${u}"${u==='weeks'?' selected':''}>${esc(TOF.u[u])}</option>`).join('')}</select></label></div>
<p class="note">${esc(TOF.durHint)}</p><p class="note ofwarn" data-warn role="status" hidden></p>
<label>${esc(TOF.scopeL)}<textarea name="os" rows="4" maxlength="4000"></textarea></label><p class="note">${esc(TOF.scopeHint)}</p>
<label>${esc(TOF.termsL)}<textarea name="oterms" rows="2" maxlength="1000"></textarea></label><p class="note">${esc(TOF.termsHint)}</p>
<label>${esc(TOF.noteL)}<textarea name="onote" rows="3" maxlength="4000"></textarea></label><p class="note">${esc(TOF.noteHint)}</p>
<p><button class="btn p" type="submit">${esc(open?TOF.sendRep:TOF.send)}</button></p></form>
<h3>${esc(TOF.listH)}</h3><div class="tm-box" data-ofbox="${esc(ref)}">${offerRows(ref,mx)}</div>`;return h}
async function offerStatus(ref,id,to){if(!REFOK.test(ref)||!UUID.test(id))return;const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('offer_status',{ref,id,to,req_id:rid});S.ask=null;
if(!r.ok){say(owhy(r));if(OFT_BAD.includes((r.data||{}).code))await refresh();else paintOffers(ref);return}
say(r.data&&r.data.already?TOF.already:to==='withdrawn'?TOF.withdrawn:TOF.marked,true);await refresh()}
async function offerResend(ref,id){if(!REFOK.test(ref)||!UUID.test(id))return;const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('offer_resend',{ref,id,req_id:rid});
if(!r.ok){say(owhy(r));if(OFT_BAD.includes((r.data||{}).code))await refresh();return}
const e=r.data&&r.data.email;say(e==='sent'?TOF.resentOk:e==='skipped'?TOF.mail.skipped:TOF.resentFail,e==='sent');await refresh()}
async function stageMail(ref){if(!REFOK.test(ref))return;const r=await rpl('stage_mail',{ref}),sy=(t,ok)=>sayAt('tmstage',t,ok);
if(!r.ok)return sy(owhy(r));const d=r.data||{};sy(d.already?TOF.stage.already:(TOF.stage[d.email]||TOF.stage.failed),!!d.already||d.email==='sent')}
/* Phase 6: the commission email. The back end sends ONE email to each person who has a commission (the Partner and the Director), with only his own amount, the client's name, the
   request to reply with a payment method, and the official statement attached. Safe to repeat: the same amounts send nothing twice. */
async function commMail(ref,pre){if(!REFOK.test(ref))return;const r=await rpl('commission_mail',{ref}),C=TOF.comm,p=pre?T.saved+' ':'',say2=pre?say:(t,ok)=>sayAt('tmcomm',t,ok);
if(!r.ok){const c=(r.data||{}).code;return say2(p+(c==='no_beneficiary'?C.none:owhy(r)),c==='no_beneficiary'&&!!pre)}
const l=(r.data&&r.data.results)||[],em=l.map(x=>x.email);
if(!em.length)return say2(p+C.none,!!pre);
if(em.some(x=>x==='failed'||x==='skipped'))return say2(p+C.failed,false);
say2(p+(em.includes('sent')?C.sent:C.already),true)}
function commBox(id,c){const b=pickB(id);if(!isF()||!b||!/^CB-/.test(b.ref)||!D.ex||!D.ex.proj)return '';
const x=D.bp.get(b.id)||{};if(x.stage!=='delivered'||(x.partner_amount_usd==null&&x.director_amount_usd==null))return '';
return `<div class="tm-box" id="tmcomm"><p class="note">${esc(TOF.comm.hint)}</p><p><button class="btn" type="button" data-tm="ocomm" data-ref="${esc(b.ref)}">${esc(TOF.comm.btn)}</button></p></div>`}
/* next to the project status: tell the client by email (account briefs only; nothing is sent while the stage is "not started"; no amount, no date) */
function stageMailBox(id,c){const b=pickB(id);if(!isF()||!b||!/^CB-/.test(b.ref)||!D.ex||!D.ex.proj)return '';
return `<div class="tm-box" id="tmstage"><p class="note">${esc(TOF.stage.hint)}</p>`+(((D.bp.get(b.id)||{}).stage||'pending')==='pending'?`<p class="note">${esc(TOF.stage.pending)}</p>`:`<p><button class="btn" type="button" data-tm="ostage" data-ref="${esc(b.ref)}">${esc(TOF.stage.btn)}</button></p>`)+`</div>`}
/* ---------- CSV (Project Manager). Cells that could run as spreadsheet formulas are neutralised. ---------- */
function exportBar(only){const ks=(only?[].concat(only):['clients','guests','briefs','meetings','files','offers']).filter(k=>k==='guests'?(D.ex&&D.ex.pub):k==='files'?(D.ex&&D.ex.files):k==='offers'?(D.ex&&D.ex.offers):true);if(!ks.length)return '';
const lab=k=>k==='guests'?T.g.csv:k==='files'?T.fl.csv:k==='offers'?TOF.csv:T['export'+k[0].toUpperCase()+k.slice(1)];
return `<div class="tm-box"><p class="note">${esc(T.exportH)}: ${ks.map(k=>`<button class="btn" type="button" data-tm="csv" data-v="${k}">${esc(lab(k))}</button>`).join(' ')}</p><p class="note">${esc(T.exportNote)}</p></div>`}
const cell=v=>{let s=v==null?'':Array.isArray(v)?v.join('; '):String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
function csv(kind){let head,rows;
if(kind==='clients'){head=['name','email','company','country','phone','owner','code_used','project_no','brief_ref','brief_status','briefs_sent','call_status','call_start_utc','joined'];rows=D.clients.map(c=>{const p=D.pm.get(c.profile_id)||{},b=D.lb.get(c.profile_id)||{},m=callOf(c.profile_id,b.id)||{};return [p.full_name,p.email,c.company,c.country,c.phone,c.partner_id?nm(D.pm.get(c.partner_id)):'direct',c.code_used,D.num.get(b.id)||'',b.ref,b.status,sentOf(c.profile_id).length,m.status,m.starts_at,c.created_at]})}
else if(kind==='guests'){head=['ref','name','email','company','country','phone','owner','code_used','services','status','stage','partner_commission_usd','director_commission_usd','created'];rows=guests().map(g=>[g.ref,g.name,g.email,g.company,g.country,g.payload&&g.payload.phone,g.owner?nm(D.pm.get(g.owner)):'direct',g.code_used,g.types,gStat(g),g.stage,g.partner_amount_usd,g.director_amount_usd,g.created_at])}
else if(kind==='briefs'){head=['ref','project_no','new_after_closed','client','email','status','language','services','created','submitted','updated'];rows=D.briefs.map(b=>{const p=D.pm.get(b.client_id)||{};return [b.ref,D.num.get(b.id)||'',D.prevClosed.has(b.id)?'yes':'',p.full_name,p.email,b.status,b.locale,b.selected_types,b.created_at,b.submitted_at,b.updated_at]})}
else if(kind==='offers'){/* no scope, no terms, no client reason: those are read in the console only */head=['ref','status','price_usd','duration_text','email_status','created_utc','answered_utc'];rows=((D.ex&&D.ex.offers)||[]).map(o=>[o.brief_ref||(D.briefs.find(b=>b.id===o.brief_id)||{}).ref,o.status,o.price_usd,o.duration_text,o.email_status,o.created_at,o.answered_at])}
else if(kind==='files'){/* metadata only: never a path, a link or a picture */head=['brief_ref','kind','bytes','created_utc'];const rb=new Map(D.briefs.map(b=>[b.id,b.ref]));rows=((D.ex&&D.ex.files)||[]).map(x=>[x.public_ref||rb.get(x.client_brief_id)||'',x.kind,x.bytes,x.created_at])}
else{head=['client','email','project_no','brief_ref','status','start_utc','minutes','client_timezone'];rows=D.meetings.map(m=>{const p=D.pm.get(m.client_id)||{},b=D.briefs.find(x=>x.id===m.brief_id)||{};return [p.full_name,p.email,D.num.get(b.id)||'',b.ref,m.status,m.starts_at,m.duration_min,m.timezone]})}
const txt='\ufeff'+[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n');
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download='culmera-'+kind+'-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
/* ---------- actions ---------- */
const stale=async m=>{say(m||T.rowsNone);await refresh()};
async function refresh(){const keep={tab:S.tab,open:S.open,f:S.f,lim:S.lim},m=S.msg,mo=S.ok;S.state='load';await load();Object.assign(S,keep,{det:null});if(S.open&&S.open.k==='client'){const o=S.open;S.open=null;if(D&&D.cm.has(o.id))await openClient(o.id);else paint()}else paint();say(m,mo)}
async function copy(t){try{await navigator.clipboard.writeText(t);say(T.copied,true)}catch(e){try{const i=document.createElement('textarea');i.value=t;i.style.position='fixed';i.style.opacity='0';document.body.appendChild(i);i.select();const ok=document.execCommand('copy');i.remove();say(ok?T.copied:T.copyFail,ok)}catch(x){say(T.copyFail)}}}
async function toggleActive(id){const x=D.pa.get(id);if(!x)return;const r=await mut('partners?profile_id=eq.'+enc(id),{active:!x.active});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();x.active=!x.active;say(T.saved,true);paintBody()}
async function setStatus(id,status){const r=await admin('set_status',{id,status});if(!r.ok)return say(why(r));say(r.data&&r.data.partial?T.userPartial:status==='suspended'?T.userSuspended:T.userRestored,true);S.ask=null;await refresh()}
async function delUser(id){const r=await admin('delete_user',{id});if(!r.ok)return say(why(r));S.open=null;S.ask=null;S.tab=S.tab==='team'?'team':'clients';say(T.userGone,true);await refresh()}
async function invite(email,rl,group){const b={email,role:rl};if(group)b.director_id=group;const r=await admin('invite',b);if(!r.ok)return say(why(r));say(fill(T.invSent,{email}),true);await refresh()}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tm]');if(!el||!$('#tm'))return;const a=el.dataset.tm,id=el.dataset.id,v=el.dataset.v;if(el.disabled)return;
const lock=async fn=>{el.disabled=true;try{await fn()}finally{el.disabled=false}};
if(a==='tab'){S.tab=v;S.open=null;S.ask=null;S.lim=100;say('');paint();const t=$('#tt-'+v);if(t)t.focus()}
else if(a==='signout'){await AU().signOut();location.hash='#/signin';location.reload()}
else if(a==='openc'&&isF()){S.ctab=null;if(UUID.test(v||''))(S.bsel||(S.bsel={}))[id]=v;else if(S.bsel)delete S.bsel[id];await openClient(id,UUID.test(v||''))}
else if(a==='bpick'&&isF()&&UUID.test(v||'')){(S.bsel||(S.bsel={}))[id]=v;await openClient(id,true)}
else if(a==='pkg'){const f=el.closest('form'),p=PKG[Number(v)];if(f&&p&&f.elements.op){const e=f.elements;e.op.value=String(p.price);e.of.value=String(p.from);e.ot.value=String(p.to);e.ou.value=p.unit;e.os.value=p.scope;e.oterms.value='';warnUpdate(f);f.querySelectorAll('.pkgchip').forEach(x=>{const on=x===el;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))});say(TOF.pk.filled,true)}}
else if(a==='stpick'){const f=el.closest('form'),hi=f&&f.querySelector('#st');if(hi){hi.value=v;f.querySelectorAll('.stchip').forEach(x=>{const on=x===el;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))});const w=f.querySelector('#pjw');if(w)w.hidden=v!=='delivered'}}
else if(a==='ctab'&&v){S.ctab=v;paintBody();const t=$('#ct-'+v);if(t)t.focus({preventScroll:true});const br=$('.ct-tabs');if(br&&br.getBoundingClientRect().top<0)br.scrollIntoView({block:'start'})}
else if(a==='openu'&&isF()){S.open={k:'user',id};S.ask=null;say('');paintBody();const h=$('#tmh');if(h)h.focus()}
else if(a==='openp'&&isF()){S.open={k:'pub',id};S.ask=null;say('');paintBody();const h=$('#tmh');if(h)h.focus()}
else if(a==='resend'&&isF())await lock(async()=>{const rid=uuid();if(!rid)return say(T.err.generic);const r=await rpl('resend',{ref:el.dataset.ref,id,req_id:rid});if(!r.ok)return say(rwhy(r));const sent=r.data&&r.data.email==='sent';say(sent?T.rp.resentOk:T.rp.resentFail,sent);await refresh()});
else if(a==='owd'&&isF()&&UUID.test(id||'')){S.ask={act:'owd',id};paintOffers(el.dataset.ref)}
else if(a==='omk'&&isF()&&UUID.test(id||'')&&(v==='accepted'||v==='declined')){S.ask={act:'omk',id,v};paintOffers(el.dataset.ref)}
else if(a==='onoask'&&isF()){S.ask=null;paintOffers(el.dataset.ref)}
else if((a==='owy'||a==='omy')&&isF()&&S.ask&&S.ask.id===id&&S.ask.act===(a==='owy'?'owd':'omk'))await lock(()=>offerStatus(el.dataset.ref,id,a==='owy'?'withdrawn':S.ask.v));
else if(a==='ores'&&isF()&&UUID.test(id||''))await lock(()=>offerResend(el.dataset.ref,id));
else if(a==='ostage'&&isF())await lock(()=>stageMail(el.dataset.ref));
else if(a==='ocomm'&&isF())await lock(()=>commMail(el.dataset.ref));
else if(a==='back'){S.open=null;S.ask=null;say('');paintBody()}
else if(a==='more'){S.lim+=100;paintList()}
else if(a==='moreaud'){S.audLim=Math.min(CAP,S.audLim+200);S.aud=null;paintBody();loadAudit()}
else if(a==='copy')copy(v);
else if((a==='bpdf'||a==='btxt')&&isF()){const m=docModel(v,el.dataset.ref);if(!m)return say(T.answersLoad);try{if(a==='bpdf')window.CulmeraBriefDoc.pdf(el.dataset.ref,m);else await copy(window.CulmeraBriefDoc.text(el.dataset.ref,m))}catch(er){say(T.err.generic)}}
else if(a==='copylink')copy(linkFor());
else if(a==='csv'&&isF())csv(v);
else if(a==='mset'&&canManage())await lock(async()=>{const r=await mut('meetings?id=eq.'+enc(id),{status:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();const m=D.meetings.find(x=>x.id===id);if(m)m.status=v;say(T.saved,true);paint()});
else if(a==='rset'&&isF())await lock(async()=>{const r=await mut('data_requests?id=eq.'+enc(id),{status:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();const q=D.req.find(x=>x.id===id);if(q){q.status=v;if(v==='done'||v==='rejected')q.handled_at=new Date().toISOString()}say(T.saved,true);paintBody()});
else if(a==='toggle'&&canManage())await lock(()=>toggleActive(id));
else if(a==='suspend'||a==='delete'){if(isF()){S.ask={act:a,id};paintBody()}}
else if(a==='restore'&&isF())await lock(()=>setStatus(id,'active'));
else if(a==='noask'){S.ask=null;paintBody()}
else if(a==='anndel'&&isF()){S.ask={act:'ann',id};paintBody()}
else if(a==='fshow'&&isF()){const r=el.dataset.ref,st=S.fs[r];if(st&&st.on){if(st.t)clearTimeout(st.t);S.fs[r]={on:false};S.ask=null;paintFiles(r)}else await lock(()=>fload(r))}
else if(a==='fdel'&&isF()&&UUID.test(id||'')){S.ask={act:'file',id};paintFiles(el.dataset.ref)}
else if(a==='fno'&&isF()){S.ask=null;paintFiles(el.dataset.ref)}
else if(a==='fyes'&&isF()&&S.ask&&S.ask.act==='file'&&S.ask.id===id)await lock(()=>fileDel(id,el.dataset.ref));
else if(a==='confirm'&&isF()&&S.ask&&S.ask.act==='ann')await lock(()=>annDel(S.ask.id));
else if(a==='confirm'&&isF()&&S.ask)await lock(()=>S.ask.act==='delete'?delUser(S.ask.id):setStatus(S.ask.id,'suspended'));
else if(a==='revoke'&&canManage())await lock(async()=>{const r=await admin('revoke_invite',{id});if(!r.ok)return say(why(r));say(T.invRevoked,true);await refresh()});
else if(a==='reinv'&&canManage())await lock(async()=>{const i=D.inv.find(x=>x.id===id);if(i)await invite(i.email,i.role,i.director_id)})});
document.addEventListener('submit',async e=>{const f=e.target.closest('form.tmform');if(!f||!$('#tm'))return;e.preventDefault();const b=f.querySelector('button[type=submit]');if(b&&b.disabled)return;
const k=f.dataset.form,id=f.dataset.id,run=async fn=>{if(b)b.disabled=true;try{await fn()}finally{if(b)b.disabled=false}};
if(k==='ann'&&isF())await run(async()=>{await annSave((($('#ant')||{}).value||'').trim(),(($('#anb')||{}).value||'').trim(),Number(($('#and')||{}).value)||0)});
else if(k==='note')await run(async()=>{const t=(($('#nb')||{}).value||'').trim();if(!t)return say(T.err.noteEmpty);if(t.length>4000)return say(T.err.noteLong);
const br=pickB(id),r=await mut('notes',{client_id:id,...(br?{brief_id:br.id}:{}),body:t},'POST');if(!r.ok||!r.n)return say(r.ok?T.rowsNone:T.err.generic);
S.det.notes=[r.rows[0],...(S.det.notes||[])];$('#nb').value='';say(T.saved,true);const n=$('#tmnotes');if(n)n.innerHTML=notes(S.det.notes)});
else if((k==='reply'||k==='vreply')&&isF())await run(async()=>{const el=f.elements,body=el.rb.value.trim(),price=el.rp.value.trim(),vis=k==='vreply';
if(!body||body.length>4000)return say(T.rp.err.body);if(price.length>120)return say(T.rp.err.price);const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('reply',{ref:f.dataset.ref,body,...(price?{price}:{}),req_id:rid});if(!r.ok)return say(rwhy(r));
const e=r.data&&r.data.email,txt=r.data&&r.data.already?T.rp.already:(vis?T.rp.vsent:T.rp.sent)[e]||T.rp.sent.failed;say(txt,!!(r.data&&r.data.already)||e==='sent');await refresh()});
else if((k==='offer'||k==='voffer')&&isF())await run(async()=>{const el=f.elements,ref=f.dataset.ref;
if(!REFOK.test(ref)||(k==='offer')!==/^CB-/.test(ref))return say(TOF.err.ref);
const pr=el.op.value.trim().replace(/,/g,'');if(!/^\d{1,9}(\.\d{1,2})?$/.test(pr)||!(Number(pr)>0))return say(TOF.err.price);
const fr=el.of.value.trim(),to=el.ot.value.trim(),un=el.ou.value;
if(!/^\d{1,4}$/.test(fr)||(to&&!/^\d{1,4}$/.test(to))||!UD[un])return say(TOF.err.duration);
const a=Number(fr),z=to?Number(to):a;if(a<1||z<a||z*UD[un]>3650)return say(TOF.err.duration);
const scope=el.os.value.trim(),terms=el.oterms.value.trim(),note=el.onote.value.trim();
if(!scope||scope.length>4000)return say(TOF.err.scope);if(terms.length>1000)return say(TOF.err.terms);if(note.length>4000)return say(TOF.err.note);
const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('offer',{ref,price_usd:Number(pr),dur_from:a,...(to?{dur_to:z}:{}),dur_unit:un,scope,...(terms?{terms}:{}),...(note?{note}:{}),req_id:rid});
if(!r.ok){say(owhy(r));if(OFT_BAD.includes((r.data||{}).code))await refresh();return}
const d=r.data||{};if(d.already){say(TOF.already,true);await refresh();return}
say((TOF.ok[d.email]||TOF.ok.failed)+(d.replaced?TOF.replacedNote:'')+(d.note==='not_saved'?TOF.noteNot:''),d.email==='sent'&&d.note!=='not_saved');await refresh()});
else if(k==='confirm'&&isF())await run(async()=>{const el=f.elements,link=el.tl.value.trim(),note=el.nt.value.trim(),st=el.st.value;
let okl=HTTPS.test(link)&&link.length>=12&&link.length<=500;if(okl){try{okl=new URL(link).protocol==='https:'}catch(x){okl=false}}if(!okl)return say(T.rp.err.teams_url);
let iso;if(st){const t=new Date(st).getTime();if(!Number.isFinite(t)||t<=Date.now())return say(T.rp.err.starts_at);iso=new Date(t).toISOString()}
if(note.length>4000)return say(T.rp.err.body);const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('confirm',{ref:f.dataset.ref,meeting_id:id,teams_url:link,...(note?{body:note}:{}),...(iso?{starts_at:iso}:{}),req_id:rid});
if(!r.ok){say(rwhy(r));if(r.data&&r.data.code==='message_not_saved')await refresh();return}
const e=r.data&&r.data.email;say(r.data&&r.data.already?T.rp.already:T.rp.cf[e]||T.rp.cf.failed,!!(r.data&&r.data.already)||e==='sent');await refresh()});
else if(k==='callinv'&&isF())await run(async()=>{const el=f.elements,t=new Date(el.ivt.value).getTime(),link=el.ivl.value.trim(),note=el.ivn.value.trim(),dur=Number(el.ivd.value);
if(!el.ivt.value||!Number.isFinite(t)||t<Date.now()+5*6e4||t>Date.now()+400*864e5)return say(T.rp.err.starts_at);
if(![15,30,45].includes(dur))return say(T.rp.err.duration);
let okl=HTTPS.test(link)&&link.length>=12&&link.length<=500;if(okl){try{okl=new URL(link).protocol==='https:'}catch(x){okl=false}}if(!okl)return say(T.rp.err.teams_url);
if(note.length>1000)return say(T.rp.err.note);const rid=uuid();if(!rid)return say(T.err.generic);
const r=await rpl('invite',{ref:f.dataset.ref,starts_at:new Date(t).toISOString(),timezone:tz(),duration:dur,link,...(note?{note}:{}),req_id:rid});
if(!r.ok){say(rwhy(r));if(r.data&&r.data.code==='message_not_saved')await refresh();return}
const e=r.data&&r.data.email;say(r.data&&r.data.already?T.rp.already:T.rp.iv[e]||T.rp.iv.failed,!!(r.data&&r.data.already)||e==='sent');await refresh()});
else if(k==='status'&&isF())await run(async()=>{const cid=f.dataset.cid,b=D.briefs.find(y=>y.id===id),c=D.cm.get(cid);if(!b||!c||b.client_id!==cid)return;const v=($('#st')||{}).value,isP=U3.includes(v);if(!isP&&!BST.includes(v))return;
const one=sel=>{const el=$(sel);if(!el)return{ok:true,v:null};const raw=(el.value||'').trim().replace(/,/g,'');if(!/^\d{1,9}(\.\d{1,2})?$/.test(raw))return{ok:false};return{ok:true,v:Number(raw)}};
let stage=null,pa=null,da=null;
if(isP){stage=v==='agreed'?'pending':v;if(stage!=='pending'&&!(D.ex&&D.ex.proj))return say(T.projNoTable);
if(stage==='delivered'){const a=one('#pja'),d=one('#pjd');if(!a.ok||!d.ok)return say(T.amtErr);pa=a.v;da=d.v}}
const bs=isP?'won':v;
if(b.status!==bs){const r=await mut('client_briefs?id=eq.'+enc(id),{status:bs});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();b.status=bs;if(D.ex&&D.ex.proj&&bs!=='won'&&bs!=='archived'){const q=D.ex.proj.find(y=>y.brief_id===id);if(q){q.stage='pending';q.partner_amount_usd=null;q.director_amount_usd=null}}index()}
if(stage!==null&&D.ex&&D.ex.proj){const a=D.ex.proj,x=a.find(y=>y.brief_id===id);
if(stage!=='pending'||x){const r=await mut('brief_projects?on_conflict=brief_id',{brief_id:id,client_id:cid,stage,partner_amount_usd:pa,director_amount_usd:da},'POST','resolution=merge-duplicates,return=representation');
if(!r.ok)return say(T.err.generic);if(!r.n)return stale();
const row={brief_id:id,client_id:cid,stage,partner_amount_usd:pa,director_amount_usd:da};if(x)Object.assign(x,row);else a.push(row)}}
pjIndex();say(T.saved,true);
if(bs==='rejected'||bs==='cancelled'){if(S.bsel)delete S.bsel[cid];await refresh();return}
paintBody();
if(stage==='delivered'&&(pa!=null||da!=null))await commMail(b.ref,true)});
else if(k==='gstatus'&&isF())await run(async()=>{const ref=f.dataset.cid,g=((D.ex&&D.ex.pub)||[]).find(y=>y.ref===ref);if(!g||!REFOK.test(ref))return;const v=($('#st')||{}).value,isPj=U3.includes(v);if(!isPj&&!BST.includes(v))return;
const one=sel=>{const el=$(sel);if(!el)return{ok:true,v:null};const raw=(el.value||'').trim().replace(/,/g,'');if(!raw)return{ok:true,v:null};if(!/^\d{1,9}(\.\d{1,2})?$/.test(raw))return{ok:false};return{ok:true,v:Number(raw)}};
const stage=isPj&&v!=='agreed'?v:'pending';let pa=null,da=null;if(stage==='delivered'){const a=one('#pja'),d=one('#pjd');if(!a.ok||!d.ok)return say(T.amtErr);pa=a.v;da=d.v}
const bs=isPj?'won':v,row={status:bs==='submitted'?'new':bs,stage,partner_amount_usd:pa,director_amount_usd:da};
const r=await mut('briefs?ref=eq.'+enc(ref),row);if(!r.ok)return say(T.err.generic);if(!r.n)return stale();Object.assign(g,row,{updated_at:new Date().toISOString()});say(T.saved,true);paintBody();
if(stage==='delivered'&&(pa!=null||da!=null))await commMail(ref,true)});
else if(k==='greassign'&&isF())await run(async()=>{const ref=f.dataset.ref,v=($('#gro')||{}).value||null,g=((D.ex&&D.ex.pub)||[]).find(y=>y.ref===ref);if(!g||!REFOK.test(ref)||(v&&!UUID.test(v)))return;const r=await mut('briefs?ref=eq.'+enc(ref),{partner_id:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();g.partner_id=v;say(T.saved,true);paintBody()});
else if(k==='reassign'&&isF())await run(async()=>{const v=($('#ro')||{}).value||null;if(v&&!UUID.test(v))return;const cid=S.open.id,r=await mut('clients?profile_id=eq.'+enc(cid),{partner_id:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();const c=D.cm.get(cid);if(c)c.partner_id=v;say(T.saved,true);paintBody()});
else if(k==='invite'&&canManage())await run(async()=>{const em=(($('#ive')||{}).value||'').trim(),rl=isF()?($('#ivr')||{}).value:'partner',gr=isF()&&rl==='partner'?($('#ivg')||{}).value:'';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return say(T.err.email);await invite(em,rl,gr)});
else if(k==='role'&&isF())await run(async()=>{const v=($('#rl')||{}).value,p=D.pm.get(id),x=D.pa.get(id);if(!p||!x||p.role===v||!['partner','director'].includes(v))return;
if(v==='partner'&&D.partners.some(y=>y.director_id===id))return say(T.roleBlocked);
const r=await mut('profiles?id=eq.'+enc(id),{role:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();
if(v==='director'&&x.director_id){const g=await mut('partners?profile_id=eq.'+enc(id),{director_id:null});if(!g.ok||!g.n)return stale()}
await refresh();say(T.saved,true)});
else if(k==='group'&&isF())await run(async()=>{const v=($('#gr')||{}).value||null;if(v&&!UUID.test(v))return;const r=await mut('partners?profile_id=eq.'+enc(id),{director_id:v});if(!r.ok)return say(T.err.generic);if(!r.n)return stale();const x=D.pa.get(id);if(x)x.director_id=v;say(T.saved,true);paintBody()})});
document.addEventListener('input',e=>{const f=e.target.closest('[data-f]');if(f&&f.tagName==='INPUT'&&$('#tm')){S.f[f.dataset.f]=f.value;S.lim=100;paintList()}});
document.addEventListener('change',e=>{if(!$('#tm'))return;const f=e.target.closest('[data-f]');if(f&&f.tagName==='SELECT'){S.f[f.dataset.f]=f.value;S.lim=100;if(f.dataset.f==='tb')paintBody();else paintList();return}
if(e.target.id==='st'){const w=$('#pjw');if(w)w.hidden=e.target.value!=='delivered';return}
if(e.target.id==='lnkp'){S.f.lk=e.target.value;const i=$('#lnk');if(i)i.value=linkFor()}});
/* the live warning while the offer is typed: longer than the client's own range */
['input','change'].forEach(ev=>document.addEventListener(ev,e=>{const f=e.target.closest&&e.target.closest('form[data-form="offer"],form[data-form="voffer"]');if(f&&$('#tm'))warnUpdate(f)}));
/* a picture whose link ran out (or a sleeping tab): ask for fresh links, at most once every 15 seconds */
document.addEventListener('error',e=>{const i=e.target;if(!i||i.tagName!=='IMG'||!i.dataset||!i.dataset.fimg||!$('#tm'))return;const st=S.fs[i.dataset.fimg];if(st&&st.on&&st.st==='ok'&&Date.now()-st.at>15000)fload(i.dataset.fimg,true)},true);
/* roving keys for the tab list */
document.addEventListener('keydown',e=>{const t=e.target.closest&&e.target.closest('[role=tab]');if(!t||!$('#tm'))return;const tl=t.closest('[role=tablist]');if(!tl)return;const tabs=[...tl.querySelectorAll('[role=tab]')],i=tabs.indexOf(t),rtl=document.documentElement.dir==='rtl';
const n={ArrowRight:rtl?-1:1,ArrowLeft:rtl?1:-1}[e.key];if(n){e.preventDefault();tabs[(i+n+tabs.length)%tabs.length].focus()}else if(e.key==='Home'){e.preventDefault();tabs[0].focus()}else if(e.key==='End'){e.preventDefault();tabs[tabs.length-1].focus()}});
/* ---------- notifications: a click on a notice opens the exact place (js/notices.js stores the target; window.CulmeraGo.take) ---------- */
const NA={project_new:'tmbrief',project_cancelled:'tmbrief',message_client:'tmconv',offer_accepted:'tmoffer',offer_declined:'tmoffer',meeting_requested:'tmcalls',meeting_cancelled:'tmcalls',meeting_accepted:'tmcalls',meeting_declined:'tmcalls',client_new:'tmh',client_joined:'tmh',client_stage:'tmpanel'};
const NT={tmbrief:'answers',tmconv:'chat',tmoffer:'offer',tmcalls:'calls',tmh:'client',tmpanel:'status'};
const byName=w=>{const k=String(w||'').trim().toLowerCase();if(!k)return null;const l=D.clients.filter(c=>nm(D.pm.get(c.profile_id)).toLowerCase()===k);return l.length===1?l[0].profile_id:null};
const flash=el=>{if(!el)return;el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2600)};
const jump=id=>{const el=id&&document.getElementById(id);if(!el)return false;el.scrollIntoView({block:'start'});flash(el);return true};
async function goTo(g){if(!g||!D||S.state!=='ok'||!$('#tm'))return;
const k=g.kind,ref=String(g.ref||''),b=/^CB-/.test(ref)?D.briefs.find(x=>x.ref===ref):null,cid=b?b.client_id:(NA[k]?byName(g.who):null);
S.ask=null;S.det=null;say('');
if(k==='visitor_brief'&&isF()){const ok=((D.ex&&D.ex.pub)||[]).some(x=>x.ref===ref);S.tab='public';S.open=ok?{k:'pub',id:ref}:null;if(!ok)say(L.nt.gone);paint();return}
if(k==='data_request'&&isF()){S.tab='requests';S.open=null;paint();return}
if(k==='partner_joined'){S.tab='team';S.open=null;const pid=isF()?byNameP(g.who):null;if(pid)S.open={k:'user',id:pid};paint();return}
if(!cid||!D.cm.has(cid)){S.tab='clients';S.open=null;if(NA[k])say(L.nt.gone);paint();return}
if(isF()){S.tab='clients';S.open=null;S.ctab=NT[NA[k]]||null;if(b)(S.bsel||(S.bsel={}))[cid]=b.id;paint();await openClient(cid,false);jump(NA[k]||'tmh');return}
S.tab='clients';S.open=null;S.f.q='';S.f.p='';S.f.st='';paint();const row=document.querySelector('tr[data-cid="'+cid+'"]');if(row){row.scrollIntoView({block:'center'});flash(row)}}
const byNameP=w=>{const k=String(w||'').trim().toLowerCase();if(!k)return null;const l=D.partners.map(x=>D.pm.get(x.profile_id)).filter(p=>p&&nm(p).toLowerCase()===k);return l.length===1?l[0].id:null};
document.addEventListener('culmera:go',()=>{if(!$('#tm')||S.state!=='ok')return;const g=window.CulmeraGo&&window.CulmeraGo.take('team');if(g)goTo(g)});
const team=()=>{S=fresh();D=null;setTimeout(load,0);return page()};
window.PAGES=window.PAGES||{};window.PAGES.team=team;window.PAGES.title=Object.assign(window.PAGES.title||{},{team:T.title});
})();
