#!/usr/bin/env python3
"""Browser test for the project status PER BRIEF and the TWO commissions (migration 016).
MOCK Supabase, no real network or keys. The mock imitates what the database returns AFTER migration-016-brief-projects.sql:
  Founder  -> brief_projects (read + upsert on brief_id), base tables; changing a brief status resets its project (the SQL trigger).
  Partner  -> view partner_projects: one row per project, ONLY the Partner's commission, no brief id.
  Director -> view director_projects: one row per project, ONLY the Director's commission.
It proves: the Founder sets a stage and the two amounts on the SELECTED brief; Partner and Director each see only their own commission;
a rejected brief is "Not going ahead"; nothing starts before the brief is Agreed; nobody else gets a control; and the page still works
when migration 016 (and 009) are NOT applied yet.
The real rules are proven by the back end's `npm run test:rls` (tests 11.1 and 16.1).
Run:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 1; python3 tools/project-test.py; kill $(cat /tmp/srv.pid))"""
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
    def row(n): return pg.locator('#tmlist tbody tr:has-text("%s")' % n).inner_text()
    def head(): return [h.strip().lower() for h in pg.locator('#tmlist thead th').all_inner_texts()]
    nowrites = lambda: [c for c in calls if c[0] not in ('GET', 'OPTIONS')]

    # ---------------- PARTNER: only HIS commission, one line per project ----------------
    go(P1); tab('Clients'); h = head()
    ok(h[:3] == ['client', 'project status', 'amount (usd)'], 'partner: status and amount columns come right after the client name: %s' % h)
    r1 = row('Cleo One'); r2 = row('Cara Two')
    ok('Project 1' in r1 and 'Project 2' in r1 and 'Website delivered' in r1 and 'Not going ahead' in r1, 'partner: a client with two briefs shows two projects, the rejected one "Not going ahead": %r' % r1)
    ok('$450.50' in r1 and '$200' not in r1 and 'Director' not in r1, 'partner: sees HIS commission only (450.50), never the Director\'s 200')
    ok('will be transferred to you' in r1, 'partner: the message says the amount goes to him')
    ok('Website in progress' in r2 and '$' not in r2 and 'transferred' not in r2, 'partner: a project still being built shows no amount and no message')
    ok('Gina' not in txt('#tmbody') and '$999' not in pg.inner_text('body'), 'partner: nothing of another partner\'s clients')
    ok(any('partner_projects' in c[1] for c in calls) and not any('brief_id' in c[1] for c in calls if 'partner_projects' in c[1]), 'partner reads partner_projects and never asks for a brief id')
    ok(not nowrites() and pg.locator('#tm select, #tm [data-form], #tm button[type=submit]').count() == 0, 'partner: writes nothing, no project control')

    # ---------------- DIRECTOR: only HIS commission ----------------
    go(D1); tab('Clients'); h = head()
    ok(h[:3] == ['client', 'project status', 'amount (usd)'], 'director: status and amount columns come right after the client name: %s' % h)
    r1 = row('Cleo One'); r5 = row('Dirk Five'); r2 = row('Cara Two')
    ok('$200.00' in r1 and '$450' not in r1 and 'will be transferred to you.' in r1, 'director: the partner\'s client shows the DIRECTOR amount (200), not the Partner\'s 450.50')
    ok('$1,200.00' in r5 and 'will be transferred to you.' in r5, 'director: his own direct client: amount and message')
    ok('Website in progress' in r2 and '$' not in r2, 'director: building client has no amount')
    ok('Gina' not in txt('#tmbody'), 'director: nothing of another group')
    ok(not nowrites() and pg.locator('[data-form=proj]').count() == 0, 'director: writes nothing, no project form')
    pg.click('tr:has-text("Cleo") [data-tm=openc]'); w(400)
    ok(pg.locator('[data-form=proj]').count() == 0 and pg.locator('#pjs').count() == 0, 'director client page: no project status form')
    ok('$450' not in pg.inner_text('#tm'), 'director client page: the Partner amount is nowhere')

    # ---------------- FOUNDER: both commissions, per selected brief ----------------
    go(F); tab('Clients'); h = head()
    ok('project status' in h and 'amount (usd)' not in h, 'founder: status column in the list: %s' % h)
    r1 = row('Cleo One')
    ok('Website delivered' in r1 and 'Partner' in r1 and '$450.50' in r1 and 'Director' in r1 and '$200.00' in r1 and 'Not going ahead' in r1, 'founder list: both commissions, one line per project: %r' % r1)
    ok('transferred' not in r1, 'founder list: no "transferred to you" message')
    ok('Not started' in row('Gina Three'), 'founder list: a submitted brief is "Not started"')
    ok('Agreed, not started' in row('Direct Dan'), 'founder list: an agreed brief with no work yet is "Agreed, not started"')
    pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('[data-form=proj]', timeout=3000); w(200)
    ok(pg.locator('#pjs option').all_inner_texts() == ['Not started', 'Website in progress', 'Website delivered'], 'founder: three stages in the select')
    ok(pg.locator('[data-form=proj]').get_attribute('data-id') == B1 and pg.locator('[data-form=proj]').get_attribute('data-cid') == C1, 'founder: the form belongs to the selected brief (b1)')
    ok(pg.input_value('#pjs') == 'delivered' and pg.input_value('#pja') == '450.5' and pg.input_value('#pjd') == '200' and pg.locator('#pjw').is_visible(), 'founder: the form shows the stage and BOTH amounts')
    ok('Partner’s commission' in txt('#pjw') and 'Director’s commission' in txt('#pjw'), 'founder: the two fields are named Partner and Director')
    pg.select_option('#pjs', 'building'); w(100); ok(not pg.locator('#pjw').is_visible(), 'founder: the amount boxes hide when the stage is not "delivered"')
    pg.select_option('#pjs', 'delivered'); w(100); ok(pg.locator('#pjw').is_visible(), 'founder: ... and come back for "delivered"')
    n0 = len(posts)
    for fld in ('#pja', '#pjd'):
        pg.fill('#pja', '450.5'); pg.fill('#pjd', '200')
        for bad in ('', 'abc', '-5', '12.345', '1e5', '12 000'):
            pg.fill(fld, bad); pg.click('[data-form=proj] button[type=submit]'); w(150)
            ok(len(posts) == n0 and 'Enter the amount' in txt('#tmmsg'), 'founder: %s %r is refused before anything is sent' % (fld, bad))
    pg.fill('#pja', '1,250.5'); pg.fill('#pjd', '300'); pg.click('[data-form=proj] button[type=submit]'); w(500)
    ok(len(posts) == n0 + 1, 'founder: one write')
    path, hd, bd = posts[-1]
    ok('brief_projects?on_conflict=brief_id' in path and 'merge-duplicates' in hd.get('prefer', ''), 'founder: an upsert on brief_projects by brief_id')
    ok(bd == {'brief_id': B1, 'client_id': C1, 'stage': 'delivered', 'partner_amount_usd': 1250.5, 'director_amount_usd': 300}, 'founder: body is brief_id, client_id, stage and BOTH amounts: %s' % bd)
    ok('Saved.' in txt('#tmmsg'), 'founder: "Saved."')
    pg.select_option('#pjs', 'building'); pg.click('[data-form=proj] button[type=submit]'); w(400)
    ok(posts[-1][2] == {'brief_id': B1, 'client_id': C1, 'stage': 'building', 'partner_amount_usd': None, 'director_amount_usd': None}, 'founder: moving back to "in progress" sends both amounts null: %s' % posts[-1][2])
    pg.select_option('#pjs', 'delivered'); pg.fill('#pja', '450.5'); pg.fill('#pjd', '200'); pg.click('[data-form=proj] button[type=submit]'); w(400)

    # the rejected brief of the same client: its own project, closed, no form, nothing can start
    pg.click('[data-tm=bpick][data-v="' + B1B + '"]'); w(300)
    ok(pg.locator('[data-form=proj]').count() == 0 and 'Not going ahead' in txt('#tm') and 'only after the brief is “Agreed”' in txt('#tm'), 'founder: the rejected brief shows "Not going ahead" and no project form')
    ok('Project 2' in txt('#tm'), 'founder: the rejected brief is numbered Project 2')
    pg.click('[data-tm=bpick][data-v="' + B1 + '"]'); w(300)
    ok(pg.locator('[data-form=proj]').count() == 1, 'founder: back on the agreed brief the form is there again')

    # a client owned by a Director: only the Director field. A direct client: no field, a clear sentence.
    pg.click('[data-tm=back]'); w(200); pg.click('tr:has-text("Dirk") [data-tm=openc]'); pg.wait_for_selector('[data-form=proj]', timeout=3000)
    ok(pg.locator('#pjd').count() == 1 and pg.locator('#pja').count() == 0, 'founder: a Director\'s own client has only the Director\'s field')
    pg.click('[data-tm=back]'); w(200); pg.click('tr:has-text("Direct Dan") [data-tm=openc]'); pg.wait_for_selector('[data-form=proj]', timeout=3000)
    ok(pg.locator('#pjd').count() == 0 and pg.locator('#pja').count() == 0, 'founder: a direct client has no commission field')
    pg.select_option('#pjs', 'delivered'); w(100); ok('no commission to enter' in txt('#pjw'), 'founder: ... and the form says why')
    pg.click('[data-form=proj] button[type=submit]'); w(400)
    ok(posts[-1][2] == {'brief_id': B4, 'client_id': C4, 'stage': 'delivered', 'partner_amount_usd': None, 'director_amount_usd': None}, 'founder: a direct client can still be marked delivered, both amounts null: %s' % posts[-1][2])

    # a submitted (not agreed) brief: no form, the reason
    pg.click('[data-tm=back]'); w(200); pg.click('tr:has-text("Gina") [data-tm=openc]'); w(500)
    ok(pg.locator('[data-form=proj]').count() == 0 and 'only after the brief is “Agreed”' in txt('#tm'), 'founder: a brief that is not Agreed cannot start a project (no form, the reason)')
    pg.click('[data-tm=back]'); w(200)
    ok(not errs, 'no page errors: %s' % errs)

    # ---------------- the brief leaves "Agreed": the project goes back to "Not started", both amounts are cleared ----------------
    pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('[data-form=bstatus]', timeout=3000)
    ok('goes back to “Not started”' in txt('[data-form=bstatus]'), 'founder: the status form warns that the project resets')
    pg.select_option('#bs', 'in_review'); pg.click('[data-form=bstatus] button[type=submit]'); w(500)
    ok(BP[B1] == {'stage': 'pending', 'pa': None, 'da': None}, 'the database trigger (mock) cleared the project')
    ok(pg.locator('[data-form=proj]').count() == 0 and 'Not started' in txt('#tm'), 'founder: the page shows "Not started" and no form right away (no reload needed)')
    pg.select_option('#bs', 'won'); pg.click('[data-form=bstatus] button[type=submit]'); w(500)
    pg.wait_for_selector('[data-form=proj]', timeout=3000)
    ok(pg.input_value('#pjs') == 'pending' and not pg.locator('#pjw').is_visible() and pg.input_value('#pja') == '' and pg.input_value('#pjd') == '', 'founder: agreed again: "Not started", the old amounts are gone (not shown, not sent)')
    pg.select_option('#pjs', 'delivered'); pg.fill('#pja', '450.5'); pg.fill('#pjd', '200'); pg.click('[data-form=proj] button[type=submit]'); w(400)
    ok(BP[B1] == {'stage': 'delivered', 'pa': 450.5, 'da': 200}, 'founder: typed again by hand')
    pg.click('[data-tm=back]'); w(200)

    # ---------------- what the Founder set is what the others see (each their own number) ----------------
    BP[B1] = {'stage': 'delivered', 'pa': 1250.5, 'da': 300}
    go(P1); tab('Clients'); ok('$1,250.50' in row('Cleo One') and '$300' not in row('Cleo One'), 'partner sees HIS new amount only')
    go(D1); tab('Clients'); ok('$300.00' in row('Cleo One') and '$1,250' not in row('Cleo One'), 'director sees HIS new amount only')
    go(P2); tab('Clients'); ok('Gina Three' in txt('#tmlist') and 'Not started' in row('Gina Three'), 'the other partner sees his own client')
    ok('Cleo' not in txt('#tmbody'), 'the other partner sees nothing of Cleo')

    # ---------------- Arabic (RTL) ----------------
    go(P1, 'ar'); tab('العملاء'); ok('حالة الطلب' in txt('#tmlist') and 'تم تسليم الموقع' in txt('#tmlist') and 'لن يتم تنفيذه' in txt('#tmlist'), 'arabic: column and statuses are translated')
    ok('سيتم تحويل هذا المبلغ إليك' in txt('#tmlist') and 'المشروع 1' in txt('#tmlist'), 'arabic: the message and "Project n"')
    ok(pg.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"), 'arabic: no sideways scroll at 1280')
    pg.set_viewport_size({'width': 360, 'height': 800}); w(200)
    ok(pg.evaluate("(()=>{const t=document.querySelector('#tmlist .tw');return t.scrollWidth>=t.clientWidth && document.documentElement.scrollWidth<=document.documentElement.clientWidth+1})()"), 'arabic 360px: the table scrolls inside its own box, the page does not')
    pg.set_viewport_size({'width': 1280, 'height': 900})
    go(F, 'ar'); tab('العملاء'); pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('[data-form=proj]', timeout=3000)
    ok('عمولة الشريك' in txt('#pjw') and 'عمولة المدير' in txt('#pjw'), 'arabic: founder form names both commissions')
    ok(pg.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"), 'arabic founder page: no sideways scroll at 1280')
    ok(not errs, 'no page errors in Arabic: %s' % errs)

    # ---------------- migration 016 NOT applied yet: the old per-client views still work ----------------
    ST['no016'] = True
    go(P1); tab('Clients'); ok('Cleo One' in txt('#tmlist') and 'Website delivered' in row('Cleo One') and '$450.50' in row('Cleo One'), 'no 016: partner page still loads with the old per-client stage and amount')
    go(D1); tab('Clients'); ok('Cleo One' in txt('#tmlist') and 'Dirk Five' in txt('#tmlist'), 'no 016: director page still loads')
    go(F); tab('Clients'); pg.click('tr:has-text("Cleo") [data-tm=openc]'); w(500)
    ok(pg.locator('[data-form=proj]').count() == 0 and 'not available yet' in txt('#tm'), 'no 016: founder sees "not available yet" instead of a form that would write nowhere')
    ST['no016'] = False
    # ---------------- migration 009 NOT applied either (old views, no project_stage) ----------------
    ST['legacy'] = True; ST['no016'] = True   # 016 needs 009, so both are missing
    go(P1); tab('Clients'); ok('Cleo One' in txt('#tmlist') and '$' not in row('Cleo One') and 'Not started' in row('Cleo One'), 'legacy 009: partner page still loads, everybody "Not started", no amount')
    ST['legacy'] = False; ST['no016'] = False
    ok(not errs, 'no page errors at the end: %s' % errs)
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
