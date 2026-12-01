/* CULMERA notifications: a bell with a list, and a small message at the side when something new arrives.
   For every signed-in account (client, partner, director, Founder). Reads public.notifications (own rows only; the database writes them,
   migration 018). The browser can only mark a notice as read. Polls every 30 seconds while the page is visible. */
(()=>{
const NT=L.nt,AU=()=>window.CulmeraAuth,G=()=>window.GW,esc=s=>G().esc(s),enc=encodeURIComponent,$=s=>document.querySelector(s);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLIENT_KINDS=['project_status','message_founder','meeting_invited','meeting_confirmed','offer_new','stage'];
const Q='notifications?select=id,kind,ref,who,created_at,read_at&order=created_at.desc&limit=30';
let rows=[],seen=null,open=false,timer=null,busy=false;
const text=n=>{const T=NT.k[n.kind];if(!T)return '';const st=n.kind==='project_status'?((L.auth.st||{})[n.who]||n.who):'',sg=(n.kind==='stage'||n.kind==='client_stage')?((L.tm.pst||{})[n.ref]||n.ref):'';
return T.replace('{who}',n.who||'').replace('{ref}',n.ref||'').replace('{status}',st).replace('{stage}',sg).replace(/\s*\(\)/g,'').replace(/\s{2,}/g,' ').trim()};
const ago=s=>{try{const d=(new Date(s).getTime()-Date.now())/1000,r=new Intl.RelativeTimeFormat(L.locale,{numeric:'auto'}),a=Math.abs(d);
return a<60?r.format(0,'second'):a<3600?r.format(Math.round(d/60),'minute'):a<86400?r.format(Math.round(d/3600),'hour'):r.format(Math.round(d/86400),'day')}catch(e){return ''}};
const unread=()=>rows.filter(n=>!n.read_at).length;
/* A click on a notice opens the exact place, not only the page. The notice (kind, project reference, name) is kept for a short time in sessionStorage;
   the page that opens (js/auth.js + js/portal.js for the client, js/team.js for the team) reads it with CulmeraGo.take(scope) once its data is ready
   and scrolls to the project and the part it is about. When the person is already on that page no hashchange happens, so the page is told with an event. */
const GOK='culmera.go';
window.CulmeraGo={take(scope){let g=null;try{g=JSON.parse(sessionStorage.getItem(GOK)||'null')}catch(e){}
if(!g||g.scope!==scope)return null;try{sessionStorage.removeItem(GOK)}catch(e){}return Date.now()-(g.t||0)>120000?null:g}};
function go(n){const scope=CLIENT_KINDS.includes(n.kind)?'account':'team',h='#/'+scope;
try{sessionStorage.setItem(GOK,JSON.stringify({scope,kind:n.kind,ref:String(n.ref||'').slice(0,40),who:String(n.who||'').slice(0,160),t:Date.now()}))}catch(e){}
if(location.hash===h)document.dispatchEvent(new CustomEvent('culmera:go'));else location.hash=h}
function root(){let r=$('#ntf');if(!r){r=document.createElement('div');r.id='ntf';r.className='ntf';document.body.appendChild(r)}return r}
function paint(){const r=root(),c=unread();
const list=rows.length?`<ul class="ntl">${rows.map(n=>`<li><button type="button" class="nti${n.read_at?'':' nu'}" data-nid="${esc(n.id)}">${n.read_at?'':'<i aria-hidden="true"></i>'}<span class="ntx">${esc(text(n))}</span><span class="ntt note">${esc(ago(n.created_at))}</span></button></li>`).join('')}</ul>`:`<p class="note">${esc(NT.empty)}</p>`;
r.innerHTML=`<div class="ntt-box" id="nttoast" aria-live="polite"></div>${open?`<section class="ntp" role="dialog" aria-label="${esc(NT.title)}"><div class="nth"><h2>${esc(NT.title)}</h2>${c?`<button type="button" class="btn" data-nall>${esc(NT.all)}</button>`:''}</div>${list}</section>`:''}<button type="button" class="ntb" data-nbell aria-expanded="${open}" aria-label="${esc(NT.open)}${c?' · '+esc(NT.unread.replace('{n}',c)):''}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>${c?`<b class="ntn">${c>9?'9+':c}</b>`:''}</button>`}
function toast(n){const b=$('#nttoast');if(!b)return;const d=document.createElement('button');d.type='button';d.className='ntst';d.dataset.nid=n.id;d.textContent=text(n);b.appendChild(d);setTimeout(()=>d.remove(),9000)}
async function poll(){if(busy)return;const A=AU();if(!A||!A.has()){const r=$('#ntf');if(r)r.remove();rows=[];seen=null;open=false;return}
if(document.hidden)return;busy=true;try{const s=await A.session();if(!s)return;const r=await A.rest(Q,s);if(!r.ok||!Array.isArray(r.data))return;
const fresh=seen?r.data.filter(n=>!seen.has(n.id)&&!n.read_at):[];rows=r.data;seen=new Set(rows.map(n=>n.id));paint();fresh.slice(0,3).forEach(toast)}finally{busy=false}}
async function mark(id){const s=await AU().session();if(!s)return;const now=new Date().toISOString();
const r=await AU().restW('notifications?'+(id?'id=eq.'+enc(id):'read_at=is.null'),s,{method:'PATCH',prefer:'return=minimal',body:{read_at:now}});
if(r.ok){rows.forEach(n=>{if(!n.read_at&&(!id||n.id===id))n.read_at=now});paint()}}
document.addEventListener('click',e=>{const t=e.target;
if(t.closest('[data-nbell]')){open=!open;paint();return}
if(t.closest('[data-nall]')){mark(null);return}
const b=t.closest('[data-nid]');if(b&&UUID.test(b.dataset.nid||'')){const n=rows.find(x=>x.id===b.dataset.nid);if(n){if(!n.read_at)mark(n.id);open=false;paint();go(n)}return}
if(open&&!t.closest('.ntp')){open=false;paint()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){open=false;paint();const b=$('.ntb');b&&b.focus()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
addEventListener('hashchange',()=>setTimeout(poll,400));
setTimeout(poll,1500);timer=setInterval(poll,30000);
})();
