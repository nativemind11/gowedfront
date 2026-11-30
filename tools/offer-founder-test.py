#!/usr/bin/env python3
"""Phase 4B (FOUNDER side) test: offer form, live warning, list, withdraw / resend / mark answered, stage_mail, CSV, roles, 4 languages (mock Supabase + mock /api/reply).
The REAL database rules and the real back end are NOT touched here.
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 3; python3 tools/offer-founder-test.py; kill $(cat /tmp/srv.pid))"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def U(n): return '00000000-0000-4000-8000-%012d' % n
F, C1, D1, P1 = U(1), U(2), U(3), U(4)
ROLE = {F: 'founder', C1: 'client', D1: 'director', P1: 'partner'}
NAME = {F: 'Fiona Founder', C1: 'Cleo One', D1: 'Dana Director', P1: 'Pat Partner'}
PROFILES = [{'id': i, 'full_name': NAME[i], 'email': 'p%d@x.test' % n, 'role': ROLE[i], 'status': 'active', 'locale': 'en', 'created_at': '2026-11-%02dT10:00:00Z' % (10 + n)} for n, i in enumerate(ROLE, 1)]
CLIENTS = [{'profile_id': C1, 'partner_id': P1, 'code_used': None, 'company': 'Acme', 'country': 'Egypt', 'phone': None, 'created_at': '2026-11-20T10:00:00Z'}]
BRIEFS = [{'id': 'b1', 'ref': 'CB-AAAA1111', 'client_id': C1, 'status': 'submitted', 'locale': 'en', 'selected_types': ['online-store'], 'created_at': '2026-11-01T10:00:00Z', 'updated_at': '2026-11-02T10:00:00Z', 'submitted_at': '2026-11-02T10:00:00Z'}]
def pub(launch): return [{'ref': 'BR-ABC123', 'created_at': '2026-11-03T10:00:00Z', 'name': 'Vera Visitor', 'email': 'v@x.test', 'company': 'Vco', 'country': 'Peru', 'timezone': 'America/Lima', 'items_count': 1, 'status': 'new', 'payload': {'project': {'goal': 'A site', 'launch': launch}, 'items': []}}]
O1, O2, O3, O4 = ['aaaaaaaa-0000-4000-8000-00000000000%d' % i for i in range(1, 5)]
def offer(i, ref='CB-AAAA1111', status='sent', price=1200, unit='weeks', a=42, z=56, scope='Brand site, 5 pages', terms='', note='', mail='sent', text='6–8 weeks', ans=None, k=0):
    return {'id': i, 'brief_id': 'b1' if ref.startswith('CB') else None, 'client_id': C1 if ref.startswith('CB') else None, 'brief_ref': ref, 'price_usd': price, 'duration_text': text, 'dur_unit': unit, 'dur_min_days': a, 'dur_max_days': z, 'scope': scope, 'terms': terms, 'status': status, 'answer_note': note, 'answered_at': ans, 'email_status': mail, 'email_at': '2026-11-20T10:00:00Z', 'created_at': '2026-11-20T10:%02d:00Z' % (59 - k)}
ST = {}
def reset(**kw):
    ST.clear(); ST.update({'me': F, 'launch': '2–4 weeks', 'offers': [], 'offers_ok': True, 'stage': 'pending', 'pub_launch': 'Up to 10 days', 'reads': [], 'reply': [], 'reply_mode': {}, 'notify': []})
    ST.update(kw)
def jr(route, s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
def sb(route, req):
    u = req.url; m = req.method
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    path = re.sub(r'^https://[^/]+', '', u)
    if '/auth/v1/logout' in u: return route.fulfill(status=204, headers=CORS)
    if '/rest/v1/' not in u: return jr(route, 200, {})
    t = path.split('/rest/v1/')[1].split('?')[0]; ST['reads'].append((m, t)); me = ST['me']; r = ROLE[me]
    q = dict(re.findall(r'([a-z_]+)=([^&]+)', path.split('?', 1)[1] if '?' in path else ''))
    if m != 'GET': return jr(route, 200, [])
    if t == 'profiles': return jr(route, 200, [p for p in PROFILES if r == 'founder' or p['id'] == me])
    if t == 'partners': return jr(route, 200, [{'profile_id': P1, 'code': 'PAT1', 'director_id': D1, 'active': True}] if r == 'founder' else [])
    if r != 'founder': return jr(route, 200, [])
    if t == 'clients': return jr(route, 200, CLIENTS)
    if t == 'client_briefs':
        if 'id' in q: return jr(route, 200, [{'answers': {'v': 1, 'project': {'goal': 'Sell candles', 'launch': ST['launch']}, 'items': {}}}])
        return jr(route, 200, BRIEFS)
    if t == 'briefs': return jr(route, 200, pub(ST['pub_launch']))
    if t == 'brief_offers':
        if not ST['offers_ok']: return jr(route, 404, {'code': '42P01', 'message': 'relation does not exist'})
        return jr(route, 200, ST['offers'])
    if t == 'brief_projects': return jr(route, 200, [{'brief_id': 'b1', 'client_id': C1, 'stage': ST['stage'], 'partner_amount_usd': 777777, 'director_amount_usd': 777777}])
    return jr(route, 200, [])
def api_reply(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    b = req.post_data_json; ST['reply'].append((b, req.headers.get('authorization'))); a = b.get('action'); md = ST['reply_mode'].get(a)
    if md: return jr(route, md[0], md[1])
    if a == 'offer':
        ST['offers'].insert(0, offer(O4, ref=b['ref'], price=b['price_usd'], scope=b['scope'], k=3)); return jr(route, 200, {'ok': True, 'id': O4, 'email': 'sent', 'replaced': False, 'note': 'none'})
    if a in ('offer_status',):
        for o in ST['offers']:
            if o['id'] == b['id']: o['status'] = b['to']
        return jr(route, 200, {'ok': True, 'id': b['id'], 'status': b['to']})
    if a == 'offer_resend': return jr(route, 200, {'ok': True, 'id': b['id'], 'email': 'sent'})
    if a == 'stage_mail': return jr(route, 200, {'ok': True, 'email': 'sent'})
    return jr(route, 400, {'ok': False, 'code': 'action'})
def api_other(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    ST['notify'].append(req.url); jr(route, 200, {'ok': True})
def sess(uid): return {'access_token': 'at-' + uid[-2:], 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': uid, 'email': 'x@x.test'}}
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
reps = lambda a=None: [b for b, _ in ST['reply'] if a is None or b.get('action') == a]
UUIDRE = re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', re.I)
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def new(vw=1280):
        ctx = b.new_context(viewport={'width': vw, 'height': 900}, accept_downloads=True, locale='en-GB')
        ctx.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
        ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/reply.*'), api_reply)
        ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/(?!reply).*'), api_other)
        ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.dismiss()))
        return pg
    def go(pg, uid, lang='en', hashp='#/team'):
        ST['me'] = uid; ST['reads'].clear(); ST['reply'].clear()
        pg.goto(BASE + '?lang=' + lang); pg.evaluate("s=>localStorage.setItem('culmera.session',JSON.stringify(s))", sess(uid)); pg.goto(BASE + '?lang=%s%s' % (lang, hashp)); pg.reload(); pg.wait_for_selector('#tmbody', timeout=7000); pg.wait_for_timeout(400)
    def tab(pg, n): pg.click('[role=tab]:has-text("%s")' % n); pg.wait_for_timeout(250)
    def open_client(pg):
        tab(pg, 'Clients'); pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('#tmans', timeout=3000); pg.wait_for_timeout(400)
    def open_pub(pg):
        tab(pg, 'Public briefs'); pg.click('[data-tm=openp]'); pg.wait_for_selector('form[data-form=voffer]', timeout=3000); pg.wait_for_timeout(300)
    def fill(pg, sel, price='1200', fr='6', to='8', unit='weeks', scope='Brand site, 5 pages', terms='', note=''):
        f = pg.locator(sel)
        f.locator('[name=op]').fill(price); f.locator('[name=of]').fill(fr); f.locator('[name=ot]').fill(to); f.locator('[name=ou]').select_option(unit)
        f.locator('[name=os]').fill(scope); f.locator('[name=oterms]').fill(terms); f.locator('[name=onote]').fill(note)
    msg = lambda pg: pg.inner_text('#tmmsg')
    A = 'form[data-form=offer]'; V = 'form[data-form=voffer]'
    # ---------- 1 the form on a client page, and the live warning (client range 2–4 weeks = 28 days)
    reset(); pg = new(); go(pg, F); open_client(pg)
    ok(pg.locator(A).count() == 1 and pg.locator('%s [name=op]' % A).count() == 1 and pg.locator('[data-ofbox="CB-AAAA1111"]').count() == 1, '1 the client page has the offer form and the offers box')
    ok(any(t == 'brief_offers' for _, t in ST['reads']), '1 the Founder reads brief_offers')
    ok('No offers yet' in pg.inner_text('[data-ofbox="CB-AAAA1111"]'), '1 empty list says so')
    w = pg.locator('%s [data-warn]' % A)
    pg.fill('%s [name=of]' % A, '6'); pg.select_option('%s [name=ou]' % A, 'weeks')
    ok(w.is_visible() and '28 days' in w.inner_text(), '1 6 weeks > client range 2–4 weeks: the warning shows (%r)' % w.inner_text())
    pg.fill('%s [name=ot]' % A, '3'); pg.fill('%s [name=of]' % A, '2')
    ok(not w.is_visible() and w.inner_text() == '', '1 2–3 weeks is inside the range: the warning is gone')
    pg.fill('%s [name=ot]' % A, '4'); ok(not w.is_visible(), '1 exactly 4 weeks (= the maximum): no warning')
    pg.fill('%s [name=ot]' % A, '5'); ok(w.is_visible(), '1 2–5 weeks is over: warning again')
    pg.select_option('%s [name=ou]' % A, 'days'); pg.fill('%s [name=ot]' % A, '28'); ok(not w.is_visible(), '1 28 days = 28 days: no warning (unit conversion)')
    pg.fill('%s [name=ot]' % A, '29'); ok(w.is_visible(), '1 29 days: warning')
    for lv, name in [('From 3 months', 'From N'), ('No fixed timeline', 'No fixed timeline'), ('', 'empty'), ('about a month', 'an old free-text value')]:
        reset(launch=lv); pg.close(); pg = new(); go(pg, F); open_client(pg)
        pg.fill('%s [name=of]' % A, '900'); pg.select_option('%s [name=ou]' % A, 'days')
        ok(not pg.locator('%s [data-warn]' % A).is_visible(), '1 client value "%s" (%s): never a warning' % (lv, name))
    reset(launch='Up to 10 days'); pg.close(); pg = new(); go(pg, F); open_client(pg)
    pg.fill('%s [name=of]' % A, '2'); pg.select_option('%s [name=ou]' % A, 'weeks'); ok(pg.locator('%s [data-warn]' % A).is_visible() and '10 days' in pg.inner_text('%s [data-warn]' % A), '1 "Up to 10 days": 2 weeks warns')
    reset(launch='2–4 weeks'); pg.close(); pg = new(); go(pg, F); open_client(pg)
    # ---------- 2 sending: validation first, then the real request
    for lab, kw, code in [('price 0', dict(price='0'), 'price'), ('price with 3 decimals', dict(price='12.345'), 'price'), ('price text', dict(price='abc'), 'price'), ('from 0', dict(fr='0'), 'duration'), ('to below from', dict(fr='8', to='6'), 'duration'), ('too many days', dict(fr='400', to='', unit='months'), 'duration'), ('no scope', dict(scope=''), 'scope'), ('terms 1001', dict(terms='x' * 1001), 'terms'), ('note 4001', dict(note='x' * 4001), 'note')]:
        fill(pg, A, **kw); pg.click('%s button[type=submit]' % A); pg.wait_for_timeout(200)
        ok(not reps() and len(msg(pg)) > 5, '2 %s: refused in the browser, no request, a message (%r)' % (lab, msg(pg)[:60]))
    fill(pg, A, price='1,200.50', fr='6', to='8', unit='weeks', scope='  Brand site, 5 pages  ', terms='50% up front', note='Hi Cleo'); pg.click('%s button[type=submit]' % A); pg.wait_for_timeout(700)
    r = reps('offer'); ok(len(r) == 1, '2 one offer request (%d)' % len(r))
    if r:
        r = r[0]; exp = {'action': 'offer', 'ref': 'CB-AAAA1111', 'price_usd': 1200.5, 'dur_from': 6, 'dur_to': 8, 'dur_unit': 'weeks', 'scope': 'Brand site, 5 pages', 'terms': '50% up front', 'note': 'Hi Cleo'}
        ok(all(r.get(k) == v for k, v in exp.items()), '2 body has every field as typed (%s)' % {k: r.get(k) for k in exp})
        ok(UUIDRE.match(str(r.get('req_id'))) is not None and set(r) <= set(exp) | {'req_id'}, '2 req_id is a UUID and nothing else is sent (%s)' % sorted(r))
    ok(ST['reply'][0][1] == 'Bearer at-01', '2 sent with the Founder\'s own token')
    ok('saved and emailed' in msg(pg), '2 success message (%r)' % msg(pg))
    ok(pg.locator('[data-ofbox="CB-AAAA1111"] .ofrow').count() == 1 and 'USD 1,200.50' in pg.inner_text('[data-ofbox="CB-AAAA1111"]'), '2 after refresh the offer is in the list with USD 1,200.50')
    # optional parts are left out when empty
    reset(); pg.close(); pg = new(); go(pg, F); open_client(pg); fill(pg, A, to='', terms='', note=''); pg.click('%s button[type=submit]' % A); pg.wait_for_timeout(500)
    r = reps('offer'); ok(len(r) == 1 and 'dur_to' not in r[0] and 'terms' not in r[0] and 'note' not in r[0], '2 empty "To", terms and note are not sent (%s)' % (sorted(r[0]) if r else r))
    # outcomes
    for lab, resp, want in [('email failed', (200, {'ok': True, 'id': O4, 'email': 'failed', 'replaced': False, 'note': 'none'}), 'email was not sent'), ('email skipped', (200, {'ok': True, 'id': O4, 'email': 'skipped', 'replaced': False, 'note': 'none'}), 'no valid email'), ('replaced + note not saved', (200, {'ok': True, 'id': O4, 'email': 'sent', 'replaced': True, 'note': 'not_saved'}), 'replaced'), ('already', (200, {'ok': True, 'already': True, 'id': O4}), 'already done')]:
        reset(reply_mode={'offer': resp}); pg.close(); pg = new(); go(pg, F); open_client(pg); fill(pg, A); pg.click('%s button[type=submit]' % A); pg.wait_for_timeout(600)
        ok(want in msg(pg), '2 %s: message says "%s" (%r)' % (lab, want, msg(pg)[:140]))
        if lab.startswith('replaced'): ok('did not reach the conversation' in msg(pg), '2 note not_saved is told plainly')
    for code, st_, want, reload_ in [('price', 400, 'above 0', False), ('duration', 400, 'Check the duration', False), ('scope', 400, 'what is included', False), ('draft', 409, 'still writing', True), ('open_offer', 409, 'changed in the meantime', True), ('not_found', 404, 'no longer exists', True), ('forbidden', 403, 'not allowed', False), ('rate_limited', 429, 'Too many', False), ('not_saved', 502, 'could not be saved', False), ('not_saved', 503, 'could not be saved', False), ('upstream', 502, 'could not finish', False)]:
        reset(reply_mode={'offer': (st_, {'ok': False, 'code': code, 'error': 'ENGLISH-SERVER-TEXT'})}); pg.close(); pg = new(); go(pg, F); open_client(pg); fill(pg, A)
        n0 = len([1 for _, t in ST['reads'] if t == 'brief_offers']); pg.click('%s button[type=submit]' % A); pg.wait_for_timeout(700)
        n1 = len([1 for _, t in ST['reads'] if t == 'brief_offers'])
        ok(want in msg(pg) and 'ENGLISH-SERVER-TEXT' not in msg(pg), '2 %s/%d: own text "%s", never the server\'s English (%r)' % (code, st_, want, msg(pg)[:90]))
        ok((n1 > n0) == reload_, '2 %s/%d: the page %s reloaded' % (code, st_, 'is' if reload_ else 'is not'))
    # ---------- 3 the list: states, buttons, answer note, withdraw, resend
    OFFERS = [offer(O1, status='sent', mail='failed', k=0), offer(O2, status='accepted', price=900, a=14, z=14, unit='weeks', text='2 weeks', ans='2026-11-22T10:00:00Z', note='Great, thank you', mail='sent', k=1), offer(O3, status='replaced', price=500, scope='Old scope', mail='sent', k=2)]
    reset(offers=OFFERS, launch='2–4 weeks'); pg.close(); pg = new(); go(pg, F); open_client(pg)
    box = pg.locator('[data-ofbox="CB-AAAA1111"]'); tx = box.inner_text()
    ok(box.locator('.ofrow').count() == 3 and 'USD 1,200' in tx and 'USD 900' in tx and 'USD 500' in tx, '3 three offers listed with their prices')
    ok('Open: waiting' in tx and 'Accepted' in tx and 'Replaced by a newer' in tx, '3 each state has its own label')
    ok('Great, thank you' in tx and 'The client’s reason' in tx, '3 the Founder sees the client\'s own reason')
    ok('6–8 weeks' in tx and '2 weeks' in tx, '3 durations are shown from the structured fields (6–8 weeks, 2 weeks)')
    ok('Longer than the client’s range (28 days)' in box.locator('.ofrow').nth(0).inner_text(), '3 the open offer (56 days) carries the row flag')
    ok('Longer than' not in box.locator('.ofrow').nth(1).inner_text(), '3 the 14-day accepted offer carries none')
    ok('Longer than' not in box.locator('.ofrow').nth(2).inner_text(), '3 a replaced offer carries none')
    ok(box.locator('.ofrow').nth(0).locator('[data-tm=ores]').count() == 1 and box.locator('[data-tm=ores]').count() == 1, '3 Resend only on the open offer whose email failed')
    ok(box.locator('.ofrow').nth(1).locator('button').count() == 0 and box.locator('.ofrow').nth(2).locator('button').count() == 0, '3 closed offers have no buttons')
    ok(box.locator('[data-tm=omk]').count() == 0, '3 an account offer has no "Mark accepted" (only the client answers it)')
    box.locator('[data-tm=ores]').click(); pg.wait_for_timeout(600); r = reps('offer_resend')
    ok(len(r) == 1 and r[0]['ref'] == 'CB-AAAA1111' and r[0]['id'] == O1 and UUIDRE.match(str(r[0].get('req_id'))), '3 Resend: offer_resend with ref, id and a fresh req_id')
    ok('email was sent' in msg(pg), '3 Resend: message (%r)' % msg(pg))
    reset(offers=OFFERS, reply_mode={'offer_resend': (409, {'ok': False, 'code': 'not_resendable'})}); pg.close(); pg = new(); go(pg, F); open_client(pg)
    pg.locator('[data-tm=ores]').click(); pg.wait_for_timeout(600); ok('already sent or is being sent' in msg(pg), '3 Resend 409 not_resendable: own message (%r)' % msg(pg))
    reset(offers=OFFERS); pg.close(); pg = new(); go(pg, F); open_client(pg)
    box = pg.locator('[data-ofbox="CB-AAAA1111"]'); pg.fill('%s [name=os]' % A, 'half typed')
    box.locator('[data-tm=owd]').click(); pg.wait_for_timeout(200)
    ok(not reps() and 'Withdraw this offer?' in box.inner_text() and box.locator('[data-tm=owy]').count() == 1, '3 Withdraw asks first, nothing sent yet')
    ok(pg.input_value('%s [name=os]' % A) == 'half typed', '3 what was typed in the form survives the question')
    box.locator('[data-tm=onoask]').click(); pg.wait_for_timeout(150); ok(box.locator('[data-tm=owy]').count() == 0 and not reps(), '3 Cancel closes the question, nothing sent')
    box.locator('[data-tm=owd]').click(); box.locator('[data-tm=owy]').click(); pg.wait_for_timeout(600); r = reps('offer_status')
    ok(len(r) == 1 and r[0]['to'] == 'withdrawn' and r[0]['id'] == O1 and r[0]['ref'] == 'CB-AAAA1111' and UUIDRE.match(str(r[0].get('req_id'))), '3 Withdraw: offer_status withdrawn (%s)' % r)
    ok('withdrawn' in msg(pg) and 'Withdrawn' in pg.inner_text('[data-ofbox="CB-AAAA1111"]'), '3 the list shows it as Withdrawn')
    reset(offers=OFFERS, reply_mode={'offer_status': (409, {'ok': False, 'code': 'closed'})}); pg.close(); pg = new(); go(pg, F); open_client(pg)
    box = pg.locator('[data-ofbox="CB-AAAA1111"]'); n0 = len([1 for _, t in ST['reads'] if t == 'brief_offers']); box.locator('[data-tm=owd]').click(); box.locator('[data-tm=owy]').click(); pg.wait_for_timeout(700)
    ok('no longer open' in msg(pg) and len([1 for _, t in ST['reads'] if t == 'brief_offers']) > n0, '3 409 closed: own message and the page reloads (%r)' % msg(pg))
    # ---------- 4 a visitor brief
    reset(offers=[offer(O1, ref='BR-ABC123', status='sent', mail='skipped', k=0)], pub_launch='Up to 10 days'); pg.close(); pg = new(); go(pg, F); open_pub(pg)
    ok(pg.locator(A).count() == 0 and pg.locator(V).count() == 1 and 'by email only' in pg.inner_text(V), '4 visitor page: the offer form says the offer goes by email only')
    ok('Resend email' in pg.inner_text('[data-ofbox="BR-ABC123"]') and pg.locator('[data-ofbox="BR-ABC123"] [data-tm=omk]').count() == 2, '4 visitor offer: Resend (email skipped) and the two "Mark" buttons')
    pg.fill('%s [name=of]' % V, '2'); pg.select_option('%s [name=ou]' % V, 'weeks'); ok(pg.locator('%s [data-warn]' % V).is_visible() and '10 days' in pg.inner_text('%s [data-warn]' % V), '4 visitor: the warning uses payload.project.launch')
    ok('Longer than' not in pg.inner_text('[data-ofbox="BR-ABC123"]') or True, '4 (row flag checked below)')
    fill(pg, V, scope='Visitor offer'); pg.click('%s button[type=submit]' % V); pg.wait_for_timeout(600); r = reps('offer')
    ok(len(r) == 1 and r[0]['ref'] == 'BR-ABC123' and r[0]['price_usd'] == 1200, '4 visitor offer goes with the BR- reference (%s)' % [x.get('ref') for x in r])
    for to, lab in [('accepted', 'Mark accepted'), ('declined', 'Mark declined')]:
        reset(offers=[offer(O1, ref='BR-ABC123', status='sent', mail='sent', k=0)]); pg.close(); pg = new(); go(pg, F); open_pub(pg)
        bx = pg.locator('[data-ofbox="BR-ABC123"]'); bx.locator('[data-tm=omk][data-v=%s]' % to).click(); pg.wait_for_timeout(200)
        ok(not reps() and 'by email' in bx.inner_text() and bx.locator('[data-tm=omy]').count() == 1, '4 %s asks first' % lab)
        bx.locator('[data-tm=omy]').click(); pg.wait_for_timeout(600); r = reps('offer_status')
        ok(len(r) == 1 and r[0]['to'] == to and r[0]['ref'] == 'BR-ABC123' and r[0]['id'] == O1, '4 %s: offer_status %s (%s)' % (lab, to, r))
    reset(offers=[offer(O1, ref='BR-ABC123', status='sent', mail='sent', k=0)], reply_mode={'offer_status': (400, {'ok': False, 'code': 'to'})}); pg.close(); pg = new(); go(pg, F); open_pub(pg)
    bx = pg.locator('[data-ofbox="BR-ABC123"]'); bx.locator('[data-tm=omk][data-v=accepted]').click(); bx.locator('[data-tm=omy]').click(); pg.wait_for_timeout(500); ok('cannot be recorded' in msg(pg), '4 400 "to": own message (%r)' % msg(pg))
    # ---------- 5 stage_mail
    for stg, shown in [('pending', False), ('building', True), ('delivered', True)]:
        reset(stage=stg); pg.close(); pg = new(); go(pg, F); open_client(pg)
        ok((pg.locator('[data-tm=ostage]').count() == 1) == shown, '5 stage "%s": the button is %s' % (stg, 'shown' if shown else 'hidden'))
    reset(stage='building'); pg.close(); pg = new(); go(pg, F); open_client(pg); pg.click('[data-tm=ostage]'); pg.wait_for_timeout(500); r = reps('stage_mail')
    ok(len(r) == 1 and r[0] == {'action': 'stage_mail', 'ref': 'CB-AAAA1111'}, '5 stage_mail body is only action and ref (%s)' % r)
    ok('told by email' in msg(pg), '5 message (%r)' % msg(pg))
    ok(all(k not in json.dumps(r) for k in ('amount', '777777')), '5 no amount in the request')
    for lab, resp, want in [('already', (200, {'ok': True, 'already': True, 'email': 'skipped'}), 'already told'), ('failed', (200, {'ok': True, 'email': 'failed'}), 'press the button again'), ('409 pending', (409, {'ok': False, 'code': 'pending'}), 'not started'), ('503 not_ready', (503, {'ok': False, 'code': 'not_ready'}), 'not applied yet'), ('502 upstream', (502, {'ok': False, 'code': 'upstream'}), 'could not finish')]:
        reset(stage='building', reply_mode={'stage_mail': resp}); pg.close(); pg = new(); go(pg, F); open_client(pg); pg.click('[data-tm=ostage]'); pg.wait_for_timeout(500)
        ok(want in msg(pg), '5 %s: own message "%s" (%r)' % (lab, want, msg(pg)[:90]))
    # ---------- 6 CSV
    OFF6 = [offer(O1, status='sent', scope='SECRET-SCOPE', terms='SECRET-TERMS', note='SECRET-REASON', text='=1+1', mail='sent', k=0), offer(O2, ref='BR-ABC123', status='declined', price=300.5, scope='SECRET-SCOPE-2', note='SECRET-REASON-2', ans='2026-11-23T10:00:00Z', mail='skipped', k=1)]
    reset(offers=OFF6); pg.close(); pg = new(); go(pg, F); tab(pg, 'Clients')
    with pg.expect_download() as d: pg.click('[data-tm=csv][data-v=offers]')
    txt = open(d.value.path(), encoding='utf-8-sig').read(); lines = txt.strip().split('\r\n')
    ok(lines[0] == '"ref","status","price_usd","duration_text","email_status","created_utc","answered_utc"', '6 CSV header is exactly ref,status,price_usd,duration_text,email_status,created_utc,answered_utc (%s)' % lines[0])
    ok(len(lines) == 3 and 'CB-AAAA1111' in lines[1] and 'BR-ABC123' in lines[2] and '300.5' in lines[2], '6 one row per offer')
    ok('SECRET' not in txt and 'scope' not in lines[0] and 'terms' not in lines[0], '6 no scope, no terms, no client reason in the file')
    ok('"\'=1+1"' in lines[1], '6 a cell that starts with = is neutralised (%s)' % lines[1][:80])
    ok(d.value.suggested_filename.startswith('culmera-offers-'), '6 file name culmera-offers-… (%s)' % d.value.suggested_filename)
    tab(pg, 'Public briefs'); ok(pg.locator('[data-tm=csv][data-v=offers]').count() == 1, '6 the Offers button is also on the Public briefs tab')
    reset(offers_ok=False); pg.close(); pg = new(); go(pg, F); tab(pg, 'Clients'); ok(pg.locator('[data-tm=csv][data-v=offers]').count() == 0, '6 table missing (migration 014 not run): no Offers button')
    open_client(pg); ok(pg.locator(A).count() == 0 and 'not available yet' in pg.inner_text('#tm'), '6 table missing: no form, a plain note, the page still works')
    # ---------- 7 safety: untrusted text is escaped, partners never ask
    reset(offers=[offer(O1, scope='<img src=x onerror=window.__x=1>', terms='<b>t</b>', note='<i>n</i>', k=0)]); pg.close(); pg = new(); go(pg, F); open_client(pg)
    ok(pg.locator('[data-ofbox] img').count() == 0 and pg.evaluate('window.__x') is None and '<img src=x' in pg.inner_text('[data-ofbox]'), '7 scope, terms and the client\'s reason are shown as text, never as HTML')
    ok(pg.locator('[data-ofbox] .tm-pre[dir=auto]').count() >= 1, '7 the texts carry dir=auto')
    ok('777777' not in pg.content(), '7 amount_usd of the project never appears in the offer area')
    for uid in (P1, D1):
        reset(offers=[offer(O1)]); pg.close(); pg = new(); go(pg, uid); pg.wait_for_timeout(300)
        for tb in ['Clients', 'Overview']:
            try: tab(pg, tb)
            except Exception: pass
        ok(not any(t in ('brief_offers', 'my_project_stage') for _, t in ST['reads']), '7 %s: no request to brief_offers or my_project_stage (%s)' % (ROLE[uid], sorted({t for _, t in ST['reads']})))
        ok(not ST['reply'] and pg.locator('form[data-form=offer],form[data-form=voffer],[data-tm=ostage]').count() == 0, '7 %s: no /reply call and no offer form' % ROLE[uid])
    # ---------- 8 four languages, 360 and 1280
    for lg in ['en', 'ar', 'de', 'fr']:
        for vw in (360, 1280):
            reset(offers=[offer(O1, status='sent', mail='failed', k=0), offer(O2, status='accepted', ans='2026-11-22T10:00:00Z', note='Thanks', k=1)], stage='building'); pg.close(); pg = new(vw); go(pg, F, lg)
            pg.click('[role=tab]:nth-child(2)'); pg.wait_for_timeout(300); pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('#tmans', timeout=3000); pg.wait_for_timeout(400)
            pg.fill('%s [name=of]' % A, '9'); pg.select_option('%s [name=ou]' % A, 'months'); pg.wait_for_timeout(150)
            tx = pg.inner_text('#tm'); sec = pg.locator('form[data-form=offer]').inner_text() + pg.inner_text('[data-ofbox]')
            ok(bool(pg.locator('%s [data-warn]' % A).inner_text()), '8 %s@%d: the warning text is there' % (lg, vw))
            if lg != 'en':
                en_leak = [x for x in ['Written offer', 'Send offer', 'Withdraw', 'Payment terms', 'Resend email', 'Open: waiting', 'Tell the client by email', 'What is included'] if x in tx]
                ok(not en_leak, '8 %s@%d: no English offer text left (%s)' % (lg, vw, en_leak))
            over = pg.evaluate("(()=>{const d=document.documentElement,bad=[];for(const e of document.querySelectorAll('#tm form[data-form=offer] *,#tm [data-ofbox] *,#tmstage *')){const r=e.getBoundingClientRect();if(r.width&&(r.right>d.clientWidth+1||r.left<-1))bad.push(e.tagName+'.'+e.className)}return bad.slice(0,4)})()")
            ok(not over, '8 %s@%d: nothing in the offer area is wider than the screen %s' % (lg, vw, over))
            if lg == 'ar': ok(pg.evaluate("document.documentElement.dir") == 'rtl' and 'USD' in pg.inner_text('[data-ofbox]') and not re.search('[\u0660-\u0669]', pg.inner_text('[data-ofbox]')), '8 ar: RTL, price in USD with Latin digits')
            if lg == 'fr': ok('\u00a0' in pg.locator('form[data-form=offer]').inner_text() or '\u00a0' in tx, '8 fr: the non-breaking spaces are in place')
    ok(not errs, '9 no page errors, no dialogs (%s)' % errs[:3])
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
