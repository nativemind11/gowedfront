# Guest clients (briefs sent WITHOUT an account) in the dashboards (front)  [NOT browser tested]
CHANGED: js/auth.js, js/brief.js (partner code travels with the public brief), js/team.js (separate "clients without an account" sections; Founder: status, commission, stage email, owner), js/i18n/{en,ar,de,fr}.js (`tm.g`), css/style.css, tools/guest-test.py (new, DRAFT). Needs back migration 018.
RAN: node --check on the changed JS. NOT RUN: any browser test (tools/guest-test.py was written but its run was stopped, no result), old tests, screenshots. See PROMPT-NEXT-GUESTS.md.

# Brief v2, Batch 2 (front), PART 2 OF 3 (updated): smart layer tested, 7 fixes/changes  [NOT FINISHED: see the end]
CHANGED: js/brief.js, css/style.css, tools/brief-v2-smart-test.py (new), tools/brief-test.py (rewritten for the wizard). Back end NOT changed (api/spec.js from the step 2 zip is the only new back file, not yet deployed).
FIXED / CHANGED in this part:
- Next pressed while a faint suggestion was visible could be lost (the Add button vanished on mousedown and moved the page): the button now keeps its place (css .gaddp, visibility).
- The ghost mirror (#spg) now wraps like the box (overflow-wrap anywhere) and adds the scrollbar width as padding (code written, NOT seen with a visible scrollbar).
- An Arabic line among English lines: the box drew it on the right, the mirror on the left, so the faint text landed in the wrong place. Both now use unicode-bidi:plaintext (line by line). Seen in a screenshot and covered by a test.
- Complete requests carry mode:'complete'.
- A signed-in client who sent the brief and came back from the account page opened at step 3: now step 1.
- Payment currencies in the brief: USD and EGP only (was USD, EUR, GBP, SAR, AED, EGP).
- Site header at 360 / 320 px: in French and German the page scrolled sideways (CTA too wide); the CTA may now wrap to two lines (css, max-width 600). Checked in en, ar, fr, de at 360 and 320.
RAN: node --check all JS ok. brief-v2-test.py 55 / 0 (first run, before the last edits). brief-test.py (rewritten): 74 / 0. brief-v2-smart-test.py: full run 179 / 0; FAST run 174 / 0; after adding currency, header and bidi tests one run gave 185 pass and 1 fail that was a wrong sign in the new assertion (fixed); the last clean rerun did NOT finish, so the final number is not confirmed.
SEEN BY EYE: steps 1 to 3 in en and ar at 360; steps 1 and 2 in en and ar at 1280; the faint suggestion in en, ar, fr, de at 360; the header in fr at 360.
NOT SEEN: steps in fr and de (full), step 3 at 1280, fr/de at 1280, real Supabase, real email, real phone, real model.
OLD / NOT OURS: roles-test stops after 31 pass at "#tmans dl" (same on the batch 1 front); onepage-test and assistant-ui-test are for the old brief; convo-test 15 pass / 2 fail (meeting_id), not compared with batch 1; i18n-test: the old "8 languages" failures (LANGS is 4); the fr/de sideways-scroll failures should now be gone (not rerun); validate.js old failures not compared one by one.
OBSERVATION: the review (step 3) shows the goal the assistant filled silently on Next ("Improve internal operations" for a clinic that wants booking and payment). It is the old analyze() behaviour, not changed.
DECISIONS DONE: smart ghost only after the first good draft; empty ok:true answer keeps the privacy sentence; features explained by service description; smart draft in the site language, local template English; currencies USD + EGP; header fix yes.
STILL OPEN: offer and commission in USD + EGP (separate batch, see PROMPT-CURRENCY-BATCH.md).

# Brief v2, Batch 1 (front): 3-step wizard + local assistant + feature cards + Specs box  [browser-checked with a mock, en + ar, 360 and 1280]
CHANGED: js/brief.js (most of the work), js/assistant.js (en(slug)), js/i18n/{en,ar,fr,de}.js (new key `bw`), css/style.css (section at the end), tools/brief-v2-test.py (new). Back end NOT changed (api/spec.js is not called yet). No migration.
- 3 screens (Your project / What you need / Review and send) over the same B() data, with Back/Next, progress bar, validation per step, and a jump back to the first step with an error on send.
- project.goal now holds: client text + "— Client specs —" + "• " points + assistant note (last). gparts()/gjoin(). Tails " [drafted by assistant]" / " [completed by suggestion]" are stored but hidden in the box and dropped when the client edits the point. clean() cap for goal raised 2000 -> 3300.
- Assistant card (local, no API, hideable, remembered on the device): step 1 "I understood..." + service chips + 3 quick questions + "Not sure, suggest for me"; step 2 one sentence; step 3 quick review (up to 3 gentle notes).
- Step 2: one card per service with Essential / Extra / Not needed per feature (nothing pre-marked, "Use the recommended features" is a button), follow-up questions for payments / booking / accounts (once per page, written into Specs), Specs box with Enter-to-bullet, "Write my specs" (local English template), "You may want to mention" chips, "Add another service" (packages + search), "More details" (time range, pictures, refine, industry etc., per-type details without the old modules block).
- Goal chosen by tile only: Next writes a note ("Chosen goal: ...") because the back end refuses an empty goal (fixGoal()). Next from step 1 without the assistant having run: runs it quietly and adds "Suggested automatically: ..." to the note.
- sumText / textFrom / pdfDoc show text, then Specs, then the note (note only in the Founder PDF). Old goals without markers show as plain text. team.js NOT touched.
RAN: node --check on all JS; tools/brief-v2-test.py 55 pass / 0 fail (en+ar at 360 and 1280: steps, errors, silent assistant, recommended, draft, specs order, send body, tile-only, pack); screenshots ar@360 looked at.
NOT RUN: old tests (brief-test, onepage-test, roles-test, convo-test, assistant-ui-test, i18n-test) - they expect the one-page brief and #asx, so they will fail as OLD; signed-in client flow; de/fr in a browser; Tab-ghost completion and the smart layer (Batch 2); real Supabase / phone.
HONEST NOTES: (1) step 2 explains each service with its description, not each feature (no per-feature text exists). (2) "EGP" is one of the currency chips: you decide. (3) after a draft, the "You may want to mention" chips can lag until you leave the box. (4) old CSS for the removed assistant box is still in style.css, unused.

# Phase 8 (front): Project Manager numbers + 5 ready offer packages  [browser-checked with a mock, en + ar]
CHANGED: js/team.js, css/style.css, js/i18n/{en,ar,de,fr}.js (new keys tof.pk and tof.fn), tools/numbers-pkg-test.py (new). Back end NOT changed. No migration.
- **Numbers** (Project Manager overview, top): a table with This month | Last month | All time: offers accepted, accepted offers in USD, projects delivered, delivered income, commissions on delivered projects (Partner + Director), income after commissions, and "delivered projects toward 1000" with a progress bar (GOAL in team.js). Read only. brief_projects now also reads updated_at.
- Rules: income = price of the project's accepted offer (a delivered project with no accepted offer adds 0). Delivery date = last time the project was saved. The site does NOT record whether a commission was paid, so the table shows commissions on delivered projects, not "still unpaid".
- **Packages**: five buttons inside the offer form (client brief and visitor brief). A click fills price, duration, unit and what is included; payment terms stay empty. Everything is still editable and nothing is sent until Send. Edit the PKG list in team.js (names, prices, durations, text). Prices of Landing page 150, Company website 300 (asked) and Online store 800 (asked); Booking system 1500 and Custom system 3000 are placeholders.
RAN: node --check team.js + 4 packs; tools/numbers-pkg-test.py 25 pass / 0 fail (en+ar, 1280 and 360, director sees nothing, offers table missing, the edited package is what is sent); validate.js = same old failures only; 360px Arabic screenshot looked at.
NOT RUN: de/fr in a browser, real Supabase, real phone. tools/offer-founder-test.py was already failing on the original (it waits for #tmans).

# Phase 7b: filter, client's own account, class clash
CHANGED: js/team.js, js/auth.js, css/style.css, tools/status-test.py.
- The "Brief status" filter in the Founder's client list now uses the same 3 groups as the status select (filter by the unified status, incl. "Closed" = lost).
- The client's own account: each project card and the open project section take the project's colour (same colour as the Founder sees).
- FIXED a clash I caused in 7: my classes .pcards/.pc-n/.pc-t were also used by the client's account; mine were renamed to .pjcards/.pjn/.pjt.
- "Closed" (lost): still hidden in the status select unless the brief already has it; it IS in the filter. (Decision taken by me, not yet confirmed by the owner.)
RUN: node --check team.js, auth.js; tools/status-test.py = 0 failed (BEFORE the filter checks were added); node tools/validate.js = only the old known failures (gowed, images, LANGS 4 not 8); screenshots of the client's account EN 1280 and AR 360 looked at (no sideways scroll).
NOT RUN: the new filter checks in status-test.py (added, not run), i18n-test.py, project-test.py (stale since Phase 6), real Supabase, real phone, Founder pages at 360 by eye.
NOTE: the mock used for the client's account screenshot does not filter client_briefs by id, so the "Where your project stands" ref in that screenshot is the mock's, not a bug.

# Phase 7 (UI): simpler client page, one colour per project, ONE status list
CHANGED: js/team.js, css/style.css, js/i18n/{en,ar,de,fr}.js (2 new keys: tm.stOneL, tm.sg), tools/status-test.py (new). No database change, no back-end change.
- Founder client page: project cards (one colour each), one panel per project (status, calls), client details + account below. The two old forms (brief status with 9 choices + project stage with 3) became ONE select with 3 groups: Before agreement / Project / Closed (10 choices; "Closed (lost)" shows only if the brief already has it). Amount boxes (Partner, Director) appear only for "Website delivered". Saving writes the brief status first (won when needed) and then the stage.
- Client list: one row per project with its colour and ONE status pill (instead of two).
RUN: node --check on team.js and the 4 i18n files; tools/status-test.py in a browser with the mock (28 PASS, 1 FAIL that was a wrong expectation in the test; the test was corrected but NOT re-run after the correction); screenshots EN/AR at 1280 looked at.
NOT RUN: validate.js, i18n-test.py, project-test.py (it was ALREADY failing before this change: it still expects Partner/Director tables with status and amounts, but Phase 6 made them names-only), real Supabase, real phone, 360px screenshot looked at by eye.
NOT DONE: client portal (client's own account), the "Brief status" filter in the list (still the old 9 values), Partner/Director pages.

# Phase 6d (front): simpler projects and accounts, Partner/Director see names only, notifications open the exact place  [CODE DONE; partly tested]
Files: js/team.js, js/notices.js, js/auth.js, js/portal.js, js/i18n/{en,ar,de,fr}.js (key nt.gone), css/style.css (end), tools/roles-test.py. Back end NOT changed.
- **Partner and Director**: the clients list has two columns only, client name and project name (the services asked for). No status, amount, call, date, owner, brief reference, answers, client page or CSV. Director: the Calls tab and the client page are gone; his Team tab lists partner -> client -> project name without Open buttons. The page no longer asks for the status, amount or meeting columns (select lists cut in team.js load()). NOTE: this is the page only. The database views (director_*, partner_*) still allow those columns; to block them for real, change the views in a migration.
- **Project Manager table**: Client | Projects | Owner. One line per project: services, reference, ONE status pill (+ building/delivered, + active call), commission when delivered, one Open button. Opening goes to that project.
- **Client account page**: project cards (Project n, name, reference, status; the open one is marked), then the open project in this order: where it stands, offer, call, conversation, cancel. Pricing note and your details are folded. The duplicate project list is gone (only the "new request" note stays).
- **Notifications**: a click stores the notice (sessionStorage culmera.go) and opens the place. Client: that project (by reference) and the part: status, offer, call, conversation. Project Manager: that client and project, then the brief, conversation, offer or calls; visitor brief, data requests, new partner go to their tab. Partner/Director: the client row is highlighted. Unknown or removed request: a short message (nt.gone). Already on the page: it reacts without reloading (event culmera:go).
- **Limits**: notices `stage` and `client_stage` carry no project reference, so the client opens the current project and the team finds the client by name (only if the name is unique).
- RAN: node --check on all JS; roles-test 35 pass / 1 fail (the same old failure as the original: "founder keeps status, call, note, reassign and account controls"); roles-test was updated for the new Director rules.
- NOT RUN: a browser test of the notification clicks, the client account page, screenshots (en/ar, 360/1280), real Supabase. Migration 018 (public.notifications) is not in the back zip: without that table no notice appears.
# Phase 6c (front): Director's Team tab  [mock-checked, en + ar]
- A partner whose profile has no name showed as a bare dash. `nm()` now shows "Partner without a name · CODE" (en/ar/de/fr, key `unnamedP`). The real fix for the data is to give that partner a name.
- The Director's partner list was built from two sources (`partners` + `director_team`) without removing duplicates, so one partner could appear as two cards. Now de-duplicated by profile id.

# Phase 6b (front): the client's brief answers read first  [browser-checked with a mock, en only]
- team.js `clientView`: the brief answers now sit RIGHT UNDER the client's details (before project status, reply, offer, conversation). Before, they were the last big block, ~5400px down.
- Title shows "Answers · Project n of m · CB-ref". Choosing a project (list button, or the new "Open" button on each project row of the table, `data-v` = brief id) scrolls straight to that title (`#tmbrief`).
- `answers()` re-laid out: gold-tagged sections (Project overview, Selected services), the client's free text as a quote block, each service in its own card. `ans.overview` added to en/ar/de/fr. CSS `.ans-*`.
- NOT RUN: Arabic/de/fr screenshots of this block, 360px width.

# Phase 6 (front): commission email in the Founder page, "one row per project" tables, clearer client project list  [CODE DONE; partly browser-checked]
**Deploy with the Phase 6 back end.** Files: js/team.js, js/auth.js, css/style.css, js/i18n/{en,ar,de,fr}.js.
- **Founder** (`team.js`): the two commission fields (Partner / Director) already existed and still show only when the stage is "delivered". NEW: saving a delivered project with an amount calls `commission_mail` automatically (`commMail`), a note under the fields says so, and a "Send the commission email now" box (`commBox`, `data-tm=ocomm`) lets him press it again. Texts: `tof.comm.*` in 4 languages.
- **Partner / Director**: the line next to the amount now says an email will be sent and to write the payment method in it (`amtToYou`, 4 languages).
- **Tables** (Founder, Director, Partner): a client with 2+ projects gets one ROW per project (`pjItems`, `clientRows`, one `<tbody class="pjg">` per client; client, owner, join date and button span the rows). One project / no migration 016 = the old row. Each project is tagged "Project n". Fixed: the "Open" button no longer breaks into single letters.
- **Client account page** (`auth.js`): each project is a small card with "Project n", the reference, status, and "you are here".
- RAN: `node --check`; roles-test same 2 old failures as the original front (baseline); screenshots en/ar at 1280 and ar at 420 (Founder, Director, Partner) looked at.
- NOT RUN: saving a delivered project in a browser (auto email, the box), de/fr screenshots, client account page screenshot, real email.
# Phase 5, Phase 3 (front): the assistant handles a custom request  [CODE DONE; NO TESTS WRITTEN OR RUN ON PURPOSE (owner's order)]
**Deploy with the back end** (it accepts and mails the new field). No migration: `client_briefs.answers` only has a size check (200000), no key check.
**Files:** js/assistant.js, js/brief.js, js/team.js, js/i18n/{en,ar,de,fr}.js (plus the Phase 2 files already listed below).
- **Custom branch** (`assistant.js analyze`): new flag `custom` = level none, or level possible with a score under 3 (`CUTOP`). A strong match is never custom, even with a word like "rocket". `level`, `rank` and the old probe levels are untouched. The note for the team says "yes, the visitor answered the custom-request questions".
- **Card** (`brief.js asResult/cuForm`): says plainly it is not a ready-made service, asks 3 short questions (what is it for / who will use it / similar site or app), a pictures hint (6 pictures + 1 logo; visitors upload after sending, signed-in clients at once) with an "Add pictures" button (`data-cpick`, same picker as step 2). A weak "possible" match still lists its services, unticked. A request with no real match no longer adds hidden weak services (before, `chosen` held picks that were never shown).
- **One text:** the answers become `project.custom`, written with English labels (`What it is for:` / `Who will use it:` / `Similar site or app:`), max 1500. The 3 raw answers stay in the local draft only (`_cq`, `_cm`), never sent.
- **Send block:** while the assistant said "custom" and NO ready-made service is picked, Send (visitor and client) is refused until "what is it for" has 20+ characters (`aria-invalid`, role alert, one plain line `cuNeed`). "Add this to my brief" refuses the same way. Picking a ready-made service lifts the block. The "Not sure yet" tile is not blocked unless the assistant called the request custom.
- **Storage:** `clean()` whitelists `project.custom` (1500). The visitor POST already sends `project` whole.
- **Founder:** client page and public brief show a separate block "Custom request" (`tm.ans.custom`); the PDF (client and Founder) has a "Custom request" section; `sumText`/`textFrom` add it. The client's PDF still has NO Assistant note. The brief CSV never exported answers, so nothing to change.
- **Texts:** `cu*` strings in the 4 blocks of `assistant.js` S; `tm.ans.custom` and `x.sum.custom` in en/ar/de/fr. French uses non-breaking spaces before ? : ; !.
- **RAN:** `node --check` on assistant.js, brief.js, team.js and the 4 packs: ok. Nothing else.
- **NOT RUN (owner asked: no tests until delivery):** every browser test, `assistant-ui-test` (49 checks), `assist-probe` with new sentences, the mutation check, `validate.js`. No screenshot. NOT WRITTEN: the new tests listed in the prompt (drone fleet / hospital robot in ar+en at 360+1280, Send block, answers kept in one text, pictures hint, ready-made not blocked, Founder page, email text).
- **Risks to check first when tests run:** `CUTOP=3` is a guess (it may turn some old "possible" probe sentences into custom); the old `assistant-ui-test` may expect `noneP` text, which the custom card no longer shows; `rr()` after a failed Send redraws the card (inputs are re-filled from `_cq`).

# Phase 5, Phase 2 (front), delivery 1: client cancel, "Send a new request", call card per brief, Arabic/date polish  [CODE DONE; browser tests for A and D NOT WRITTEN; screenshots NOT TAKEN]
**Deploy order:** this front (it already contains part 1 + part 2 + this) AND the back end first, THEN migration 017 (016 is already done), with a backup before. Never run 017 before the front is live.
**Files in this delivery (all differ from the old front.zip):** css/style.css, js/auth.js, js/portal.js, js/team.js, js/i18n/{ar,en,de,fr}.js (the first one and the 5 JS files before this entry were the 7 files of front-part2-files.zip; auth.js is new).
- **A. Client cancel:** `js/portal.js` `pjCancel`: after the PATCH returns ONE row it calls `AU().notify('brief_cancelled', id)` inside try/catch (a failed notify never breaks the cancel). The refusal "work has started" still uses `pj.cancelLocked`.
- **D. "Send a new request":** `js/auth.js` account page: new button (`pj.newReq`) + a sentence that it is a separate request (`pj.newReqClosed` when the newest sent request is closed, `pj.newReqOpen` when one is open). Primary button when the latest request is closed, normal when one is open; not shown while a draft exists (the draft is the new request). The click clears the selected brief and sets `culmera.brief.new`; `brief.js` was NOT changed (it already opens a draft or starts a new one, never the old brief). New keys in ar/en/de/fr: `pj.newReq`, `pj.newReqClosed`, `pj.newReqOpen`.
- **Default brief on the account page:** newest OPEN request by `created_at` (was by `updated_at`, so it jumped on every edit), else the draft, else the newest closed one. The account query now orders by `created_at.desc`.
- **E. Per-brief review** (found by reading, one real bug fixed):
| Place | Was | Action |
|---|---|---|
| Call card on the account page (`auth.js`, `portal.js cardRefresh`) | PER CLIENT (latest call of any brief, `limit=1`) | FIXED: reads calls with `brief_id`, shows the call of the selected brief; refresh uses `brief_id=eq.` |
| Calls column in the Founder client table and the clients CSV (`team.js callOf`) | per client | FIXED: `callOf(cid, briefId)` |
| Chat / messages (`brief_messages`) | per brief | OK, no change |
| Offers (`brief_offers`, one open per brief) | per brief | OK, no change |
| Project stage (`my_project_stage?brief_id=`, `brief_projects`) | per brief | OK, no change |
| Notes (`notes.brief_id`) | per brief, shows "Project n" | OK, no change |
| Files (`brief_files.client_brief_id`) | per brief | OK, not re-tested here |
| Stage email | per brief (back end, done) | OK |
| Partner / Director views, status filter, `D.lb`, briefs CSV, `selB` | per brief since part 2 | OK, only read again, not re-tested |
| Clients CSV (one row per client) | per client by design, uses `D.lb` brief | unchanged; the briefs CSV has one row per brief |
| Notify queue ids | brief id | OK (`brief_cancelled` uses the brief uuid) |
| `client_projects` in the front | - | grep: no read or write left (one comment in portal.js) |
- **F. Arabic / date:** `ar.js rp.directorH` = "مدير الشركاء" (the word already used for `director` and `roleDirector`; the owner has not confirmed it yet). `team.js when()` now takes the locale from the page language and prints day + month name + year (ar "1 نوفمبر 2026", en "1 Nov 2026", de "1. Nov. 2026", fr "1 nov. 2026"). The packs ar/de/fr carried `locale: "en-GB"`; set to ar-EG-u-nu-latn / de-DE / fr-FR (boot.js overrides it on the real site, so the "Nov 2026 1" case was visible in stub pages; on the real site the date was numeric, now it has the month name).
- **RAN:** `node --check` on every changed JS file: ok. Back end (unchanged here): `npm test` 231/231, `npm run check` ok, `sync:check` ok (77 slugs). Front tests on the FINAL code: `project-test` 74/74. Baseline before the edits (some files were edited while it ran, so treat as indicative): offer-test 64/0; offer-founder-test 68 ok / 7 failed then exit 1 (the 7 were NOT judged yet); roles-test 37/2 (the 2 known old ones).
- **NOT RUN:** `npm run test:rls` (no pglite, no network here: the 40/40 of the earlier chat is NOT re-confirmed). No browser test for A (cancel OK / refused / notify once / still visible) and none for D (rejected then new, ar+en, 360+1280) were written yet. offer-test and offer-founder-test were not updated. auth, portal, brief, team, onepage, notify, flow, replies, chat-ui, files, launch, announce, testimonials, i18n-test, validate.js: not run on the final code. NO screenshots were taken or looked at (task G). Real Supabase, Vercel, email: never.
- **Still to ask the owner:** the Arabic word for Director; whether the single `brief_projects` row copied by 016 should hold the old amount as the DIRECTOR's amount.

# Phase 5, part 2b (front): verification round  [only CHANGES.md and tools/stub/run.py changed; NO site code changed]
- RUN: node --check on team.js, portal.js and the 4 language packs: ok. Stub-page tests (mock REST, NOT the real site): portal.js en/ar/de/fr and team.js en/ar/de/fr: 0 failures. The earlier `en` failure ("Identifier 'L' has already been declared") was the stub page loading en.js twice, not the site; fixed in tools/stub/run.py.
- LOOKED AT (360 px, Arabic): Founder client page and client request list. RTL is correct, pills wrap, no sideways overflow, "Project 2 of 2" + new-request note + numbered picker read well. The draft in the picker has no "Project n" on purpose.
- Seen, not changed (older than this phase): Arabic client page shows the label "الـ Director" in English and the join date as "Nov 2026 1" (month in English, day after the year).
- STILL NOT DONE (needs files that are not in the two zips): client cancel in the database, "send new brief" button, request number in emails and notifications, original site tests, real Supabase.

# Phase 5, part 2 (front): several briefs per client  [CODE DONE, only stub-page tests run; NOT the site's own tests]
Deploy together with part 1 (front + back first, then migration 016). No new migration in this part.
- `js/team.js`: briefs numbered by CREATION date (Project n, same as Partner/Director lists); default brief = newest OPEN one (no more jumping on edit); client table = one line per brief + "New request" tag after a closed one; client page "Project n of m" + explanation + numbered picker; status filter looks at ALL briefs; overview counts are per BRIEF now (was per client); to-do opens the exact brief; calls and notes say which project; CSV: project_no, briefs_sent, new_after_closed.
- `js/portal.js`: client sees his numbered request list + note "new request, separate from {ref}"; chat/messages use the same brief the account page shows (fallback newest by created_at, not updated_at).
- `js/i18n/ar,de,fr.js`: BUG FIXED: `pj` and `nt` were outside `L` in the packs, so the site never merged them (cancel texts and bell notifications showed English). Moved inside `L`; nothing else changed. New keys in 4 languages (tm: pjNew, pjNewNote, pjMany, pjOf; pj: listH, listLead, projN, here, newBadge, newNote).
- `css/style.css`: `.pill.p-new`.
- RUN: node --check on all files; stub-page tests in tools/stub/ (mock REST, not the real site): team.js en 30 checks pass (360+1280), ar pass; portal.js en/ar/de/fr pass.
- NOT RUN: project-test.py, offer-test.py, offer-founder-test.py, validate.js, i18n-test.py (files missing), real Supabase. Two last 360px screenshots not looked at.
- NOT DONE: client cancel in the database (guard_client_briefs not available), "send new brief" button / picker in auth.js, request number in emails, Phase 1 remaining steps, Phase 3.

# Phase 5, part 1 (front): project status per brief + two commissions  [CODE DONE, BROWSER TESTS NOT RUN, DO NOT DEPLOY YET]
Needs migration 016 from the back end. **Deploy order: this front end + the back end first, THEN run migration 016** (the old front writes `client_projects`, which nothing reads after 016).
- `js/team.js`: the Founder's project form now works on the SELECTED brief (`projBlock(id,c,b)`): no brief -> note; brief not Agreed/Archived -> pill + "starts only after Agreed", no form; otherwise stage + a Partner commission box (only if the owner is a Partner) + a Director commission box (only if there is a Director) or "no commission to enter". Saves to `brief_projects?on_conflict=brief_id`. Changing a brief status away from Agreed/Archived resets the project in the page (same as the SQL trigger) and shows a warning note. The stage e-mail box reads the selected brief's stage. Lists: one line per project, Partner and Director each see only their own commission, the Founder sees both.
- `js/portal.js`: each brief reads its own progress (`my_project_stage?brief_id=eq.<id>`).
- `css/style.css`: pills `p-closed`, `p-agreed`, `.pj-line`.
- `js/i18n/*`: new keys `pjs, pjN, cmP, cmD, amtPL, amtPHint, amtDL, amtDHint, amtNone, projNeedWon, projNoBrief, projReset`, rewritten `projLead` (ar, en, de, fr).
- `tools/project-test.py`: REWRITTEN for the per-brief model (two briefs for one client, two commissions, reset, Arabic 360/1280, 016 missing).
- RUN: `node --check` on team.js and portal.js ok; `tools/i18n-test.py` runs (the 8-language switcher checks fail as before: the site has 4 languages); `tools/validate.js`: the same 34 failures as the untouched copy (missing images, LANGS, "gowed" in notes files, 35 untranslated `pj.*` keys in ar/de/fr that were already missing). No new failure.
- NOT RUN: `tools/project-test.py` (written, never executed: expect a few selectors to need fixing), `tools/offer-test.py` and `tools/offer-founder-test.py` (still mock `client_projects`; they must be updated), screenshots (360 and 1280, Arabic), a real Supabase.
- Known: the client page's "Projects / Add another project / Cancel" texts (`pj.*`) exist in English only. That is Phase 2.


# About text: online company, 50+ teams
- `js/i18n/en.js`, `ar.js`, `fr.js`, `de.js` (key `about.p`): removed "Dutch company", the Dubai head office, the 15 branch countries and the 5,000 employees. Now: an international company that provides all of its services online to clients anywhere in the world, with more than 50 teams (one for each specialty), each with 15 dedicated members.

# Session 8 (front): PDF + copy-as-text for the Founder; "copy as text" removed for the client  [read first, above Session 7]
CLIENT: js/brief.js: the "Copy brief as text" button and its click handler are removed. i18n `pdfErr` (en/ar/de/fr) no longer says "use Copy brief as text"; it points to "Email us your brief". `sumText` (used by the email body) is unchanged.
FOUNDER ONLY (js/team.js): `docBar` (two buttons: Save brief as PDF / Copy brief as text, texts reused from L.brief, no new keys) above the answers of (a) a client's page and (b) a visitor brief. Click handler `bpdf` / `btxt` (isF() only); `docModel` builds the data: visitor = payload + the brief row; client = saved answers + name/email from the profile and company/country/phone from `clients`. Partner and Director never get the buttons (checked).
js/brief.js: PDF refactored: `pdfDoc(ref, model, full)`, `textFrom`, public `window.CulmeraBriefDoc = {pdf, text, fromPayload, fromAnswers}`. The Founder's PDF and text keep the "Assistant note" (it is written for him); the client's PDF still strips it.
TESTS: NEW tools/brief-doc-test.py (mock Supabase, en+ar, 360+1280, client page + visitor page + Partner/Director): ALL PASSED. assistant-ui-test 49/0. validate.js: same old failures only (missing images, LANGS).
NOT CHECKED: a screenshot of the Founder's PDF (same layout as the client's, but not looked at separately), the real print dialog, a real Supabase client row (the client's phone/role may be empty there).

# Session 7 (front): the client's PDF brief redesigned  [read first, above Session 6]
CHANGED js/brief.js only: `pdf()` now prints a designed page built by the new `pdfDoc(ref)` (it used to print the plain-text summary in a <pre>). Top: CULMERA logo mark + wordmark (`C().brand` / `C().sub`) with a gold rule, brief ref + date on the other side. Then the title, "Company: <client company>", a two-column client card (name, email, company/role, country, phone; email/phone forced dir=ltr), starting point + time range, the goal in a quiet box, and one card per service with must/nice module chips, 3D & motion and notes. Footer: brand + C().email + ref. RTL uses logical properties; A4, @page margins, break-inside:avoid on cards; no external fonts/images (Georgia/system fonts), so nothing can fail to load at print time.
ALSO: the automatic "Assistant note" block (English, "please review") is no longer printed in the client's PDF: the goal is `CulmeraAssist.stripNote(project.goal)`. The email body / copy text (`sumText`) is NOT changed and still contains it; the stored goal is not changed.
No new i18n keys: labels reuse L.x.sum (trailing colon removed). The client's own logo is not used (clients have none in the data); the logo is CULMERA's.
CHECKED: rendered the generated HTML to A4 PDF with Chromium for ar and en and looked at both images (1 page each). NOT CHECKED: the real browser print dialog on Chrome/Safari/mobile, a long brief that runs to 2+ pages, Firefox. assistant-ui-test 49/0, brief-test only the old "Request a call" failure.

# Session 6 (front): the "text moved" failures were a REAL visitor bug, fixed  [read first, above Session 5]
CAUSE (proved with an event trace in Playwright): a real click on [data-askas] (and on any button right after typing in the search box) lost its click. Pressing the button blurs #bs, which fires `change`; the handler redrew #bsr even though the text had not changed, so the button node was replaced between mousedown and mouseup and the browser never fired `click`. Nothing covered the button (document.elementFromPoint returned the button itself), and it was not smooth-scroll or test timing. Real mouse/touch users were affected, element.click() from script was not.
FIX js/brief.js (one line, the `t.id==='bs'` branch): return early when the new value equals the stored `_q`. Also fixes the same loss for [data-sclr] and any click right after typing.
RESULT: assistant-ui-test 49 checks, 0 failed (was 45/4). brief-test: only the old "Request a call" failure. node --check js/brief.js ok.
NOT RUN after this fix: onepage-test, roles-test, convo-test, validate.js, real touch device. Edge cases / visual review from Session 5 are still open.

# Session 5 (front): the 4 "text moved" failures of assistant-ui-test are NOT flaky  [read first, above Session 4]
FOUND (not fixed): in a real Playwright click on [data-askas] ("Describe it to the assistant", button is at y~1036, below the first screen) NO click event reaches the page (a capture listener on document saw nothing), while element.click() from script works. Waiting longer after typing (1s) did not help, so it is not the search re-draw. The test now waits for .srn + 500 ms (tools/assistant-ui-test.py) and still gives the same 4 failures (49 checks, 4 failed). Next: scroll the button into view and check document.elementFromPoint at its centre (something sticky, e.g. the header or the fixed bar, may cover it at that scroll position). If something covers it, that is a REAL bug for visitors, fix it in css; if not, it is the test.
# Session 4 (front): assistant levels fixed  [read first]
DONE: js/assistant.js: LEX additions (appointments: Buchungssystem/Praxis/clinic/booking system...; crm: follow up customers...; corporate: Unternehmen, entreprise, موقع شركتي...; travel; content-media; ecommerce typos); "about" is a stop word; partial-phrase credit capped at 1.6 (a generic word like "website" no longer adds up); new rank field `exact`; new level rule: "possible" needs 2 matched words or 1 exact/typo-tolerant word; ODD list (space, rocket, فضاء, vaisseau, Raumschiff...) forces level=none on weak matches. tools/assist-probe.py: 0 unexpected (24 sentences, en/ar/fr/de). After this: brief-test 1 fail (same old "Request a call"), onepage-test 1 fail (same old "Not sure yet"). Session 3 notes below still apply.
NOT DONE: assistant-ui-test "text moved" 4 flaky fails: I edited the test to wait for the value and re-check after 700ms, but did NOT run it after the edit (check with: grep "STAY there" tools/assistant-ui-test.py). Brief edge cases (1000 chars + note, logged-in autosave, reset, submit after assistant), brief page visual review at 360/1280, convo-test.py (old), roles-test 2 old fails not judged, final full re-run, real Supabase/email/phone never tried.

# Session 3 (front): chat verified in a browser, 3 real fixes  [read first]
DONE (ran: tools/chat-ui-test.py = ALL PASSED, en+ar, 360+1280, client + Project Manager + visitor + Partner/Director; screenshots looked at: en 1280, ar 360 client, ar 360 PM):
- BUG FIXED js/chat.js: it read window.L, but L is a top-level const (not on window), so the chat always used English / en-US order ("November 25, 1:58 PM") even in Arabic. Now reads L by name; Arabic uses ar month names + Latin digits ("26 نوفمبر، 12:09 م"); English "26 November, 12:09 PM"; day separators "Today/Yesterday/اليوم/أمس".
- js/team.js msgLine: avatar of the Project Manager's own messages = his own name (was "Y" from "You").
- css: long Teams link wraps (was a 374px page at 360px); link on its own line (Arabic label/URL order was garbled); buttons not broken mid-word.
- NEW tools/chat-ui-test.py (new mock, not the old one). NEW tools/assist-probe.py (levels for en/ar/fr/de sentences).
- Partner/Director: no brief_messages / visitor_replies request, no bubble (checked in chat-ui-test part C). roles-test still has its 2 old failures (not looked at).
NOT DONE (honest):
- assistant levels NOT fixed. assist-probe shows: de "Buchungssystem ... Praxis" = none (LEX missing Buchungssystem/Praxis); "follow up customers" = none (score 1.7); "ecomerce website" -> portfolio (wrong, should be online-store); "booking system for my dental clinic" -> healthcare strong (should be appointments); "blog about travel" -> corporate; spaceship simulator -> digital-twin "possible" in en/fr/de and travel in ar (false matches); "Unternehmen" -> portfolio. Need LEX additions + a rule so a match on 1 generic word cannot be "possible".
- onepage-test full run, assistant-ui-test flaky check (wait for #asin value), edge cases of the brief (1000 chars + note, "use" twice, logged-in autosave, reset, submit after assistant), brief page visual review at 360/1280, convo-test.py is OLD (Phase 2.2: #cvd/#cvt gone, bd['meeting_id'] KeyError) - replaced by chat-ui-test, not repaired.
- Last full re-run of node --check / validate.js / brief / onepage / roles was NOT done after these edits (the run was cancelled). Never tried: real Supabase, real email, real phone.

# Assistant UI + chat look + search (front)  [browser-tested ONLY on the brief page, see STATE]
STATE (honest):
- `node --check` passes for every js file. `node tools/validate.js`: the same 6 old failures only.
- Brief page (visitor view, Chromium, en + ar, 360 + 1280): `tools/assistant-ui-test.py` (new) 49 checks, 45 passed on the first run; the 4 failures were the same check ("ask the assistant" button moves the text) that passed when re-run by hand: it looks like test timing, NOT proven.
- The chat look (js/portal.js cvMsg, js/team.js msgLine/convBlock, css) has NOT been seen in a browser with data: no screenshot, no 360/1280 check, no RTL check. Only `node --check` + the old tests (see the delivery message for their numbers vs the baseline).
- NOT RUN: real Supabase, real email, a real phone, RTL screenshots, Partner/Director views with the new chat code (roles-test result is in the delivery message).
DONE:
- NEW `js/chat.js` (loaded in index.html before portal.js): CulmeraChat.stamp / dayLabel / avatar / price / list. Short time "26 November, 12:09 AM" / "26 نوفمبر، 12:09 ص" (Latin digits, year only when it is not this year), a separator per day (Today / Yesterday from Intl.RelativeTimeFormat, no new texts), avatar letter, price card (small title + amount in gold, dir=ltr).
- `js/portal.js` (client): `cvMsg` = avatar + bubble (mine on one side, the team on the other, fixed max width), meeting card (client time + studio time + Teams link / invitation buttons), price card, the explanatory line is now a quiet info bar (`.cvinfo`). Classes `.cvm .cvh .cvb .me` kept. Texts: no new keys.
- `js/team.js` (Project Manager): `msgLine` + `convBlock` + the visitor replies list use the same look; the email state is a small line at the bottom of the bubble (dot + text) and "Resend email" is a small link-style button (`data-tm="resend"` unchanged). Tabs and the Partner/Director code paths are not touched.
- `js/brief.js`: (1) assistant card at the top of section 1 (`#asx`): box (1000 max), 3 examples, "Understand my request" -> `CulmeraAssist.analyze`, shows what was understood, sector, noticed details, 1-3 closest services with match level, the words the visitor used and a tick each; level "none" = "different from the ready-made ones" message. "Use this in my brief" adds the ticked services (keeps existing), sets `project.intent` only when empty/unsure (and `unsure` when there are no services and no intent), writes the visitor's text + the assistant note into `project.goal` (2000 max, the visitor's text is cut, never the note; `stripNote` stops duplicates). The API is not changed. (2) search = `CulmeraAssist.rank(q,{live:true})`: "Closest to your search" ordered list, other groups hidden; no result = message + "Describe it to the assistant" (moves the text into the box). No search = collapsible groups (`<details class="grp">`) with a selected counter; every type is a card (name + one line) and keeps `data-pick` + `aria-pressed`. Placeholder = `strings().sp`.
- `css/style.css` (end): chat look, assistant card, groups and cards.
- Tests: `tools/onepage-test.py` (+ any test that pressed a `[data-pick]` directly) now opens the type's group first (`pickc`), because types are inside closed groups. New `tools/assistant-ui-test.py`.
NOT DONE: see PROMPT-NEXT.md.

# Phase 4B (front): the FOUNDER side of offers  [PARTLY DONE: written, NOT yet confirmed in a browser. Read "STATE" first]
Deploy order for the whole phase: migration-014, then the Phase 4 back end, then this front end. Do NOT publish this front end until the open items below are closed.
STATE (honest):
- `node --check js/team.js` passes and `node tools/validate.js` shows the same 6 old failures only. Nothing else about team.js is proven.
- `tools/offer-founder-test.py` (mock Supabase + mock /api/reply): last run 62 checks passed, 7 failed, then the run stopped (the local server was gone). The 7 failures were NOT yet judged: several look like errors in the test (a textarea `maxlength` stops the test from typing a 1001-character text; an expected message in a different case), the rest could be real. Judge each one first.
- `tools/offer-test.py` (client side): its one failing check (Arabic price) was a wrong expectation (Arabic prints `1,200.50 USD`); the check in the file is corrected, but the whole file was NOT re-run after that.
DONE:
- `js/team.js` (Founder only): reads `brief_offers`; offer form in the client page (`offer`) and in the visitor page (`voffer`); live warning against the client's own range (`LRE`, last number x 1/7/30; `From N`, `No fixed timeline`, empty, unknown = no warning); list with status, email state, price `USD 1,200`, duration built from `dur_unit` + days (as in the account), scope/terms/client reason escaped; Withdraw (asks first), Resend email, and for visitor offers Mark accepted / declined (asks first); `stage_mail` button next to the project status (hidden while the stage is "not started"); CSV "Offers" = ref,status,price_usd,duration_text,email_status,created_utc,answered_utc (no scope, terms or reason). Errors are chosen by `code` and HTTP status, never by the English `error` text. Partner and Director code paths are unchanged: they never read `brief_offers` and never call /reply.
- `js/i18n/{en,ar,de,fr}.js`: new `L.tof` (same keys in all four; French has no-break spaces before ? : ; !).
- "Discovery conversation" wording removed in en, de, fr AND ar (the prompt said Arabic had none: it had it) and in all 77 service entries of `js/catalog.js` (+ the matching translation keys). New wording: "we review your brief and reply within 24 hours" / "if we need to talk, our team will invite you to a short call". `brief.discH` is not used by any code; its text is now "What happens next".
- `css/style.css` (end): `.ofwarn`, `.ofrow`.
- Everything of Phase 4A is included again (`js/portal.js`, tests) so one zip is enough.
NOT DONE:
- Judge and fix the 7 failures of `offer-founder-test.py`, then re-run it to the end.
- `tools/roles-test.py`: add `/brief_offers`, `/my_project_stage` and `/reply` to the Partner/Director forbidden reads (the code already avoids them; the test is not updated).
- Front mutation check (5+ deliberate breaks, each must be caught).
- `tools/i18n-test.py` for all pages in four languages at 360 and 1280.
- The old tests re-run against the baseline (`brief-test`, `onepage-test`, `roles-test`, `notify-test`, `portal-test`, `auth-test`, `launch-test`, `convo-test`, `announce-test`, `team-test`) and the Phase 3 browser tests (Founder invitation, client accept/decline/cancel).
- NOT RUN, ever: real Supabase, real email, Turnstile, `npm run test:rls`, a real phone, RTL screenshots.

# Phase 4A (front): the CLIENT side of offers + follow-up bar  [browser-tested with mock Supabase only: see the end]
Deploy order for the whole phase: migration-014, then the Phase 4 back end, then this front end. Without migration 014 the offer section hides itself silently (404) and the page works as before.
- `js/portal.js`: new `#of` section in the account (only when there is an offer; no heading otherwise). Reads `brief_offers` (his own rows, no req_id/email_status) and `my_project_stage?select=stage`. Card: price `USD 1,200` (Latin digits, `dir=ltr`), duration BUILT from `dur_unit` + `dur_min_days/dur_max_days` (not from the English `duration_text`; Arabic dual/plural rules, a range never takes the singular or dual), scope and terms with `esc()` + `dir=auto` (empty terms = nothing). Accept asks first ("Accept this offer for USD 1,200?"), then ONE PATCH `brief_offers?id=eq.X&status=eq.sent` with `{status:'accepted'}`; Decline opens an optional reason (max 1000) then `{status:'declined',answer_note}`. After one row comes back: `notify('offer', id)` and a confirmation with NO date. Zero rows = "offer changed" + reload. 401 and connection-lost have their own messages. Focus goes to the status message. Table missing = section hidden; connection lost = message + Retry.
- Follow-up bar `#pgt` replaces the old timeline when the brief is not draft/lost/archived: Received, Under review, Offer, Offer accepted, Project in progress, Delivered. No dates. Index: submitted 0; in_review/scheduled/in_discussion 1; open offer 2; accepted offer or status won 3; stage building 4; delivered 5; a declined offer lifts nothing. Redrawn after the offers load.
- `js/i18n/{en,ar,de,fr}.js`: new `L.of` and `L.pg` (all four languages, same keys; unit tables carry the five plural categories so the key check passes). The partial "How we work" text change of the earlier partial zip is included. Inserted by a script that refused any other count than one.
- `css/style.css` (end): `.ofc`, `.ofc-card`, `.ofc-dl`, `.ofc-h`, `.ofc-tx`, `.ofc-acts`, `.pill.of-*`.
- `tools/offer-test.py` (NEW, client side only).
- TESTS RUN (Chromium, mock Supabase + mock /api/notify): see the summary of the delivery message for the numbers. `node tools/validate.js`: the same 6 old failures only.
- Measured, NOT caused by this phase: the header menu button `#mnu` overflows at 360 px in German and French (same with no offer).
- NOT DONE (Phase 4B, Founder side): `js/team.js` offer form + live warning, offers list, Withdraw / Resend / Mark answered, "Tell the client by email" (`stage_mail`), CSV "Offers", `L.tof`, `roles-test` additions, the front mutation check, `i18n-test`, the old tests re-run against the baseline (the baseline run did not finish), the visitor-without-account case.
- NOT RUN: real Supabase, real email, `npm run test:rls`, a real phone, RTL screenshots.

# Phase 4 (front): PARTLY DONE: only the "How we work" texts are changed  [NOTHING in this entry was tested in a browser]
Deploy order for the whole phase (when it is finished): migration-014, then the Phase 4 back end, then this front end. THIS partial change alone is safe to publish at any time (texts only).
- DONE `js/i18n/en.js`, `ar.js`, `de.js`, `fr.js`: the old promises are gone ("first call is free", "we meet on Microsoft Teams", "discovery conversation"). New path: brief, reply within 24 hours, written offer (price in US dollars, what is included, duration) accepted or declined from the account, build in stages, handover; a call only if the team invites you. Keys changed: `engage.steps[1..2]`, `pricing.steps[0]` (and the same text in the account pack `price[0]`), `pricing.cta`, `closing.sub`, `auth.next[1]`, `auth.pricing`, `how[1..2]`, `hfaq[1..3]`, the `scheduled` step text of `dr.steps`. Each old string was replaced exactly once (a script refused any other count).
- `node tools/validate.js`: the same 6 old failures only (5 missing images in the light zip, "8 languages"), nothing new.
- Baseline measured BEFORE this phase on the delivered front: `brief-test` 1 failed, `onepage-test` 0 failed, `roles-test` 2 failed, `notify-test` times out waiting for `.cal`. Not re-run after the text change.
- STILL OPEN (left on purpose, ask Ahmed): "discovery conversation" / "Erstgespraech" / "entretien de cadrage" still appears in `brief.discH`, `brief.unsureH`, `rnote`, the catalogue FAQ answers and `sum`. It is not a free-call promise, but it assumes a meeting. Decide the wording with Ahmed.
- NOT DONE: client offer card and answer buttons, project tracker, Founder offer form and warning, CSV "Offers", all `of.*` / `pg.*` / founder texts, CSS, every new test, mutation check, `i18n-test`.

# Phase 3 (front): meetings by invitation only  [NO tests were run on this front end: see the end]
Deploy order: migration 013, then the Phase 3 back end, then this front end (deploy them close together: between the migration and this front end the old "Book a meeting" button fails).
- `js/portal.js`: `#/meeting` is now only a redirect to `#/account` (old links keep working). The "suggest a time" fields are gone from the conversation. New invitation message (kind `meeting_invited`) with Accept / Decline buttons while it is open, its status afterwards, and the meeting link only once confirmed. Call card in the account: invited (Accept / Decline), confirmed (link + Cancel with a confirmation question), done; no "Book" button anywhere. Accept, decline and cancel are one PATCH of the status on the client's own row, followed by `notify('meeting', id)`.
- `js/team.js` (Project Manager): new form "Invite the client to a call" on the client page (date and time in his own time zone, 15/30/45 minutes, https link, optional note) calling `reply` action `invite`; a second invitation replaces the open one; a confirmed call blocks it. States `invited` and `declined` added; the "requested" counter, the tab badge, the "Calls to confirm" card, the "call requested" to-do and the "suggest a meeting" checkbox are removed. Invitations are for account clients only (the visitor note says so).
- `js/auth.js`: the call card query now reads invited, confirmed and done calls (declined and cancelled are not shown); notification comment updated.
- `js/brief.js`: the "Request a call (optional)" button is removed from the done screens.
- Texts in en, ar, de, fr: changed `cta.book` (removed, it was unused), `auth.next[1]`, `auth.meetNone`, `pb.bookCta` (removed), `pb.doneNext`, `pb.nextSteps`, `brief.nextSteps`, `mt.*`, `cv.*`, `tm.rp.*`; about 60 dead keys removed. New: `mt.accept/decline/invitedNote/...`, `cv.invitedH/invitedNote`, `tm.rp.invite*`, `tm.rp.iv*`.
- `css/style.css`: `.pill.invited`, `.pill.declined`.
- `node tools/validate.js`: same failures as before (missing images in the light zip, "8 languages"), no new one; the four language packs pass the key check.
- NOT DONE / NOT RUN: every front test (portal, convo, team, i18n, mutation check), real Supabase, real email, a real phone, RTL screenshots. The Founder invitation form was never run in a browser.
- Not touched: the old data-request code (dead) and the empty "Data requests" tab.

# Phase 2 (front) - UPDATE: Founder view added, add-files race fixed  [tests NOT fully re-run, see the end]
- FIXED `js/brief.js`: real race in `addFiles` (the limit of 6 was checked BEFORE the slow `prepare` and the file added AFTER it, so two adds at once passed the limit). Now one add at a time (queue `FQ`), limit re-checked after `prepare`, and "Start over" during a prepare drops the file (`FGEN`). `tools/files-test.py`: 0 failed in 3 runs after the fix. No dedicated regression test for the race yet.
- NEW `js/team.js` (Founder only): client page and "Public briefs" show "Logo and pictures": count from `brief_files` (own token, no `path` column), pictures fetched ONLY on "Show pictures" via `/api/upload list` (Bearer), `referrerpolicy="no-referrer"`, links renewed before the 5 minutes end (timer 4 min + one retry on image error, max once per 15 s), Delete with confirmation (`delete`, `ref` sent for CB- briefs). Only the box is redrawn (typing in the reply form survives). CSV "Brief files" = brief_ref, kind, bytes, created_utc (no link, no path). Partner/Director never read `brief_files` or call `/upload`.
- Texts: added `L.tm.fl.deleted` and `L.tm.fl.yes` in en/ar/de/fr. CSS at the end of `css/style.css` (`.flgrid`, `.fli`, `.flf`).
- NEW `tools/files-founder-test.py` (mock Supabase + mock /api/upload). `tools/roles-test.py`: `/brief_files` added to the Partner/Director forbidden reads.
- Test status: files-founder-test passed everything except 2 checks whose expectations were wrong because a new section was placed in the wrong order in the test file (public-brief delete count, CSV rows). The links-renewal section (fake clock) was written but its result was NOT confirmed. roles-test with the new rule was NOT confirmed.
- NOT DONE: signed-in client test, front mutation check, baseline comparison of all old tests, phase-1 leftovers, privacy text (needs legal review: must mention pictures).

# Phase 2 (front): logo and pictures with the brief  [PARTLY DONE: the Founder view is NOT done yet]
Needs the back end of Phase 2 and `migration-012-brief-files.sql` FIRST (order: migration 012, back end, front). Without them the brief still works; the pictures just do not go and the visitor is told so.
- `js/files.js` (NEW, loaded before `brief.js` in `index.html`): the real type is read from the first bytes (a text file renamed .jpg, an SVG, a file over 5 MB are refused); the picture is shrunk (1600 px, logo 600 px) and re-encoded on a canvas (WebP, else JPEG/PNG), which drops camera and location data; the main colours of a logo are worked out in the browser. Nothing leaves the browser except to the CULMERA API.
- `js/brief.js`: a "Logo and pictures" box in section 2 (logo + up to 6 pictures, buttons and a drop zone, remove, live status, the sentence "Your pictures are seen by our team only."). Pictures live in the page's memory only (never in the saved draft or localStorage). Visitor: the brief is sent first; the API answers with a one-time secret; the pictures are then sent one by one with the reference and the secret; the done screen shows every picture as Sent / Not sent with a retry for the failed ones; no secret from the API (old back end, migration 012 missing) = the brief is saved, the visitor is told the pictures did not go. Signed-in client: pictures go up as soon as they are chosen (the draft is created first if needed), pictures already stored are loaded again with fresh links, and submit waits until every picture is sent.
- Preview (side column): company name, logo and its colours, built from local blob addresses. No outside request.
- Texts in en, ar, de, fr: `L.brief.files` and `L.tm.fl` (the Founder strings are ready, not used yet). `css/style.css` (end of file). `node tools/validate.js`: no new failure.
- Test: `tools/files-test.py` (NEW, needs `tools/files-fixtures.py` first). Last run: 3 failures in the run before the last edit, 5 in the last run: see below.
- NOT DONE: `js/team.js` (the Founder seeing, deleting and exporting the pictures), the signed-in client's test, the mutation check of the front, the old tests re-run against the baseline, the privacy text (needs a legal review: it must mention the pictures).
- KNOWN OPEN: `files-test.py` fails on "six pictures plus a logo", "the 7th picture is not added", "Remove takes a picture out", "logo + 5 pictures uploaded (got 7)" and "done screen lists every picture as Sent". Not yet known whether this is a real bug (adding 3 files at once past the limit of 6?) or the test; look at it FIRST. Earlier run: only the 360 px German/French overflow (probably the old header-menu overflow, not judged any more) and a request check.
- Baseline before this phase: `brief-test.py` already had 2 failures on the delivered code ("the optional time range is autosaved as one short text", "the saved time range comes back into its fields"), `onepage-test` 0, `notify-test` 0.

# Brief redesign, phase 1 (front): one-page brief
Deploy AFTER the back end of phase 1 (without it the page still works only when the visitor fills company and country).
- `js/brief.js`: the brief is ONE page, no steps and no Next button: 1 Outcome (cards, "We picked for you", starting points, "Browse all types"), 2 Project (goal with an example, optional time range, optional Advanced details closed), 3 You (visitors only), then Send. Signed-in clients: same page without section 3, autosave and submit unchanged.
- Choosing an outcome shows at once "We picked for you: <starting point>" with its one-line description and "Change selection" (opens the three starting points and the refine chips). Our pick follows the outcome while it is still our pick; a hand-picked set is never overwritten; "Not sure yet" clears our pick.
- Required: name, email, consent, and the goal (not for "Not sure yet"). Company, country, role, phone are optional (a given country needs 2+ characters). Errors are shown on the fields (aria-invalid, role alert) and in one line above the button.
- "How soon do you need it?" is replaced by an optional time range (from, to, days/weeks/months, or "No fixed timeline"). It is stored as ONE English text in `project.launch` ("2–4 weeks", "From 3 months", "Up to 10 days", "No fixed timeline", max 60 characters), so the back end, the Founder console and the autosave need no change. Old saved values like "10 days" still load.
- One line under the send button: a written offer with price and timeline from the Project Manager (no dates, no numbers). Example answers beside the goal question per outcome.
- Only the changed sections are redrawn, so the verification widget is drawn once, typing is never lost, and keyboard focus stays on the pressed control.
- Texts: new and changed keys in `js/i18n/{en,ar,de,fr}.js` (L.brief.picked, pickedMine, pickedNote, pickedEmpty, change, goalEx, successPh, durFrom, durTo, durUnit, durU, durNone, offerLine; changed: steps, why, launch, pick, checks, company, country, L.pref, x.e.step, x.e.country, x.sum.timing). `node tools/validate.js` passes the language checks. The `an` block of ar/de/fr was re-indented by the tool (no text change).
- `css/style.css`: `.bl.one`, `.bs`, `.bsh`, `.pickd`, `.dur`, `.durrow`, `.offer` (end of file).
- Tests RUN (Chromium, mock Supabase and mock API): `tools/onepage-test.py` (NEW, 73 checks, en/ar/de/fr), `brief-test` 62/0, `notify-test` 23/0, `flow-test` 22/0, `replies-test` 26/0, `project-test` 47/0, `testimonials-test` 21/0, `convo-test` 92/1, `roles-test` 38/1, `team-test` 29/0 then a timeout, `announce-test` 25/1, `portal-test` 61/4 then a timeout, `auth-test` 31/1, `launch-test` 27/2. Every failure listed after the first group also fails on the ORIGINAL code with the same counts (meeting time zones, data-request buttons, consent, pictures, announcements): not caused by this phase.
- Old tests updated: brief-test, notify-test, portal-test (no step buttons any more). `tools/browser-test.py` is OLD and was already broken (meeting step); not touched.
- NOT RUN / NOT PROVEN: the real Supabase, the real Turnstile (a mock was used), real mail, `npm run test:rls`, `node tools/validate.js` fully (the slim zip has no images/fonts: those checks fail for that reason only), a real phone.
- Meeting: untouched in this phase (still `#/meeting`, "Book a meeting"). Thank-you texts still say "we reply within 24 hours" (the owner confirmed it is real).

# Announcements (needs back end migration-010-announcements.sql, run it BEFORE publishing this front end)
- New tab "Announcements" (Founder only, #/team): title, message, number of days (1 to 365), Publish. Lists "Live now" and "Ended"; Delete asks first, then removes the notice for good.
- js/announce.js (new, loaded in index.html): every visitor sees the live notices top right, same palette as the site; the x button closes one (kept in this browser). Text is shown as plain text. Refreshes every 5 minutes.
- If migration 010 is not applied yet: the site works as before (no banner); the Founder tab says to run the migration.
- Strings in en, ar, de, fr (L.tm.an, L.tm.tabs.announcements). Test: tools/announce-test.py (26 checks). roles-test and team-test updated for the new tab.

# Project status + amount, and faster images
Needs the back end's `migration-009-project-status.sql` (run it BEFORE publishing this front end; without it the pages still work but everybody shows "Not started").
- Founder (client page, js/team.js): new "Project status" form: Not started / Website in progress / Website delivered. For "delivered" the Founder enters the amount in USD.
- Partner and Director: columns "Project status" and "Amount (USD)" right after the client name. The amount shows only when delivered, with the message
  (Partner: "will be transferred to your Director"; Director: "will be transferred to you"). Strings in en, ar, de, fr (L.tm.pst, projH, amtToDir ...).
- Images: every service picture now exists in 480, 960 and 1440 px (webp, quality 85, made from the original PNG) next to the 2816 px original; home pictures also have an 800 px copy.
  js/app.js uses srcset/sizes, so each screen downloads only the size it needs. Same pictures, same look. The unused PNG sources (259 MB) are NOT in this delivery: keep them on your computer.
- Tests: tools/project-test.py (new) plus roles, team, convo and portal tests pass (mock Supabase).

# Phase 2.3 (Founder console, js/team.js) - DONE and browser-tested with a mock Supabase / mock /api/reply
- Client page in #/team (Founder only): Partner name AND Director name (or "Direct"); the conversation with the client; a reply form (message, optional price,
  "suggest a meeting"); email state per message (sent / failed / skipped) with "Resend email" for failed or skipped ones.
- A call the client asked for: "Confirm the call..." opens a form with the Teams link (https only, pasted by hand), an optional note and an optional new time.
  The old one-click "confirm" (no link) is gone. The link is shown to the Founder as a plain https link.
- New tab "Public briefs" (Founder only): the visitors' briefs, their details, the replies already sent, and an email-only reply form.
- Every write goes through POST /api/reply with the Founder's token and a NEW req_id on every press (reply, confirm and resend).
- Partner and Director: nothing new. They do not request brief_messages / visitor_replies / briefs, and no reply form, price or link is ever drawn for them
  (tools/roles-test.py proves it). Strings: L.tm.rp in the four languages.
- Files changed in the front: js/team.js, js/i18n/{en,ar,de,fr}.js, css/style.css (plus 2.2: js/brief.js, js/portal.js, js/auth.js).
- Tests run (Chromium, mock Supabase): tools/flow-test.py (new: the WHOLE client<->Founder flow with one shared state and two browsers, 22 checks), tools/replies-test.py (new), roles-test.py (updated), team-test.py, convo-test, portal-test, brief-test, auth-test, notify-test, launch-test, testimonials-test: all passed. tools/browser-test.py is OLD: it still fills the meeting step that Phase 2.2 removed from the brief, so it stops at that step (brief-test.py covers the new brief). NOT run: the real Supabase, the real mail, npm run test:rls.
- If migration 008 is NOT applied yet, the Founder console still opens; the conversation and Public briefs show a clear message instead of data.

# Phase 2, step 2.2 (front: brief and client page): DONE (v4), NOT PUBLISHED

Needs the back end of step 2.1 and `migration-008-replies.sql` first (order: 008, back end, front).

## Done in code
- `js/brief.js`: the meeting step is gone (visitor: 4 steps, signed-in client: 3). The public brief sends `locale`.
- `js/i18n/{en,ar,de,fr}.js`: meeting texts removed; new namespace `cv` (conversation and reply form), same keys in the 4 files.
- `js/portal.js`: conversation on `#/account` (Founder messages, price only inside his message, call proposal, confirmed call with an https-only Teams button, `rel="noopener noreferrer"`), reply form (message 1..4000 + OPTIONAL day/time/length in the client's time zone, at least one hour ahead, fresh `req_id` per message). The client cannot confirm.
- `js/auth.js`, `css/style.css`.

## Bugs found by the new browser test and fixed (v2/v3)
- `js/portal.js`: after the client suggests a new time, the call card on top of `#/account` kept showing the old CONFIRMED call and its Teams link. Now `cardRefresh()` reloads it (`id="mcard"`).
- `js/auth.js` notify queue: two events back to back (meeting, then client_reply) lost the second one until the next page load, because the running flush saved its old copy of the queue over the new item. Fixed with `nAgain` (run again right away) and "keep what was added while sending".

## Tests: what was RUN (headless Chromium, mock Supabase)
- `tools/convo-test.py` (NEW): 93/93 pass, last run after every code change (69 checks of the flow + section 10: the account page in ar, de, fr, en at 360 and 1280 px, no English left, no raw keys, nothing inside the page sticking out sideways). Details of the flow checks: 69/69 pass (conversation, form, optional time, req_id, one-hour and 12-month limits, 6 unsafe Teams links refused, HTML escaped, price only in the Founder's message, client cannot confirm, Partner/Director load nothing, 360 px). This run included the queue fix.
- `tools/notify-test.py`: 0 failed. `tools/auth-test.py`: 0 failed. (after the queue fix)
- `tools/brief-test.py`: 0 failed (60). Updated: visitor = 4 steps; NEW section 17: the visitor submit sends `locale` (en, ar, de, fr) and no meeting field.
- `tools/portal-test.py`: 0 failed (78). Updated: the brief review is step 4 and shows the optional "Request a call" link (`#/meeting`).
- `tools/i18n-test.py` (fr, de, ar): 179 pass, 34 fail. ALL 34 also fail on the ORIGINAL live front (fr 360 px sideways scroll 16 px on 14 pages, de 360 px 2 px on 14 pages, "8 languages" expected but 4 exist, for fr, de, ar; zh, ru, pt, nl are Batch 2). Not caused by Phase 2. Same counts per kind on the original (fr and de/ar compared).

## Also run
- `node tools/validate.js`: only the old known failure (`js/boot.js` lists 4 of the 8 languages; zh, ru, pt, nl are Batch 2). Nothing new.
- Known, NOT from Phase 2: at 360 px the header menu button sticks out of the page in French (16 px) and German (2 px) on every page, also on the original live front. `convo-test.py` section 10 therefore judges only what is inside the account page. Fix later in the header CSS if wanted.

## NOT done
- The privacy text still lists "meeting preferences" and does not mention the conversation messages: needs a legal review.
- Step 2.2 is finished. Steps 2.3 (Founder console, `js/team.js`) and 2.4 (final review and deployment steps) are not started.


---

# Phase 9, step 1 (roles): Partner, Director, Founder

Needs the back end's `migration-007-roles.sql` (the page reads the new views). Deploy the back end and run the migration BEFORE publishing this page, or Partner and Director dashboards show a load error until the views exist. The Founder page is unaffected.

- `js/team.js`: Partner reads only `partner_clients` and sees names, the count and the project per client (no status, brief, call, owner, search by email, client page or notes). Director reads `director_team`, `director_clients`, `director_briefs`, `director_meetings` and sees partners with their clients, the project per client, brief status and answers, calls: read only (no status form, no confirm / finish / cancel, no notes, no invite form, no deactivate, no CSV, no contact details). The Founder page is unchanged. No new text: every label reuses an existing one, so the 4 language packs need no change.
- `tools/roles-test.py` (new): 38 browser checks with a mock Supabase (what each role sees, what it asks for, nothing written). `tools/team-test.py`: the old Partner and Director sections (old rules) were removed; Founder, invitation-link and layout sections pass.
- Known, not from this change: `node tools/validate.js` still reports that `js/boot.js` lists 4 of the 8 languages (zh, ru, pt, nl are Batch 2).

---

# Phase 8, header fix + French polish (after Batch 1)
- Header: every item stays on ONE line (cause: global `overflow-wrap:anywhere` on `.chip/.btn` broke "EN" and "Search" letter by letter and links wrapped). Search is now an icon button (tooltip shows Ctrl K). `fit()` in `js/app.js` steps down only when labels do not fit: short button text, then the menu button. Works for every language and for the "Your account" label change after sign-in.
- French: non-breaking space before `: ; ! ?` and inside « », and "relire" -> "examiner".
- Still to deliver (Batch 2): zh, ru, pt, nl.

---

# Phase 8, Batch 1 (languages): system + Arabic, French, German

**Status: delivered for review. zh, ru, pt, nl are Batch 2.** Translations are AI-assisted: a native speaker must review each language before launch.

## What is new
- `js/boot.js` picks the language (`?lang=xx`, saved choice `culmera.lang`, browser language, English) and loads only `js/i18n/<code>.js` before any other script, so the first paint is already translated. `LANGS` there holds the 8 languages (en fr de zh ru pt nl ar). TO ADD A LANGUAGE: one file in `js/i18n/` + one line in `LANGS` (+ the code in the SQL check).
- Pack format: `window.I18N_PACK={code,L,CAT}`. `L` has exactly the keys of `en.js`; `CAT` translates every catalogue sentence. `js/lang-apply.js` translates only display fields of the catalogue. Module names stay English as saved keys and are shown through `TR()`. Option values stay English; labels come from `L.optL` through `OL()`.
- Language switcher in the header (desktop) and in the mobile menu: native names, `lang`/`dir` on each option, `aria-current`, Esc and arrow keys. Choosing a language saves it and reloads the same address (hash kept). The reload is deliberate: it refreshes every module's cached text reliably.
- Title, description, `og:*`, `twitter:*`, `og:locale` follow the language. No `hreflang` (hash routes cannot have per-language URLs; that belongs to Phase 1).
- Turnstile language comes from `LANGS[code].ts` (`pt` uses `pt-br`, `ar` uses `ar-eg`: Turnstile has no European Portuguese).
- About 45 English texts that were written inside the code (validation messages, brief summary, slider buttons, footer, tooltips, stat labels) moved to `L.x`, `L.statL`, `L.optL`.
- CSS: per-language system font stacks (ar, zh, ru), no letter-spacing for ar/zh, hyphenation, wrap-safe buttons. FIX found by the new test: the class `.lg` already existed as a grid class, so the switcher uses `.lsw`.
- `LOCALES` in `brief.js` is now the 8 codes. Sign-up already sent `locale`.
- `tools/validate.js` now fails the build if a pack has a missing or extra key, an empty text, a different `{placeholder}`, a changed non-text value, a catalogue sentence or option label without translation. Proven by a deliberate mistake.
- `tools/i18n-test.py`: every public route in every delivered language at 360 and 1280 px (lang/dir, no JS errors, no sideways scroll, no English sentences left, switcher, persistence after reload, mobile menu). Last run: 213 passed, 0 failed (ar, fr, de). `tools/i18n-pseudo.js` makes a marker language to hunt hard-coded text.
- Old tests (auth, brief, launch, notify, portal, team, testimonials) pass. `browser-test.py` already failed before this phase (waits for `.ref`).

## Not tested
- Private screens (account, meeting, dashboards) in ar/fr/de were checked only through the validator (every string translated) and the static scan, not by a browser crawl.
- Testimonials stay in their approved English wording by design.

---

# CULMERA front end: change notes

## Positioning and structure
- Home rebuilt: clear hero, five capability areas, case studies (hidden until verified), how an engagement works, what we pay attention to, honest proof, capabilities, brief CTA.
- Catalogue grouped into five public areas (Websites and digital experiences, Business systems and platforms, Commerce and booking, AI automation and data, 3D and immersive). All 77 types stay reachable and searchable. Old category links redirect to the new areas.
- Internal levels L1 to L5 are shown as Essential, Standard, Advanced, Platform, Enterprise.

## Truthfulness
- Removed the invented figures, client list, testimonials, leadership profiles, certifications and AI-generated portraits (images/people deleted).
- Proof is driven by `proof` in `js/config.js` and only renders when `verified:true` and `permission:"approved"` (certifications: only when every certificate has a holder and a verification link). Photos are used only when `photoReal:true`, otherwise monograms.
- Case-study data model and pages (`#/work`) exist but stay hidden until a verified case study is added.

## Brief
- Starts with the business outcome (7 simple choices incl. "Not sure yet", which recommends a discovery conversation and needs no types).
- Each step explains why it is asked. Budget and timing are preferences. Details are optional and under "Advanced".
- Success screen only after the API confirms the save (reference number, next steps, contact method). Offline, server and configuration problems get a clear "not saved" screen with email/PDF/copy fallbacks and a retry. Fixable errors (for example a past time slot) stay on the review step.
- Turnstile now renders on the review step (the token was previously lost) and on the contact form.

## Performance, motion, accessibility
- Local fonts only (no Google Fonts); Three.js self-hosted (js/vendor); GSAP removed (light rAF parallax).
- One hero scene; group pages may show one scene; cards use SVG. Scenes are disposed on route change, pause off-screen and respect reduced motion, small screens, save-data and low-memory devices.
- Preloader is a short optional transition (about 0.8s maximum, skipped for reduced motion and repeat visits).
- Focus moves to the page heading on navigation; semantic headings; labelled controls; carousel only when 2+ verified testimonials exist.
- RTL: set `L.dir="rtl"` (or add `?dir=rtl` to preview). Logical CSS properties; inputs for email, phone, dates and times stay left-to-right.

## Tooling
- `node tools/set-urls.js <site> <api>` sets the final addresses everywhere (config, meta tags, sitemap, robots).
- `node tools/build-routes.js` regenerates `routes.json`, `sitemap.xml`, `robots.txt`.
- `node tools/validate.js [backend-dir]` runs the static checks (no old URLs, no unverified claims, slug and option parity with the API).

## Phase 0 cleanup (platform build)
- Deleted `images/people` (AI portraits).
- No WhatsApp number or button: `whatsapp` removed from config; brief phone label is now "Phone (optional)". Catalogue entries that mention WhatsApp describe services we build for clients and stay.
- Contact email is `info@culmera-solutions.com` everywhere (config); the old Gmail address is gone.
- Site address set to https://culmera-solutions.com (config, canonical/Open Graph, sitemap, robots) and a `CNAME` file added for GitHub Pages. The API address is still a placeholder until the Vercel project exists.
- `supabase.url` and `supabase.key` (publishable key only) added to config for the upcoming portal.

## Phase 1, step 1
- Removed the leftover images/people folder (AI portraits) that was still in the repository copy. Nothing referenced it.

## Phase 3, step 1: accounts
- New `js/auth.js`: sign-up, sign-in, password reset, new password, account page. No library: Supabase Auth over HTTPS with the publishable key only, PKCE flow (email links return to `<site>/?auth=confirm|recovery&code=...`, which the hash router cannot break), automatic token refresh, sign-out.
- Sign-up sends `full_name, company, country, phone, partner_code, locale` and never a role. `?ref=CODE` pre-fills the partner code (editable). Turnstile token is forwarded for Supabase CAPTCHA.
- Account page shows brief status, meeting, details and next steps; staff roles see a short note until Phase 4. Suspended users are signed out.
- Header gets Sign in / Your account. Auth pages are noindex (except sign-up and sign-in in the sitemap).
- `tools/auth-test.py`: 32 browser checks against a mocked Supabase.
- English only for now; translations come in the languages phase.

## Phase 3, step 2: autosaving brief for signed-in clients
- Signed-in clients get a 3-step brief (Outcome, Project, Review). Name, email, company and country come from the account, and the meeting is booked in the next step (3.3), so those two steps are not asked again.
- Every change is saved automatically (about 1.2 s after you stop typing) to `client_briefs` with the user's own token; Row Level Security decides what is allowed. The first change creates one draft; opening the page never creates an empty row. Failed saves are shown honestly ("Not saved yet"), retried a few times, and can be retried with "Save now". A save that the database rejects (the team has moved the brief on) switches to a read-only view instead of looping.
- Answers are stored as `{v:1, project, refine, items}` using slugs and option values, which are identical in every language. Every value is whitelisted and trimmed both when saving and when loading, so stored data can never inject HTML or unknown types.
- Submit = status draft -> submitted (the only change a client may make). After submitting, answers can still be edited and are saved; once the team changes the status the brief is read-only and shows its status.
- This device and the server are reconciled: first time on a device the local catalogue picks are merged with the server draft; after that the server copy wins unless this device has unsaved changes.
- Visitors keep the existing public form (`/api/brief`) and see an invitation to create an account. Sign-out now also clears the local brief draft and reloads, so nothing stays on a shared computer.
- New privacy block "Accounts". New strings live in `L.pb` (English only until the languages phase).
- Tests: `tools/brief-test.py` (43 browser checks against a mock), `tools/auth-test.py` still 32/32. Back end: 23 RLS isolation tests (one new test for the exact query shapes).

## Phase 3, steps 3 and 4: meeting booking, status view, data rights
- New `js/portal.js` (no library). Route `#/meeting` (private, noindex, not in the sitemap).
- **Booking (3.3).** Calendar grid (keyboard: arrows, Home/End, PageUp/PageDown, Enter) and hour/minute selects, any day and any time (no studio hours), lengths 30/45/60 from `L.opts.duration`, optional note (max 1000). The client's time zone and the studio time zone (`ownerTimezone`) are shown side by side, both while choosing and after booking. Times in the past or less than one hour ahead are refused with a friendly message (same rule as the database; the page adds one minute of safety). Booking needs a **submitted** brief (the call is built around it); a draft or missing brief is sent back to the brief. One active (requested/confirmed) meeting per brief: change = update the same row (status goes back to `requested`), cancel = status `cancelled` after a confirm step, then a new request is possible. A client never confirms. If the team has already moved a meeting on, the database changes zero rows and the page says so and reloads it. After a call is marked done the page offers no further booking.
- The 3.2 screens no longer say "we email you": the brief success screen and the submitted brief now have a "Book your free call" button. No email is sent for bookings until Phase 5; the page says the team confirms and the status appears here.
- **Account page (3.4).** The meeting card shows the time in both zones, status, length and a Book / Manage button. New status timeline from `client_briefs.status` (Draft, Submitted, In review, Call scheduled, In discussion, Agreed; closed and archived get a note). New "How pricing works" block (free first call, scoped brief, written quote before any work; no prices). New "Your data" block: request a copy of your data or deletion of your account. A deletion request asks for confirmation first, is only recorded in `data_requests` for the Founder, and nothing is deleted automatically. If the table is missing the page says so and offers the email.
- Privacy text now says the requests can be made from the account page.
- Floating "Start your project brief" button is hidden on the booking and account pages.
- Needs `supabase/migration-003-portal.sql` in the back-end repo (run once in the Supabase SQL Editor): unique active meeting per brief and the `data_requests` table with Row Level Security.
- Tests: `tools/portal-test.py` (78 browser checks against a mock), `tools/brief-test.py` 43/43, `tools/auth-test.py` 32/32.

## Phase 4: partner portal and management consoles
- New `js/team.js` and one private route `#/team` (noindex, not in the sitemap). It adapts to the role; clients are sent to their account, and staff opening `#/account` land on the dashboard. Everything is read and written with the signed-in user's own token, so Row Level Security decides what each role sees; buttons the database would refuse are simply not shown.
- **Partner:** personal code, link builder (home or sign-up page) with copy button, own clients with brief status and call, client page (details, answers shown as plain text, internal notes), counts by status, and the **Partner Playbook**.
- **Director:** the same for the whole group, plus brief status changes, confirming / finishing / cancelling calls (two time zones shown), "needs attention" list, group totals, partner list with activate / deactivate, invitations (partners into his own group only) and cancelling invitations.
- **Founder:** everything above for all groups, plus reassigning clients, moving partners between groups, changing Partner / Partner Director roles, suspend and delete (both ask for confirmation first), data requests (export / deletion) with status handling, activity log, CSV export of clients, briefs and calls.
- **Playbook** is read from the database table `playbook` (staff only), not from the public site files. Edit it in Supabase > Table Editor > playbook.
- Invitation emails: the invited person opens the link, lands on "Welcome to the CULMERA team", enters a name and a password, then goes to their dashboard. Tokens are removed from the address bar immediately.
- CSV cells that start with `=`, `+`, `-` or `@` are neutralised so a spreadsheet cannot run them. Answers, notes and call notes are always escaped.
- Needs `supabase/migration-004-team.sql` (back-end repo) and `api/admin.js` (Vercel). No new environment variables.
- Tests: `tools/team-test.py` (browser, mock), `tools/portal-test.py`, `tools/brief-test.py`, `tools/auth-test.py`.
- English only for now; strings are in `L.tm`.

## Phase 5: email and protection
- `js/auth.js`: `CulmeraAuth.notify(event, id)` tells `/api/notify` (derived from the API address in `js/config.js`) after a real event, with only the event name and a record id plus the user's token. A small queue in `localStorage` key `culmera.notify` (ids only, no personal data) retries after a network or server failure on the next page load; items are dropped after 3 days, 6 tries, or when the server answers 400/401/403/404/409. `culmera.reg.<user>` remembers that a new account was already reported.
- Hooks: first account view of a client (`registered`), `js/brief.js` after a successful signed-in submit (`brief_submitted`), `js/portal.js` after a booking, a reschedule and a cancel (`meeting`). Nothing blocks or slows the page; a failed notification is never shown as an error.
- Visitors without an account are not affected: the public form still goes to `/api/brief`, which emails the Founder as before.
- Tests: new `tools/notify-test.py` (browser, mock Supabase + mock notify API); `tools/team-test.py`, `portal-test.py`, `brief-test.py`, `auth-test.py` still pass; `node tools/validate.js <back>` passes.

## Phase 5 fixes
- Text that was out of date after Phase 4 is corrected: signed-in staff on the brief and booking pages (and the account fallback) now say their tools are in the team dashboard, not "in a later release".
- Privacy text ("Who handles it") now says what the notification emails hold and who receives them: name, company, country and the brief reference or call time go to the CULMERA team and, for a client introduced by a partner, to that partner and their director; never the client's email address, phone, answers or notes. **A lawyer must review this wording (see the launch pack).**

## Phase 6: content and launch
- **Home: "How pricing works"** block (3 steps, no prices, no "best price" claim, one button to the brief). Home order is now: hero, five areas, how an engagement works, selected work (hidden until supplied), pricing, principles, proof, team, leadership, certifications, final call to action. Strings are in `L.pricing` (English only until Phase 8).
- **Selected work: anonymous "features-only" entries.** `proof.caseStudies` entries may now carry `summary` + `features` (3 or more) instead of `problem` + `solution`. They show only when `verified:true` and `permission:"approved"`; the page prints "A features-only description" and never invents a problem, a result or a client name. Text is escaped. With no approved entry the section, the header link and the route stay hidden (nothing is drawn as a placeholder). **No entry is shipped yet: the owner's feature lists for the two projects are still needed.**
- `tools/validate.js`: new checks (pricing block has 3 steps and no price; case-study ids unique and valid; a verified entry must be approved; a features-only entry needs a summary and 3+ features; every outcome needs a source; no "later release" text). Proven to fail when a price is put in the pricing block.
- New `tools/launch-test.py` (browser, 23 checks): pricing block, order, no sideways scroll at 360 px, work section hidden when empty / unverified / too short / no summary, shown when approved, escaped text, no problem/solution invented, no JavaScript errors.
- No new file to delete by hand; `routes.json` and `sitemap.xml` are unchanged.

### Phase 6 addition: "Examples" section (what we can build)
- New home section after "How an engagement works": 8 simple illustrations (platforms with roles, studios and media platforms, dashboards, online stores, booking and client portals, company websites, assistants and automation, operations systems). Each card is labelled "Illustration" and the section says plainly that these are concepts, not client projects. No real project, client, sector, number or person is shown or hinted at. Pictures are inline SVG (no image files, no people), hidden from screen readers; the text carries the meaning. Strings in `L.show`; pictures in `ART` in `js/app.js`.
- Because no client work is published, the "Selected work" section stays hidden until the owner chooses to supply entries (it is optional).
- `tools/validate.js` and `tools/launch-test.py` check the section (8 cards, labelled, no sector or client claim, no external images).

## Brief: no prices, timing in days
- Removed the "Budget range" and "Currency" fields from the brief (form, summary text, answer whitelist). No price or budget is asked or shown anywhere.
- Timing options are now 5, 7, 10, 20 and 30 days (was ASAP / 1-3 months / 3-6 months / Flexible). Old saved answers with budget/currency are dropped by the whitelist on load.
- Privacy text and brief intro no longer mention budget.

## Phase 7: client testimonials
- 12 client opinions from "CULMERA Client Voices" entered in `proof.testimonials` (js/config.js). The owner confirmed the data in the chat (names, roles, companies, wording and ratings) on 2026-11-21; `approvedOn` records it. Display mode: full name, role and company. The "draft / not verified" notice printed in the PDF is not published. The PDF's Gmail address is ignored.
- Ratings are shown one by one (half stars supported, e.g. 4.5 of 5). No average or total rating anywhere; no Review/AggregateRating data.
- Component: `displayMode` full | first | anonymous. Anonymous never prints the name, company or role. Photos only when `photoReal:true` in full mode; otherwise a monogram. Carousel with 2+ entries (pause control, reduced motion respected); dots wrap on small screens.
- `tools/validate.js`: fails if an unverified/unapproved entry is in the file, if rating, displayMode, approvedOn or id are wrong, if a quote carries a price or percentage, or if Review/AggregateRating data appears.
- New `tools/testimonials-test.py` (hidden when empty / unverified, shown when approved, anonymous never reveals the name, escaped text, 360 and 1280 px, RTL preview). Screenshots in /home/claude/shots.
- No database change and no back-end change: no migration for Phase 7 (next migration number is still 006, for Phase 8 languages).

## Phase 2 close-out (fixes found while finishing)
- `js/team.js`: the Founder tab "Data requests" was missing from the tab list (export / deletion requests could not be reached). Restored; `roles-test` passes again.
- `js/brief.js`: `clean()` dropped `project.launch` completely (a no-op line), so the time range never survived a reload or a server round trip. It now keeps a valid range ("2–4 weeks", "From 3 months", "Up to 10 days", "No fixed timeline", the old "10 days" choices; 60 characters at most) and drops anything else. This was the cause of the two old `brief-test` failures.
- `js/brief.js`: signed-in client, Send now retries a picture that failed to upload (before, he was stuck unless he removed and re-added it). The brief is still not submitted while any picture is not sent.
- Tests: `files-test` (race 4+4 pictures stops at 6; signed-in client: draft created for the upload, own Bearer token, stored pictures reload, delete, failed picture blocks submit, Send retries), `brief-test` (old draft "10 days", malformed launch dropped and never written back).
- Not done in this round (asked to skip): front-end mutation checks, re-running the old suites against the baseline.
