#!/usr/bin/env python3
"""Brief v2, batch 2: smart layer test (mock /spec, mock Turnstile, mock Supabase for the signed-in client). No real network.
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & sleep 1; python3 tools/brief-v2-smart-test.py)
Optional: SHOTS=1 python3 tools/brief-v2-smart-test.py  (also writes screenshots to /home/claude/shots)"""
import json, os, re, sys
from playwright.sync_api import sync_playwright
B = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
TXT = {'en': 'I have a clinic and want patients to book and pay online, with WhatsApp reminders',
       'ar': 'لدي عيادة وأريد أن يحجز المرضى ويدفعوا إلكترونيًا مع تذكير عبر واتساب',
       'fr': 'Je dirige une clinique et je veux que les patients réservent et paient en ligne, avec des rappels WhatsApp',
       'de': 'Ich betreibe eine Klinik und möchte, dass Patienten online buchen und bezahlen, mit WhatsApp-Erinnerungen'}
SHOTS = bool(os.environ.get('SHOTS')); FAST = bool(os.environ.get('FAST'))
res = []
def ok(c, m): print(('PASS ' if c else 'FAIL ') + m); res.append(bool(c))

class Spec:
    """mock for /api/spec. mode: ok | off | busy | 429 | 500 | empty | badjson | timeout"""
    def __init__(self, mode='ok', lines=None, s=' with a smart ending'):
        self.mode = mode; self.lines = lines if lines is not None else ['Patients book and pay online', 'Reminders by WhatsApp']; self.s = s; self.reqs = []
    def __call__(self, route, req):
        if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        try: j = req.post_data_json
        except Exception: j = None
        self.reqs.append(j); draft = bool(j) and j.get('mode') == 'draft'; h = {**CORS, 'content-type': 'application/json'}
        m = self.mode
        if m == 'timeout': return  # never answered
        if m == '429': return route.fulfill(status=429, headers=h, body=json.dumps({'ok': False, 'code': 'rate_limited'}))
        if m == '500': return route.fulfill(status=500, headers=h, body='{"ok":false}')
        if m == 'badjson': return route.fulfill(status=200, headers=h, body='not json')
        if m == 'off': return route.fulfill(status=200, headers=h, body=json.dumps({'ok': True, 'lines': [], 'off': True} if draft else {'ok': True, 's': '', 'off': True}))
        if m == 'busy': return route.fulfill(status=200, headers=h, body=json.dumps({'ok': True, 'lines': [], 'busy': True} if draft else {'ok': True, 's': '', 'busy': True}))
        if m == 'empty': return route.fulfill(status=200, headers=h, body=json.dumps({'ok': True, 'lines': []} if draft else {'ok': True, 's': ''}))
        route.fulfill(status=200, headers=h, body=json.dumps({'ok': True, 'lines': self.lines} if draft else {'ok': True, 's': self.s}))
    def drafts(self): return [r for r in self.reqs if r and r.get('mode') == 'draft']
    def completes(self): return [r for r in self.reqs if r and r.get('mode') != 'draft']

briefs = []
def api_brief(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    try: briefs.append(req.post_data_json)
    except Exception: pass
    route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps({'ok': True, 'saved': True, 'ref': 'BR-ABC123', 'notifications': {'client': 'sent'}}))

def mk(b, spec, lang='en', w=1280, h=900, extra=None):
    ctx = b.new_context(viewport={'width': w, 'height': h}); errs = []
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'), api_brief)
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/spec'), spec)
    if extra: extra(ctx)
    pg = ctx.new_page(); pg.set_default_timeout(6000); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.errs = errs
    return ctx, pg

def to_step2(pg, lang='en', ref=False, clear=True):
    pg.goto(B + '?lang=' + lang)
    if clear: pg.evaluate('localStorage.clear()')
    pg.goto(B + '?lang=%s#/brief' % lang); pg.wait_for_selector('#gtext', timeout=8000)
    pg.fill('#gtext', TXT[lang]); pg.wait_for_timeout(800)
    if ref:
        for k in ('who', 'login', 'scale'):
            c = pg.locator('[data-ref^="%s|"]' % k)
            if c.count(): c.first.click(); pg.wait_for_timeout(100)
    pg.click('[data-next]'); pg.wait_for_selector('#z2', timeout=4000); pg.wait_for_timeout(200)

goal = lambda pg: pg.evaluate('GW.B.project.goal')
box = lambda pg: pg.input_value('#spt')
priv_n = lambda pg: pg.locator('.bwpriv').count()
BAD = re.compile(r'error|failed|wrong|unavailable|try again|busy|timeout|خطأ|فشل|erreur|fehler', re.I)
def msg_clean(pg): return not BAD.search(pg.inner_text('#bp'))

def fallback_case(b, mode, label, wait=900, second=None):
    """a failing /spec: the local draft must still land, silently"""
    sp = Spec(mode); ctx, pg = mk(b, sp); to_step2(pg)
    pg.click('[data-draft]'); pg.wait_for_timeout(wait)
    ok(len(sp.drafts()) == 1, label + ': one draft request was sent')
    ok('Services:' in box(pg) and '[drafted' not in box(pg), label + ': the local draft landed (hidden tails)')
    ok('[drafted by assistant]' in goal(pg), label + ': stored with the drafted tail')
    ok(msg_clean(pg), label + ': no error text shown to the client')
    if mode != 'empty': ok(priv_n(pg) == 0, label + ': smart privacy sentence is NOT shown')
    ok(not pg.locator('[data-draft]:disabled').count(), label + ': the draft button is usable again')
    n = len(sp.reqs)
    if second == 'none':
        pg.fill('#spt', ''); pg.click('[data-draft]'); pg.wait_for_timeout(500)
        ok(len(sp.reqs) == n, label + ': the second press sends NO request')
    ok(not pg.errs, label + ': no page errors ' + str(pg.errs)); ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch()

    # ---------------- 1. draft: good answer ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg, ref=True)
    ok(priv_n(pg) == 0 and pg.locator('#spriv .bwpriv').count() == 0, 'before any answer: no smart privacy sentence')
    pg.click('[data-userec]'); pg.wait_for_timeout(150)
    pg.click('[data-draft]'); pg.wait_for_timeout(700)
    d = sp.drafts(); ok(len(d) == 1, 'draft: one request')
    r = d[0] if d else {}
    st = pg.evaluate('()=>({items:Object.keys(GW.B.items),en:Object.keys(GW.B.items).map(s=>CulmeraAssist.en(s)),mods:Object.values(GW.B.items).map(i=>i.mods)})')
    ok(r.get('mode') == 'draft' and r.get('lang') == 'en', 'draft body: mode draft, lang en')
    ok(r.get('goal') == TXT['en'], 'draft body: goal is the client text only (no specs, no note)')
    ok(r.get('types') == st['items'], 'draft body: types are slugs')
    mods = r.get('mods') or []
    ok(len(mods) >= 3 and all(isinstance(m.get('name'), str) and m.get('v') in (1, 2) for m in mods) and all(re.match(r'^[A-Za-z0-9 &/\-\',+.()]+$', m['name']) for m in mods), 'draft body: mods are [{name in English, v 1/2}]')
    ok(set((r.get('answers') or {}).keys()) >= {'who', 'login'} and all(isinstance(v, str) for v in (r.get('answers') or {}).values()), 'draft body: answers from the quick questions')
    ok(r.get('notes') == [], 'draft body: notes empty at first')
    ok('Patients book and pay online' in box(pg) and '[drafted' not in box(pg), 'draft: points in the box, tail hidden')
    g = goal(pg); ok(g.count('[drafted by assistant]') == 2, 'draft: both tails stored in goal')
    ok('Assistant note' in g and g.index('Client specs') < g.index('Assistant note') and g.rstrip().split('\n')[-1].strip() != '' and g.index('Assistant note') > g.rindex('[drafted by assistant]'), 'draft: specs before the note, note last')
    ok(priv_n(pg) >= 2 and pg.locator('#bwast .bwpriv').count() == 1 and pg.locator('#spriv .bwpriv').count() == 1, 'after the first good answer: the privacy sentence shows in the card AND under Specs')
    ok('Added 2' in pg.inner_text('.bwmsg'), 'draft: "Added 2 points" message')
    # edit one point: its tail goes
    pg.fill('#spt', '\u2022 Patients book and pay online today\n\u2022 Reminders by WhatsApp'); pg.wait_for_timeout(150)
    g = goal(pg); ok(g.count('[drafted by assistant]') == 1 and 'online today' in g and 'online today [drafted' not in g, 'edited point loses its tail, the other keeps it')
    # 5(a): message cleared at the first typing
    ok('Added' not in pg.inner_text('.bwmsg'), '5a: the "Added n points" message is cleared at the first typing')
    # second press: notes carries the points, duplicates are not added again
    pg.click('[data-draft]'); pg.wait_for_timeout(700)
    d2 = sp.drafts(); ok(len(d2) == 2 and len(d2[1]['notes']) == 2 and 'Reminders by WhatsApp' in d2[1]['notes'], 'second draft request sends the existing points as notes')
    ok(box(pg).count('Reminders by WhatsApp') == 1, 'same line is not added twice')
    ok(not pg.errs, 'draft ok: no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 2. failing answers: silent local fallback ----------------
    fallback_case(b, 'off', 'off', second='none')
    fallback_case(b, 'busy', 'busy')
    fallback_case(b, '429', '429', second='none')
    fallback_case(b, '500', '500')
    fallback_case(b, 'empty', 'empty lines')
    fallback_case(b, 'badjson', 'bad json')
    if not FAST: fallback_case(b, 'timeout', 'timeout (8 s)', wait=9500)

    # ---------------- 3. privacy sentence in 4 languages, only after a good answer ----------------
    for lang in ('en', 'ar', 'fr', 'de'):
        sp = Spec('ok', lines=['Point one', 'Point two']); ctx, pg = mk(b, sp, lang=lang); to_step2(pg, lang)
        t0 = priv_n(pg); pg.click('[data-draft]'); pg.wait_for_timeout(700)
        txt = pg.evaluate("document.querySelector('#bwast .bwpriv')&&document.querySelector('#bwast .bwpriv').textContent")
        ok(t0 == 0 and priv_n(pg) == 2 and txt and len(txt) > 30, lang + ': privacy sentence only after the first good answer, in card + under Specs')
        ok(not re.search(r'supabase|vercel|anthropic|claude|openai|cloudflare|resend|github', txt or '', re.I), lang + ': no technical names in it')
        if lang == 'ar': ok(bool(re.search(r'[\u0600-\u06ff]', txt or '')), 'ar: the sentence is Arabic')
        ok(not pg.errs, lang + ': no page errors ' + str(pg.errs)); ctx.close()
    # a later "off" removes the sentence again
    sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg); pg.click('[data-draft]'); pg.wait_for_timeout(600)
    sp.mode = 'off'; pg.fill('#spt', ''); pg.click('[data-draft]'); pg.wait_for_timeout(600)
    ok(priv_n(pg) == 0, 'a later off answer removes the privacy sentence'); ctx.close()

    # ---------------- 4. local ghost completion ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg)
    fn = pg.evaluate("()=>[...document.querySelectorAll('.fxn')].map(e=>e.childNodes[0].textContent.trim())")
    a, c = fn[0], fn[2]
    pg.click('#spt'); pg.keyboard.type(a[:2]); pg.wait_for_timeout(150)
    ok(pg.locator('#spg .gs').count() == 0, 'local ghost: nothing after 2 letters')
    pg.keyboard.type(a[2]); pg.wait_for_timeout(200)
    gs = pg.evaluate("(document.querySelector('#spg .gs')||{}).textContent||''")
    ok(gs == a[3:] and pg.locator('#gadd:visible').count() == 1, 'local ghost: after 3 letters the rest of "%s" shows faint + the Add button' % a)
    ok(pg.get_attribute('#spg', 'aria-hidden') == 'true' and pg.get_attribute('#glive', 'aria-live') == 'polite' and a[3:].strip() in pg.evaluate("document.querySelector('#glive').textContent"), 'local ghost: the mirror is aria-hidden and the polite live area announces it')
    pg.keyboard.press('Tab'); pg.wait_for_timeout(200)
    ok(a in box(pg) and pg.evaluate("document.activeElement.id") == 'spt' and pg.locator('#spg .gs').count() == 0, 'Tab accepts the suggestion and keeps the focus in the box')
    ok('[completed' not in goal(pg) and len(sp.reqs) == 0, 'local ghost is NOT marked, and no /spec request')
    pg.keyboard.press('Tab'); pg.wait_for_timeout(150)
    ok(pg.evaluate("document.activeElement.id") != 'spt', 'Tab with no suggestion moves the focus as usual')
    pg.click('#spt'); pg.keyboard.press('Control+End'); pg.keyboard.press('Enter'); pg.keyboard.type(c[:3]); pg.wait_for_timeout(200)
    ok(pg.locator('#spg .gs').count() == 1, 'second ghost appears on a new point')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    ok(pg.locator('#spg .gs').count() == 0 and box(pg).endswith(c[:3]), 'Escape hides it and the typed letters stay')
    pg.keyboard.type('x'); pg.keyboard.press('Backspace'); pg.wait_for_timeout(150)
    ok(pg.locator('#spg .gs').count() == 0, 'after Escape the same word is not suggested again right away')
    pg.keyboard.press('Enter'); pg.keyboard.type(fn[1][:3]); pg.wait_for_timeout(200)
    pg.click('#gadd'); pg.wait_for_timeout(200)
    ok(fn[1] in box(pg) and pg.locator('#spg .gs').count() == 0, 'the Add button accepts it')
    ok('[completed' not in goal(pg), 'still no mark on local completions')
    # no ghost for a feature of a service that is NOT chosen
    pg.keyboard.press('Enter'); pg.keyboard.type('Zzq'); pg.wait_for_timeout(200)
    ok(pg.locator('#spg .gs').count() == 0, 'no local ghost for text that matches nothing')
    ok(not pg.errs, 'local ghost: no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 5. mirror matches the textarea (LTR, RTL, 360) ----------------
    PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'whiteSpace', 'overflowWrap', 'wordBreak', 'direction', 'textAlign', 'boxSizing', 'tabSize']
    for lang, w in (('en', 1280), ('en', 360), ('ar', 1280), ('ar', 360), ('fr', 360), ('de', 1280)):
        sp = Spec('ok'); ctx, pg = mk(b, sp, lang=lang, w=w); to_step2(pg, lang)
        fn = pg.evaluate("()=>[...document.querySelectorAll('.fxn')].map(e=>e.childNodes[0].textContent.trim())")
        pg.click('#spt')
        longtxt = ('\u2022 ' + ('long line that wraps because it is long, ' * 4)).strip()
        pg.fill('#spt', longtxt); pg.keyboard.press('End'); pg.keyboard.press('Enter'); pg.keyboard.type(fn[0][:3]); pg.wait_for_timeout(250)
        cmp = pg.evaluate('''(P)=>{const t=document.querySelector('#spt'),g=document.querySelector('#spg'),a=getComputedStyle(t),c=getComputedStyle(g),d=[];
          for(const k of P){if(a[k]!==c[k])d.push(k+': '+a[k]+' vs '+c[k])}
          const rt=t.getBoundingClientRect(),rg=g.getBoundingClientRect();
          return {d,w:[rt.width,rg.width],x:[rt.left,rg.left],y:[rt.top,rg.top],h:[rt.height,rg.height],cw:[t.clientWidth,g.clientWidth],sh:[t.scrollHeight,g.scrollHeight],gs:!!g.querySelector('.gs')}}''', PROPS)
        t = '%s@%d' % (lang, w)
        ok(not cmp['d'], t + ' mirror has the same text style as the box ' + str(cmp['d']))
        ok(abs(cmp['w'][0] - cmp['w'][1]) < 1.5 and abs(cmp['x'][0] - cmp['x'][1]) < 1.5 and abs(cmp['y'][0] - cmp['y'][1]) < 1.5 and abs(cmp['h'][0] - cmp['h'][1]) < 1.5, t + ' mirror sits exactly on the box ' + str(cmp))
        ok(abs(cmp['cw'][0] - cmp['cw'][1]) <= 1 and abs(cmp['sh'][0] - cmp['sh'][1]) <= 2, t + ' same wrapping (width and content height) ' + str(cmp['cw']) + str(cmp['sh']))
        # the faint text must sit right after the caret: compare with a Range on the textarea text drawn in the mirror (ghost span right edge inside the box)
        gp = pg.evaluate('''()=>{const g=document.querySelector('#spg'),s=g.querySelector('.gs');if(!s)return null;const r=s.getBoundingClientRect(),b=g.getBoundingClientRect();return {inside:r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1,rtl:getComputedStyle(g).direction}}''')
        ok(gp and gp['inside'], t + ' faint text stays inside the box ' + str(gp))
        if SHOTS: pg.locator('#spt').scroll_into_view_if_needed(); pg.screenshot(path='/home/claude/shots/ghost-%s-%d.png' % (lang, w))
        ok(pg.evaluate("()=>{const W=innerWidth;return ![...document.querySelectorAll('#app *')].some(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>W+1&&getComputedStyle(e).position!=='fixed'})}"), t + ' nothing in the brief goes past the screen edge')
        ok(not pg.errs, t + ' no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 6. smart ghost completion ----------------
    sp = Spec('ok', s=' for repeat visitors'); ctx, pg = mk(b, sp); to_step2(pg)
    pg.click('[data-draft]'); pg.wait_for_timeout(600)
    ok(pg.evaluate('document.querySelectorAll(".bwpriv").length>0'), 'smart on after the first good draft')
    pg.fill('#spt', ''); pg.click('#spt'); pg.keyboard.type('Zebra loyalty club'); pg.wait_for_timeout(300)
    ok(len(sp.completes()) == 0, 'smart complete: not asked before the pause')
    pg.wait_for_timeout(1000)
    cr = sp.completes()
    ok(len(cr) == 1 and cr[0].get('text') == 'Zebra loyalty club' and cr[0].get('lang') == 'en' and cr[0].get('mode') == 'complete', 'smart complete: one request after ~900 ms (mode complete, text, lang) ' + str(cr))
    ok(isinstance(cr[0].get('types'), list) and isinstance(cr[0].get('mods'), list) and isinstance(cr[0].get('prev'), list) and cr[0].get('goal') == TXT['en'], 'smart complete: body has goal, types, mods, prev') if cr else ok(False, 'smart complete body')
    gs = pg.evaluate("(document.querySelector('#spg .gs')||{}).textContent||''")
    ok(gs.strip() == 'for repeat visitors', 'smart complete: the suggestion shows faint')
    pg.keyboard.press('Tab'); pg.wait_for_timeout(200)
    ok('Zebra loyalty club for repeat visitors' in box(pg), 'smart complete: Tab accepts')
    ok('Zebra loyalty club for repeat visitors [completed by suggestion]' in goal(pg) and '[completed' not in box(pg), 'smart complete: stored with [completed by suggestion], hidden in the box')
    pg.keyboard.type(' now'); pg.wait_for_timeout(150)
    ok('[completed by suggestion]' not in goal(pg) and 'repeat visitors now' in goal(pg), 'editing that point removes the mark')
    # Escape and new typing cancel the pending request
    n = len(sp.reqs); pg.keyboard.press('Enter'); pg.keyboard.type('Quokka'); pg.wait_for_timeout(300); pg.keyboard.type('s'); pg.wait_for_timeout(1300)
    ok(len(sp.reqs) - n == 1, 'typing again restarts the pause: only ONE request for the final text')
    # the limit of 40 per session
    sp2 = Spec('ok', s=' more'); ctx2, pg2 = mk(b, sp2); to_step2(pg2); pg2.click('[data-draft]'); pg2.wait_for_timeout(600); pg2.fill('#spt', ''); pg2.click('#spt')
    for i in range(3 if FAST else 43):
        pg2.keyboard.press('Control+A'); pg2.keyboard.type('Qq%dz thing' % i); pg2.wait_for_timeout(1000)
        if pg2.locator('#spg .gs').count(): pg2.keyboard.press('Escape')
    ok(FAST or len(sp2.completes()) == 40, 'smart complete: stops at 40 requests per session (got %d)' % len(sp2.completes())); ctx2.close()
    ok(not pg.errs, 'smart complete: no page errors ' + str(pg.errs)); ctx.close()

    # smart complete: failure, off and 429 are silent
    for mode in ('500', 'off', '429', 'empty', 'busy'):
        sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg); pg.click('[data-draft]'); pg.wait_for_timeout(600)
        sp.mode = mode; pg.fill('#spt', ''); pg.click('#spt'); pg.keyboard.type('Zebra loyalty club'); pg.wait_for_timeout(1500)
        ok(pg.locator('#spg .gs').count() == 0 and msg_clean(pg) and not pg.errs, 'smart complete with %s: nothing shown, no error' % mode); ctx.close()

    # ---------------- 7. refresh keeps the draft and the points ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg); pg.click('[data-draft]'); pg.wait_for_timeout(600)
    pg.keyboard.press('Escape'); pg.click('#spt'); pg.keyboard.press('Control+End'); pg.keyboard.press('Enter'); pg.keyboard.type('Our own point'); pg.wait_for_timeout(200)
    g0 = goal(pg); pg.reload(); pg.wait_for_selector('#gtext', timeout=6000); pg.wait_for_timeout(300)
    ok(goal(pg) == g0 and TXT['en'] in goal(pg), 'after refresh: goal is exactly as before')
    pg.click('[data-next]'); pg.wait_for_selector('#z2'); pg.wait_for_timeout(200)
    ok('Patients book and pay online' in box(pg) and 'Our own point' in box(pg) and '[drafted' not in box(pg), 'after refresh: the points are back in the box, tails hidden')
    ok('[drafted by assistant]' in goal(pg), 'after refresh: tails still stored')
    ok(priv_n(pg) == 0, 'after refresh the smart sentence is off again (no answer yet in this page)')
    ok(not pg.errs, 'refresh: no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 8. chips "you may want to mention" after a draft (5b) ----------------
    sp = Spec('ok', lines=['Patients book online']); ctx, pg = mk(b, sp); to_step2(pg)
    pg.click('[data-draft]'); pg.wait_for_timeout(500)
    ok(pg.locator('#bwtop [data-topic="Languages"]').count() == 1, '5b: before any Languages line the chip is offered')
    pg.fill('#spt', '\u2022 Patients book online\n\u2022 Languages: Arabic, English'); pg.wait_for_timeout(150)
    pg.click('#spt'); pg.keyboard.press('Control+End'); pg.keyboard.type(' x'); pg.keyboard.press('Backspace'); pg.keyboard.press('Backspace'); pg.wait_for_timeout(800)
    has_lang = pg.locator('#bwtop [data-topic="Languages"]').count()
    ok(has_lang == 0, '5b: a topic the client just wrote (Languages) disappears from the chips within ~0.5 s, WITHOUT leaving the box')
    pg.click('h1, #bh'); pg.wait_for_timeout(500)
    ok(pg.locator('#bwtop [data-topic="Languages"]').count() == 0, '5b: and stays gone after leaving the box'); ctx.close()

    sp = Spec('ok', lines=['Languages: Arabic, English']); ctx, pg = mk(b, sp); to_step2(pg)
    ok(pg.locator('#bwtop [data-topic="Languages"]').count() == 1, '5b: chip offered before the draft')
    pg.click('[data-draft]'); pg.wait_for_timeout(500)
    ok(pg.locator('#bwtop [data-topic="Languages"]').count() == 0, '5b: right after a draft that wrote Languages, the chip is already gone (no lag)'); ctx.close()

    # ---------------- 9. 5d: custom text + Next ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp)
    pg.goto(B + '?lang=en'); pg.evaluate('localStorage.clear()'); pg.goto(B + '?lang=en#/brief'); pg.wait_for_selector('#gtext')
    pg.fill('#gtext', 'a system to manage a beekeeping cooperative'); pg.wait_for_timeout(800); pg.click('[data-next]'); pg.wait_for_timeout(500)
    ok(pg.locator('#z1').count() == 1 and pg.locator('#cq1').count() == 1 and pg.evaluate("document.activeElement.id") == 'cq1', '5d: Next on a custom text stays on step 1, opens the form and focuses #cq1')
    pg.click('[data-next]'); pg.wait_for_timeout(300)
    ok(pg.locator('#z1').count() == 1 and pg.locator('#z1 .fe').count() >= 1, '5d: Next again with the form empty: blocked, with a message')
    pg.fill('#cq1', 'A system for a beekeeping cooperative to track hives, harvests and member payments'); pg.wait_for_timeout(400)
    for i in range(2):
        if pg.locator('[data-cq="b"]').count(): pg.fill('[data-cq="b"]', 'Club members and visitors'); break
    pg.click('[data-next]'); pg.wait_for_timeout(600)
    ok(pg.locator('#z2').count() == 1, '5d: after the client wrote the answer, Next goes to step 2')
    ok('Outside the ready-made services' in goal(pg) or 'ready-made' in goal(pg) or pg.evaluate('!!GW.B.project.custom'), '5d: the custom request is stored')
    ok(not pg.errs, '5d: no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 10. signed-in client sends the full goal ----------------
    ST = {'br': None}; calls = []
    def sbmock(route, req):
        u = req.url; m = req.method
        if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        try: body = req.post_data_json or {}
        except Exception: body = {}
        calls.append((m, re.sub(r'^https://[^/]+', '', u), body))
        j = lambda s, d: route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
        if 'grant_type=refresh_token' in u: return j(200, {'access_token': 'at2', 'refresh_token': 'rt', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 't@example.com'}})
        if '/rest/v1/profiles' in u: return j(200, [{'full_name': 'Test Client', 'role': 'client', 'status': 'active', 'email': 't@example.com'}])
        if '/rest/v1/clients' in u: return j(200, [{'company': 'Acme', 'country': 'Egypt', 'phone': None}])
        if '/rest/v1/client_briefs' in u:
            if m == 'GET': return j(200, [ST['br']] if ST['br'] else [])
            if m == 'POST':
                ST['br'] = {'id': 'b1', 'ref': 'CB-ABCD1234', 'status': 'draft', 'answers': {}, 'selected_types': [], 'updated_at': 'x', 'submitted_at': None, **body}; ST['br']['status'] = 'draft'; return j(201, [ST['br']])
            if m == 'PATCH':
                if not ST['br']: return j(200, [])
                ST['br'].update(body)
                if body.get('status') == 'submitted': ST['br']['submitted_at'] = '2026-12-01T10:00:00Z'
                return j(200, [ST['br']])
        return j(200, [])
    SESSION = {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': 'u1', 'email': 't@example.com'}}
    sp = Spec('ok'); ctx, pg = mk(b, sp, extra=lambda c: c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sbmock))
    pg.goto(B + '?lang=en'); pg.evaluate("s=>{localStorage.clear();localStorage.setItem('culmera.session',JSON.stringify(s))}", SESSION)
    pg.goto(B + '?lang=en#/brief'); pg.wait_for_selector('#gtext', timeout=6000); pg.wait_for_timeout(500)
    ok(pg.locator('[data-p="you.name"]').count() == 0, 'client: no personal-data fields')
    pg.fill('#gtext', TXT['en']); pg.wait_for_timeout(800); pg.click('[data-next]'); pg.wait_for_selector('#z2'); pg.wait_for_timeout(300)
    pg.click('[data-userec]'); pg.click('[data-draft]'); pg.wait_for_timeout(800)
    ok('Patients book and pay online' in box(pg), 'client: the smart draft works for a signed-in client too')
    pg.click('[data-next]'); pg.wait_for_selector('#z3'); pg.wait_for_timeout(2200)
    saved = [c for c in calls if c[0] in ('POST', 'PATCH') and 'client_briefs' in c[1]]
    lastg = (saved[-1][2].get('answers') or {}).get('project', {}).get('goal', '') if saved else ''
    ok(saved and TXT['en'] in lastg and 'Client specs' in lastg and 'Patients book and pay online [drafted by assistant]' in lastg and 'Assistant note' in lastg, 'client: the auto-save carries text + Specs + note (with the drafted tail)')
    ok(not any('[object' in json.dumps(c[2]) for c in saved) and not any('privAI' in json.dumps(c[2]) for c in saved), 'client: nothing extra is saved')
    n = len(calls); pg.click('[data-send]'); pg.wait_for_timeout(1500)
    sub = [c for c in calls[n:] if c[0] == 'PATCH' and c[2].get('status') == 'submitted']
    sg = ((sub[-1][2].get('answers') or {}).get('project') or {}).get('goal', '') if sub else ''
    ok(sub and TXT['en'] in sg and 'Client specs' in sg and 'Assistant note' in sg and sg.rstrip().split('\n')[-1] != '', 'client: the SEND carries the complete goal (text, Specs, note)')
    ok(sg.index('Client specs') < sg.index('Assistant note') if sub else False, 'client: Specs come before the note')
    ok(not pg.errs, 'client: no page errors ' + str(pg.errs)); ctx.close()

    # ---------------- 11. visitor: send carries the smart lines ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp); to_step2(pg); pg.click('[data-draft]'); pg.wait_for_timeout(600)
    pg.click('[data-next]'); pg.wait_for_selector('#z3')
    pg.fill('[data-p="you.name"]', 'Sara Ali'); pg.fill('[data-p="you.email"]', 'sara@example.com'); pg.check('[data-p="you.consent"]')
    n = len(briefs); pg.click('[data-send]'); pg.wait_for_timeout(900)
    g = briefs[-1]['project']['goal'] if len(briefs) > n else ''
    ok('Reminders by WhatsApp [drafted by assistant]' in g and TXT['en'] in g, 'visitor: the send carries the smart lines with the tail so the Founder can see they were drafted')
    ok(not pg.errs, 'visitor send: no page errors ' + str(pg.errs)); ctx.close()


    # ---------------- 12. Next while a suggestion is visible; long text with a scrollbar ----------------
    for lang, w in (('en', 360), ('fr', 360), ('ar', 360)):
        sp = Spec('ok'); ctx, pg = mk(b, sp, lang=lang, w=w); to_step2(pg, lang)
        fn = pg.evaluate("()=>[...document.querySelectorAll('.fxn')].map(e=>e.childNodes[0].textContent.trim())")
        pg.click('#spt'); pg.keyboard.type(fn[0][:3]); pg.wait_for_timeout(250)
        y1 = pg.evaluate("document.querySelector('[data-next]').getBoundingClientRect().top+scrollY")
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        y2 = pg.evaluate("document.querySelector('[data-next]').getBoundingClientRect().top+scrollY")
        ok(abs(y1 - y2) < 1, '%s@%d: hiding the suggestion does not move the page (Next stays put) %s %s' % (lang, w, round(y1), round(y2)))
        pg.keyboard.press('Control+A'); pg.keyboard.type(fn[0][:3]); pg.wait_for_timeout(250)
        pg.click('[data-next]'); pg.wait_for_timeout(600)
        ok(pg.locator('#z3').count() == 1, '%s@%d: pressing Next while a suggestion is visible goes to step 3' % (lang, w))
        ok(not pg.errs, 'next+ghost: no page errors ' + str(pg.errs)); ctx.close()
    sp = Spec('ok'); ctx, pg = mk(b, sp, w=360); to_step2(pg)
    fn = pg.evaluate("()=>[...document.querySelectorAll('.fxn')].map(e=>e.childNodes[0].textContent.trim())")
    long = '\n'.join('\u2022 Point number %d with some more words to fill the line well enough' % i for i in range(1, 13)) + '\n\u2022 ' + fn[0][:3]
    pg.fill('#spt', long); pg.click('#spt'); pg.keyboard.press('Control+End'); pg.keyboard.type('x'); pg.keyboard.press('Backspace'); pg.wait_for_timeout(300)
    cmp = pg.evaluate("()=>{const t=document.querySelector('#spt'),g=document.querySelector('#spg');return {sb:t.offsetWidth-t.clientWidth-2,cw:[t.clientWidth,g.clientWidth],sh:[t.scrollHeight,g.scrollHeight],gs:!!g.querySelector('.gs')}}")
    ok(cmp['gs'] and abs(cmp['sh'][0] - cmp['sh'][1]) <= 2, 'long text at 360 (scrollbar %dpx): the mirror wraps like the box %s' % (cmp['sb'], cmp)); ctx.close()

    # ---------------- 13. currencies: only USD and EGP ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp); pg.goto(B + '?lang=en'); pg.evaluate('localStorage.clear()'); pg.goto(B + '?lang=en#/brief'); pg.wait_for_selector('#gtext')
    pg.fill('#gtext', 'We sell handmade rugs online and want customers to pay by card'); pg.wait_for_timeout(800); pg.click('[data-next]'); pg.wait_for_selector('#z2'); pg.click('[data-userec]'); pg.wait_for_timeout(300)
    t = pg.inner_text('#z2')
    ok('USD' in t and 'EGP' in t and not re.search(r'\\b(EUR|GBP|SAR|AED)\\b', t), 'currency chips: only USD and EGP (no EUR, GBP, SAR, AED)')
    ok(not pg.errs, 'currencies: no page errors'); ctx.close()

    # ---------------- 14. header at 360 and 320 in all languages: no sideways scroll ----------------
    for lang in ('en', 'ar', 'fr', 'de'):
        for w in (360, 320):
            sp = Spec('ok'); ctx, pg = mk(b, sp, lang=lang, w=w); pg.goto(B + '?lang=' + lang); pg.wait_for_timeout(600)
            ok(pg.evaluate('document.documentElement.scrollWidth') <= w, '%s@%d: the site header does not widen the page' % (lang, w)); ctx.close()

    # ---------------- 15. Arabic line among English lines: the faint text sits next to what was typed ----------------
    sp = Spec('ok'); ctx, pg = mk(b, sp, lang='ar', w=360); to_step2(pg, 'ar')
    fn = pg.evaluate("()=>[...document.querySelectorAll('.fxn')].map(e=>e.childNodes[0].textContent.trim())")
    pg.fill('#spt', '\u2022 Patients book online\n\u2022 Reminders before each visit'); pg.click('#spt'); pg.keyboard.press('Control+End'); pg.keyboard.press('Enter'); pg.keyboard.type(fn[1][:3]); pg.wait_for_timeout(300)
    ok(pg.evaluate("getComputedStyle(document.querySelector('#spt')).unicodeBidi") == pg.evaluate("getComputedStyle(document.querySelector('#spg')).unicodeBidi") == 'plaintext', 'box and mirror both decide the direction line by line')
    r = pg.evaluate("()=>{const g=document.querySelector('#spg'),s=g.querySelector('.gs'),b=g.getBoundingClientRect();if(!s)return null;const q=s.getBoundingClientRect();return {mid:(q.left+q.right)/2-(b.left+b.right)/2,right:q.right<=b.right,rtl:getComputedStyle(s).direction}}")
    ok(r and r['right'] and r['mid'] > 0, 'Arabic line among English lines: the faint text is on the right-hand side with the typed word, not on the left ' + str(r))
    ctx.close()

    b.close()
print('TOTAL', len(res), 'FAILED', res.count(False))
sys.exit(1 if res.count(False) else 0)
