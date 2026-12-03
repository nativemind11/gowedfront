#!/usr/bin/env python3
"""Browser test for clients WITHOUT an account (migration 018). MOCK Supabase and MOCK api, no real network or keys.
It reuses the mock of tools/project-test.py and adds the visitor briefs (Founder) and the views partner_guests / director_guests.
Run:  (python3 -m http.server 8765 >/dev/null 2>&1 &) ; sleep 1; python3 tools/guest-test.py"""
import json, os, re, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'project-test.py'), encoding='utf-8').read()
exec(src[:src.index('with sync_playwright() as p:')])
G = {'ref': 'BR-GUEST1', 'created_at': '2026-11-25T10:00:00Z', 'name': 'Gamal Guest', 'email': 'gamal@guest.test', 'company': 'GUESTCO-SECRET', 'country': 'Egypt', 'timezone': 'Africa/Cairo', 'items_count': 1,
     'payload': {'phone': '+20 100 SECRET', 'locale': 'ar', 'partner_code': 'PAT1CODE', 'project': {'intent': 'sell', 'goal': 'GUEST-GOAL'}, 'items': [{'slug': 'online-store'}]}, 'status': 'new',
     'partner_id': P1, 'code_used': 'PAT1CODE', 'stage': 'pending', 'partner_amount_usd': None, 'director_amount_usd': None, 'updated_at': '2026-11-25T10:00:00Z', 'claimed_at': None, 'claimed_brief_id': None}
G2 = dict(G, ref='BR-MOVED1', name='Mona Moved', claimed_at='2026-11-26T10:00:00Z', claimed_brief_id=B3, partner_id=None)
GS = [G, G2]; api = []; M = {'no018': False}
def sbg(route, req):
    u = req.url; m = req.method
    def j(s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
    if m != 'OPTIONS' and '/rest/v1/' in u:
        t = u.split('/rest/v1/')[1].split('?')[0]; r = ROLE[ST['me']]
        if t == 'briefs':
            if r != 'founder': return j(200, [])
            if m == 'PATCH':
                ref = re.search(r'ref=eq\.([A-Z0-9-]+)', u).group(1); x = next(g for g in GS if g['ref'] == ref); x.update(req.post_data_json); posts.append((u, {}, req.post_data_json)); return j(200, [x])
            if M['no018'] and 'partner_id' in u: return j(400, {'message': 'column does not exist'})
            return j(200, GS)
        if t in ('partner_guests', 'director_guests'):
            if M['no018']: return j(404, {})
            if t == 'partner_guests' and r == 'partner': return j(200, [{'id': 'g1', 'full_name': g['name'], 'selected_types': ['online-store'], 'created_at': g['created_at']} for g in GS if g['partner_id'] == ST['me'] and not g['claimed_at']])
            if t == 'director_guests' and r == 'director':
                gp = {p['profile_id']: p for p in PARTNERS}
                return j(200, [{'id': 'g1', 'partner_id': g['partner_id'], 'full_name': g['name'], 'selected_types': ['online-store'], 'created_at': g['created_at']} for g in GS if g['partner_id'] in gp and gp[g['partner_id']]['director_id'] == ST['me'] and not g['claimed_at']])
            return j(200, [])
        if t in ('brief_offers', 'visitor_replies', 'brief_messages', 'brief_files', 'announcements'): return j(200, [])
    return sb(route, req)
def apim(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    b = req.post_data_json; api.append((req.url, b))
    d = {'ok': True, 'results': [{'role': 'partner', 'email': 'sent'}], 'email': 'sent'}
    if req.url.endswith('/api/brief'): d = {'ok': True, 'saved': True, 'ref': 'BR-ABC234', 'notifications': {}}
    route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
SHOTS = os.environ.get('SHOTS', '/tmp/shots'); os.makedirs(SHOTS, exist_ok=True)
def sess(uid): return {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': uid, 'email': 'x@x.test'}}
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    def open_as(uid, lang='en', w=1280):
        ST['me'] = uid
        c = br.new_context(viewport={'width': w, 'height': 900}, timezone_id='Africa/Cairo', locale='en-GB')
        c.route(re.compile(r'https://[^/]*supabase\.co/.*'), sbg); c.route(re.compile(r'https://culmera-api\.vercel\.app/.*'), apim)
        c.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='text/javascript', body='window.turnstile={render:()=>1,getResponse:()=>"tok",reset:()=>{},remove:()=>{}};'))
        c.add_init_script("localStorage.setItem('culmera.session',%s);localStorage.setItem('culmera.lang','%s')" % (json.dumps(json.dumps(sess(uid))), lang))
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(BASE + '#/team'); pg.wait_for_selector('.tm-tabs'); return c, pg
    def txt(pg): return pg.inner_text('#tm')
    def tab(pg, v): pg.click('[data-tm=tab][data-v=%s]' % v); pg.wait_for_timeout(250)
    # ---- Partner and Director ----
    for uid, who in ((P1, 'partner'), (D1, 'director')):
        c, pg = open_as(uid); tab(pg, 'clients'); t = txt(pg)
        ok('Clients without an account' in t and 'Gamal Guest' in t and 'Clients with an account' in t, who + ': guest in his own section')
        ok(not any(s in t for s in ('gamal@guest.test', 'GUESTCO', '+20 100', 'GUEST-GOAL', 'Mona Moved')), who + ': no contact details, answers or moved guest')
        if who == 'director': tab(pg, 'team'); ok('Gamal Guest' in txt(pg), 'director: guest under his partner in Team')
        c.close()
    c, pg = open_as(P2); tab(pg, 'clients'); ok('Gamal Guest' not in txt(pg), 'another partner does not see him'); c.close()
    # ---- Founder ----
    c, pg = open_as(F); ok('Clients without an account' in txt(pg) and 'New requests without an account' in txt(pg), 'founder overview counts guests')
    tab(pg, 'clients'); t = txt(pg); ok('Gamal Guest' in t and 'Mona Moved' not in t and 'Pat Partner' in pg.inner_text('.g-list'), 'founder: guest section with owner')
    tab(pg, 'team'); ok('+ 1 No account' in txt(pg), 'founder: partner table counts the guest')
    tab(pg, 'clients'); pg.click('.g-list [data-tm=openp]'); pg.wait_for_selector('form[data-form=gstatus]')
    pg.click('form[data-form=gstatus] [data-v=delivered]'); pg.fill('#pja', '100'); pg.fill('#pjd', '40'); n = len(posts); pg.click('form[data-form=gstatus] button[type=submit]'); pg.wait_for_timeout(700)
    ok(len(posts) == n + 1 and posts[-1][2] == {'status': 'won', 'stage': 'delivered', 'partner_amount_usd': 100, 'director_amount_usd': 40}, 'founder saves status and two commissions: %s' % (posts[-1][2] if posts else None))
    ok(any(b and b.get('action') == 'commission_mail' and b.get('ref') == 'BR-GUEST1' for _, b in api), 'commission email asked for the guest')
    ok(pg.locator('#tmstage [data-tm=ostage]').count() == 1 and pg.locator('#tmcomm [data-tm=ocomm]').count() == 1, 'stage and commission buttons shown')
    pg.click('#tmstage [data-tm=ostage]'); pg.wait_for_timeout(500); ok(any(b and b.get('action') == 'stage_mail' and b.get('ref') == 'BR-GUEST1' for _, b in api), 'stage email asked for the guest')
    pg.select_option('#gro', P2); pg.click('form[data-form=greassign] button[type=submit]'); pg.wait_for_timeout(500); ok(posts[-1][2] == {'partner_id': P2}, 'founder moves the guest to another partner')
    pg.select_option('#gro', P1); pg.click('form[data-form=greassign] button[type=submit]'); pg.wait_for_timeout(500)
    pg.click('[data-tm=back]'); tab(pg, 'clients'); ok('100' in pg.inner_text('.g-list'), 'commission shown in the list')
    tab(pg, 'overview'); ok('140' in pg.inner_text('.fnums'), 'founder numbers include the guest commissions')
    tab(pg, 'public'); ok('Has an account now' in txt(pg), 'visitor tab marks the moved guest')
    pg.click('[data-tm=openp][data-id=BR-MOVED1]'); pg.wait_for_timeout(300); ok(pg.locator('form[data-form=gstatus],form[data-form=vreply]').count() == 0 and 'created an account' in txt(pg), 'moved guest: no forms')
    c.close()
    # ---- looks, Arabic ----
    for w in (1280, 360):
        for uid, who in ((F, 'founder'), (P1, 'partner'), (D1, 'director')):
            c, pg = open_as(uid, 'ar', w); tab(pg, 'clients'); ok('عملاء بدون حساب' in txt(pg), 'ar %d %s section' % (w, who))
            ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'ar %d %s no sideways scroll' % (w, who))
            pg.screenshot(path='%s/%s-%d.png' % (SHOTS, who, w), full_page=True)
            if who == 'founder': pg.click('.g-list [data-tm=openp]'); pg.wait_for_selector('form[data-form=gstatus]'); pg.screenshot(path='%s/guest-%d.png' % (SHOTS, w), full_page=True)
            c.close()
    # ---- database not updated yet ----
    M['no018'] = True
    c, pg = open_as(F); tab(pg, 'public'); ok('Gamal Guest' in txt(pg), 'without 018 the visitor tab still works'); pg.click('[data-tm=openp][data-id=BR-GUEST1]'); pg.wait_for_timeout(300)
    ok('018' in txt(pg) and pg.locator('form[data-form=gstatus]').count() == 0, 'without 018: a clear note, no status form'); c.close()
    c, pg = open_as(P1); tab(pg, 'clients'); ok('Cleo One' in txt(pg), 'without 018 the partner page still works'); c.close(); M['no018'] = False
    # ---- the visitor: the code in the link travels with the brief ----
    c = br.new_context(); c.route(re.compile(r'https://[^/]*supabase\.co/.*'), sbg); c.route(re.compile(r'https://culmera-api\.vercel\.app/.*'), apim)
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(BASE + '?ref=pat1code'); pg.wait_for_timeout(500)
    ok(pg.evaluate("localStorage.getItem('culmera.ref')") == 'PAT1CODE', 'the partner code is remembered'); c.close(); br.close()
ok(not errs, 'no page errors %s' % errs[:3])
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
