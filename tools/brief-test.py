#!/usr/bin/env python3
"""Browser test for the autosaving brief (signed-in clients) - updated for the 3-step Brief v2 with a MOCK Supabase. No real network, no real keys.
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & sleep 1; python3 tools/brief-test.py)"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
calls = []; fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
ST = {'role': 'client', 'status': 'active', 'br': None, 'fail': False, 'lock': False}
def reset_state(): ST.update({'role': 'client', 'status': 'active', 'br': None, 'fail': False, 'lock': False})
def sb(route, req):
    u = req.url; m = req.method
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    body = {}
    try: body = req.post_data_json or {}
    except Exception: pass
    path = re.sub(r'^https://[^/]+', '', u); calls.append((m, path, body, req.headers.get('authorization'), req.headers.get('prefer')))
    def j(s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
    if '/auth/v1/logout' in u: return route.fulfill(status=204, headers=CORS)
    if 'grant_type=refresh_token' in u: return j(200, {'access_token': 'at2', 'refresh_token': 'rt', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 't@example.com'}})
    if '/rest/v1/profiles' in u: return j(200, [{'full_name': 'Test Client', 'role': ST['role'], 'status': ST['status'], 'email': 't@example.com'}])
    if '/rest/v1/clients' in u: return j(200, [{'company': 'Acme', 'country': 'Egypt', 'phone': None}])
    if '/rest/v1/client_briefs' in u:
        if m == 'GET': return j(200, [ST['br']] if ST['br'] else [])
        if ST['fail']: return j(500, {'message': 'boom'})
        if m == 'POST':
            ST['br'] = {'id': 'b1', 'ref': 'CB-ABCD1234', 'status': 'draft', 'answers': {}, 'selected_types': [], 'updated_at': 'x', 'submitted_at': None, **{k: v for k, v in body.items()}}
            ST['br']['status'] = 'draft'; return j(201, [ST['br']])
        if m == 'PATCH':
            if ST['lock'] or not ST['br']: return j(200, [])
            ST['br'].update(body)
            if body.get('status') == 'submitted': ST['br']['submitted_at'] = '2026-11-21T10:00:00Z'
            return j(200, [ST['br']])
    return j(200, [])
SESSION = {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': 'u1', 'email': 't@example.com'}}
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
def writes(since=0): return [c for c in calls[since:] if c[0] in ('POST', 'PATCH') and '/client_briefs' in c[1]]
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 800}); errs = []
    ctx.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
    pg = ctx.new_page(); pg.set_default_timeout(8000); pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    w = lambda ms=400: pg.wait_for_timeout(ms)
    sign_in = lambda: (pg.goto(BASE), pg.evaluate("s=>localStorage.setItem('culmera.session',JSON.stringify(s))", SESSION))
    def step2():
        """from step 1 to step 2 (needs some text) and open \"More details\""""
        pg.wait_for_selector('#gtext'); 
        if not pg.input_value('#gtext').strip() and not pg.evaluate('!!(GW.B.project.intent)||Object.keys(GW.B.items||{}).length'): pg.fill('#gtext', 'We sell handmade rugs online and want customers to pay by card'); w(700)
        pg.click('[data-next]'); pg.wait_for_selector('#z2'); w(200)
        if not pg.locator('details[data-t="_more"][open]').count(): pg.click('details[data-t="_more"] summary'); w(100)
    # 1 visitor: public flow intact + invitation to create an account
    pg.goto(BASE + '#/brief'); w()
    t = pg.inner_text('#bp')
    ok('Save your brief automatically' in t and pg.locator('a[href="#/signup"]').count() >= 1, 'visitor sees the invitation to create an account')
    ok(pg.locator('#z1').count() == 1 and pg.locator('[data-next]').count() == 1 and pg.locator('[data-goal="sell"]').count() == 1, 'visitor gets the 3-step wizard (step 1 with Next and the goal tiles)')
    ok(not re.search(r'\b(meeting|call)\b', pg.inner_text('#bp'), re.I), 'visitor wizard shows no meeting or call text on step 1')
    ok(not any('/client_briefs' in c[1] for c in calls), 'visitor never touches client_briefs')
    # 2 signed-in client without a brief
    sign_in(); pg.goto(BASE + '#/brief'); pg.wait_for_selector('[data-goal="sell"]', timeout=4000); w()
    pg.click('[data-next]'); w(200); pg.fill('#gtext', 'x'); pg.fill('#gtext', ''); w(200)
    ok(pg.locator('#z1').count() == 1 and pg.locator('[data-p="you.name"]').count() == 0, 'signed-in client: step 1, and no personal-data fields anywhere on it')
    ok('Save your brief automatically' not in pg.inner_text('#bp'), 'no sign-up invitation for a signed-in client')
    n = len(calls); w(1600); ok(not writes(n), 'no empty draft is created just by opening the page')
    # 3 first choice creates the draft after the debounce
    pg.click('[data-goal="sell"]'); n = len(calls); w(300); ok(not writes(n), 'save waits for the debounce')
    w(1800); wr = writes(n)
    ok(len(wr) == 1 and wr[0][0] == 'POST', 'first change creates one draft (POST)')
    c = wr[0] if wr else (None, None, {}, None, None); ok(c[3] == 'Bearer at' and c[4] == 'return=representation', 'draft is written with the user token')
    ok(c[2].get('status') == 'draft' and c[2].get('client_id') == 'u1' and c[2].get('locale') == 'en', 'draft body: status draft, own client_id, locale')
    ok(c[2]['answers']['project']['intent'] == 'sell' and c[2]['answers']['v'] == 1, 'answers store the stable option value "sell"')
    ok('role' not in json.dumps(c[2]) and 'you' not in c[2]['answers'] and 'meet' not in c[2]['answers'], 'no role, contact data or meeting inside answers')
    ok('Sell online' not in json.dumps(c[2]), 'translated labels are never stored')
    ok(c[2].get('selected_types') in ([], None), 'a goal tile alone does NOT pick services or a package (decision 3)')
    ok('saved' in pg.inner_text('#svst').lower(), 'status line says changes are saved')
    # 5 debounce: many keystrokes -> one request
    n = len(calls); pg.click('#gtext'); pg.keyboard.type('We sell handmade rugs online and want customers to pay by card', delay=20); w(1900)
    ok(len(writes(n)) == 1, 'typing sends one request, not one per key')
    ok(ST['br']['answers']['project']['goal'] == 'We sell handmade rugs online and want customers to pay by card', 'goal text reached the (mock) database')
    # step 2: the optional time range inside "More details"
    step2(); pg.fill('[data-dur="from"]', '2'); pg.fill('[data-dur="to"]', '4'); pg.select_option('[data-dur="unit"]', 'weeks'); w(1900)
    ok(ST['br']['answers']['project'].get('launch') == '2\u20134 weeks', 'the optional time range is autosaved as one short text (2\u20134 weeks)')
    ok(len(ST['br']['selected_types']) >= 1, 'Next from step 1 saved the services the assistant picked (slugs)')
    # 6 reload: server copy comes back
    pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w()
    ok(pg.input_value('#gtext') == 'We sell handmade rugs online and want customers to pay by card', 'after reload the saved brief is restored')
    step2()
    ok(pg.input_value('[data-dur="from"]') == '2' and pg.input_value('[data-dur="to"]') == '4' and pg.input_value('[data-dur="unit"]') == 'weeks', 'the saved time range comes back into its fields after reload (2, 4, weeks)')
    # 6b an old saved draft ("10 days") still opens; a booby-trapped value is dropped by clean(), never shown or re-saved
    good = ST['br']['answers']['project'].get('launch')
    def reopen(val):
        ST['br']['answers']['project']['launch'] = val; pg.evaluate("Object.keys(localStorage).filter(k=>/brief|draft|sync/i.test(k)).forEach(k=>localStorage.removeItem(k))")
        pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w(500); step2(); w(300)
    reopen('10 days')
    ok(pg.input_value('[data-dur="from"]') == '10' and pg.input_value('[data-dur="unit"]') == 'days', 'an old draft with launch "10 days" opens with 10 / days in the fields')
    for bad in ['2 weeks\r\nBcc: evil@x.com', '<img src=x onerror=alert(1)>', 'x' * 80, 'ASAP']:
        n = len(calls); reopen(bad); w(1600)
        shown = pg.input_value('[data-dur="from"]') + pg.input_value('[data-dur="to"]')
        ok(shown == '' and 'evil' not in pg.inner_text('#bp') and 'onerror' not in pg.inner_text('#bp'), 'a malformed launch (%r) is dropped: the range fields stay empty' % bad[:18])
        sent_bad = [c for c in writes(n) if bad in json.dumps(c[2])]
        ok(not sent_bad, 'and it is never written back to the database (%r)' % bad[:18])
    reopen(good); ok(pg.input_value('[data-dur="from"]') == '2', 'back to the saved 2\u20134 weeks for the next checks')
    # 7 server failure -> clear message + retry (on step 1)
    pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w()
    ST['fail'] = True; pg.fill('#gtext', 'We sell handmade rugs online and want customers to pay by card, now in 12 countries'); w(1800)
    ok('Not saved yet' in pg.inner_text('#svst'), 'failed save is shown honestly, not hidden')
    ST['fail'] = False; pg.wait_for_selector('#svretry:not([hidden])', timeout=3000); pg.click('#svretry'); w(2500)
    ok('saved' in pg.inner_text('#svst').lower() and '12 countries' in ST['br']['answers']['project']['goal'], 'retry succeeds and the text is saved')
    # 8 submit (3 steps)
    pg.click('[data-next]'); pg.wait_for_selector('#z2'); pg.click('[data-next]'); pg.wait_for_selector('#z3'); pg.wait_for_selector('[data-send]', timeout=3000)
    ok(pg.locator('#ts').count() == 0 and pg.locator('[data-p="you.name"]').count() == 0, 'no Turnstile and no personal-data fields on the signed-in submit (the account is the protection)')
    n = len(calls); pg.click('[data-send]'); pg.wait_for_selector('text=Brief submitted', timeout=4000); wr = writes(n)
    ok(any(c[0] == 'PATCH' and c[2].get('status') == 'submitted' for c in wr), 'submit moves status draft -> submitted')
    ok(not any(c[2].get('status') not in (None, 'draft', 'submitted') for c in wr), 'client never sends any other status')
    ok('CB-ABCD1234' in pg.inner_text('.ref') and 'info@culmera-solutions.com' in pg.inner_text('.done'), 'success screen shows the reference and contact email')
    ok('/api/brief' not in ' '.join(c[1] for c in calls), 'signed-in submit does not use the public /api/brief')
    # 9 edit after submit: allowed, no status in body
    pg.goto(BASE + '#/account'); w(600); pg.goto(BASE + '#/brief'); pg.wait_for_selector('#gtext', timeout=4000); w()
    ok('Submitted on' in pg.inner_text('#bp'), 'submitted brief shows a clear note that edits are still saved')
    step2()
    ok(pg.input_value('[data-dur="from"]') == '2' and pg.input_value('[data-dur="to"]') == '4' and pg.input_value('[data-dur="unit"]') == 'weeks', 'the saved time range comes back into its fields')
    ok(pg.locator('#bp a[href="#/meeting"]').count() == 0, 'no "request a call" link on the brief page (meetings are by invitation only since Phase 3)')
    n = len(calls)
    pg.fill('[data-p="project.industry"]', 'Retail'); w(1900); wr = writes(n)
    ok(len(wr) == 1 and 'status' not in wr[0][2], 'edit after submit saves answers only')
    # 10 team moved it on: read-only
    ST['br']['status'] = 'in_review'; pg.reload(); pg.wait_for_selector('[data-newbrief]', timeout=4000)
    ok('In review' in pg.inner_text('#bp') and pg.locator('[data-goal]').count() == 0, 'brief in review is read-only with its status')
    n = len(calls); pg.click('[data-newbrief]'); w(1600); ok(not writes(n), 'starting a new brief does not create an empty row')
    pg.click('[data-goal="showcase"]'); w(1900); wr = writes(n)
    ok(len(wr) == 1 and wr[0][0] == 'POST' and ST['br']['id'] == 'b1', 'first change in a new brief creates a new draft')
    # 11 RLS says 0 rows because the team moved the brief on meanwhile -> read-only view, no endless retries
    ST['lock'] = True; ST['br']['status'] = 'in_review'; n = len(calls); pg.click('[data-goal="platform"]'); w(2600)
    ok(pg.locator('[data-newbrief]').count() == 1 and pg.locator('[data-goal]').count() == 0, 'brief locked by the team during editing switches to the read-only view')
    ok(len(writes(n)) <= 2, 'no retry loop after a rejected update (%d writes)' % len(writes(n)))
    # 11b rejected updates with no status change: bounded, then an honest error
    ST['br']['status'] = 'draft'; pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w(); n = len(calls); pg.click('[data-goal="ai"]'); w(5000)
    ok(len(writes(n)) <= 4 and 'Not saved' in pg.inner_text('#svst'), 'repeated rejection stops and shows "Not saved" (%d writes)' % len(writes(n)))
    ST['lock'] = False
    # 12 hostile server data is cleaned and escaped
    reset_state(); ST['br'] = {'id': 'b9', 'ref': 'CB-HOSTILE1', 'status': 'draft', 'updated_at': 'x', 'submitted_at': None, 'selected_types': [],
        'answers': {'v': 1, 'project': {'intent': 'hack', 'goal': '<img src=x onerror=window.__x=1>' + 'A' * 5000, 'budget': 'free'}, 'refine': {'who': 'bad'},
        'items': {'online-store': {'mods': {'nope': 1, 'Payments': 9}, 'users': ['Customers', 'evil'], 'text': '<script>window.__y=1</script>'}, 'not-a-type': {'text': 'x'}}}}
    pg.evaluate("localStorage.removeItem('culmera.brief');localStorage.removeItem('culmera.brief.sync')"); pg.goto(BASE + '#/brief'); pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w()
    ok(pg.evaluate('window.__x') is None and pg.evaluate('window.__y') is None, 'no script or HTML from stored answers runs')
    ok(len(pg.evaluate('GW.B.project.goal')) <= 3300 and len(pg.input_value('#gtext')) <= 3300, 'oversized stored text is trimmed to the 3300 cap (an old plain goal shows in full as text)')
    ok(pg.evaluate("Object.keys(JSON.parse(localStorage['culmera.brief']).items).join()") == 'online-store', 'unknown types from the server are dropped')
    # 13 first time on a device: local catalogue picks merge with the server draft
    reset_state(); ST['br'] = {'id': 'b2', 'ref': 'CB-MERGE001', 'status': 'draft', 'updated_at': 'x', 'submitted_at': None, 'selected_types': ['landing-page'], 'answers': {'v': 1, 'project': {'goal': 'From server'}, 'refine': {}, 'items': {'landing-page': {}}}}
    pg.evaluate("localStorage.setItem('culmera.brief',JSON.stringify({items:{'online-store':{}}}));localStorage.removeItem('culmera.brief.sync')"); pg.reload(); w(); n = len(calls); pg.goto(BASE + '#/brief'); pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w(2200)
    mrg = ST['br']['answers']['items']; ok('landing-page' in mrg and 'online-store' in mrg, 'local picks and the server draft are merged, nothing lost')
    # 14 staff roles do not get a client brief
    reset_state(); ST['role'] = 'partner'; n = len(calls); pg.goto(BASE + '#/brief'); pg.reload(); pg.wait_for_selector('text=Briefs are for client accounts', timeout=4000); w(1500)
    ok(not writes(n), 'staff accounts never write client briefs')
    # 15 sign-out wipes the local draft
    reset_state(); pg.goto(BASE + '#/account'); pg.wait_for_selector('[data-so]', timeout=4000); pg.click('[data-so]'); pg.wait_for_selector('#fin', timeout=4000)
    ok(pg.evaluate("localStorage.getItem('culmera.brief')") is None and pg.evaluate("localStorage.getItem('culmera.session')") is None, 'sign-out removes session and local brief draft')
    ok(not any('service_role' in json.dumps(c) or 'sb_secret' in json.dumps(c) for c in calls), 'no secret key in any request')
    ok(not errs, 'no JavaScript errors ' + str(errs))
    # 16 layout
    reset_state(); sign_in(); pg.set_viewport_size({'width': 360, 'height': 740}); pg.goto(BASE + '#/brief'); pg.reload(); pg.wait_for_selector('#gtext', timeout=4000); w()
    ok(pg.evaluate('document.documentElement.scrollWidth') <= 360, 'brief has no horizontal scroll at 360px')
    pg.screenshot(path='/home/claude/shots/brief-acct-360.png'); pg.set_viewport_size({'width': 1280, 'height': 800}); w(); pg.screenshot(path='/home/claude/shots/brief-acct-1280.png')
    # 17 visitor submit: no meeting step, the site language is sent, nothing about a meeting is sent
    sent_bodies = []
    def api_brief(route, req):
        try: sent_bodies.append(req.post_data_json)
        except Exception: sent_bodies.append(None)
        route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps({'ok': True, 'saved': True, 'ref': 'BR-ABC123', 'notifications': {'client': 'sent'}}))
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'), api_brief)
    for lang in ('en', 'ar', 'de', 'fr'):
        sent_bodies.clear(); reset_state(); pg.goto(BASE + '?lang=' + lang); pg.evaluate("localStorage.clear()")
        pg.evaluate("d=>localStorage.setItem('culmera.brief',JSON.stringify(d))", {'items': {'online-store': {}}, 'project': {'intent': 'sell', 'goal': 'Rugs'}, 'you': {'name': 'Visitor', 'email': 'v@example.com', 'company': 'Acme', 'country': 'Egypt', 'consent': True}})
        pg.goto(BASE + '?lang=%s#/brief' % lang); pg.reload(); pg.wait_for_selector('#gtext', timeout=5000); w(300)
        pg.click('[data-next]'); pg.wait_for_selector('#z2'); pg.click('[data-next]'); pg.wait_for_selector('#z3'); w(300)
        ok(pg.locator('#z3').count() == 1 and pg.locator('[data-p="you.name"]').count() == 1, '%s: visitor reaches step 3 with the details form' % lang)
        pg.wait_for_selector('[data-send]', timeout=4000); pg.click('[data-send]'); w(1200)
        bd = sent_bodies[0] if sent_bodies else None
        ok(bd is not None and bd.get('type') == 'brief' and bd.get('locale') == lang, '%s: POST /api/brief carries locale=%s' % (lang, lang))
        ok(bd is not None and not any(k in bd for k in ('meet', 'meeting', 'slots')) and 'meet' not in json.dumps(bd).lower(), '%s: no meeting field is sent' % lang)
        ok('BR-ABC123' in pg.inner_text('#app'), '%s: the reference is shown after sending' % lang)
    b.close()
print('TOTAL', len(res) if 'res' in dir() else '', 'FAILED', len(fails))
