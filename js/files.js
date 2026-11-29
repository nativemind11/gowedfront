/* CULMERA pictures with a brief (Phase 2). Runs in the browser only; nothing here talks to any site except the CULMERA API.
   1) prepare(): checks the REAL type from the first bytes (not the name), shrinks the picture and re-encodes it on a canvas.
      Re-encoding drops everything that is not pixels (location, camera, dates): a picture leaves the browser without its metadata.
   2) colours(): the main colours of a logo, worked out here, shown in the preview.
   3) send/list/remove: the API calls (api/upload.js). The files go to a private store; only the CULMERA team sees them. */
(()=>{
const MAX_IN=5*1024*1024,MAX_OUT=4*1000*1000,MAX_IMAGES=6,SIDE={logo:600,image:1600};
const sniff=b=>{const a=new Uint8Array(b);
if(a.length>=3&&a[0]===0xFF&&a[1]===0xD8&&a[2]===0xFF)return 'image/jpeg';
if(a.length>=8&&a[0]===0x89&&a[1]===0x50&&a[2]===0x4E&&a[3]===0x47&&a[4]===0x0D&&a[5]===0x0A&&a[6]===0x1A&&a[7]===0x0A)return 'image/png';
if(a.length>=12&&a[0]===0x52&&a[1]===0x49&&a[2]===0x46&&a[3]===0x46&&a[8]===0x57&&a[9]===0x45&&a[10]===0x42&&a[11]===0x50)return 'image/webp';
return null};
const head=f=>new Promise((ok,no)=>{try{if(f.slice&&f.arrayBuffer)return f.slice(0,16).arrayBuffer().then(ok,no);const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsArrayBuffer(f.slice(0,16))}catch(e){no(e)}});
const decode=async f=>{if(window.createImageBitmap){try{return await createImageBitmap(f)}catch(e){}}
return await new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('decode'))};i.src=u})};
const toBlob=(c,t,q)=>new Promise(ok=>{try{c.toBlob(b=>ok(b),t,q)}catch(e){ok(null)}});
/* the main colours of a picture: a small copy, coarse buckets, transparent and almost-white/black pixels ignored, similar colours merged */
function colours(cv,n=4){try{const s=40,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(cv,0,0,s,s);const d=x.getImageData(0,0,s,s).data,m=new Map();
for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mn>238||mx<18)continue;const k=(r>>4)<<8|(g>>4)<<4|(b>>4),e=m.get(k)||[0,0,0,0];e[0]++;e[1]+=r;e[2]+=g;e[3]+=b;m.set(k,e)}
const all=[...m.values()].sort((p,q)=>q[0]-p[0]).map(e=>[Math.round(e[1]/e[0]),Math.round(e[2]/e[0]),Math.round(e[3]/e[0])]),out=[];
for(const c of all){if(out.every(o=>Math.hypot(o[0]-c[0],o[1]-c[1],o[2]-c[2])>64))out.push(c);if(out.length>=n)break}
return out.map(c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase())}catch(e){return []}}
/* -> {ok:true,blob,mime,w,h,bytes,url,colors} or {ok:false,why:'size'|'type'|'decode'|'big'} */
async function prepare(file,kind){
if(!file||typeof file.size!=='number'||file.size<1)return{ok:false,why:'type'};
if(file.size>MAX_IN)return{ok:false,why:'size'};
let t;try{t=sniff(await head(file))}catch(e){return{ok:false,why:'decode'}}
if(!t)return{ok:false,why:'type'};
let im;try{im=await decode(file)}catch(e){return{ok:false,why:'decode'}}
const sw=im.naturalWidth||im.width,sh=im.naturalHeight||im.height;if(!(sw>0&&sh>0))return{ok:false,why:'decode'};
const lim=SIDE[kind]||SIDE.image;let k=Math.min(1,lim/Math.max(sw,sh)),out=null,cv=null,w=0,h=0;
for(let pass=0;pass<4&&!out;pass++){w=Math.max(1,Math.round(sw*k));h=Math.max(1,Math.round(sh*k));cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');
let jpegOk=true;if(kind==='logo'){/* a logo keeps its transparency */jpegOk=false}else{x.fillStyle='#fff';x.fillRect(0,0,w,h)}
x.drawImage(im,0,0,w,h);
const tries=kind==='logo'?[['image/webp',.9],['image/png']]:[['image/webp',.85],['image/jpeg',.85],['image/webp',.7],['image/jpeg',.7],['image/jpeg',.55]];
for(const [m,q] of tries){const b=await toBlob(cv,m,q);if(b&&b.type===m&&b.size>0&&b.size<=MAX_OUT){out=b;break}}
if(!out)k*=.75;void jpegOk}
if(im.close)try{im.close()}catch(e){}
if(!out)return{ok:false,why:'big'};
return{ok:true,blob:out,mime:out.type,w,h,bytes:out.size,url:URL.createObjectURL(out),colors:kind==='logo'?colours(cv):[]}}
/* ---------- the API ---------- */
const base=()=>{const u=((window.GW&&window.GW.C)||window.CFG||{}).api||'';return u.replace(/\/brief\/?$/,'/upload')};
async function call(init,body){const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
try{const r=await fetch(init.url||base(),{method:'POST',headers:init.headers,body,signal:c.signal}),j=await r.json().catch(()=>null);return{ok:r.ok&&j&&j.ok===true,status:r.status,j:j||{}}}
catch(e){return{ok:false,status:0,j:{}}}finally{clearTimeout(t)}}
const auth=a=>a&&a.token?{'X-Upload-Token':a.token}:a&&a.bearer?{Authorization:'Bearer '+a.bearer}:{};
/* a = {token} (visitor, with the reference from the brief) or {bearer} (signed-in client). One picture per call. */
const send=(a,ref,kind,blob)=>call({url:base()+'?kind='+encodeURIComponent(kind)+'&ref='+encodeURIComponent(ref),headers:{'Content-Type':'application/octet-stream',...auth(a)}},blob);
const list=(a,ref)=>call({headers:{'Content-Type':'application/json',...auth(a)}},JSON.stringify({action:'list',ref}));
const remove=(a,id,ref)=>call({headers:{'Content-Type':'application/json',...auth(a)}},JSON.stringify({action:'delete',id,...(ref?{ref}:{})}));
window.CulmeraFiles={MAX_IN,MAX_OUT,MAX_IMAGES,sniff,prepare,colours,send,list,remove};
})();
