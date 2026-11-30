#!/usr/bin/env python3
"""Browser test for the CHAT LOOK (js/chat.js, js/portal.js cvMsg/cvPaint, js/team.js msgLine/convBlock, css "Chat look").
MOCK Supabase and MOCK /api/*: no real network, no real keys. Languages en + ar, widths 360 + 1280.
Part A = the client's account (#cv). Part B = the Project Manager (Founder) client page (#tmconv) and the visitor page (replies list).
Part C = Partner and Director never read brief_messages and never see a bubble.
Screenshots go to $SHOTS (default /home/claude/shots/chat-*.png); LOOK at them, the checks do not replace that.
Run:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 1; python3 tools/chat-ui-test.py; kill $(cat /tmp/srv.pid))"""
import json, re, sys, os
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
SHOTS = os.environ.get('SHOTS', '/home/claude/shots'); os.makedirs(SHOTS, exist_ok=True)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
TZ = 'Africa/Cairo'
calls = []; fails = []; apis = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def iso(dt): return dt.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
NOW = datetime.now(timezone.utc)
T_NOW, T_YEST, T_OLD, T_YEAR = NOW - timedelta(minutes=1), NOW - timedelta(days=1, minutes=2), NOW - timedelta(days=5), NOW - timedelta(days=400)
HOSTILE = '<img src=x onerror="window.__x=1"><b>bold</b> مرحبا'
LONG = 'x ' * 150 + 'A' * 220
GOOD = 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc/0?context=%7b%22Tid%22%7d'
U = lambda n: '00000000-0000-4000-8000-%012d' % n
F, C1 = U(1), U(7)
def fm(i, body, at, **k): return {'id': i, 'brief_id': 'b1', 'client_id': C1, 'sender': 'founder', 'kind': 'reply', 'body': body, 'price_text': None, 'proposes_meeting': False, 'meeting_id': None, 'email_status': None, 'email_at': None, 'created_at': iso(at), **k}
def cm(i, body, at, **k): return fm(i, body, at, sender='client', **k)
MSGS = [
    fm('f0', 'Old message from last year', T_YEAR),
    cm('c0', 'Thanks, five days ago', T_OLD),
    fm('f1', HOSTILE, T_YEST, price_text='1,200 USD', email_status='sent', email_at=iso(T_YEST)),
    cm('c1', LONG, T_YEST + timedelta(minutes=5)),
    fm('f2', LONG, T_NOW - timedelta(minutes=30), email_status='failed', email_at=iso(T_NOW)),
    fm('f3', 'Call confirmed, see you', T_NOW - timedelta(minutes=20), kind='meeting_confirmed', meeting_id='m1', email_status='skipped', email_at=iso(T_NOW)),
    fm('f4', 'Please accept the invitation', T_NOW - timedelta(minutes=10), kind='meeting_invited', meeting_id='m2', email_status='sending', email_at=iso(T_NOW - timedelta(minutes=30))),
    cm('c2', 'Zed here: أنا موافق', T_NOW - timedelta(minutes=2)),
]
def meet(i, st, url=None, start=None): return {'id': i, 'brief_id': 'b1', 'client_id': C1, 'starts_at': iso(start or NOW + timedelta(days=3)), 'timezone': 'Europe/Berlin', 'duration_min': 45, 'status': st, 'note': None, 'teams_url': url, 'answered_at': None}
MEETS = [meet('m1', 'confirmed', GOOD), meet('m2', 'invited', None, NOW + timedelta(days=6))]
ST = {'role': 'client', 'me': C1, 'msgs': MSGS, 'meets': MEETS, 'briefs': [{'id': 'b1', 'ref': 'CB-ABCD1234', 'client_id': C1, 'status': 'in_discussion', 'locale': 'en', 'selected_types': ['online-store'], 'answers': {}, 'created_at': '2026-11-01T10:00:00Z', 'updated_at': '2026-11-20T10:00:00Z', 'submitted_at': '2026-11-02T10:00:00Z'}], 'vrep': [], 'pub': []}
NAMES = {F: 'Fiona Founder', C1: 'Zed Client'}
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
    t = path.split('/rest/v1/')[1].split('?')[0]; me = ST['me']; r = ST['role']
    if m != 'GET': return j(200, [])
    if t == 'profiles':
        ps = [{'id': i, 'full_name': n, 'email': 'x%d@x.test' % k, 'role': 'founder' if i == F else 'client', 'status': 'active', 'locale': 'en', 'created_at': '2026-11-01T10:00:00Z'} for k, (i, n) in enumerate(NAMES.items())]
        if r != 'founder': ps = [dict(p, role=r) for p in ps if p['id'] == me]
        return j(200, ps)
    if t == 'clients': return j(200, [{'profile_id': C1, 'partner_id': None, 'code_used': None, 'company': 'Acme', 'country': 'Egypt', 'phone': None, 'created_at': '2026-11-01T10:00:00Z'}])
    if t == 'client_briefs': return j(200, ST['briefs'] if r in ('founder', 'client') else [])
    if t == 'brief_messages': return j(200, ST['msgs'] if r in ('founder', 'client') else [])
    if t == 'meetings': return j(200, [x for x in ST['meets'] if 'status=neq.cancelled' not in u or x['status'] != 'cancelled'] if r in ('founder', 'client') else [])
    if t == 'visitor_replies': return j(200, ST['vrep'] if r == 'founder' else [])
    if t == 'briefs': return j(200, ST['pub'] if r == 'founder' else [])
    if t == 'playbook': return j(200, [])
    return j(200, [])
def api(route, req):
    try: apis.append((req.url, req.post_data_json))
    except Exception: apis.append((req.url, None))
    route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body='{"ok":true,"email":"sent"}')
def sess(uid): return {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': uid, 'email': 'x@x.test', 'user_metadata': {'full_name': NAMES.get(uid, '')}}}
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"

# everything about the bubbles, read from the page itself (geometry + computed style)
MEASURE = """(root)=>{const q=document.querySelector(root);if(!q)return null;const L=q.getBoundingClientRect(),rtl=getComputedStyle(document.documentElement).direction==='rtl';
const rows=[...q.querySelectorAll('.cvm')].map(m=>{const b=m.querySelector('.cvbub').getBoundingClientRect(),a=m.querySelector('.cva');const ar=a?a.getBoundingClientRect():null;return {me:m.classList.contains('me'),l:b.left,r:b.right,w:b.width,al:ar?ar.left:null,ar:ar?ar.right:null,av:a?a.textContent:'',avme:a?a.classList.contains('me'):null,txt:m.innerText}});
const sep=[...q.querySelectorAll('.cvday')].map(x=>x.innerText.trim());
const stamps=[...q.querySelectorAll('.cvh .note')].map(x=>x.textContent.trim());
const amt=[...q.querySelectorAll('.cvamt')].map(x=>({dir:x.getAttribute('dir'),color:getComputedStyle(x).color,t:x.textContent}));
const mail=[...q.querySelectorAll('.cvmail')].map(x=>({st:x.dataset.st,fs:parseFloat(getComputedStyle(x).fontSize),t:x.innerText.trim(),btn:!!x.querySelector('[data-tm=resend]'),h:x.getBoundingClientRect().height}));
return {rtl,L:{l:L.left,r:L.right,w:L.width},rows,sep,stamps,amt,mail,cards:q.querySelectorAll('.cvmeet').length,scrollW:document.documentElement.scrollWidth,iw:window.innerWidth,
 over:[...q.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>document.documentElement.clientWidth+1||r.left<-1)}).map(e=>e.tagName+'.'+e.className).slice(0,4)}}"""
STAMP = {'en': re.compile(r'^\d{1,2} [A-Z][a-z]+(?: \d{4})?, \d{1,2}:\d{2} [AP]M$'), 'ar': re.compile(r'^\d{1,2} [؀-ۿ]+(?: \d{4})?، \d{1,2}:\d{2} [؀-ۿ]$')}
ARDIG = re.compile(r'[٠-٩۰-۹]')

def judge(tag, d, lang, wd, who_me, who_other, expect_days, expect_cards, mail_expect=None):
    """geometry and text checks on one measured conversation"""
    rtl = d['rtl']; rows = d['rows']
    ok(d['rtl'] == (lang == 'ar'), '%s page direction is %s' % (tag, 'rtl' if lang == 'ar' else 'ltr'))
    mine = [r for r in rows if r['me']]; oth = [r for r in rows if not r['me']]
    ok(mine and oth, '%s both sides have messages (%d mine, %d other)' % (tag, len(mine), len(oth)))
    # mine on one side, the other party on the other: compare the middle of the bubbles with the middle of the list
    mid = (d['L']['l'] + d['L']['r']) / 2
    cen = lambda r: (r['al'] + r['ar']) / 2          # the avatar is always at the outer edge, so it shows the side even when a long bubble fills the row
    if rtl: side_ok = all(cen(r) < cen(o) for r in mine for o in oth)
    else: side_ok = all(cen(r) > cen(o) for r in mine for o in oth)
    ok(side_ok, '%s my bubbles are on the %s, the other party on the %s' % (tag, 'left' if rtl else 'right', 'right' if rtl else 'left'))
    ok(all(r['l'] >= d['L']['l'] - 1 and r['r'] <= d['L']['r'] + 1 for r in rows), '%s every bubble stays inside the list' % tag)
    # fixed maximum width: the two LONG messages (same text) have the same width, and none is wider than 34rem (544px) or 92% of the list
    longs = [r for r in rows if 'AAAAAAAAAA' in r['txt']]
    cap = min(544, d['L']['w'] * (1 if wd <= 480 else .92))
    ok(len(longs) >= 2 and max(r['w'] for r in longs) - min(r['w'] for r in longs) <= 1.5 and all(r['w'] <= cap + 1 for r in rows), '%s long messages share one maximum width (%s) and none exceeds %dpx' % (tag, [round(r['w']) for r in longs], cap))
    ok(all(r['av'] == (who_me if r['me'] else who_other)[0].upper() for r in rows if r['av']), '%s avatar letter = first letter of the name (%s / %s)' % (tag, who_me[0].upper(), who_other[0].upper()))
    ok(all(r['avme'] == r['me'] for r in rows), '%s my avatar is the gold one' % tag)
    ok(d['stamps'] and all(STAMP[lang].match(s) for s in d['stamps']), '%s every time is like "26 November, 12:09 AM" %s' % (tag, [s for s in d['stamps'] if not STAMP[lang].match(s)][:2]))
    ok(not any(ARDIG.search(s) for s in d['stamps'] + d['sep']), '%s only Latin digits in times and separators' % tag)
    ok(len(d['sep']) == expect_days, '%s one separator per day (%d: %s)' % (tag, len(d['sep']), d['sep']))
    word = {'en': ('Today', 'Yesterday'), 'ar': ('اليوم', 'أمس')}[lang]
    ok(word[0] in d['sep'] and word[1] in d['sep'], '%s separators say %s and %s' % (tag, *word))
    ok(any(re.search(r'\b\d{4}\b', s) for s in d['sep']), '%s an old day shows its year' % tag)
    ok(len(d['amt']) >= 1 and all(a['dir'] == 'ltr' and a['color'] == 'rgb(201, 169, 110)' for a in d['amt']) and d['amt'][0]['t'] == '1,200 USD', '%s price card: dir=ltr, gold, "1,200 USD" %s' % (tag, d['amt']))
    ok(d['cards'] == expect_cards, '%s %d meeting cards' % (tag, expect_cards))
    ok(not d['over'] and d['scrollW'] <= d['iw'], '%s no horizontal overflow (scrollWidth %d / %d) %s' % (tag, d['scrollW'], d['iw'], d['over']))

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def new_ctx(lang):
        c = b.new_context(viewport={'width': 1280, 'height': 900}, timezone_id=TZ, locale='ar-EG' if lang == 'ar' else 'en-GB')
        c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
        c.route(re.compile(r'https://culmera-api\.vercel\.app/.*'), api)
        c.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.dismiss()))
        return c, pg
    for lang in ('en', 'ar'):
        ctx, pg = new_ctx(lang)
        w = lambda ms=350: pg.wait_for_timeout(ms)
        def enter(uid, hash_, lang=lang, sel='#cv'):
            pg.goto(BASE + '?lang=%s' % lang); pg.evaluate("s=>{localStorage.setItem('culmera.session',JSON.stringify(s))}", sess(uid)); pg.goto(BASE + '?lang=%s%s' % (lang, hash_)); pg.reload(); pg.wait_for_selector(sel, timeout=7000); w(700)
        # ---------- A: the client ----------
        ST.update(role='client', me=C1, msgs=MSGS, meets=MEETS)
        for wd in (1280, 360):
            tag = 'A %s@%d client' % (lang, wd)
            pg.set_viewport_size({'width': wd, 'height': 900 if wd > 400 else 760}); enter(C1, '#/account'); pg.wait_for_selector('#cv .cvm', timeout=6000)
            d = pg.evaluate(MEASURE, '#cv'); judge(tag, d, lang, wd, 'Zed', pg.evaluate('L.cv.team'), 4, 2)
            t = pg.inner_text('#cv')
            ok('<b>bold</b>' in t and pg.locator('#cv b:text-is("bold")').count() == 0 and pg.locator('#cv img').count() == 0 and pg.evaluate('window.__x') is None, '%s a message with HTML shows as text, nothing is rendered' % tag)
            ok(pg.locator('#cv .cvm.me').count() == 3 and pg.locator('#cv .cvm:not(.me)').count() == 5, '%s 3 mine / 5 from the team' % tag)
            ok(pg.locator('#cv [data-tm=resend], #cv .cvmail').count() == 0, '%s the client never sees the email state or a resend button' % tag)
            a = pg.locator('#cv a[href^="https://teams"]'); ok(a.count() >= 1 and 'noopener' in (a.first.get_attribute('rel') or ''), '%s Teams link on the confirmed card (new tab, noopener)' % tag)
            ok(pg.locator('#cv [data-iv=accept]').count() == 1 and pg.locator('#cv [data-iv=decline]').count() == 1, '%s the invitation card has Accept and Decline' % tag)
            cards = pg.evaluate("()=>[...document.querySelectorAll('#cv .cvmeet')].map(c=>c.innerText)")
            ok('Africa/Cairo' in cards[0] and 'GMT' in cards[0], '%s meeting card shows the client time zone and the studio time (GMT+n)' % tag)
            ok(pg.locator('#cvbody').count() == 1, '%s reply form is below the conversation' % tag)
            pg.locator('#cv').screenshot(path='%s/chat-A-%s-%d.png' % (SHOTS, lang, wd)); 
            if wd == 360: pg.screenshot(path='%s/chat-A-%s-360-page.png' % (SHOTS, lang), full_page=True)
        # empty conversation + no HTML in an empty state
        ST['msgs'] = []; pg.set_viewport_size({'width': 1280, 'height': 900}); enter(C1, '#/account'); w()
        ok(pg.locator('#cv .cvm').count() == 0 and pg.locator('#cv .cvday').count() == 0, 'A %s empty conversation: no bubble, no separator' % lang)
        # ---------- B: the Project Manager ----------
        ST.update(role='founder', me=F, msgs=MSGS, meets=MEETS, vrep=[
            {'id': 'v1', 'brief_ref': 'CB-VISIT001', 'body': HOSTILE, 'price_text': '900 USD', 'proposes_meeting': False, 'email_status': 'failed', 'email_at': iso(T_NOW), 'created_at': iso(T_YEST)},
            {'id': 'v2', 'brief_ref': 'CB-VISIT001', 'body': LONG, 'price_text': None, 'proposes_meeting': False, 'email_status': 'sent', 'email_at': iso(T_NOW), 'created_at': iso(T_NOW - timedelta(minutes=3))}],
            pub=[{'ref': 'CB-VISIT001', 'created_at': iso(T_OLD), 'name': 'Vera Visitor', 'email': 'v@v.test', 'company': 'VCo', 'country': 'Egypt', 'timezone': 'Africa/Cairo', 'items_count': 1, 'payload': {'project': {'goal': 'g'}, 'items': []}, 'status': 'new'}])
        for wd in (1280, 360):
            tag = 'B %s@%d PM client page' % (lang, wd)
            pg.set_viewport_size({'width': wd, 'height': 900 if wd > 400 else 760}); calls.clear(); apis.clear(); enter(F, '#/team', sel='#tmbody')
            pg.click('[role=tab][id=tt-clients]'); w(300); pg.click('[data-tm=openc]'); pg.wait_for_selector('#tmconv .cvm', timeout=6000); w(400)
            d = pg.evaluate(MEASURE, '#tmconv'); judge(tag, d, lang, wd, 'F', 'Z', 4, 2)
            ms = {x['st']: x for x in d['mail']}
            ok(set(ms) == {'sent', 'failed', 'skipped', 'sending'} and all(x['fs'] <= 12.5 for x in d['mail']), '%s email state is a small line (<=12px) on every message of mine: %s' % (tag, sorted(ms)))
            ok(ms['failed']['btn'] and ms['skipped']['btn'] and ms['sending']['btn'] and not ms['sent']['btn'], '%s "Resend email" shows for failed / skipped / stuck sending, not for sent' % tag)
            ok(all(x['h'] < 70 for x in d['mail']), '%s the email line stays one or two short lines (%s px)' % (tag, [round(x['h']) for x in d['mail']]))
            t = pg.inner_text('#tmconv')
            ok('<b>bold</b>' in t and pg.locator('#tmconv b:text-is("bold")').count() == 0 and pg.locator('#tmconv img').count() == 0 and pg.evaluate('window.__x') is None, '%s HTML in a message is text only' % tag)
            ok(pg.locator('#tmconv .cvm.me').count() == 5 and pg.locator('#tmconv .cvm:not(.me)').count() == 3, '%s 5 mine (the Founder) / 3 from the client' % tag)
            ok('teams.microsoft.com' in pg.inner_text('#tmconv') and pg.locator('#tmconv a[href^="https://teams"]').count() >= 1, '%s the Teams link is on the confirmed card' % tag)
            n = len(apis); pg.locator('#tmconv [data-tm=resend]').first.click(); w(600)
            ok(len(apis) > n and any('/api/reply' in u for u, _ in apis[n:]) and any(isinstance(x, dict) and x.get('action') == 'resend' for _, x in apis[n:]), '%s "Resend email" calls /api/reply with action=resend %s' % (tag, [x for _, x in apis[n:]][:1]))
            pg.locator('#tmconv').screenshot(path='%s/chat-B-%s-%d.png' % (SHOTS, lang, wd))
            if wd == 360: pg.screenshot(path='%s/chat-B-%s-360-page.png' % (SHOTS, lang), full_page=True)
            # the visitor page
            tag = 'B %s@%d PM visitor page' % (lang, wd)
            pg.click('[role=tab][id=tt-public]'); w(300); pg.click('[data-tm=openp]'); pg.wait_for_selector('.cvl .cvm', timeout=6000); w(400)
            d = pg.evaluate(MEASURE, '.cvl')
            ok(d['rows'] and all(r['me'] for r in d['rows']) and len(d['rows']) == 2, '%s visitor replies: both are mine (the Founder wrote them), on one side' % tag)
            ok(all(r['av'] == 'F' or r['av'] == 'Y' or r['av'] == 'أ' or r['av'] for r in d['rows']), '%s avatar present' % tag)
            ok(d['mail'] and {x['st'] for x in d['mail']} == {'failed', 'sent'} and any(x['btn'] for x in d['mail'] if x['st'] == 'failed'), '%s visitor replies: email line, Resend only on the failed one' % tag)
            ok(len(d['sep']) == 2 and all(STAMP[lang].match(s) for s in d['stamps']), '%s visitor replies: separators and times %s' % (tag, d['stamps']))
            ok('<b>bold</b>' in pg.inner_text('.cvl') and pg.locator('.cvl b:text-is("bold")').count() == 0, '%s visitor reply with HTML shows as text' % tag)
            ok(not d['over'] and d['scrollW'] <= d['iw'], '%s no horizontal overflow %s' % (tag, d['over']))
            pg.screenshot(path='%s/chat-B-%s-%d-visitor.png' % (SHOTS, lang, wd), full_page=True)
        ctx.close()

    # ---------- C: Partner and Director never read messages and never see a bubble ----------
    ctx, pg = new_ctx('en')
    for role in ('partner', 'director'):
        ST.update(role=role, me=C1, msgs=MSGS)
        pg.goto(BASE); pg.evaluate("s=>localStorage.setItem('culmera.session',JSON.stringify(s))", sess(C1)); calls.clear(); pg.goto(BASE + '#/team'); pg.reload(); pg.wait_for_timeout(1800)
        ok(not [c for c in calls if c[0] == 'GET' and ('/brief_messages' in c[1] or '/visitor_replies' in c[1])], 'C %s: no request for brief_messages or visitor_replies' % role)
        ok(pg.locator('.cvm, .cvbub, .cvl, .cvprice, [data-tm=resend]').count() == 0, 'C %s: no bubble, price card or resend control on the page' % role)
    ctx.close()
    ok(not errs, 'no JavaScript errors or dialogs %s' % errs)
    ok(not any('service_role' in json.dumps(c, default=str) for c in calls), 'no secret key in any request')
    b.close()
print('\n%d failed' % len(fails) if fails else '\nALL PASSED'); sys.exit(1 if fails else 0)
