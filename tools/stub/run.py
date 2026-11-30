import sys,json
from playwright.sync_api import sync_playwright
lang=sys.argv[1]; fails=[]
def ok(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
html=open('/tmp/h/page.html').read().replace('<script src="LANGFILE"></script>','' if lang=='en' else '<script src="file:///home/claude/front/js/i18n/%s.js"></script>'%lang).replace('PORTAL','file:///home/claude/front/js/portal.js')
open('/tmp/h/p_%s.html'%lang,'w').write(html)
with sync_playwright() as p:
    b=p.chromium.launch(); 
    for w in (360,1280):
        pg=b.new_page(viewport={'width':w,'height':900}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('file:///tmp/h/p_%s.html'%lang)
        rows=[{'id':'b1','ref':'CB-AAAA1111','status':'rejected','created_at':'2026-11-01'},{'id':'b2','ref':'CB-BBBB2222','status':'submitted','created_at':'2026-11-20'}]
        pg.evaluate("rows=>{window.__ROWS.push(...rows)}",rows)
        pg.evaluate("""async()=>{document.getElementById('root').innerHTML=window.CulmeraPortal.extras({id:'b2',ref:'CB-BBBB2222',status:'submitted'});
          // ofLoad is what calls pjlLoad; drive it the same way the account page does through cvLoad
          await window.CulmeraPortal.convo();}""")
        pg.wait_for_timeout(300)
        txt=pg.evaluate("document.querySelector('#pjl').innerText")
        print(repr(txt[:400]))
        has=pg.evaluate("!!document.querySelector('#pjl')")
        if lang=='en':
            ok('Project 1' in txt and 'Project 2' in txt and 'New request' in txt and 'CB-AAAA1111' in txt,'en %d: numbered list + new-request tag + note about the earlier request'%w)
            ok('separate from your earlier request CB-AAAA1111' in txt,'en %d: the note names the earlier request'%w)
        if lang=='ar':
            ok('المشروع 1' in txt and 'المشروع 2' in txt and 'طلب جديد' in txt,'ar %d: numbered list + tag in Arabic'%w)
        ow=pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        ok(ow,'%s %d: no sideways overflow'%(lang,w))
        pg.screenshot(path='/tmp/h/shot_%s_%d.png'%(lang,w))
        ok(has,'%s %d: #pjl placeholder is in extras'%(lang,w))
        ok(not errs,'%s %d: no page errors %s'%(lang,w,errs))
        pg.close()
    b.close()
print('FAILS',fails)
