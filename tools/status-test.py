#!/usr/bin/env python3
"""Phase 7 browser test: ONE status list per project (brief status + project stage in one choice), one colour per project.
MOCK Supabase (same mock as project-test.py). Run:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 1; python3 tools/status-test.py; kill $(cat /tmp/srv.pid))"""

import json, re, sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
calls = []; fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def U(n): return '00000000-0000-4000-8000-%012d' % n
F, D1, D2, P1, P2, C1, C2, C3, C4, C5 = [U(i) for i in range(1, 11)]
B1, B1B, B2, B3, B4, B5 = [U(i) for i in range(101, 107)]   # brief ids are UUIDs, like the real ones
ROLE = {F: 'founder', D1: 'director', D2: 'director', P1: 'partner', P2: 'partner', C1: 'client', C2: 'client', C3: 'client', C4: 'client', C5: 'client'}
NAME = {F: 'Fiona Founder', D1: 'Dana Director', D2: 'Dara Other', P1: 'Pat Partner', P2: 'Pia Partner', C1: 'Cleo One', C2: 'Cara Two', C3: 'Gina Three', C4: 'Direct Dan', C5: 'Dirk Five'}
SECRET = {C1: ('SECRETCO-1', '+49 111 SECRET', 'secret1@x.test'), C2: ('SECRETCO-2', '+49 222 SECRET', 'secret2@x.test')}
PROFILES = [{'id': i, 'full_name': NAME[i], 'email': 'p%d@x.test' % n if ROLE[i] != 'client' else (SECRET.get(i, ('', '', 'c%d@x.test' % n))[2]), 'role': ROLE[i], 'status': 'active', 'locale': 'en', 'created_at': '2026-11-%02dT10:00:00Z' % (10 + n)} for n, i in enumerate(ROLE, 1)]
PARTNERS = [{'profile_id': D1, 'code': 'DIR1CODE', 'director_id': None, 'active': True}, {'profile_id': D2, 'code': 'DIR2CODE', 'director_id': None, 'active': True},
            {'profile_id': P1, 'code': 'PAT1CODE', 'director_id': D1, 'active': True}, {'profile_id': P2, 'code': 'PIA2CODE', 'director_id': D2, 'active': False}]
def cl(i, pid, co, ph, d): return {'profile_id': i, 'partner_id': pid, 'code_used': None, 'company': co, 'country': 'Egypt', 'phone': ph, 'created_at': '2026-11-%02dT10:00:00Z' % d}
CLIENTS = [cl(C1, P1, 'SECRETCO-1', '+49 111 SECRET', 20), cl(C2, P1, 'SECRETCO-2', '+49 222 SECRET', 19), cl(C3, P2, 'Gamma', None, 18), cl(C4, None, 'Delta', None, 17), cl(C5, D1, 'Epsilon', None, 16)]
def brief(i, cid, st, ref, types, created='2026-11-01T10:00:00Z'): return {'id': i, 'ref': ref, 'client_id': cid, 'status': st, 'locale': 'en', 'selected_types': types, 'created_at': created, 'updated_at': '2026-11-02T10:00:00Z', 'submitted_at': '2026-11-02T10:00:00Z'}
BRIEFS = [brief(B1, C1, 'won', 'CB-AAAA1111', ['online-store']), brief(B1B, C1, 'rejected', 'CB-AAAA2222', ['portfolio'], '2026-11-05T10:00:00Z'),
          brief(B2, C2, 'won', 'CB-BBBB2222', ['corporate']), brief(B3, C3, 'submitted', 'CB-CCCC3333', ['portfolio']),
          brief(B4, C4, 'won', 'CB-DDDD4444', ['landing-page']), brief(B5, C5, 'won', 'CB-EEEE5555', ['landing-page'])]
ANS = {B1: {'v': 1, 'project': {'intent': 'sell', 'goal': 'Sell handmade candles online'}, 'refine': {}, 'items': {'online-store': {'text': 'ANSWER-TEXT-B1'}}}}
MEET = [{'id': 'm1', 'brief_id': B1, 'client_id': C1, 'starts_at': '2030-01-15T10:00:00+00:00', 'timezone': 'Europe/Berlin', 'duration_min': 45, 'status': 'requested', 'note': 'PRIVATE-NOTE'}]
NOTES = [{'id': 'n1', 'client_id': C1, 'brief_id': B1, 'author_id': F, 'body': 'FOUNDER-INTERNAL-NOTE', 'created_at': '2026-11-19T09:00:00Z'}]
PB = [{'key': 'about', 'sort': 10, 'title': 'CULMERA in three sentences', 'body': [{'t': 'p', 'x': 'We build things.'}]}]
ST = {'me': F}
def name(i): return NAME[i]
# project state kept by the mock: ONE row per BRIEF (stage + the two commissions typed by the Founder)
BP = {B1: {'stage': 'delivered', 'pa': 450.5, 'da': 200}, B2: {'stage': 'building', 'pa': None, 'da': None}, B5: {'stage': 'delivered', 'pa': None, 'da': 1200}}
OLD = {C1: {'stage': 'delivered', 'amount_usd': 450.5}, C2: {'stage': 'building', 'amount_usd': None}, C5: {'stage': 'delivered', 'amount_usd': 1200}}   # the pre-016 per-client rows
posts = []
ST['legacy'] = False   # migration 009 missing: the views have no project_stage column
ST['no016'] = False    # migration 016 missing: no brief_projects / partner_projects / director_projects
def pstat(bs, stage):  # the same rule as private.project_status() in the SQL
    if bs in ('lost', 'rejected', 'cancelled'): return 'closed'
    if bs in ('won', 'archived') and stage in ('building', 'delivered'): return stage
    if bs == 'won': return 'agreed'
    if bs == 'archived': return 'closed'
    return 'pending'
def projects(cid):
    bs = sorted([b for b in BRIEFS if b['client_id'] == cid and b['status'] != 'draft'], key=lambda b: (b['created_at'], b['id']))
    out = []
    for n, b in enumerate(bs, 1):
        x = BP.get(b['id'], {'stage': 'pending', 'pa': None, 'da': None}); s = pstat(b['status'], x['stage'])
        out.append({'n': n, 'b': b, 's': s, 'pa': x['pa'] if s == 'delivered' else None, 'da': x['da'] if s == 'delivered' else None})
    return out
def old_pj(cid):
    x = OLD.get(cid, {'stage': 'pending', 'amount_usd': None})
    return {'project_stage': x['stage'], 'amount_usd': x['amount_usd'] if x['stage'] == 'delivered' else None}
def best(cid):
    l = [p['s'] for p in projects(cid)]
    return 'delivered' if 'delivered' in l else 'building' if 'building' in l else 'pending'
def sb(route, req):
    u = req.url; m = req.method
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    body = None
    try: body = req.post_data_json
    except Exception: pass
    path = re.sub(r'^https://[^/]+', '', u); calls.append((m, path, body))
    def j(s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
    if '/auth/v1/logout' in u: return route.fulfill(status=204, headers=CORS)
    if '/rest/v1/' not in u: return j(200, {})
    t = path.split('/rest/v1/')[1].split('?')[0]; q = dict(re.findall(r'([a-z_]+)=([^&]+)', path.split('?', 1)[1] if '?' in path else '')); me = ST['me']; r = ROLE[me]
    if t == 'brief_projects':
        if r != 'founder' or ST['no016']: return j(404, {'message': 'relation does not exist'})
        if m == 'POST':
            posts.append((path, dict(req.headers), body)); BP[body['brief_id']] = {'stage': body['stage'], 'pa': body['partner_amount_usd'], 'da': body['director_amount_usd']}
            return j(201, [body])
        return j(200, [{'brief_id': k, 'client_id': next(b['client_id'] for b in BRIEFS if b['id'] == k), 'stage': v['stage'], 'partner_amount_usd': v['pa'], 'director_amount_usd': v['da']} for k, v in BP.items()])
    if t == 'client_briefs' and m == 'PATCH':
        bid = q['id'][3:]; x = next((b for b in BRIEFS if b['id'] == bid), None)
        if not x or r != 'founder': return j(200, [])
        x['status'] = body['status']; posts.append((path, dict(req.headers), body))
        if x['status'] not in ('won', 'archived') and bid in BP: BP[bid] = {'stage': 'pending', 'pa': None, 'da': None}   # the SQL trigger
        return j(200, [x])
    if m != 'GET': return j(200, [])
    if ST['legacy'] and 'project_stage' in u: return j(400, {'message': 'column does not exist'})
    if t == 'profiles': return j(200, [p for p in PROFILES if r == 'founder' or p['id'] == me])
    if t == 'partners': return j(200, [p for p in PARTNERS if r == 'founder' or p['profile_id'] == me])
    if t == 'playbook': return j(200, PB)
    if t == 'partner_projects':
        if ST['no016']: return j(404, {'message': 'relation does not exist'})
        if r != 'partner': return j(200, [])
        return j(200, [{'profile_id': c['profile_id'], 'n': p['n'], 'selected_types': p['b']['selected_types'], 'project_status': p['s'], 'amount_usd': p['pa'], 'created_at': p['b']['created_at']}
                       for c in CLIENTS if c['partner_id'] == me for p in projects(c['profile_id'])])
    if t == 'partner_clients':
        if r != 'partner': return j(200, [])
        out = []
        for c in CLIENTS:
            if c['partner_id'] != me: continue
            bs = [b for b in BRIEFS if b['client_id'] == c['profile_id'] and b['status'] != 'draft']
            row = {'profile_id': c['profile_id'], 'full_name': name(c['profile_id']), 'selected_types': bs[0]['selected_types'] if bs else [], 'created_at': c['created_at']}
            if 'project_stage' in u: row.update(old_pj(c['profile_id']) if ST['no016'] else {'project_stage': best(c['profile_id']), 'amount_usd': None})
            out.append(row)
        return j(200, out)
    gp = {p['profile_id']: p for p in PARTNERS}
    mine = [c for c in CLIENTS if c['partner_id'] == me or (c['partner_id'] in gp and gp[c['partner_id']]['director_id'] == me)]
    ids = {c['profile_id'] for c in mine}
    if t == 'director_team': return j(200, [{'profile_id': p['profile_id'], 'full_name': name(p['profile_id']), 'director_id': me, 'active': p['active'], 'created_at': '2026-11-01T00:00:00Z'} for p in PARTNERS if r == 'director' and p['director_id'] == me])
    if t == 'director_projects':
        if ST['no016']: return j(404, {'message': 'relation does not exist'})
        if r != 'director': return j(200, [])
        return j(200, [{'profile_id': c['profile_id'], 'partner_id': c['partner_id'], 'brief_id': p['b']['id'], 'n': p['n'], 'selected_types': p['b']['selected_types'], 'project_status': p['s'], 'amount_usd': p['da'], 'created_at': p['b']['created_at']}
                       for c in mine for p in projects(c['profile_id'])])
    if t == 'director_clients':
        rows = []
        for c in mine:
            row = {'profile_id': c['profile_id'], 'partner_id': c['partner_id'], 'full_name': name(c['profile_id']), 'created_at': c['created_at']}
            if 'project_stage' in u: row.update(old_pj(c['profile_id']) if ST['no016'] else {'project_stage': best(c['profile_id']), 'amount_usd': None})
            rows.append(row)
        return j(200, rows if r == 'director' else [])
    if t == 'director_briefs':
        rows = [b for b in BRIEFS if r == 'director' and b['client_id'] in ids]
        if 'id' in q: return j(200, [{'answers': ANS.get(b['id'], {})} for b in rows if b['id'] == q['id'][3:]])
        return j(200, rows)
    if t == 'director_meetings': return j(200, [{k: v for k, v in x.items() if k != 'note'} for x in MEET if r == 'director' and x['client_id'] in ids])
    if r != 'founder': return j(200, [])
    if t == 'clients': return j(200, CLIENTS)
    if t == 'client_briefs':
        if 'id' in q: return j(200, [{'answers': ANS.get(b['id'], {})} for b in BRIEFS if b['id'] == q['id'][3:]])
        return j(200, BRIEFS)
    if t == 'meetings': return j(200, MEET)
    if t == 'notes': return j(200, NOTES)
    return j(200, [])
def sess(uid): return {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': uid, 'email': 'x@x.test'}}

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 900}, timezone_id='Europe/Berlin', locale='en-GB'); errs = []
    ctx.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/.*'), lambda r, q: r.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body='{"ok":true}'))
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body="window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.dismiss()))
    w = lambda ms=300: pg.wait_for_timeout(ms)
    def go(uid, lang=None):
        ST['me'] = uid; calls.clear(); pg.goto(BASE)
        pg.evaluate("a=>{localStorage.setItem('culmera.session',JSON.stringify(a[0]));if(a[1])localStorage.setItem('culmera.lang',a[1]);else localStorage.removeItem('culmera.lang')}", [sess(uid), lang])
        pg.goto(BASE + '#/team'); pg.reload(); pg.wait_for_selector('#tmbody', timeout=6000); w(500)
    def tab(n): pg.click('[role=tab]:has-text("%s")' % n); w(250)
    txt = lambda s='#tm': pg.inner_text(s)
    def openc(n): pg.click('tr:has-text("%s") [data-tm=openc]' % n); pg.wait_for_selector('[data-form=status], .pjpanel', timeout=4000); w(300)
    def save(): n = len(posts); pg.click('[data-form=status] button[type=submit]'); w(600)
    def kinds(n0): return [(x[0].split('?')[0].split('/')[-1], x[2]) for x in posts[n0:]]

    go(F); tab('Clients'); openc('Cleo')
    ok(pg.locator('#st').count() == 1 and pg.locator('#bs, #pjs').count() == 0 and pg.locator('[data-form=bstatus], [data-form=proj]').count() == 0, 'founder: ONE status select, the two old ones are gone')
    groups = pg.eval_on_selector_all('#st optgroup', "g=>g.map(x=>[x.label,[...x.querySelectorAll('option')].map(o=>o.value)])")
    ok(groups == [['Before agreement', ['submitted', 'in_review', 'scheduled', 'in_discussion']], ['Project', ['agreed', 'building', 'delivered']], ['Closed', ['rejected', 'cancelled', 'archived']]], 'founder: 3 labelled groups, 10 choices: %s' % groups)
    ok(pg.input_value('#st') == 'delivered' and pg.input_value('#pja') == '450.5' and pg.input_value('#pjd') == '200' and pg.locator('#pjw').is_visible(), 'founder: a delivered project shows "delivered" and BOTH amounts')
    cards = pg.eval_on_selector_all('.pcard', "c=>c.map(x=>x.className)")
    ok(len(cards) == 2 and 'pc0' in cards[0] and 'pc1' in cards[1] and 'on' in cards[0], 'each project has its own colour class, the selected one is marked: %s' % cards)
    ok(pg.locator('.pjpanel.pc0').count() == 1 and pg.locator('h2.pcb.pc0').count() == 1, 'the panel and the answers heading carry the project colour')
    pg.select_option('#st', 'building'); w(100); ok(not pg.locator('#pjw').is_visible(), 'amount boxes hide unless "delivered"')
    pg.select_option('#st', 'delivered'); w(100); ok(pg.locator('#pjw').is_visible(), '... and come back for "delivered"')

    # bad amount: nothing is sent
    n0 = len(posts); pg.fill('#pja', 'abc'); save()
    ok(len(posts) == n0 and 'Enter the amount' in txt('#tmmsg'), 'a bad amount is refused before anything is sent')
    pg.fill('#pja', '450.5')

    # delivered with new amounts: ONE upsert, no brief PATCH (the brief is already Agreed)
    pg.fill('#pja', '500'); pg.fill('#pjd', '250'); n0 = len(posts); save()
    k = kinds(n0)
    ok(len(k) == 1 and k[0][0].startswith('brief_projects') and k[0][1] == {'brief_id': B1, 'client_id': C1, 'stage': 'delivered', 'partner_amount_usd': 500, 'director_amount_usd': 250}, 'delivered: one upsert with both amounts: %s' % k)
    ok('Saved.' in txt('#tmmsg'), '"Saved."')

    # delivered -> in progress: stage written, amounts cleared
    pg.select_option('#st', 'building'); n0 = len(posts); save(); k = kinds(n0)
    ok(len(k) == 1 and k[0][1]['stage'] == 'building' and k[0][1]['partner_amount_usd'] is None and k[0][1]['director_amount_usd'] is None, 'in progress: stage written, amounts null: %s' % k)

    # Agreed -> In review : the brief status changes, the project resets (trigger in the mock)
    pg.select_option('#st', 'in_review'); n0 = len(posts); save(); k = kinds(n0)
    ok(len(k) == 1 and k[0][0].startswith('client_briefs') and k[0][1] == {'status': 'in_review'}, 'in review: only the brief status is written: %s' % k)
    ok(BP[B1] == {'stage': 'pending', 'pa': None, 'da': None} and pg.input_value('#st') == 'in_review' and not pg.locator('#pjw').is_visible(), 'the project was reset and the page shows "In review" with no amounts')
    ok('In review' in pg.inner_text('.pcard'), 'the card shows the new status without a reload')

    # In review -> Website in progress: TWO writes in order: brief becomes won, then the stage
    pg.select_option('#st', 'building'); n0 = len(posts); save(); k = kinds(n0)
    ok(len(k) == 2 and k[0][0].startswith('client_briefs') and k[0][1] == {'status': 'won'} and k[1][0].startswith('brief_projects') and k[1][1]['stage'] == 'building', 'in progress from in review: brief -> won, then stage building: %s' % k)
    ok(pg.input_value('#st') == 'building', 'the select stays on "Website in progress"')

    # Agreed (not started): brief won, no stage row needed
    pg.select_option('#st', 'in_discussion'); save()
    pg.select_option('#st', 'agreed'); n0 = len(posts); save(); k = kinds(n0)
    ok(k[0][1] == {'status': 'won'} and all(x[1]['stage'] == 'pending' and x[1]['partner_amount_usd'] is None for x in k[1:]), 'agreed: brief becomes won; the project, if it has a row, is "pending" with no amounts: %s' % k)
    ok(pg.input_value('#st') == 'agreed', 'the select shows "Agreed, not started"')

    # Closed: rejected
    pg.select_option('#st', 'rejected'); n0 = len(posts); save(); k = kinds(n0)
    ok(len(k) == 1 and k[0][1] == {'status': 'rejected'}, 'rejected: brief status written: %s' % k)
    ok(not errs, 'no page errors: %s' % errs)

    # list: ONE pill per project, coloured row
    go(F); tab('Clients')
    r = pg.locator('#tmlist tbody tr:has-text("Cara Two")').inner_text()
    ok('Website in progress' in r and 'Agreed' not in r.replace('Agreed,', ''), 'list: one unified pill ("Website in progress"), not two: %r' % r)
    ok(pg.locator('#tmlist .pjrow.pc0').count() >= 4, 'list: rows carry the project colour')
    # the list filter uses the SAME grouped list
    fg = pg.eval_on_selector_all('[data-f=st] optgroup', "g=>g.map(x=>x.label)")
    ok(fg == ['Before agreement', 'Project', 'Closed'], 'filter: same three groups: %s' % fg)
    pg.select_option('[data-f=st]', 'building'); w(300)
    ok('Cara Two' in txt('#tmlist') and 'Gina Three' not in txt('#tmlist') and 'Dirk Five' not in txt('#tmlist'), 'filter "Website in progress" shows only the client with that project')
    pg.select_option('[data-f=st]', 'agreed'); w(300)
    ok('Direct Dan' in txt('#tmlist') and 'Cara Two' not in txt('#tmlist'), 'filter "Agreed, not started" shows only Direct Dan')
    pg.select_option('[data-f=st]', ''); w(200)
    # a submitted brief cannot show amounts or a project form
    openc('Gina'); ok(pg.input_value('#st') == 'submitted' and not pg.locator('#pjw').is_visible(), 'a submitted brief shows "Submitted"')
    # Director / Partner: no control at all
    for uid in (P1, D1):
        go(uid); tab('Clients'); ok(pg.locator('#tm select#st, #tm [data-form=status]').count() == 0, 'no status control for partner/director')

    # Arabic RTL + small screen
    go(F, 'ar'); tab('العملاء'); openc('Cleo')
    ok(pg.locator('#st optgroup').count() == 3 and 'قبل الاتفاق' in pg.inner_html('#st') and 'مغلق' in pg.inner_html('#st'), 'arabic: the three group names')
    ok(pg.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"), 'arabic 1280: no sideways scroll')
    pg.set_viewport_size({'width': 360, 'height': 800}); w(300)
    ok(pg.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"), 'arabic 360: no sideways scroll')
    pg.screenshot(path='/tmp/status-ar-360.png', full_page=False)
    ok(not errs, 'no page errors at the end: %s' % errs)
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
