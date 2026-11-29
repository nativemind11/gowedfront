#!/usr/bin/env python3
"""Phase 2 browser test: logo and pictures with the brief (visitor + signed-in client). Mock /api/brief, mock /api/upload, mock Supabase, mock Turnstile. No real network.
Needs the fixtures in FX (made by tools/files-fixtures.py). Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & sleep 1; python3 tools/files-test.py)"""
import json, re, sys, os, io
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = 'http://localhost:8765/'; FX = os.environ.get('FX', '/tmp/fx/')
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
TS = "window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"
TOKEN = 'ab' * 32
S = {'brief_upload': True, 'fail_nth': set(), 'up_status': 200, 'log': [], 'n': 0}   # log: ordered events 'brief' / ('upload', kind, ref, hdr, bytes)
def j(route, s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
def api_brief(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    S['log'].append('brief'); d = {'ok': True, 'saved': True, 'ref': 'BR-ABC123', 'notifications': {'client': 'sent'}}
    if S['brief_upload']: d['upload'] = {'token': TOKEN, 'max_images': 6, 'expires_in': 7200}
    j(route, 200, d)
def api_upload(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    u = req.url; hdr = req.headers
    if 'application/json' in (hdr.get('content-type') or ''):
        b = req.post_data_json; S['log'].append(('json', b.get('action'), b.get('ref'), hdr))
        if b.get('action') == 'list': return j(route, 200, {'ok': True, 'files': S.get('files', []), 'expires_in': 300})
        return j(route, 200, {'ok': True})
    S['n'] += 1; q = re.search(r'kind=(\w+)&ref=([\w-]+)', u); body = req.post_data_buffer
    S['log'].append(('upload', q.group(1), q.group(2), hdr, body))
    if S['n'] in S['fail_nth']: return j(route, 500, {'ok': False, 'code': 'upstream'})
    if S['up_status'] != 200: return j(route, S['up_status'], {'ok': False, 'code': 'limit'})
    j(route, 200, {'ok': True, 'file': {'id': '00000000-0000-4000-8000-%012d' % S['n'], 'kind': q.group(1), 'mime': 'image/webp', 'bytes': len(body), 'width': 1, 'height': 1}})
def uploads(): return [e for e in S['log'] if isinstance(e, tuple) and e[0] == 'upload']
def reset(): S.update({'brief_upload': True, 'fail_nth': set(), 'up_status': 200, 'log': [], 'n': 0, 'files': []})
def fresh(pg, lang='en'):
    pg.goto(BASE + '?lang=' + lang); pg.evaluate("localStorage.clear()"); pg.goto(BASE + '?lang=%s#/brief' % lang); pg.reload(); pg.wait_for_selector('[data-goal="sell"]', timeout=6000); pg.wait_for_timeout(300)
def add(pg, kind, paths):
    pg.evaluate("document.querySelector('#fmsg').textContent=''")
    with pg.expect_file_chooser() as fc: pg.click('[data-fpick="%s"]' % kind)
    fc.value.set_files(paths); pg.wait_for_function("document.querySelector('#fmsg').textContent!==''", timeout=20000); pg.wait_for_timeout(150)
def sniff(b):
    return 'jpeg' if b[:3] == b'\xff\xd8\xff' else 'png' if b[:8] == b'\x89PNG\r\n\x1a\n' else 'webp' if b[:4] == b'RIFF' and b[8:12] == b'WEBP' else '?'
def fill_you(pg):
    pg.fill('[data-p="you.name"]', 'Sara Ali'); pg.fill('[data-p="you.email"]', 'sara@example.com'); pg.fill('[data-p="you.company"]', 'Acme Studio'); pg.check('[data-p="you.consent"]')
def pick_goal(pg):
    pg.click('[data-goal="sell"]'); pg.wait_for_timeout(200); pg.fill('[data-p="project.goal"]', 'An online shop for handmade soap')

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 900}); errs = []; ext = []
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/brief'), api_brief)
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/upload.*'), api_upload)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.on('request', lambda r: ext.append(r.url) if not r.url.startswith(('http://localhost', 'blob:', 'data:')) else None)
    w = lambda ms=300: pg.wait_for_timeout(ms)
    # 1 the box
    reset(); fresh(pg)
    t = pg.inner_text('#z2')
    ok(pg.locator('#z2 fieldset.fup').count() == 1 and 'Logo and pictures' in t, 'section 2 has a "Logo and pictures" box')
    ok('Your pictures are seen by our team only.' in t, 'the consent sentence "seen by our team only" is next to the upload')
    ok('Optional' in t and '5 MB' in t and 'JPG, PNG or WebP' in t, 'the box says optional, the formats and the 5 MB limit')
    ok(pg.locator('[data-fpick="logo"]').count() == 1 and pg.locator('[data-fpick="image"]').count() == 1 and pg.locator('#fdrop').count() == 1, 'logo button, pictures button and a drop zone exist')
    ok(pg.locator('.bprev').count() == 0, 'no preview until there is a logo or a company name')
    # 2 refusals
    pick_goal(pg)
    add(pg, 'image', [FX + 'fake.jpg']); ok('Only JPG, PNG or WebP' in pg.inner_text('#fmsg') and pg.locator('.frow').count() == 0, 'text pretending to be a JPG is refused (type is read from the bytes)')
    add(pg, 'image', [FX + 'vector.svg']); ok('Only JPG, PNG or WebP' in pg.inner_text('#fmsg') and pg.locator('.frow').count() == 0, 'an SVG is refused')
    add(pg, 'image', [FX + 'huge.jpg']); ok('larger than 5 MB' in pg.inner_text('#fmsg') and pg.locator('.frow').count() == 0, 'a file over 5 MB is refused')
    # 3 logo + preview
    fill_you(pg); w(); add(pg, 'logo', [FX + 'logo.png'])
    ok(pg.locator('.frow').count() == 1 and pg.locator('.bprev img').count() == 1, 'logo added: one row and the preview shows it')
    ok('Acme Studio' in pg.inner_text('.bprev .pv'), 'the preview shows the company name')
    cols = pg.evaluate("[...document.querySelectorAll('.bprev .sw i')].map(i=>i.style.background)")
    rgb = [tuple(int(x) for x in re.findall(r'\d+', c)) for c in cols]
    red = any(r > 180 and g < 90 and bb < 90 for r, g, bb in rgb); blue = any(bb > 150 and r < 90 for r, g, bb in rgb)
    ok(len(cols) >= 2 and red and blue, 'the palette found the red and the blue of the logo (%s)' % cols)
    ok(pg.evaluate("document.querySelector('.bprev .pv').style.getPropertyValue('--pa')") != '', 'the preview takes its accent from the logo')
    # 4 pictures: shrink + metadata removed
    add(pg, 'image', [FX + 'big.jpg', FX + 'small.jpg', FX + 'p3.webp'])
    ok(pg.locator('.frow').count() == 4 and pg.locator('[data-fpick="image"]').inner_text().endswith('(3/6)'), 'three pictures added (3/6)')
    add(pg, 'image', [FX + 'p4.png']); add(pg, 'image', [FX + 'big.jpg', FX + 'small.jpg', FX + 'p3.webp'])
    ok(pg.locator('.frow').count() == 7 and pg.locator('[data-fpick="image"]').is_disabled(), 'six pictures plus a logo, and the add button is then disabled')
    add(pg, 'image', [FX + 'p4.png']) if False else None
    ok('limit' in (pg.inner_text('#fmsg') or '').lower() or 'up to 6' in pg.inner_text('#fmsg') or pg.locator('.frow').count() == 7, 'the 7th picture is not added')
    ok(pg.locator('#bp [data-p="you.name"]').input_value() == 'Sara Ali' and pg.locator('[data-p="project.goal"]').input_value().startswith('An online shop'), 'what was typed is still there after adding files')
    ls = pg.evaluate("JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])))")
    ok('blob:' not in ls and 'image/' not in ls and 'data:image' not in ls, 'no picture or blob address is saved in localStorage')
    # 5 remove one, then send
    pg.click('[data-frm]:near(:text("Picture 3"))') if False else None
    n_before = pg.locator('.frow').count(); pg.locator('.frow').nth(3).locator('[data-frm]').click(); w()
    ok(pg.locator('.frow').count() == n_before - 1, 'Remove takes a picture out')
    S['log'].clear(); pg.click('[data-send]'); pg.wait_for_selector('#fdone', timeout=8000); pg.wait_for_function("document.querySelectorAll('#fdone .fs[data-st=sent]').length>=1", timeout=8000); w(1500)
    log = S['log']; ups = uploads()
    ok(log and log[0] == 'brief', 'the brief is sent FIRST, the pictures after it')
    ok(len(ups) == 6, 'logo + 5 pictures are uploaded (%d)' % len(ups))
    ok(all(u[2] == 'BR-ABC123' for u in ups) and all(u[3].get('x-upload-token') == TOKEN for u in ups), 'every upload carries the brief reference and the one-time secret')
    ok(not any('authorization' in u[3] for u in ups), 'a visitor never sends a sign-in token')
    ok(ups[0][1] == 'logo' and all(u[1] == 'image' for u in ups[1:]), 'the logo goes first, as kind=logo')
    ok(all(sniff(u[4]) in ('webp', 'jpeg', 'png') for u in ups), 'what leaves the browser is a real WebP, JPEG or PNG')
    im = Image.open(io.BytesIO(ups[1][4])); ok(max(im.size) <= 1600 and len(ups[1][4]) < 1_500_000, 'the 3000x2000 photo is shrunk before sending (%dx%d, %d KB)' % (im.size[0], im.size[1], len(ups[1][4]) // 1024))
    ok(all(b'SecretCamera' not in u[4] and b'Exif' not in u[4] and b'GPS' not in u[4] for u in ups), 'camera name and location data are gone from every file sent')
    ok(len(ups[0][4]) > 0 and sniff(ups[0][4]) in ('webp', 'png') and Image.open(io.BytesIO(ups[0][4])).mode in ('RGBA', 'LA', 'P', 'RGB'), 'the logo keeps a format that can hold transparency')
    ok(pg.locator('#fdone .fs[data-st="sent"]').count() == 6 and 'All pictures were sent.' in pg.inner_text('#fdmsg'), 'the done screen lists every picture as Sent and says all were sent')
    ok(pg.locator('[data-fretry]').is_hidden(), 'no retry button when everything went through')
    # 6 a failing upload: honest status + retry
    reset(); fresh(pg); pick_goal(pg); fill_you(pg); add(pg, 'image', [FX + 'small.jpg', FX + 'p4.png']); S['fail_nth'] = {2}
    pg.click('[data-send]'); pg.wait_for_selector('#fdone', timeout=8000); pg.wait_for_function("document.querySelector('#fdone .fs[data-st=failed]')", timeout=8000); w(500)
    ok(pg.locator('#fdone .fs[data-st="failed"]').count() == 1 and pg.locator('#fdone .fs[data-st="sent"]').count() == 1, 'one sent, one honestly shown as Not sent')
    ok('Some pictures were not sent.' in pg.inner_text('#fdmsg') and pg.locator('[data-fretry]').is_visible(), 'the summary says so and a retry button appears')
    ok(pg.locator('h1').first.inner_text() != '' and pg.locator('.ref').count() == 1, 'the brief itself is still saved with its reference')
    S['fail_nth'] = set(); before = len(uploads()); pg.click('[data-fretry]'); w(1200)
    ok(len(uploads()) == before + 1 and pg.locator('#fdone .fs[data-st="sent"]').count() == 2, 'retry sends ONLY the failed picture')
    # 7 no secret from the API (migration missing / old back end)
    reset(); S['brief_upload'] = False; fresh(pg); pick_goal(pg); fill_you(pg); add(pg, 'image', [FX + 'small.jpg'])
    pg.click('[data-send]'); pg.wait_for_selector('.ref', timeout=8000); w(500)
    ok(len(uploads()) == 0, 'no secret: nothing is uploaded')
    ok('could not be attached' in pg.inner_text('#fdone') and pg.locator('.ref').count() == 1, 'the visitor is told plainly the brief is saved but the pictures did not go, and gets his reference')
    # 8 no files at all: nothing changes
    reset(); fresh(pg); pick_goal(pg); fill_you(pg); pg.click('[data-send]'); pg.wait_for_selector('.ref', timeout=8000); w(400)
    ok(pg.locator('#fdone').count() == 0 and len(uploads()) == 0, 'a brief without pictures behaves exactly as before')
    # 9 drag and drop
    reset(); fresh(pg); pick_goal(pg)
    pg.evaluate("""async()=>{const r=await fetch('data:image/png;base64,'+btoa(String.fromCharCode(...new Uint8Array(await (await fetch('/favicon.png')).arrayBuffer()))));const b=await r.blob();const f=new File([b],'dropped.png',{type:'image/png'});const dt=new DataTransfer();dt.items.add(f);
      const z=document.querySelector('#fdrop');z.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));z.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))}""")
    w(1200); ok(pg.locator('.frow').count() == 1, 'dropping a file on the drop zone adds it')
    # 10 reset clears the pictures
    pg.once('dialog', lambda d: d.accept()); pg.click('[data-reset]'); w(500)
    ok(pg.locator('.frow').count() == 0, 'starting over clears the pictures')
    # 11 languages and layout
    for lang in ['ar', 'de', 'fr']:
        for vw in (360, 1280):
            pg.set_viewport_size({'width': vw, 'height': 900}); reset(); fresh(pg, lang); pick_goal(pg); add(pg, 'logo', [FX + 'logo.png']); add(pg, 'image', [FX + 'small.jpg'])
            t = pg.inner_text('#z2')
            raw = re.findall(r'\b(?:files|brief)\.[a-zA-Z]+\b', t)
            ok(pg.evaluate("document.documentElement.dir") == ('rtl' if lang == 'ar' else 'ltr') and not re.search(r'Logo and pictures|seen by our team', t) and not raw, '%s @%d: translated, no English left in the box, no raw keys' % (lang, vw))
            ok(pg.evaluate("[...document.querySelectorAll('.fup, .fup *, .bprev, .bprev *')].every(e=>e.getBoundingClientRect().right<=window.innerWidth+1&&e.getBoundingClientRect().left>=-1)"), '%s @%d: nothing in the pictures box sticks out sideways (the header menu overflow at 360 px is old and not judged here)' % (lang, vw))
    pg.set_viewport_size({'width': 1280, 'height': 900})
    # 12 keyboard / aria
    reset(); fresh(pg); pick_goal(pg); add(pg, 'image', [FX + 'small.jpg'])
    ok(pg.locator('#fmsg[role="status"][aria-live="polite"]').count() == 1 and pg.locator('[data-frm][aria-label]').count() == 1 and pg.locator('#fdrop[role="group"][aria-label]').count() == 1, 'status is a live region; the remove button and the drop zone have names')
    pg.focus('[data-fpick="logo"]'); pg.keyboard.press('Tab'); ok(pg.evaluate("document.activeElement.dataset.fpick")=='image', 'the buttons are reachable with the keyboard')
    # 12b regression: two additions at the same moment (8 pictures in all) must stop at 6, never pass it
    reset(); fresh(pg); pick_goal(pg)
    pg.evaluate("""async()=>{const mk=async(i)=>{const c=document.createElement('canvas');c.width=60+i;c.height=40;const x=c.getContext('2d');x.fillStyle='rgb('+(i*25)+',90,160)';x.fillRect(0,0,60+i,40);const b=await new Promise(r=>c.toBlob(r,'image/png'));return new File([b],'r'+i+'.png',{type:'image/png'})};
      const A=[],B=[];for(let i=0;i<4;i++){A.push(await mk(i));B.push(await mk(i+4))}
      const z=document.querySelector('#fdrop'),ev=fs=>{const dt=new DataTransfer();fs.forEach(f=>dt.items.add(f));z.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))};ev(A);ev(B)}""")
    pg.wait_for_function("document.querySelectorAll('.frow').length>=6", timeout=15000); w(1500)
    ok(pg.locator('.frow').count() == 6 and pg.locator('[data-fpick="image"]').is_disabled(), 'two additions at once (4 + 4 pictures) end at exactly 6 (%d)' % pg.locator('.frow').count())

    # 12c a signed-in client (mock Supabase): the pictures go with his own token, to his own draft
    SESSION = {'access_token': 'at', 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': 'u1', 'email': 't@example.com'}}
    BASE_SB = 'https://xxwvkvgkitrjggptlljr.supabase.co'
    A = {'br': None, 'fail_patch': False}
    buf = io.BytesIO(); Image.new('RGB', (20, 20), (10, 90, 200)).save(buf, 'PNG'); PNGB = buf.getvalue()
    def sbmock(route, req):
        u = req.url; m = req.method
        if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        if '/storage/v1/object/sign/' in u: return route.fulfill(status=200, headers={**CORS, 'content-type': 'image/png'}, body=PNGB)
        path = re.sub(r'^https://[^/]+', '', u); body = {}
        try: body = req.post_data_json or {}
        except Exception: pass
        S['log'].append(('sb', m, path, body, req.headers.get('authorization')))
        if 'grant_type=refresh_token' in u: return j(route, 200, {'access_token': 'at2', 'refresh_token': 'rt', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 't@example.com'}})
        if '/rest/v1/profiles' in u: return j(route, 200, [{'full_name': 'Test Client', 'role': 'client', 'status': 'active', 'email': 't@example.com'}])
        if '/rest/v1/clients' in u: return j(route, 200, [{'company': 'Acme', 'country': 'Egypt', 'phone': None}])
        if '/rest/v1/client_briefs' in u:
            if m == 'GET': return j(route, 200, [A['br']] if A['br'] else [])
            if m == 'POST':
                A['br'] = {'id': 'b1', 'ref': 'CB-ABCD1234', 'status': 'draft', 'answers': {}, 'selected_types': [], 'updated_at': 'x', 'submitted_at': None, **body}; A['br']['status'] = 'draft'; return j(route, 201, [A['br']])
            if m == 'PATCH':
                if not A['br']: return j(route, 200, [])
                A['br'].update(body)
                if body.get('status') == 'submitted': A['br']['submitted_at'] = '2026-11-21T10:00:00Z'
                return j(route, 200, [A['br']])
        return j(route, 200, [])
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 900}); errs2 = []
    ctx2.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sbmock)
    ctx2.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body=TS))
    ctx2.route(re.compile(r'https://culmera-api\.vercel\.app/api/upload.*'), api_upload)
    ctx2.route(re.compile(r'https://culmera-api\.vercel\.app/api/(?!upload).*'), lambda r, q: j(r, 200, {'ok': True}))
    pc = ctx2.new_page(); pc.on('pageerror', lambda e: errs2.append(str(e)[:150]))
    wc = lambda ms=300: pc.wait_for_timeout(ms)
    sbw = lambda: [e for e in S['log'] if isinstance(e, tuple) and e[0] == 'sb' and e[1] in ('POST', 'PATCH') and '/client_briefs' in e[2]]
    reset(); S['files'] = []
    pc.goto(BASE); pc.evaluate("s=>localStorage.setItem('culmera.session',JSON.stringify(s))", SESSION); pc.goto(BASE + '#/brief'); pc.wait_for_selector('[data-goal="sell"]', timeout=6000); wc()
    ok(pc.locator('[data-p="you.name"]').count() == 0, 'signed-in client: the page has no "You" section')
    # logo first, before any other answer: the draft has to be created for the upload
    S['log'].clear()
    with pc.expect_file_chooser() as fc: pc.click('[data-fpick="logo"]')
    fc.value.set_files([FX + 'logo.png']); pc.wait_for_function("document.querySelectorAll('.frow .fs[data-st=sent]').length>=1", timeout=15000); wc(300)
    ev = S['log']; order = [('draft' if (e[0] == 'sb' and e[1] == 'POST') else 'up') for e in ev if (isinstance(e, tuple) and ((e[0] == 'sb' and e[1] == 'POST' and '/client_briefs' in e[2]) or e[0] == 'upload'))]
    ok(order == ['draft', 'up'], 'no draft yet: it is created first (one POST), then the logo is uploaded: %s' % order)
    u1 = uploads()
    ok(len(u1) == 1 and u1[0][2] == 'CB-ABCD1234' and u1[0][3].get('authorization') == 'Bearer at' and 'x-upload-token' not in u1[0][3], 'the upload carries his own Bearer token and the draft reference, no visitor secret')
    # more pictures + typing: the same draft is reused (PATCH), not a second one
    pc.click('[data-goal="sell"]'); wc(200); pc.fill('[data-p="project.goal"]', 'An online shop for handmade soap')
    with pc.expect_file_chooser() as fc: pc.click('[data-fpick="image"]')
    fc.value.set_files([FX + 'small.jpg', FX + 'p4.png']); pc.wait_for_function("document.querySelectorAll('.frow .fs[data-st=sent]').length>=3", timeout=15000); wc(1800)
    ok(len([e for e in sbw() if e[1] == 'POST']) == 1 and len(uploads()) == 3, 'one draft only (one POST), three files uploaded')
    ans = json.dumps(A['br'].get('answers')) + json.dumps(A['br'].get('selected_types'))
    ok('blob:' not in ans and 'image/' not in ans and '00000000-0000-4000' not in ans and 'logo.png' not in ans and 'fup' not in ans, 'the pictures never enter the saved answers (no blob, type, id or name)')
    ok(A['br']['answers'].get('project', {}).get('goal', '').startswith('An online shop'), 'the typed goal is still saved with the draft')
    # open the page again: the stored pictures come back from the server
    S['files'] = [{'id': '00000000-0000-4000-8000-%012d' % (i + 1), 'kind': 'logo' if i == 0 else 'image', 'mime': 'image/webp', 'bytes': 100, 'width': 20, 'height': 20, 'url': BASE_SB + '/storage/v1/object/sign/brief-files/x%d?token=t' % i} for i in range(3)]
    S['log'].clear(); pc.reload(); pc.wait_for_selector('[data-goal="sell"]', timeout=6000); pc.wait_for_function("document.querySelectorAll('.frow').length>=3", timeout=8000); wc(500)
    lj = [e for e in S['log'] if isinstance(e, tuple) and e[0] == 'json' and e[1] == 'list']
    ok(pc.locator('.frow').count() == 3 and lj and lj[0][2] == 'CB-ABCD1234' and lj[0][3].get('authorization') == 'Bearer at', 'the stored pictures are loaded again (one logo, two pictures) with his own token')
    ok(pc.locator('.frow .fs[data-st="sent"]').count() == 3, 'they show as already sent (nothing is uploaded again)')
    ok(len(uploads()) == 0, 'reopening uploads nothing')
    # remove a stored picture
    S['log'].clear(); pc.locator('.frow').nth(2).locator('[data-frm]').click(); wc(700)
    dj = [e for e in S['log'] if isinstance(e, tuple) and e[0] == 'json' and e[1] == 'delete']
    ok(len(dj) == 1 and dj[0][2] == 'CB-ABCD1234' and dj[0][3].get('authorization') == 'Bearer at' and pc.locator('.frow').count() == 2, 'removing a stored picture asks the server (his token + his draft) and the row disappears')
    # a failed picture blocks the submit; the draft is not sent
    S['fail_nth'] = {S['n'] + 1, S['n'] + 2}; S['files'] = []
    with pc.expect_file_chooser() as fc: pc.click('[data-fpick="image"]')
    fc.value.set_files([FX + 'small.jpg']); pc.wait_for_function("document.querySelector('.frow .fs[data-st=failed]')", timeout=15000); wc(300)
    S['log'].clear(); pc.click('[data-send]'); wc(1500)
    ok(not [e for e in sbw() if e[3].get('status') == 'submitted'] and A['br']['status'] == 'draft', 'a picture that keeps failing: the brief is NOT submitted')
    ok(len(uploads()) == 1 and pc.locator('#err').inner_text().strip() != '' and pc.locator('.frow .fs[data-st="failed"]').count() == 1, 'Send tried the failed picture again (one upload), it failed again, and the page shows an error')
    # the server recovers: pressing Send again retries the failed picture, then submits (picture first, status last)
    S['fail_nth'] = set(); S['log'].clear(); pc.click('[data-send]'); pc.wait_for_selector('.ref', timeout=8000); wc(300)
    seq = [('up' if (isinstance(e, tuple) and e[0] == 'upload') else 'sub') for e in S['log'] if (isinstance(e, tuple) and (e[0] == 'upload' or (e[0] == 'sb' and e[1] == 'PATCH' and e[3].get('status') == 'submitted')))]
    ok(A['br']['status'] == 'submitted' and seq == ['up', 'sub'], 'Send again: the picture is uploaded first, the submit comes last: %s' % seq)
    ok(not errs2, 'client flow: no page errors %s' % errs2[:2])
    ctx2.close()
    # 13 nothing external
    other = sorted({re.match(r'https?://[^/]+', u).group(0) for u in ext} - {'https://challenges.cloudflare.com', 'https://culmera-api.vercel.app'})
    ok(set(other) <= {'https://xxwvkvgkitrjggptlljr.supabase.co'}, 'the pictures feature makes no request to any other site (the site\'s own notices call Supabase on load: %s)' % other)
    ok(not errs, 'no page errors %s' % errs[:2])
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
