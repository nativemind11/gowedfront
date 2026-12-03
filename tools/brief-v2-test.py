#!/usr/bin/env python3
"""Brief v2 batch 1 smoke test (visitor flow, mock API + Turnstile). Run: (python3 -m http.server 8765 >/dev/null 2>&1 &) ; python3 tools/brief-v2-test.py"""
import json, re
from playwright.sync_api import sync_playwright
B='http://localhost:8765/'; CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
TS="window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
res=[]; bodies=[]
def ok(c,m): print(('PASS ' if c else 'FAIL ')+m); res.append(bool(c))
def api(route,req):
    try: bodies.append(req.post_data_json)
    except Exception: pass
    route.fulfill(status=200,headers={**CORS,'content-type':'application/json'},body=json.dumps({'ok':True,'saved':True,'ref':'BR-ABC123','notifications':{'client':'sent'}}))
with sync_playwright() as p:
    b=p.chromium.launch()
    for lang,w in (('en',1280),('en',360),('ar',360),('ar',1280)):
        ctx=b.new_context(viewport={'width':w,'height':900}); errs=[]
        ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'),lambda r,q:r.fulfill(status=200,content_type='application/javascript',body=TS))
        ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'),api)
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200])); t='%s@%d'%(lang,w)
        pg.goto(B+'?lang='+lang); pg.evaluate('localStorage.clear()'); pg.goto(B+'?lang=%s#/brief'%lang); pg.wait_for_selector('#gtext',timeout=8000)
        ok(pg.locator('#bwast').count()==1 and pg.locator('#z1').count()==1 and pg.locator('#z2').count()==0,t+' step 1 only, assistant card on top')
        ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),t+' no sideways scroll (step 1)')
        pg.click('[data-next]'); pg.wait_for_timeout(200)
        ok(pg.locator('#z1 .fe').count()==1 and pg.locator('#z2').count()==0,t+' Next with nothing: stays, shows error')
        txt={'en':'I have a clinic and want patients to book and pay online, with WhatsApp reminders','ar':'لدي عيادة وأريد أن يحجز المرضى ويدفعوا إلكترونيًا مع تذكير عبر واتساب'}[lang]
        pg.fill('#gtext',txt); pg.wait_for_timeout(800)
        ok(pg.locator('[data-sug]').count()>=1,t+' assistant suggests services')
        pg.click('[data-next]'); pg.wait_for_selector('#z2',timeout=3000)
        st=pg.evaluate('()=>({i:Object.keys(GW.B.items),g:GW.B.project.goal})')
        ok(len(st['i'])>=1 and txt in st['g'] and 'Suggested automatically' in st['g'] and st['g'].rstrip().split('\n')[-1].startswith(('Suggested','Language')),t+' Next ran the assistant silently, note is last')
        ok(pg.locator('.sv2').count()>=1 and pg.locator('[data-fm]').count()>=6,t+' step 2: service cards with 3-button features')
        ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),t+' no sideways scroll (step 2)')
        pg.click('[data-userec]'); pg.wait_for_timeout(150)
        ok(pg.locator('.fm.on[data-fm$="|1"]').count()>=1,t+' use recommended marks essential')
        pg.click('[data-draft]'); pg.wait_for_timeout(200)
        ok('[drafted by assistant]' in pg.evaluate('GW.B.project.goal') and '[drafted' not in pg.input_value('#spt'),t+' draft: tail stored, hidden in box')
        pg.fill('#spt','\u2022 Languages: Arabic, English'); pg.wait_for_timeout(100)
        g=pg.evaluate('GW.B.project.goal'); ok('\u2014 Client specs \u2014' in g and g.index('Client specs')<g.index('Assistant note'),t+' specs before note, editing removes the tail')
        pg.screenshot(path='/tmp/v2-%s-s2.png'%t.replace('@','-'))
        pg.click('[data-next]'); pg.wait_for_selector('#z3',timeout=3000)
        ok(pg.locator('.rvs').count()==1 and pg.locator('#z4').count()==1 and pg.locator('[data-send]').count()==1,t+' step 3: review + send')
        pg.fill('[data-p="you.name"]','Sara Ali'); pg.fill('[data-p="you.email"]','sara@example.com'); pg.check('[data-p="you.consent"]')
        pg.screenshot(path='/tmp/v2-%s-s3.png'%t.replace('@','-'))
        n0=len(bodies); pg.click('[data-send]'); pg.wait_for_timeout(800)
        ok(len(bodies)>n0 and bodies[-1]['project']['goal'].startswith(txt[:20]) and 'Client specs' in bodies[-1]['project']['goal'],t+' sent goal is complete')
        ok(not errs,t+' no page errors '+str(errs)); ctx.close()
    # tile only
    ctx=b.new_context(); ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'),api); ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'),lambda r,q:r.fulfill(status=200,content_type='application/javascript',body=TS))
    pg=ctx.new_page(); pg.goto(B+'?lang=en#/brief'); pg.wait_for_selector('#gtext'); pg.click('[data-goal="sell"]'); pg.click('[data-next]'); pg.wait_for_selector('#z2')
    ok('Chosen goal: Sell online' in pg.evaluate('GW.B.project.goal'),'tile only: goal gets "Chosen goal" note')
    pg.click('[data-next]'); pg.wait_for_timeout(200); ok(pg.locator('#z2 .fe').count()==1,'step 2 without a service: blocked')
    pg.click('[data-pack="0"]'); pg.wait_for_timeout(150); ok(pg.locator('.sv2').count()>=1,'pack adds its services')
    b.close()
print('TOTAL',len(res),'FAILED',res.count(False))
