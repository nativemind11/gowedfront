#!/usr/bin/env python3
"""Browser smoke test of the brief assistant card + search + type groups (js/brief.js, js/assistant.js). No Supabase needed (visitor view).
Run:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 1; python3 tools/assistant-ui-test.py; kill $(cat /tmp/srv.pid))"""
import json
from playwright.sync_api import sync_playwright
res=[]
def ok(c,m): print(('PASS ' if c else 'FAIL ')+m); res.append(c)
with sync_playwright() as p:
    b=p.chromium.launch()
    for lang,w in (('en',1280),('en',360),('ar',360),('ar',1280)):
        pg=b.new_page(viewport={'width':w,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.goto('http://localhost:8765/?lang=%s#/brief'%lang); pg.wait_for_selector('#asin',timeout=8000)
        tag='%s@%d'%(lang,w)
        ok(pg.evaluate("document.querySelector('#asx').compareDocumentPosition(document.querySelector('[data-goal]'))&4")>0,tag+' assistant card is above the goal questions')
        ok(pg.locator('details.grp').count()>=3 and pg.locator('[data-pick]').count()>50,tag+' groups collapsible, all types present')
        ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),tag+' no horizontal overflow')
        qs={'en':('CRM','crm'),'ar':('عايز اتابع عملاء','crm')}[lang]
        pg.fill('#bs',qs[0]); pg.wait_for_timeout(150)
        ok(pg.locator('.srs').count()==1 and pg.locator('.srs [data-pick]').first.get_attribute('data-pick')==qs[1] and pg.locator('details.grp').count()==0,tag+' search "%s": nearest first, groups hidden'%qs[0])
        if lang=='en':
            pg.fill('#bs','resturant'); pg.wait_for_timeout(150); ok(pg.locator('.srs [data-pick]').first.get_attribute('data-pick')=='hospitality-site',tag+' misspelled word still finds the right type')
        pg.fill('#bs','zzqxv'); pg.wait_for_selector('.srn',timeout=3000); pg.wait_for_timeout(500)   # the result list is re-drawn after typing; a click during that redraw hits a node that is already gone
        ok(pg.locator('.srn').count()==1 and pg.locator('[data-askas]').count()==1,tag+' no result: message + ask-the-assistant button')
        pg.click('[data-askas]')
        try: pg.wait_for_function("()=>{const a=document.querySelector('#asin'),q=document.querySelector('#bs');return a&&a.value==='zzqxv'&&q&&q.value===''}",timeout=3000)
        except Exception: pass
        pg.wait_for_timeout(700)   # and it must STAY there (a late re-render must not bring the old search back)
        ok(pg.input_value('#asin')=='zzqxv' and pg.input_value('#bs')=='' and pg.locator('details.grp').count()>=3,tag+' the text moved to the assistant box, search cleared')
        # assistant
        txt={'en':'I have a clinic and want patients to book and pay online, with WhatsApp reminders','ar':'لدي عيادة وأريد أن يحجز المرضى ويدفعوا إلكترونيًا مع تذكير عبر واتساب'}[lang]
        pg.fill('#asin',txt); pg.click('[data-arun]'); pg.wait_for_selector('#asres',timeout=3000)
        n=pg.locator('input[data-ap]').count(); ok(1<=n<=3 and pg.locator('input[data-ap]:checked').count()==n,tag+' result: %d suggested services, ticked'%n)
        ok(pg.locator('.asr .pill').count()>=1 and pg.locator('.astags li').count()>=2,tag+' match level and noticed details are shown')
        pg.click('[data-ause]'); pg.wait_for_timeout(300)
        st=pg.evaluate("()=>{const b=GW.B;return {items:Object.keys(b.items),intent:b.project.intent,goal:b.project.goal}}")
        ok(len(st['items'])==n and st['intent'] and st['intent']!='unsure' and txt in st['goal'] and 'Assistant note' in st['goal'] and len(st['goal'])<=2000,tag+' use: items %s, intent %s, goal = text + note'%(st['items'],st['intent']))
        pg.click('[data-arun]'); pg.wait_for_selector('#asres'); pg.click('[data-ause]'); pg.wait_for_timeout(200)
        g2=pg.evaluate("GW.B.project.goal"); ok(g2.count('Assistant note')==1 and g2.count(txt)==1,tag+' using it twice does not duplicate the text or the note')
        pg.screenshot(path='/tmp/shot-brief-%s.png'%tag.replace('@','-'),full_page=False)
        ok(not errs,tag+' no page errors '+str(errs))
        pg.close()
    # none level + short text
    pg=b.new_page(); pg.goto('http://localhost:8765/?lang=en#/brief'); pg.wait_for_selector('#asin')
    pg.fill('#asin','x'); pg.click('[data-arun]'); ok(pg.locator('#asshort').inner_text().strip()!='' ,'too-short text asks for a little more')
    pg.fill('#asin','colorless green ideas sleep furiously'); pg.click('[data-arun]'); pg.wait_for_selector('#asres')
    ok('different' in pg.inner_text('#asres').lower() and pg.locator('input[data-ap]').count()==0,'none: "different from ready-made" message, no services')
    pg.click('[data-ause]'); pg.wait_for_timeout(200); st=pg.evaluate("({i:GW.B.project.intent,items:Object.keys(GW.B.items).length})")
    ok(st['i']=='unsure' and st['items']==0,'none + use: intent becomes unsure so the brief can be sent')
    pg.fill('#asin','x'*1000); pg.click('[data-arun]'); pg.wait_for_timeout(200)
    b.close()
print('TOTAL',len(res),'FAILED',res.count(False))
