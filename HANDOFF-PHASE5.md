# HANDOFF: CULMERA Phase 5 (three fixes before delivery to the company)

You are continuing work started in another chat. Read this whole file first. The two repos are in this zip pair:
front = static site (GitHub Pages), back = Vercel API + Supabase SQL (`gowedback-main`). The owner writes Egyptian Arabic; reply to him in Arabic, keep UI texts in all 4 languages (ar, en, de, fr).

## The owner's three problems (his words, translated)
1. The "client project status" shown to Partners and Directors does not match the real project state. Also the commission shows ONE value; it must be TWO: one for the Partner and one for his Director.
2. If a client's project was rejected and he wants to send another brief for another project, it is not clear in the Client account or the Founder console that this is a NEW brief. Review the logic of the whole site for this kind of confusion.
3. If a client asks for a service not among the 77 catalogue services, the assistant explains it badly. When the request is new, the assistant must ask 2-3 simple questions about it and tell him to upload pictures, and must NOT let him continue with the rest of a brief that is vague to the client.

## Decisions already made by the owner
- The Partner commission and the Director commission are typed MANUALLY by the Founder (no percentages).
- All three are to be done, delivered phase by phase: each phase = zips with the CHANGED files only + a migration file if any + a prompt for what remains.
- Default I chose and told him: when a brief leaves "won" (rejected, lost, cancelled, back to review) its project goes back to "not started" and both commissions are cleared (done in SQL by a trigger). "archived" keeps the stage.

## STATE OF PHASE 1 (problem 1): CODE DONE, TESTS PARTLY RUN. DO NOT DEPLOY BEFORE THE REMAINING STEPS.
DONE and RUN (back): `migration-016` loads and works on in-memory Postgres; `npm run test:rls` 39/39 (incl. 16.1); `npm test` 226/226. Three fixes were made to it (see back CHANGES.md): `rejected`/`cancelled` allowed on `client_briefs.status`, view type mismatch, test fixture.
DONE (front, only syntax-checked): `team.js` (`projBlock(id,c,b)`, `k==='proj'` upsert to `brief_projects`, `stageMailBox` per brief, `bstatus` local reset + `projReset` note), `portal.js` (per-brief progress), CSS pills, i18n keys in 4 languages.
RUN: `tools/project-test.py` 74/74 (rewritten for the per-brief model).
EDITED, NOT CONFIRMED: `tools/offer-test.py` (19 PASS / 0 FAIL when it was interrupted; run it to the end) and `tools/offer-founder-test.py` (never run).
REMAINING for Phase 1:
1. Run `tools/offer-test.py` and `tools/offer-founder-test.py` (serve with `python3 -m http.server 8765` in the front folder). Fix what fails: the test or `team.js`/`portal.js`. Do not weaken a check just to pass. Re-run `tools/project-test.py` at the end.
2. Run `node tools/validate.js` and `python3 tools/i18n-test.py`; known old failures: missing images, LANGS (4 not 8), "gowed" in notes files, 35 `pj.*` keys untranslated in ar/de/fr (Phase 2 material), the 8-language switcher checks.
3. Screenshots at 360 px and 1280 px, Arabic, of: Founder client page (status form with two amounts), Founder table, Partner table, Director table, client progress bar. LOOK at them (RTL, overflow, pill wrapping).
4. Deliver zips (changed files only), update both `CHANGES.md` (say what was RUN), write the prompt for Phase 2.
5. Tell the owner plainly: deploy front + back together, THEN run migration 016 (not before).

## PHASE 2 (problem 2): several briefs per client
Findings so far: the Founder's client table shows ONE brief per client (`D.lb` = latest by `updated_at`, which changes when a brief is edited, so the "latest" jumps around); the client portal loads one brief (`client_briefs ... order=updated_at.desc&limit=1`, or the selected one `CulmeraPortal.sel`); the selected-brief buttons only appear when the client has more than one brief and show only the ref. Nothing says "this is a new request after a rejected one". Do:
- Number the client's briefs by creation date ("Request 1, Request 2"; same numbering as Project n in Phase 1) everywhere: client account (project list with status pill, a clear "Send a new brief" button when the latest is rejected/cancelled/lost/archived, text explaining it is a separate request), Founder client page, Founder/Director/Partner tables (one line per brief, not only the latest), CSV exports, and the emails/notifications (say which request).
- Review the logic around it: one open offer per brief, cancel rules, re-opening, `D.lb` choice (prefer the newest by `created_at`, or the open one), brief status filter, the stage/offer/call display per brief, partner view (does not read briefs at all, uses `partner_projects`).
- Look for other places where state is per client but should be per brief (calls/meetings carry `brief_id`; notes carry `brief_id`; check them) and fix or list them.
- NEW FINDING: the database refuses a CLIENT cancelling his own brief (`guard_client_briefs` allows only draft -> submitted) while `portal.js` ~line 183 writes `status='cancelled'`. Fix it (trigger or server action) and test it with pglite.
- NEW FINDING: the client page texts `pj.projectsH, add, cancel, cancelAsk, cancelYes, cancelNo, cancelDone, cancelErr, cancelLocked` exist only in English (35 problems in validate.js for ar/de/fr). Translate them.
- Test: client with 2 briefs (1 rejected, 1 new) in the mock-Supabase browser tests, Arabic and English, 360 and 1280.

## PHASE 3 (problem 3): the assistant
The assistant is NOT an LLM: `js/assistant.js` (keyword matching against the 77 catalogue services in `js/catalog.js`, with a lexicon `LEX`, a stop-word list and an `ODD` set of "outside the catalogue" words; levels exact/likely/possible). When nothing matches well it does not guide the client. Do:
- A "new / custom service" branch: when the best match is weak (or ODD words are present), say clearly it is not one of the standard services, ask 2-3 SHORT questions (what is it for, who will use it, is there a similar site or app), tell him to upload pictures/examples (the upload feature exists: `js/files.js`, `api/upload.js`, 6 pictures + 1 logo), and keep the answers as ONE clear custom-request text for the Project Manager.
- Do NOT let the client continue to the rest of the brief with a vague custom request: block "continue" until the custom description is written (a minimum, shown simply), without making the brief feel like a form wall.
- Founder must see the custom request clearly in the brief answers, PDF and emails (`brief.js` `pdfDoc`, `sumText`, `api/brief.js` `briefText`).
- Texts in ar/en/de/fr, tests in `tools/assistant-ui-test.py` (45+ checks; known history in `CHANGES.md` sessions 4-6) plus new cases for a custom service in Arabic and English.

## RULES FOR EVERY PHASE
- Before work: say the plan in a short list; the owner then answers "اشتغل".
- Deliver: ZIPS with the CHANGED files only (front zip and back zip), a migration file if the database changes, an entry at the top of `CHANGES.md` in each repo (what changed, what was RUN and what was NOT RUN), and at the end a prompt for what remains.
- Be honest about what was not run (no real Supabase, Vercel or email here; no Postgres unless installed). Never say a test passed unless it ran.
- Do not commit secrets. Sources of truth: `lib/options.json`, `lib/slugs.json`, `lib/modules.json` are synced from the front by `npm run sync` in the back.
