/* CULMERA chat helpers: small, shared by js/portal.js (the client) and js/team.js (the Project Manager).
   Only formatting and layout. No network, no storage, nothing is sent anywhere.
   Loads BEFORE portal.js and team.js. Public: window.CulmeraChat = { stamp, dayKey, dayLabel, initial, avatar, price, list } */
(function(){
'use strict';
var G=function(){return window.GW};
var esc=function(s){return G().esc(s)};
/* L is a top-level const of the language pack (a global lexical binding, NOT window.L), so it is read by its bare name */
function LL(){try{return typeof L!=='undefined'?L:null}catch(e){return null}}
function lang(){var l=LL();return (l&&l.lang)||'en'}
function isAr(){return lang()==='ar'}
/* Arabic uses the Arabic month names (the pack's own locale is en-GB); English prints the time as "12:09 AM"; Latin digits everywhere */
function loc(kind){var l=LL(),g=lang(),b=g==='ar'?'ar':(l&&l.locale)||'en-GB';if(g==='en'&&kind==='time')b='en-US';return b.indexOf('-u-')>=0?b:b+'-u-nu-latn'}
function fmt(o,s,z,kind){try{var d=new Date(s);if(isNaN(d.getTime()))return '';var x={};for(var k in o)x[k]=o[k];if(z)x.timeZone=z;if(kind==='time')x.hour12=true;return new Intl.DateTimeFormat(loc(kind),x).format(d)}catch(e){return ''}}
/* "26 November, 12:09 AM" / "26 نوفمبر، 12:09 ص" (Latin digits in every language) */
function stamp(s,z){var far=dayKey(s,z).slice(0,4)!==dayKey(Date.now(),z).slice(0,4),a=fmt(far?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'long'},s,z),b=fmt({hour:'numeric',minute:'2-digit'},s,z,'time');return a&&b?a+(isAr()?'\u060C ':', ')+b:(a||b)}
/* one key per calendar day in the given time zone, for the day separators */
function dayKey(s,z){try{var d=new Date(s);if(isNaN(d.getTime()))return '';return new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:z||undefined}).format(d)}catch(e){return ''}}
/* "today" -> "Today" (no effect on Arabic) */
function cap(x){return x?x.charAt(0).toLocaleUpperCase()+x.slice(1):x}
function dayLabel(s,z){
 var k=dayKey(s,z),t=dayKey(Date.now(),z),y=dayKey(Date.now()-864e5,z);
 try{if(k&&k===t)return cap(new Intl.RelativeTimeFormat(loc(),{numeric:'auto'}).format(0,'day'));if(k&&k===y)return cap(new Intl.RelativeTimeFormat(loc(),{numeric:'auto'}).format(-1,'day'))}catch(e){}
 var same=k.slice(0,4)===t.slice(0,4);
 return fmt(same?{day:'numeric',month:'long'}:{day:'numeric',month:'long',year:'numeric'},s,z)}
/* first letter of a name (one code point, so emoji and Arabic letters are never cut in half) */
function initial(name){var a=Array.from(String(name==null?'':name).trim());return a.length?a[0].toUpperCase():'?'}
function avatar(name,mine){return '<span class="cva'+(mine?' me':'')+'" aria-hidden="true">'+esc(initial(name))+'</span>'}
/* the price as a card: small title, the amount in gold, always left-to-right */
function price(label,text){return '<div class="cvprice"><span class="cvpl">'+esc(label)+'</span><b class="cvamt" dir="ltr">'+esc(text)+'</b></div>'}
/* messages with a separator for every new day; render(m, i) returns the HTML of one message */
function list(msgs,z,render){
 var h='',last='';
 msgs.forEach(function(m,i){var k=dayKey(m.created_at,z);if(k&&k!==last){last=k;h+='<div class="cvday" role="separator"><span>'+esc(dayLabel(m.created_at,z))+'</span></div>'}h+=render(m,i)});
 return h}
window.CulmeraChat={stamp:stamp,dayKey:dayKey,dayLabel:dayLabel,initial:initial,avatar:avatar,price:price,list:list};
})();
