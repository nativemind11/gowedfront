#!/usr/bin/env python3
"""Phase 4 (CLIENT side) test: written offer card, accept / decline, follow-up bar, durations in 4 languages (mock Supabase + mock /api/notify).
The REAL database rules are proven by the back end's `npm run test:rls`; this proves what the browser does.
Run:  cd front; python3 -m http.server 8765 & S=$!; sleep 1.5; python3 tools/offer-test.py; kill $S"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
CID = 'u1'
PROF = {'id': CID, 'full_name': 'Cleo Client', 'email': 'c@x.test', 'role': 'client', 'status': 'active', 'locale': 'en', 'created_at': '2026-11-10T10:00:00Z'}
CLIENT = {'profile_id': CID, 'partner_id': None, 'code_used': None, 'company': 'Acme', 'country': 'Egypt', 'phone': None, 'created_at': '2026-11-12T10:00:00Z'}
OID = '11111111-1111-4111-8111-111111111111'
def offer(i, status='sent', price=1200, unit='weeks', a=42, z=56, scope='Brand site, 5 pages', terms='', note='', text='BOGUS'):
    return {'id': i, 'price_usd': price, 'duration_text': text, 'dur_unit': unit, 'dur_min_days': a, 'dur_max_days': z, 'scope': scope, 'terms': terms, 'status': status, 'answer_note': note, 'created_at': '2026-11-20T10:00:%02dZ' % (int(i[:2], 16) % 60)}
S = {}
def reset(**kw):
    S.clear(); S.update({'status': 'in_review', 'offers': [], 'offers_mode': 'ok', 'stage': '', 'patch_mode': 'rows', 'patches': [], 'urls': [], 'notify': []})
    S.update(kw)
def sb(route, req):
    u = req.url; m = req.method
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    def j(s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
    if '/rest/v1/' not in u: return j(200, {})
    path = re.sub(r'^https://[^/]+', '', u); t = path.split('/rest/v1/')[1].split('?')[0]; S['urls'].append(path)
    if t == 'profiles': return j(200, [PROF])
    if t == 'clients': return j(200, [CLIENT])
    if t == 'client_briefs': return j(200, [{'id': 'b1', 'ref': 'CB-OFFR0001', 'client_id': CID, 'status': S['status'], 'locale': 'en', 'answers': {}, 'selected_types': [], 'created_at': '2026-11-13T10:00:00Z', 'updated_at': '2026-11-13T10:00:00Z', 'submitted_at': '2026-11-13T10:00:00Z'}])
    if t == 'my_project_stage': return j(200, [{'stage': S['stage'], 'brief_id': 'b1', 'amount_usd': 777777}] if S['stage'] and 'brief_id=eq.b1' in u else [])
    if t == 'brief_offers':
        if S['offers_mode'] == '404': return j(404, {'code': '42P01', 'message': 'relation does not exist'})
        if S['offers_mode'] == 'abort': return route.abort()
        if m == 'GET': return j(200, S['offers'])
        if m == 'PATCH':
            try: body = req.post_data_json or {}
            except Exception: body = {}
            S['patches'].append((path, body)); pm = S['patch_mode']
            if pm == 'abort': return route.abort()
            if pm == '401': return j(401, {'message': 'JWT expired'})
            if pm == 'empty': return j(200, [])
            oid = re.search(r'id=eq\.([^&]+)', path).group(1); r = next((x for x in S['offers'] if x['id'] == oid and x['status'] == 'sent'), None)
            if not r: return j(200, [])
            r['status'] = body['status']; r['answer_note'] = body.get('answer_note', '')
            return j(200, [r])
    return j(200, [])
def notify(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    try: S['notify'].append(req.post_data_json)
    except Exception: pass
    route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body='{"ok":true,"sent":1}')
def other(route, req): route.fulfill(status=200 if req.method != 'OPTIONS' else 204, headers={**CORS, 'content-type': 'application/json'}, body='{"ok":true}')
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
SESS = {'access_token': 'at-client', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': CID, 'email': 'c@x.test'}}
def strip(s): return re.sub('[\u2066\u2069]', '', s).replace('\u00a0', ' ')
def offers_called(): return [x for x in S['notify'] if x.get('event') == 'offer']
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def page(lang='en', w=1280):
        c = b.new_context(viewport={'width': w, 'height': 900}, locale='en-GB', timezone_id='Europe/Berlin')
        c.add_init_script("try{localStorage.setItem('culmera.lang','%s');localStorage.setItem('culmera.session',%s)}catch(e){}" % (lang, json.dumps(json.dumps(SESS))))
        c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
        c.route(re.compile(r'https://culmera-api\.vercel\.app/.*'), other)
        c.route(re.compile(r'https://culmera-api\.vercel\.app/api/notify'), notify)
        c.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.dismiss()))
        return pg
    def open_(pg):
        pg.goto(BASE + '#/account'); pg.reload(); pg.wait_for_selector('#cv', timeout=7000); pg.wait_for_timeout(900)
    def tr_idx(pg): return pg.evaluate("[...document.querySelectorAll('#pgt .tl li')].findIndex(x=>x.getAttribute('aria-current')==='step')")
    # A no offers: no section, no heading
    reset(); pg = page(); open_(pg)
    ok(pg.inner_text('#of').strip() == '' and pg.locator('#ofh').count() == 0 and pg.locator('.ofc').count() == 0, 'A no offer: no offer section and no heading')
    ok(tr_idx(pg) == 1, 'A status in_review: the bar is at step 2 (Under review)')
    # B migration missing: hidden silently
    reset(offers_mode='404'); pg = page(); open_(pg)
    ok(pg.inner_text('#of').strip() == '' and pg.locator('#of [role=alert]').count() == 0, 'B table missing (404): section hidden, no error shown')
    ok(pg.locator('#pgt .tl').count() == 1, 'B the bar still shows')
    # C connection lost: message + Retry, Retry works
    reset(offers_mode='abort', offers=[offer(OID)]); pg = page(); open_(pg)
    ok(pg.locator('#of [role=alert]').count() == 1 and pg.locator('#of [data-of=retry]').count() == 1, 'C connection lost: message with Retry')
    S['offers_mode'] = 'ok'; pg.click('#of [data-of=retry]'); pg.wait_for_timeout(800)
    ok(pg.locator('#of .ofc-card').count() == 1, 'C Retry loads the offer')
    # D sent offer: format, escaping, accept with confirmation, notify
    xs = 'Brand site <img src=x onerror="window.__x=1"> <b>bold</b>'
    reset(offers=[offer(OID, scope=xs)]); pg = page(); open_(pg)
    t = pg.inner_text('#of')
    ok('USD 1,200' in strip(t), 'D price shown as USD 1,200: %r' % t[:140].replace('\n', ' | '))
    ok('6–8 weeks' in strip(t) and 'BOGUS' not in t, 'D duration built from the fields (6–8 weeks), not from duration_text')
    ok(pg.locator('#of img').count() == 0 and pg.locator('#of b').count() == 0 and '<img' in t and pg.evaluate('window.__x') is None, 'D the scope is shown as text (esc), nothing injected')
    ok('Payment terms' not in t, 'D empty terms: no empty section')
    ok(tr_idx(pg) == 2, 'D open offer: the bar is at step 3 (Offer)')
    pg.click('#of [data-of=accept]'); pg.wait_for_timeout(300)
    ok(len(S['patches']) == 0 and 'Accept this offer for' in strip(pg.inner_text('#of')) and 'USD 1,200' in strip(pg.inner_text('#of')), 'D Accept asks first, the price is in the question, nothing sent yet')
    pg.click('#of [data-of=back]'); pg.wait_for_timeout(200)
    ok(len(S['patches']) == 0 and pg.locator('#of [data-of=accept]').count() == 1, 'D Back sends nothing')
    pg.click('#of [data-of=accept]'); pg.click('#of [data-of=accept-yes]'); pg.wait_for_timeout(1200)
    ok(len(S['patches']) == 1 and 'status=eq.sent' in S['patches'][0][0] and S['patches'][0][1] == {'status': 'accepted'}, 'D exactly one PATCH: only status=accepted, guarded by status=eq.sent: %s' % (S['patches'][:1],))
    ok(offers_called() == [{'event': 'offer', 'id': OID}], 'D notify(offer, id) sent once: %s' % offers_called())
    ok(pg.locator('#ofmsg[role=status]').count() == 1 and pg.evaluate("document.activeElement&&document.activeElement.id")=='ofmsg', 'D the confirmation is a status message and has the focus')
    ok(not re.search(r'\d{1,2}[/.\-]\d{1,2}|\b(20\d\d|tomorrow|today|within)\b', pg.inner_text('#ofmsg')), 'D the confirmation promises no date')
    ok('You accepted this offer' in pg.inner_text('#of') and pg.locator('#of [data-of=accept]').count() == 0, 'D after: answer recorded, no buttons')
    ok(tr_idx(pg) == 3, 'D accepted offer: the bar moves to step 4 (Offer accepted)')
    # E decline with a reason
    reset(offers=[offer(OID)]); pg = page(); open_(pg)
    pg.click('#of [data-of=decline]'); ok(pg.get_attribute('#ofnote', 'maxlength') == '1000', 'E reason box limited to 1000')
    pg.fill('#ofnote', 'Too expensive for now'); pg.click('#of [data-of=decline-yes]'); pg.wait_for_timeout(1200)
    ok(len(S['patches']) == 1 and S['patches'][0][1] == {'status': 'declined', 'answer_note': 'Too expensive for now'}, 'E PATCH: status declined + the reason only: %s' % (S['patches'][:1],))
    ok(len(offers_called()) == 1 and 'Too expensive' not in json.dumps(S['notify']), 'E notify(offer) sent once, without the reason')
    ok('Too expensive for now' in pg.inner_text('#of') and tr_idx(pg) == 1, 'E the client sees his own reason; a declined offer lifts nothing (still step 2)')
    # F the offer was withdrawn meanwhile: zero rows
    reset(offers=[offer(OID)], patch_mode='empty'); pg = page(); open_(pg)
    S['offers'][0]['status'] = 'withdrawn'
    pg.click('#of [data-of=accept]'); pg.click('#of [data-of=accept-yes]'); pg.wait_for_timeout(1200)
    ok(len(S['patches']) == 1 and 'status=eq.sent' in S['patches'][0][0] and not offers_called(), 'F zero rows: no notify, no retry (one PATCH)')
    ok('changed in the meantime' in pg.inner_text('#of') and 'Withdrawn by us' in pg.inner_text('#of'), 'F message "offer changed" and the real state is shown')
    # G 401 and offline are different messages
    reset(offers=[offer(OID)], patch_mode='401'); pg = page(); open_(pg); pg.click('#of [data-of=accept]'); pg.click('#of [data-of=accept-yes]'); pg.wait_for_timeout(900)
    t401 = pg.inner_text('#ofmsg'); ok('session ended' in t401 and pg.locator('#of [data-of=accept]').count() == 1, 'G 401: sign-in message, the offer is still open')
    reset(offers=[offer(OID)], patch_mode='abort'); pg = page(); open_(pg); pg.click('#of [data-of=accept]'); pg.click('#of [data-of=accept-yes]'); pg.wait_for_timeout(900)
    ok('No connection' in pg.inner_text('#ofmsg') and 'session ended' not in pg.inner_text('#ofmsg'), 'G offline: its own message, different from 401')
    # H the bar
    for label, kw, want in [('submitted, no offer', dict(status='submitted'), 0), ('in_review', dict(status='in_review'), 1), ('open offer', dict(offers=[offer(OID)]), 2), ('accepted offer', dict(offers=[offer(OID, 'accepted')]), 3),
                            ('status won', dict(status='won'), 3), ('stage building', dict(offers=[offer(OID, 'accepted')], stage='building'), 4), ('stage delivered', dict(offers=[offer(OID, 'accepted')], stage='delivered'), 5),
                            ('declined offer', dict(offers=[offer(OID, 'declined')]), 1)]:
        reset(**kw); pg = page(); open_(pg); ok(tr_idx(pg) == want, 'H bar %s -> step %d (got %d)' % (label, want + 1, tr_idx(pg)))
    # I the project amount never reaches the client
    reset(offers=[offer(OID, 'accepted')], stage='building'); pg = page(); open_(pg); body = pg.inner_text('body')
    ok('777777' not in body and '777,777' not in body, 'I the amount (even if a view leaked it) is not on the page')
    ok(not any('client_projects' in u or 'brief_projects' in u or 'amount_usd' in u for u in S['urls']) and any(u.startswith('/rest/v1/my_project_stage?select=stage,brief_id&brief_id=eq.b1') for u in S['urls']), 'I the browser reads only my_project_stage?select=stage,brief_id for THIS brief, never client_projects / brief_projects / amount_usd')
    ok(not any('req_id' in u or 'email_status' in u for u in S['urls'] if 'brief_offers' in u), 'I the offers query does not select req_id / email_status')
    # J durations
    def dur_rows(rows): return [offer('%02x' % (i + 1) + OID[2:], 'replaced', unit=u, a=a, z=z, text='FALLBACK') for i, (u, a, z) in enumerate(rows)]
    cases = {
     'en': ([('days', 1, 1), ('weeks', 7, 7), ('weeks', 42, 42), ('weeks', 42, 56), ('days', 1, 2), ('months', 30, 30), ('weeks', 10, 10)], ['1 day', '1 week', '6 weeks', '6–8 weeks', '1–2 days', '1 month', 'FALLBACK']),
     'ar': ([('days', 1, 1), ('days', 2, 2), ('days', 5, 5), ('days', 11, 11), ('days', 100, 100), ('months', 30, 60), ('weeks', 42, 56), ('days', 11, 20), ('months', 60, 90), ('weeks', 7, 14), ('days', 3, 10)],
            ['يوم واحد', 'يومان', '5 أيام', '11 يومًا', '100 يوم', '1–2 أشهر', '6–8 أسابيع', '11–20 يومًا', '2–3 أشهر', '1–2 أسابيع', '3–10 أيام']),
     'de': ([('days', 1, 1), ('weeks', 14, 21), ('months', 30, 30)], ['1 Tag', '2–3 Wochen', '1 Monat']),
     'fr': ([('days', 1, 1), ('weeks', 14, 21), ('months', 90, 90), ('months', 30, 60)], ['1 jour', '2–3 semaines', '3 mois', '1–2 mois'])}
    for lg, (rows, want) in cases.items():
        reset(offers=[offer('aa' + OID[2:])] + dur_rows(rows)); pg = page(lg); open_(pg)
        got = [strip(x) for x in pg.evaluate("[...document.querySelectorAll('#of .rl li .note span[dir=auto]')].map(x=>x.textContent)")]
        ok(got == want, 'J %s durations %s (got %s)' % (lg, want, got))
    reset(offers=[offer(OID, price=1200.5)]); pg = page('ar'); open_(pg)
    t = strip(pg.inner_text('#of')); ok('1,200.50' in t and 'USD' in t and re.search('[\u0660-\u0669]', t) is None, 'J ar: price with Latin digits (the currency code may come after the number in Arabic)')
    # K four languages x two widths: no overflow, no English left over
    ENG = ['What is included', 'Accept this offer', 'Decline this offer', 'Waiting for your answer', 'Duration', 'Under review', 'Offer accepted', 'Project in progress']
    for lg in ('en', 'ar', 'de', 'fr'):
        for w in (360, 1280):
            reset(offers=[offer(OID, scope='A' * 120 + ' ' + 'B' * 90, terms='Pay in two parts')], stage=''); pg = page(lg, w); open_(pg)
            ov = pg.evaluate("[...document.querySelectorAll('#of *, #pgt *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}).length")
            ok(ov == 0, 'K %s @%d: nothing in the offer card / bar goes outside the screen (%s)' % (lg, w, ov))
            if pg.evaluate('document.documentElement.scrollWidth>window.innerWidth+1'): print('NOTE %s @%d: the page itself is wider than the screen (the header menu button #mnu, also without any offer: older issue)' % (lg, w))
            if lg != 'en':
                t = pg.inner_text('#of') + pg.inner_text('#pgt'); left = [e for e in ENG if e in t]
                ok(not left, 'K %s @%d: no English left in the offer card / bar %s' % (lg, w, left))
                ok(pg.evaluate("document.documentElement.dir") == ('rtl' if lg == 'ar' else 'ltr'), 'K %s @%d: direction' % (lg, w))
    ok(not errs, 'no page errors / dialogs: %s' % errs[:3])
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
