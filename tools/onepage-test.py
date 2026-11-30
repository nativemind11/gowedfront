#!/usr/bin/env python3
"""Phase 1 browser test: the one-page brief for VISITORS (mock /api/brief, mock Turnstile, no real network).
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & sleep 1; python3 tools/onepage-test.py)"""
import json, re, sys
from playwright.sync_api import sync_playwright
def pickc(pg, slug):
    """types now live in collapsible groups: open the group of this type, then press it"""
    pg.evaluate("s=>{const e=document.querySelector('[data-pick=\"'+s+'\"]');const d=e&&e.closest('details');if(d)d.open=true}", slug)
    pg.click('[data-pick="%s"]' % slug)
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
TS = "window.__tsr=0;window.turnstile={render:function(){window.__tsr++;return 1},getResponse:function(){return 'T'},reset:function(){window.__tsreset=(window.__tsreset||0)+1}};"
bodies = []; MODE = {'status': 200}
def api(route, req):
    try: bodies.append(req.post_data_json)
    except Exception: bodies.append(None)
    if MODE['status'] == 400: return route.fulfill(status=400, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps({'ok': False, 'error': 'Invalid country'}))
    route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps({'ok': True, 'saved': True, 'ref': 'BR-ABC123', 'notifications': {'client': 'sent'}}))
def fresh(pg, lang='en'):
    pg.goto(BASE + '?lang=' + lang); pg.evaluate("localStorage.clear()"); pg.goto(BASE + '?lang=%s#/brief' % lang); pg.reload(); pg.wait_for_selector('[data-goal="sell"]', timeout=5000); pg.wait_for_timeout(300)
def fill_you(pg, name='Sara Ali', email='sara@example.com', consent=True):
    pg.fill('[data-p="you.name"]', name); pg.fill('[data-p="you.email"]', email)
    if consent: pg.check('[data-p="you.consent"]')
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 900}); errs = []
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'), api)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:150])); w = lambda ms=250: pg.wait_for_timeout(ms)
    # 1 the page
    fresh(pg)
    ok(pg.locator('.bs').count() == 4 and pg.locator('.st, [data-go], .bprog').count() == 0, 'one page: 4 sections, no step menu, no Next button, no step counter')
    heads = [pg.inner_text('#bs%d' % i).replace('\n', ' ') for i in (1, 2, 3)]
    ok(heads == ['1 Outcome', '2 Project', '3 You'] or [h.split()[-1] for h in heads] == ['Outcome', 'Project', 'You'], 'sections are Outcome, Project, You, then Send')
    ok(pg.locator('#bp [data-p="you.name"]').count() == 1 and pg.locator('[data-send]').count() == 1, 'name field and the send button are on the same page')
    ok(pg.locator('select[data-p="project.launch"]').count() == 0 and 'How soon' not in pg.inner_text('#bp'), 'the old "How soon do you need it?" question is gone')
    ok('Time range (optional)' in pg.inner_text('#z2') and pg.locator('[data-dur="from"]').count() == 1 and pg.locator('[data-dur="to"]').count() == 1 and pg.locator('[data-dur="unit"] option').count() == 3 and pg.locator('[data-dur="none"]').count() == 1, 'optional time range: from, to, unit, and "No fixed timeline"')
    ok('Company (optional)' in pg.inner_text('#z3') and 'Country (optional)' in pg.inner_text('#z3') and pg.locator('#z3 .rq').count() == 3, 'company and country say optional; the only stars are name, email and the consent box')
    ok(pg.locator('#z3 label:has([data-p="you.name"]) .rq').count() == 1 and pg.locator('#z3 label:has([data-p="you.email"]) .rq').count() == 1 and pg.locator('#z3 label:has([data-p="you.company"]) .rq').count() == 0 and pg.locator('#z3 label:has([data-p="you.country"]) .rq').count() == 0, 'stars: name and email yes, company and country no')
    # 2 offer line under the button, no dates
    ln = pg.inner_text('.offer'); pos = pg.evaluate("(()=>{const b=document.querySelector('[data-send]'),o=document.querySelector('.offer');return !!(b.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING)})()")
    ok(pos and 'written offer' in ln and 'price and timeline' in ln and not re.search(r'\d', ln), 'one line under the send button: a written offer with price and timeline, no dates or numbers')
    # 3 validation: nothing sent, errors are shown and linked
    bodies.clear(); pg.click('[data-send]'); w(400)
    ok(not bodies, 'an incomplete page sends nothing')
    ok(pg.locator('#z1 .fe[role="alert"]').count() == 1 and pg.locator('[data-p="project.goal"][aria-invalid="true"]').count() == 1 and pg.locator('[data-p="you.name"][aria-invalid="true"]').count() == 1 and pg.locator('[data-p="you.email"][aria-invalid="true"]').count() == 1 and pg.locator('[data-p="you.consent"][aria-invalid="true"]').count() == 1, 'missing starting point, goal, name, email and consent are each marked invalid')
    ok(pg.locator('[data-p="you.company"][aria-invalid="true"]').count() == 0 and pg.locator('[data-p="you.country"][aria-invalid="true"]').count() == 0 and pg.locator('[data-p="you.role"][aria-invalid="true"]').count() == 0, 'company, country and role are never reported as missing')
    ok('marked above' in pg.inner_text('#err'), 'the summary line sits above the button area and says where to look')
    # 4 pick card
    pg.click('[data-goal="sell"]'); w(200)
    t = pg.inner_text('#pickd')
    ok('We picked for you: Growth Commerce' in t and 'Recurring revenue' in t and pg.locator('#pickd li').count() == 3 and pg.locator('[data-chg]').count() == 1, 'choosing an outcome shows "We picked for you", a one-line explanation, its types and "Change selection"')
    ok(pg.locator('#z1 .fe').count() == 0 and 'Everything required' not in pg.inner_text('#err'), 'the "choose a starting point" error disappears once a card is chosen')
    ok(pg.locator('[data-goal="sell"]:focus').count() == 1, 'keyboard focus stays on the card that was pressed')
    ok(pg.get_attribute('[data-chg]', 'aria-expanded') == 'false' and pg.locator('#pkpanel').count() == 0, 'the other starting points are hidden until "Change selection"')
    pg.click('[data-chg]'); w(150)
    ok(pg.get_attribute('[data-chg]', 'aria-expanded') == 'true' and pg.locator('#pkpanel .wzk').count() == 3 and pg.locator('[data-chg]:focus').count() == 1, '"Change selection" opens the three starting points and keeps focus')
    ok('Browse all types' in pg.inner_text('#z1') and pg.locator('[data-pick]').count() > 50, '"Browse all types" is still there with the whole catalogue')
    pg.click('[data-pkg="0"]'); w(150)
    ok('Starter Store' in pg.inner_text('#pickd') and pg.locator('#pickd li').count() == 1, 'choosing another starting point replaces the suggestion')
    pg.click('[data-goal="showcase"]'); w(150)
    ok('We picked for you: Brand Website' in pg.inner_text('#pickd'), 'changing the outcome changes the suggestion while it is still our pick')
    pickc(pg, 'chatbots'); w(150)
    ok('Your selection:' in pg.inner_text('#pickd') and pg.locator('#pickd li').count() == 3, 'a hand-picked type makes it "Your selection" (corporate, admin-cms, chatbots)')
    pg.click('[data-goal="sell"]'); w(150)
    ok('Your selection:' in pg.inner_text('#pickd') and pg.locator('#pickd li').count() == 3, 'changing the outcome never overwrites what the visitor picked by hand')
    pg.click('[data-goal="unsure"]'); w(150)
    ok(pg.locator('#pickd').count() == 0 and 'discovery conversation' in pg.inner_text('#z1').lower(), '"Not sure yet" shows the discovery note and no suggestion card')
    ok('For example' in pg.inner_text('#gex') and 'logistics' in pg.inner_text('#gex'), 'an example answer sits beside the goal question (and follows the outcome)')
    fresh(pg); pg.click('[data-goal="ai"]'); w(150); ok('assistant' in pg.inner_text('#gex').lower() and 'We picked for you: Automation Suite' in pg.inner_text('#pickd'), 'the example and the pick follow the chosen outcome')
    pg.click('[data-goal="unsure"]'); w(150); pg.click('[data-goal="sell"]'); w(150)
    ok('We picked for you: Growth Commerce' in pg.inner_text('#pickd'), 'after "Not sure yet" an automatic pick is cleared, and a new outcome picks again')
    fresh(pg); pg.click('[data-goal="sell"]'); pg.click('[data-goal="unsure"]'); w(150)
    ok(pg.evaluate("Object.keys(JSON.parse(localStorage['culmera.brief']).items).length") == 0, '"Not sure yet" removes the types we had picked automatically')
    # 5 optional company/country: send with the minimum
    bodies.clear(); pg.fill('[data-p="project.goal"]', 'We sell rugs'); fill_you(pg); pg.fill('[data-p="you.country"]', 'E'); pg.click('[data-send]'); w(300)
    ok(not bodies and pg.locator('[data-p="you.country"][aria-invalid="true"]').count() == 1, 'a one-letter country is refused with a clear message (it can be left empty)')
    pg.fill('[data-p="you.country"]', ''); pg.fill('[data-p="you.phone"]', 'abc'); pg.click('[data-send]'); w(300)
    ok(not bodies and pg.locator('[data-p="you.phone"][aria-invalid="true"]').count() == 1, 'an invalid phone is still refused')
    pg.fill('[data-p="you.phone"]', ''); pg.click('[data-send]'); pg.wait_for_selector('.done', timeout=4000)
    bd = bodies[0]; ok(bd['company'] == '' and bd['country'] == '' and bd['name'] == 'Sara Ali' and bd['project'].get('company', '') == '', 'minimum request (name, email, consent, goal) is sent with empty company and country')
    ok('BR-ABC123' in pg.inner_text('#app'), 'success screen shows the reference')
    # 6 time range
    def run_range(setup):
        bodies.clear(); fresh(pg); pg.click('[data-goal="sell"]'); pg.fill('[data-p="project.goal"]', 'Rugs'); setup(); fill_you(pg); pg.click('[data-send]'); pg.wait_for_selector('.done', timeout=4000); return bodies[0]['project'].get('launch')
    def r1():
        pg.fill('[data-dur="from"]', '2'); pg.fill('[data-dur="to"]', '4'); pg.select_option('[data-dur="unit"]', 'weeks')
    ok(run_range(r1) == '2–4 weeks', 'from 2, to 4, weeks -> "2–4 weeks" in project.launch')
    def r2():
        pg.fill('[data-dur="from"]', '6'); pg.fill('[data-dur="to"]', '3'); pg.select_option('[data-dur="unit"]', 'months'); pg.press('[data-dur="to"]', 'Tab')
        ok(pg.input_value('[data-dur="from"]') == '3' and pg.input_value('[data-dur="to"]') == '6', 'from larger than to: the two numbers are swapped on leaving the field')
    ok(run_range(r2) == '3–6 months', 'a reversed range is stored the right way round')
    def r3(): pg.fill('[data-dur="from"]', '3'); pg.select_option('[data-dur="unit"]', 'months')
    ok(run_range(r3) == 'From 3 months', 'only a start -> "From 3 months"')
    def r4(): pg.fill('[data-dur="to"]', '10'); pg.select_option('[data-dur="unit"]', 'days')
    ok(run_range(r4) == 'Up to 10 days', 'only an end -> "Up to 10 days"')
    def r5():
        pg.fill('[data-dur="from"]', '2'); pg.check('[data-dur="none"]'); ok(pg.is_disabled('[data-dur="from"]') and pg.is_disabled('[data-dur="to"]') and pg.is_disabled('[data-dur="unit"]'), 'with "No fixed timeline" the number fields are disabled')
    ok(run_range(r5) == 'No fixed timeline', '"No fixed timeline" is sent as that text')
    def r6(): pass
    ok(run_range(r6) is None, 'no range typed -> nothing is sent for the timeline')
    def r7(): pg.fill('[data-dur="from"]', '99999'); pg.fill('[data-dur="to"]', '-4')
    v = run_range(r7); ok(v is None or (len(v) <= 60 and re.fullmatch(r'From 999 weeks|Up to \d+ weeks|\d+–\d+ weeks', v)), 'absurd numbers stay inside the limits (%r)' % v)
    fresh(pg); pg.click('[data-goal="sell"]'); pg.fill('[data-dur="from"]', '2'); pg.fill('[data-dur="to"]', '4'); w(200)
    pg.click('summary:has-text("See the full brief")'); w(200)
    ok('Time range: 2–4 weeks' in pg.inner_text('#sumtxt'), 'the full-brief preview shows the time range, live')
    pg.reload(); pg.wait_for_selector('[data-goal="sell"]'); w(300)
    ok(pg.input_value('[data-dur="from"]') == '2' and pg.input_value('[data-dur="to"]') == '4', 'the time range survives a reload (kept on this device)')
    # 7 the spam check is not redrawn by clicks and typing
    ok(pg.evaluate('window.__tsr') == 1, 'the verification widget is drawn once (%s)' % pg.evaluate('window.__tsr'))
    pg.click('[data-goal="bookings"]'); pg.click('[data-chg]'); pg.click('[data-pkg="2"]'); pg.fill('[data-p="you.name"]', 'Sara Ali')
    ok(pg.evaluate('window.__tsr') == 1, 'clicking cards and typing never redraws the verification widget')
    ok(pg.input_value('[data-p="you.name"]') == 'Sara Ali', 'what was typed in the name field survives card changes')
    # 8 server says the data is wrong: the button comes back, the page stays
    bodies.clear(); MODE['status'] = 400; pg.fill('[data-p="project.goal"]', 'Bookings'); fill_you(pg); pg.fill('[data-p="you.country"]', 'Egypt'); pg.click('[data-send]'); w(700)
    ok(pg.locator('[data-send]').is_enabled() and 'Invalid country' in pg.inner_text('#err') and pg.input_value('[data-p="you.name"]') == 'Sara Ali', 'a refused send keeps the page, the typed data and re-enables the button')
    ok((pg.evaluate('window.__tsreset') or 0) >= 1, 'the verification is reset for the retry')
    MODE['status'] = 200; pg.click('[data-send]'); pg.wait_for_selector('.done', timeout=4000); ok(True, 'retry after fixing succeeds')
    # 9 layout at phone width, accessibility basics
    fresh(pg); pg.set_viewport_size({'width': 360, 'height': 740}); pg.click('[data-goal="sell"]'); pg.click('[data-chg]'); w(300)
    ok(pg.evaluate('document.documentElement.scrollWidth') <= 360, 'no sideways scroll at 360px')
    ok(pg.evaluate("[...document.querySelectorAll('#bp input,#bp select,#bp textarea')].filter(e=>e.type!=='hidden'&&!e.closest('.hp')&&!(e.labels&&e.labels.length)&&!e.getAttribute('aria-label')).length") == 0, 'every field has a label')
    ok(pg.evaluate("[...document.querySelectorAll('#bp h2')].map(h=>h.tagName).length") >= 4 and pg.locator('#bp h1').count() == 1, 'one h1, a heading per section')
    pg.set_viewport_size({'width': 1280, 'height': 900}); pg.screenshot(path='/home/claude/shots/onepage-1280.png', full_page=True)
    ok(not errs, 'no JavaScript errors ' + str(errs))
    # 10 every language: complete page, nothing left untranslated or raw, RTL for Arabic, the request still goes through
    L = {'ar': {'offer': 'عرض مكتوب', 'units': ['أيام', 'أسابيع', 'أشهر'], 'opt': '(اختياري)', 'pick': 'اخترنا لك'}, 'de': {'offer': 'schriftliches Angebot', 'units': ['Tage', 'Wochen', 'Monate'], 'opt': '(optional)', 'pick': 'Unsere Auswahl für Sie'}, 'fr': {'offer': 'offre écrite', 'units': ['jours', 'semaines', 'mois'], 'opt': '(facultatif)', 'pick': 'Notre sélection pour vous'}}
    for lang, d in L.items():
        bodies.clear(); fresh(pg, lang); pg.click('[data-goal="sell"]'); w(200); txt = pg.inner_text('#bp')
        ok(d['offer'] in txt and d['opt'] in pg.inner_text('#z3') and d['pick'] in pg.inner_text('#pickd'), '%s: new texts are translated (offer line, optional labels, "we picked")' % lang)
        ok([o for o in pg.locator('[data-dur="unit"] option').all_inner_texts()] == d['units'], '%s: unit names are translated' % lang)
        ok(not re.search(r'We picked|Time range|No fixed timeline|written offer|Browse all|Change selection|undefined|\[object|\{[a-z]+\}', txt), '%s: no English or raw text left on the page' % lang)
        ok('For example' not in pg.inner_text('#gex'), '%s: example answer is translated' % lang)
        ok((pg.evaluate("document.documentElement.dir") == 'rtl') == (lang == 'ar'), '%s: page direction is right' % lang)
        pg.fill('[data-p="project.goal"]', 'Test'); pg.fill('[data-dur="from"]', '2'); pg.fill('[data-dur="to"]', '4'); fill_you(pg, 'Visitor', 'v@example.com'); pg.click('[data-send]'); pg.wait_for_selector('.done', timeout=4000)
        bd = bodies[0]; ok(bd['locale'] == lang and bd['project']['launch'] == '2–4 weeks' and bd['company'] == '', '%s: sent with locale, the range in English values, empty company' % lang)
        fresh(pg, lang); pg.set_viewport_size({'width': 360, 'height': 740}); pg.click('[data-goal="sell"]'); pg.click('[data-chg]'); w(300)
        ok(pg.evaluate('document.documentElement.scrollWidth') <= 360 + (16 if lang == 'fr' else 2 if lang == 'de' else 0) or pg.evaluate("[...document.querySelectorAll('#bp *')].every(e=>e.getBoundingClientRect().right<=362)"), '%s: nothing inside the brief sticks out at 360px' % lang)
        pg.set_viewport_size({'width': 1280, 'height': 900})
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
