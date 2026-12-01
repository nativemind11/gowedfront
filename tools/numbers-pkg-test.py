#!/usr/bin/env python3
"""Founder numbers + ready packages test (mock Supabase + mock /api/reply). Was cut from offer-founder-test.py. Original docstring: Phase 4B (FOUNDER side) test: offer form, live warning, list, withdraw / resend / mark answered, stage_mail, CSV, roles, 4 languages (mock Supabase + mock /api/reply).
The REAL database rules and the real back end are NOT touched here.
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 3; python3 tools/offer-founder-test.py; kill $(cat /tmp/srv.pid))"""
import json, re, sys, datetime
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
    ST.clear(); ST.update({'bp': [], 'me': F, 'launch': '2–4 weeks', 'offers': [], 'offers_ok': True, 'stage': 'pending', 'pub_launch': 'Up to 10 days', 'reads': [], 'reply': [], 'reply_mode': {}, 'notify': []})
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
    if t == 'brief_projects': return jr(route, 200, ST['bp'])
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

    NOW = datetime.datetime.utcnow(); LAST = (NOW.replace(day=1) - datetime.timedelta(days=3))
    iso = lambda d: d.strftime('%Y-%m-%dT12:00:00Z')
    def oa(i, bid, price, when): return {**offer(i, price=price, status='accepted', ans=iso(when)), 'brief_id': bid, 'brief_ref': None}
    BP = [{'brief_id': 'b1', 'client_id': C1, 'stage': 'delivered', 'partner_amount_usd': 100, 'director_amount_usd': 50, 'updated_at': iso(NOW)},
          {'brief_id': 'b2', 'client_id': C1, 'stage': 'delivered', 'partner_amount_usd': None, 'director_amount_usd': None, 'updated_at': iso(LAST)},
          {'brief_id': 'b3', 'client_id': C1, 'stage': 'building', 'partner_amount_usd': None, 'director_amount_usd': None, 'updated_at': iso(NOW)}]
    OFS = [oa(O1, 'b1', 800, NOW), oa(O2, 'b2', 300, LAST)]
    def cell(pg, row, col):
        return pg.locator('.fnums tbody tr:has-text("%s") td' % row).nth(col).inner_text().strip()
    for lang in ('en', 'ar'):
        reset(bp=BP, offers=OFS); pg = new(); go(pg, F, lang)
        ok(pg.locator('.fnums table').count() == 1, '%s numbers table is on the overview' % lang)
        if lang == 'en':
            ok(cell(pg, 'Projects delivered', 0) == '1' and cell(pg, 'Projects delivered', 1) == '1' and cell(pg, 'Projects delivered', 2) == '2', 'en delivered: 1 this month, 1 last month, 2 all time (got %s/%s/%s)' % tuple(cell(pg, 'Projects delivered', i) for i in range(3)))
            ok('800' in cell(pg, 'Delivered income', 0) and '300' in cell(pg, 'Delivered income', 1) and '1,100' in cell(pg, 'Delivered income', 2), 'en income: 800 / 300 / 1,100 (got %s)' % [cell(pg, 'Delivered income', i) for i in range(3)])
            ok('150' in cell(pg, 'Commissions', 0) and '150' in cell(pg, 'Commissions', 2), 'en commissions 150 this month and all time (got %s)' % [cell(pg, 'Commissions', i) for i in range(3)])
            ok('950' in cell(pg, 'after commissions', 2) and '650' in cell(pg, 'after commissions', 0), 'en income after commissions 650 this month / 950 all (got %s)' % [cell(pg, 'after commissions', i) for i in range(3)])
            ok('2 / 1000' in pg.inner_text('#tmbody') and pg.locator('progress[value="2"]').count() == 1, 'en goal line shows 2 / 1000 with a progress bar')
            ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'en no sideways scroll at 1280')
        else:
            ok('أرقامك' in pg.inner_text('#tmbody') and cell(pg, 'مشاريع اتسلّمت', 2) == '2', 'ar numbers heading and delivered count 2')
        pg.close()
    # 360 px, no sideways scroll
    reset(bp=BP, offers=OFS); pg = new(360); go(pg, F, 'ar')
    ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'ar no sideways scroll at 360 (scrollWidth %s)' % pg.evaluate('document.documentElement.scrollWidth')); pg.screenshot(path='/tmp/nums360.png', full_page=False); pg.close()
    reset(bp=BP, offers=OFS); pg = new(); go(pg, F, 'en'); pg.screenshot(path='/tmp/nums1280.png', full_page=True); pg.close()
    # no offers table: income 0 and a note
    reset(bp=BP, offers=[], offers_ok=False); pg = new(); go(pg, F)
    ok(cell(pg, 'Delivered income', 2).replace('USD', '').strip() == '0' and 'not available yet' in pg.inner_text('.fnums + p + progress + p'), 'no offers table: income 0 and the note shows'); pg.close()
    # non-founder never sees the numbers
    reset(bp=BP, offers=OFS); pg = new(); go(pg, D1)
    ok(pg.locator('.fnums').count() == 0 and 'Your numbers' not in pg.inner_text('#tmbody'), 'director does not see the founder numbers'); pg.close()
    # ---------- packages
    for lang in ('en', 'ar'):
        reset(bp=BP, offers=[]); pg = new(); go(pg, F, lang); tab(pg, 'Clients' if lang == 'en' else 'العملاء')
        pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('#ct-offer', timeout=4000); pg.click('#ct-offer'); pg.wait_for_selector(A, timeout=3000)
        ok(pg.locator('%s .pkgchip' % A).count() == 5, '%s five package chips inside the offer form' % lang)
        pg.click('%s .pkgchip:has-text("Company website")' % A); f = pg.locator(A)
        ok(f.locator('[name=op]').input_value() == '300' and f.locator('[name=of]').input_value() == '1' and f.locator('[name=ot]').input_value() == '2' and f.locator('[name=ou]').input_value() == 'weeks' and len(f.locator('[name=os]').input_value()) > 20 and f.locator('[name=oterms]').input_value() == '', '%s Company website fills price 300, 1-2 weeks, scope; terms stay empty' % lang)
        ok(pg.locator('%s .pkgchip[aria-pressed=true]' % A).count() == 1, '%s the chosen chip is marked' % lang)
        f.locator('[name=op]').fill('350')
        pg.click('%s .pkgchip:has-text("Online store")' % A)
        ok(f.locator('[name=op]').input_value() == '800' and f.locator('[name=of]').input_value() == '3', '%s picking another package replaces the values' % lang)
        f.locator('[name=op]').fill('750.50'); f.locator('[name=os]').fill(f.locator('[name=os]').input_value() + ' Extra: logo.')
        f.locator('button[type=submit]').click(); pg.wait_for_timeout(900)
        r = reps('offer')
        ok(len(r) == 1 and r[0]['price_usd'] == 750.5 and r[0]['dur_from'] == 3 and r[0]['dur_to'] == 4 and r[0]['dur_unit'] == 'weeks' and r[0]['scope'].endswith('Extra: logo.') and 'terms' not in r[0], '%s the edited package is what is sent (nothing sent before Send)' % lang)
        pg.close()
    # a chip alone sends nothing
    reset(bp=BP, offers=[]); pg = new(); go(pg, F); tab(pg, 'Clients'); pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('#ct-offer'); pg.click('#ct-offer'); pg.wait_for_selector(A)
    pg.click('%s .pkgchip' % A); pg.wait_for_timeout(300); ok(len(reps()) == 0, 'picking a package sends nothing'); pg.close()
    # visitor offer form has the chips too
    reset(bp=BP, offers=[]); pg = new(); go(pg, F); open_pub(pg)
    ok(pg.locator('%s .pkgchip' % V).count() == 5, 'visitor offer form has the 5 packages'); pg.close()
    ok(not errs, 'no page errors: %s' % errs[:3])
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
