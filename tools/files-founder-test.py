#!/usr/bin/env python3
"""Phase 2 browser test: the Project Manager (Founder) sees, deletes and exports the logo and pictures of a brief (js/team.js).
Mock Supabase (incl. a mock signed-link store), mock /api/upload. No real network.
Run in ONE command:  (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/srv.pid; sleep 1; python3 tools/files-founder-test.py; kill $(cat /tmp/srv.pid))"""
import json, re, sys, io
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = 'http://localhost:8765/'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def U(n): return '00000000-0000-4000-8000-%012d' % n
F, C1, D1, P1 = U(1), U(2), U(3), U(4)
buf = io.BytesIO(); Image.new('RGB', (40, 30), (200, 30, 40)).save(buf, 'PNG'); PNG = buf.getvalue()
ROLE = {F: 'founder', C1: 'client', D1: 'director', P1: 'partner'}
NAME = {F: 'Fiona Founder', C1: 'Cleo One', D1: 'Dana Director', P1: 'Pat Partner'}
PROFILES = [{'id': i, 'full_name': NAME[i], 'email': 'p%d@x.test' % n, 'role': ROLE[i], 'status': 'active', 'locale': 'en', 'created_at': '2026-11-%02dT10:00:00Z' % (10 + n)} for n, i in enumerate(ROLE, 1)]
CLIENTS = [{'profile_id': C1, 'partner_id': P1, 'code_used': None, 'company': 'Acme', 'country': 'Egypt', 'phone': None, 'created_at': '2026-11-20T10:00:00Z'}]
BRIEFS = [{'id': 'b1', 'ref': 'CB-AAAA1111', 'client_id': C1, 'status': 'submitted', 'locale': 'en', 'selected_types': ['online-store'], 'created_at': '2026-11-01T10:00:00Z', 'updated_at': '2026-11-02T10:00:00Z', 'submitted_at': '2026-11-02T10:00:00Z'}]
PUB = [{'ref': 'BR-ABC123', 'created_at': '2026-11-03T10:00:00Z', 'name': 'Vera Visitor', 'email': 'v@x.test', 'company': 'Vco', 'country': 'Peru', 'timezone': 'America/Lima', 'items_count': 1, 'status': 'new', 'payload': {'project': {'goal': 'A site'}, 'items': []}}]
FID = [U(100 + i) for i in range(1, 6)]
def frow(i, kind, **o): return {'id': FID[i], 'public_ref': None, 'client_brief_id': 'b1', 'client_id': C1, 'kind': kind, 'mime': 'image/webp', 'bytes': 51200 * (i + 1), 'width': 600, 'height': 400, 'created_at': '2026-11-02T09:0%d:00Z' % i, **o}
FILES = [frow(0, 'logo'), frow(1, 'image'), frow(2, 'image'), frow(3, 'image', public_ref='BR-ABC123', client_brief_id=None, client_id=None)]
ST = {'me': F, 'files_ok': True, 'gen': 0, 'fail_del': False, 'fail_list': False, 'log': [], 'img_log': [], 'old_dead': set()}
def reset():
    FILES[:] = [frow(0, 'logo'), frow(1, 'image'), frow(2, 'image'), frow(3, 'image', public_ref='BR-ABC123', client_brief_id=None, client_id=None)]
    ST.update({'files_ok': True, 'gen': 0, 'fail_del': False, 'fail_list': False, 'log': [], 'img_log': [], 'old_dead': set()})
def jr(route, s, d): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(d))
def sb(route, req):
    u = req.url; m = req.method
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    path = re.sub(r'^https://[^/]+', '', u)
    if '/storage/v1/object/sign/' in path:
        g = int((re.search(r'g=(\d+)', path) or [0, 0])[1]); ST['img_log'].append((path, req.headers.get('referer'), g))
        if g in ST['old_dead']: return route.fulfill(status=403, headers=CORS, body='expired')
        return route.fulfill(status=200, headers={**CORS, 'content-type': 'image/png'}, body=PNG)
    ST['log'].append((m, path))
    if '/auth/v1/logout' in u: return route.fulfill(status=204, headers=CORS)
    if '/rest/v1/' not in u: return jr(route, 200, {})
    t = path.split('/rest/v1/')[1].split('?')[0]; q = dict(re.findall(r'([a-z_]+)=([^&]+)', path.split('?', 1)[1] if '?' in path else '')); me = ST['me']; r = ROLE[me]
    if m != 'GET': return jr(route, 200, [])
    if t == 'profiles': return jr(route, 200, [p for p in PROFILES if r == 'founder' or p['id'] == me])
    if t == 'partners': return jr(route, 200, [{'profile_id': P1, 'code': 'PAT1', 'director_id': D1, 'active': True}] if r == 'founder' else [])
    if r != 'founder':
        return jr(route, 200, [])
    if t == 'clients': return jr(route, 200, CLIENTS)
    if t == 'client_briefs':
        if 'id' in q: return jr(route, 200, [{'answers': {'v': 1, 'project': {'goal': 'Sell candles'}, 'items': {}}}])
        return jr(route, 200, BRIEFS)
    if t == 'briefs': return jr(route, 200, PUB)
    if t == 'brief_files':
        if not ST['files_ok']: return jr(route, 404, {'code': '42P01', 'message': 'relation does not exist'})
        return jr(route, 200, FILES)
    return jr(route, 200, [])
def api_upload(route, req):
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    b = req.post_data_json; ST['log'].append(('UP', json.dumps({k: b.get(k) for k in ('action', 'id', 'ref')}), req.headers.get('authorization')))
    if b.get('action') == 'list':
        if ST['fail_list']: return jr(route, 502, {'ok': False, 'code': 'upstream'})
        rows = [f for f in FILES if (f['public_ref'] == b['ref'] or any(x['id'] == f['client_brief_id'] and x['ref'] == b['ref'] for x in BRIEFS))]
        return jr(route, 200, {'ok': True, 'expires_in': 300, 'files': [{k: f[k] for k in ('id', 'kind', 'mime', 'bytes', 'width', 'height', 'created_at')} | {'url': 'https://xxwvkvgkitrjggptlljr.supabase.co/storage/v1/object/sign/brief-files/p/%s.webp?token=t&g=%d' % (f['id'][-3:], ST['gen'])} for f in rows]})
    if b.get('action') == 'delete':
        if ST['fail_del']: return jr(route, 502, {'ok': False, 'code': 'upstream'})
        FILES[:] = [f for f in FILES if f['id'] != b.get('id')]; return jr(route, 200, {'ok': True})
    return jr(route, 400, {'ok': False})
def sess(uid): return {'access_token': 'at-' + uid[-2:], 'refresh_token': 'rt', 'expires_at': 4102444800, 'user': {'id': uid, 'email': 'x@x.test'}}
ups = lambda: [e for e in ST['log'] if e[0] == 'UP']
dels = lambda: [e for e in ups() if '"delete"' in e[1]]
lists = lambda: [e for e in ups() if '"list"' in e[1]]

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True); errs = []
    ctx.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sb)
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/upload.*'), api_upload)
    ctx.route(re.compile(r'https://culmera-api\.vercel\.app/api/(?!upload).*'), lambda r, q: r.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body='{"ok":true}'))
    ctx.route(re.compile(r'https://challenges\.cloudflare\.com/.*'), lambda r, q: r.fulfill(status=200, content_type='application/javascript', body="window.turnstile={render:function(){return 1},getResponse:function(){return 'T'},reset:function(){}};"))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.dismiss()))
    w = lambda ms=300: pg.wait_for_timeout(ms)
    def go(uid, lang='en', hashp='#/team', vw=None):
        ST['me'] = uid; ST['log'].clear(); ST['img_log'].clear()
        if vw: pg.set_viewport_size({'width': vw, 'height': 900})
        pg.goto(BASE + '?lang=' + lang); pg.evaluate("s=>localStorage.setItem('culmera.session',JSON.stringify(s))", sess(uid)); pg.goto(BASE + '?lang=%s%s' % (lang, hashp)); pg.reload(); pg.wait_for_selector('#tmbody', timeout=6000); w(400)
    def tab(n): pg.click('[role=tab]:has-text("%s")' % n); w(250)
    def open_client(): tab('Clients'); pg.click('tr:has-text("Cleo") [data-tm=openc]'); pg.wait_for_selector('#tmans', timeout=3000); w(200)
    def box(ref): return pg.locator('[data-flbox="%s"]' % ref)

    # ---- 1 client page, before anything is pressed
    reset(); go(F); open_client()
    ok(pg.locator('h2:has-text("Logo and pictures")').count() == 1, 'the client page has a "Logo and pictures" section')
    ok('3 file(s)' in box('CB-AAAA1111').inner_text(), 'it says how many files the brief has (3: the logo and two pictures)')
    ok(box('CB-AAAA1111').locator('[data-tm=fshow]').count() == 1, 'a Show pictures button')
    ok(not ups() and not ST['img_log'], 'nothing is fetched until Show pictures is pressed (no /upload call, no picture request)')
    pg.fill('textarea[name=rb]', 'half-written reply')
    # ---- 2 show
    box('CB-AAAA1111').locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="CB-AAAA1111"] img', timeout=4000); w(400)
    ok(len(lists()) == 1 and 'CB-AAAA1111' in lists()[0][1] and lists()[0][2] == 'Bearer at-01', 'one list call, for that brief, with the Project Manager\'s own token: %s' % [e[2] for e in lists()])
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 3, 'the logo and the two pictures are shown')
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img[referrerpolicy=no-referrer]').count() == 3 and pg.locator('[data-flbox="CB-AAAA1111"] a[referrerpolicy=no-referrer][rel~=noopener]').count() == 3, 'every image and link has no referrer and noopener')
    ok(all(e[1] in (None, '') for e in ST['img_log']) and len(ST['img_log']) >= 3, 'the picture requests carry no Referer header (%d requests)' % len(ST['img_log']))
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').first.evaluate('i=>i.naturalWidth') > 0, 'the pictures really loaded')
    t = box('CB-AAAA1111').inner_text()
    ok('Logo' in t and 'Picture 1' in t and 'Picture 2' in t and 'KB' in t and 'Links to the pictures work for 5 minutes' in t, 'names, sizes and the 5-minute note are shown')
    ok(pg.input_value('textarea[name=rb]') == 'half-written reply', 'what was typed in the reply form is still there')
    ok('culmera.files' not in json.dumps(pg.evaluate('Object.assign({},localStorage)')) and 'token=' not in json.dumps(pg.evaluate('Object.assign({},localStorage)')), 'no picture link is stored in the browser')
    # ---- 3 delete with confirmation
    n0 = len(ST['log'])
    box('CB-AAAA1111').locator('[data-tm=fdel]').nth(1).click(); w(200)
    ok(not dels() and 'for good' in box('CB-AAAA1111').inner_text() and box('CB-AAAA1111').locator('[data-tm=fyes]').count() == 1, 'Delete only asks first: nothing is deleted yet')
    box('CB-AAAA1111').locator('[data-tm=fno]').click(); w(200)
    ok(not dels() and box('CB-AAAA1111').locator('[data-tm=fyes]').count() == 0 and pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 3, 'Cancel changes nothing')
    box('CB-AAAA1111').locator('[data-tm=fdel]').nth(1).click(); w(150); box('CB-AAAA1111').locator('[data-tm=fyes]').click(); w(600)
    d = dels()
    ok(len(d) == 1 and FID[1] in d[0][1] and 'CB-AAAA1111' in d[0][1], 'one delete call with the file id and the brief reference')
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 2 and '2 file(s)' in box('CB-AAAA1111').inner_text(), 'the picture is gone and the count is 2')
    ok('was deleted' in pg.inner_text('#tmmsg'), 'a message says it was deleted')
    ok(pg.input_value('textarea[name=rb]') == 'half-written reply', 'typing survives the delete')
    ST['fail_del'] = True; box('CB-AAAA1111').locator('[data-tm=fdel]').first.click(); w(150); box('CB-AAAA1111').locator('[data-tm=fyes]').click(); w(500)
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 2 and 'could not be deleted' in pg.inner_text('#tmmsg'), 'a failed delete keeps the picture and says so')
    ST['fail_del'] = False
    # ---- 4 hide / show again
    box('CB-AAAA1111').locator('[data-tm=fshow]').click(); w(200)
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 0 and box('CB-AAAA1111').locator('[data-tm=fshow]').inner_text() == 'Show pictures', 'Hide pictures removes them from the page')
    n = len(lists()); box('CB-AAAA1111').locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="CB-AAAA1111"] img', timeout=3000)
    ok(len(lists()) == n + 1, 'showing again asks for fresh links')
    # ---- 5 a link that ran out
    ST['gen'] = 1; ST['old_dead'] = {0}; n = len(lists()); 
    pg.evaluate("()=>{const i=document.querySelector('[data-flbox=\"CB-AAAA1111\"] img');i.dispatchEvent(new Event('error'))}"); w(200)
    ok(len(lists()) == n, 'an image error right after loading does not loop (rate limited to once per 15 s)')
    # ---- 5b links that run out are renewed (fake clock: 5 minutes pass in an instant)
    reset(); pg.clock.install(); go(F); open_client(); box('CB-AAAA1111').locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="CB-AAAA1111"] img', timeout=4000); w(300)
    n = len(lists()); ST['gen'] = 1; pg.clock.fast_forward(245000); w(600)
    srcs = pg.eval_on_selector_all('[data-flbox="CB-AAAA1111"] img', 'a=>a.map(i=>i.src)')
    ok(len(lists()) == n + 1 and len(srcs) == 3 and all('g=1' in x for x in srcs), 'before the links run out (4 min) fresh ones are fetched and the pictures use them (%d lists)' % (len(lists()) - n))
    ST['gen'] = 2; ST['old_dead'] = {1}; n = len(lists()); pg.clock.fast_forward(20000)
    pg.evaluate("()=>document.querySelector('[data-flbox=\"CB-AAAA1111\"] img').dispatchEvent(new Event('error'))"); w(500)
    srcs = pg.eval_on_selector_all('[data-flbox="CB-AAAA1111"] img', 'a=>a.map(i=>i.src)')
    ok(len(lists()) == n + 1 and all('g=2' in x for x in srcs), 'a picture that fails after its link expired gets fresh links once')
    pg.evaluate("()=>document.querySelector('[data-flbox=\"CB-AAAA1111\"] img').dispatchEvent(new Event('error'))"); w(300)
    ok(len(lists()) == n + 1, 'and a second error right after does not ask again')
    pg.click('[data-tm=back]'); w(200); n = len(lists()); pg.clock.fast_forward(600000); w(400)
    ok(len(lists()) == n, 'leaving the client page stops the renewal (no request from a page that is not shown)')
    pg.clock.resume() if hasattr(pg.clock, 'resume') else None
    # ---- 6 public brief
    tab('Public briefs'); pg.click('[data-tm=openp]'); pg.wait_for_selector('[data-flbox="BR-ABC123"]', timeout=3000); w(200)
    ok('1 file(s)' in box('BR-ABC123').inner_text(), 'the public brief shows its file count')
    box('BR-ABC123').locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="BR-ABC123"] img', timeout=3000); w(300)
    ok(pg.locator('[data-flbox="BR-ABC123"] img').count() == 1 and 'BR-ABC123' in lists()[-1][1], 'its picture is shown through /upload list with the BR- reference')
    box('BR-ABC123').locator('[data-tm=fdel]').click(); w(150); box('BR-ABC123').locator('[data-tm=fyes]').click(); w(500)
    ok(len(dels()) == 1 and FID[3] in dels()[-1][1] and 'No pictures were sent' in box('BR-ABC123').inner_text(), 'deleting a visitor\'s picture works and the box says none is left')
    pg.click('[data-tm=back]'); w(200)
    # ---- 7 CSV
    ok(pg.locator('[data-tm=csv][data-v=files]').count() == 1, 'public briefs tab has the Brief files CSV button')
    with pg.expect_download() as dl: pg.click('[data-tm=csv][data-v=files]')
    path = dl.value.path(); csvt = open(path, encoding='utf-8', newline='').read().lstrip('\ufeff'); rows = [r for r in csvt.split('\r\n') if r]
    ok(rows[0] == '"brief_ref","kind","bytes","created_utc"' and len(rows) == 4, 'CSV: only ref, kind, bytes and date, one row per file (%d rows)' % (len(rows) - 1))
    ok('http' not in csvt and 'token' not in csvt and '.webp' not in csvt and 'supabase' not in csvt, 'CSV has no link, token or path')
    tab('Clients'); ok(pg.locator('[data-tm=csv][data-v=files]').count() == 1, 'the clients tab has it too')
    # ---- 8 migration 012 missing / list fails
    reset(); ST['files_ok'] = False; go(F); open_client()
    ok(pg.locator('[data-flbox="CB-AAAA1111"] [role=alert]').count() == 1 and pg.locator('[data-tm=csv][data-v=files]').count() == 0, 'without migration 012 the page still opens, the box says it could not load, no CSV button')
    reset(); ST['fail_list'] = True; go(F); open_client(); box('CB-AAAA1111').locator('[data-tm=fshow]').click(); w(500)
    ok('could not be loaded' in box('CB-AAAA1111').inner_text(), 'a failed list says so')
    ST['fail_list'] = False; box('CB-AAAA1111').locator('[data-tm=fshow]').click(); w(300); box('CB-AAAA1111').locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="CB-AAAA1111"] img', timeout=3000)
    ok(pg.locator('[data-flbox="CB-AAAA1111"] img').count() == 3, 'pressing again after an error loads the pictures')
    # ---- 9 Partner and Director never ask
    for uid, nm in ((P1, 'partner'), (D1, 'director')):
        reset(); go(uid); w(300)
        bad = [e for e in ST['log'] if (e[0] == 'GET' and 'brief_files' in e[1]) or e[0] == 'UP']
        ok(not bad and pg.locator('[data-flbox],[data-tm=fshow],[data-tm=fdel]').count() == 0, '%s: no brief_files read, no /upload call, no picture control' % nm)
    # ---- 10 languages, two widths
    for lang, word in (('ar', 'الشعار والصور'), ('de', 'Logo und Bilder'), ('fr', 'Logo et images')):
        for vw in (360, 1280):
            reset(); go(F, lang, vw=vw)
            pg.click('[role=tab] >> nth=1'); w(250); pg.click('[data-tm=openc]'); pg.wait_for_selector('#tmans', timeout=3000); w(200)
            bx = box('CB-AAAA1111'); bx.locator('[data-tm=fshow]').click(); pg.wait_for_selector('[data-flbox="CB-AAAA1111"] img', timeout=3000); w(300)
            bx.locator('[data-tm=fdel]').first.click(); w(150)
            tx = bx.inner_text()
            ok(pg.locator('h2:has-text("%s")' % word).count() == 1 and not re.search(r'\b(Show pictures|Delete this picture|Yes, delete|Loading pictures|file\(s\))\b', tx) and not re.search(r'\bfl\.\w+', tx), '%s @%d: the box is translated (no English, no raw keys)' % (lang, vw))
            over = pg.evaluate("""()=>{const b=document.querySelector('[data-flbox]'),r=b.getBoundingClientRect();return [...b.querySelectorAll('*')].filter(e=>{const x=e.getBoundingClientRect();return x.width&&(x.right>r.right+1||x.left<r.left-1)}).length}""")
            ok(over == 0, '%s @%d: nothing in the box sticks out sideways' % (lang, vw))
    ok(not errs, 'no page errors %s' % errs)
    b.close()
print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
