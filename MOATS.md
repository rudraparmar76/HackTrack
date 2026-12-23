# HackTrack moat checklist

Work from the top down. Each numbered checkbox represents a user-facing feature. Smaller checkboxes track milestones that can ship separately.

**Progress** — 10 of 10 features verified.

### Automation roadmap

- [x] P0 · Smart Project Workspace. See the detailed checks below.
- [x] P0 · Event-based automation. React to tracking, stage changes, date edits and reopening an event.
- [x] P0 · Automatic reminders and readiness checks. Reuse the existing dispatcher and review progress before the submission alert.
- [x] P1 · GitHub repository import. Read public metadata or authorize a one-time private lookup. Preview before sharing.
- [x] P1 · PDF and screenshot extraction. Read machine-generated PDFs and English screenshots locally and review suggested fields.
- [x] Verify the OCR fallback on an image-only PDF, including a submission date.
- [x] P1 · Automated pitch and Passport drafts. Check example prompts and evidence prefill while preserving personal credit.
- [x] P2 · Email and calendar. Parse pasted organizer messages and download calendar dates without inbox access.
- [x] P2 · AI Hackathon Copilot. Verify AI responses, data minimization and the local fallback with simulated provider responses.
- [x] Verify production rollout of the new automations.

### Connected apps, AI responses and workspace scrolling

- [x] Test GitHub and Google Calendar authorization, mismatched state and credential refresh with simulated providers.
- [x] Test repository selection, private URL protection and language import.
- [x] Test Google Calendar creation, repeat sync, date changes, removal, reconnection and revocable subscriptions.
- [x] Check Copilot formatting and off-topic requests, shared AI restrictions and safe fallbacks.
- [x] Reproduce the AI Project Ideas jump and check workspace bounds at desktop and mobile widths.
- [x] Verify both production deployments, callback pages, API access checks and database access restrictions.
- [x] Confirm the signed-in connection controls against the production providers.
- [x] Test private repository filtering, missing grants and selected repository previews with simulated providers.
- [x] Confirm a real private repository import after GitHub consent.
- [x] Confirm a live Google Calendar date change updates the same event without duplicating it.
- [x] Confirm a Google Calendar write and repeat sync after Google consent.

### Smart Project Workspace

- [x] Save one private brief per event with team access, public link validation and protection against conflicting edits.
- [x] Estimate scope and suggest a stack, potential prizes, tasks and submission checks from saved information.
- [x] Accept only selected suggestions from the reviewed revision and skip duplicates across simultaneous imports.
- [x] Start manually or from an AI idea and reuse inputs in Idea Check, Prizes, Guardian, Pitch and Passport.
- [x] Verify the desktop and mobile flows and release the migration, API and interface.

### Onboarding and discoverability

- [x] Show a focused first-event dashboard and a replayable three-step tour.
- [x] Group tools by goal, search across all ten features and link directly to the selected workspace section.
- [x] Recommend one next step at a time, with a browser-local preference to hide or restore suggestions.
- [x] Walk through signup, event tracking, registration, preparation and submission in one isolated browser session. Check failure recovery, reload and the return to Dashboard.
- [x] Play the narrated walkthrough from the guide or landing page, jump between chapters and return to the previous guide search.
- [x] Let visitors try a sample submission check and preview all ten roadmap features plus AI Project Ideas before signing up.
- [x] Carry the landing page’s illustrated theme into the app, respect reduced motion and show a submission confirmation only after a successful save.
- [x] Keep the workspace navigation in one row, group all 12 tools by goal and let users change the event stage from the header.
- [x] Keep the sidebar in place and stop scrolling at the last event card even when extra content extends the outer document.
- [ ] Observe first-time participants using HackTrack without guidance and record where they need help.

## P0 · Prevent avoidable submission failures

These three features share the same event rules, sources and update history. Extract each event once and reuse the result across teams. Keep private submission details separate.

- [x] **1. Submission Guardian** — Let a team catch a problem, fix it and verify the fix before the deadline.
  - [x] Generate an event-specific checklist from official requirements. Include source links, last checked time, required artifacts, team eligibility and video limits. Separate suggestions from requirements. Preserve custom tasks and completed work on refresh.
  - [x] Check the team's repository, deployment and demo links as a signed-out visitor. Compare verifiable details with the rules. Distinguish a confirmed blocker from an inaccessible source or a requirement that needs human review.
  - [x] Explain each finding, offer a concrete fix and rerun the checks. Verify that fixing a private demo clears its warning without clearing unrelated findings.
  - [x] Offer a limited guest check at `/check` with public links only, safe URL handling, usage limits and private, revocable report sharing. Verify a revoked link no longer opens the report.

- [x] **2. Hackathon Change Detection** — Tell participants exactly what changed and when.
  - [x] Compare successful snapshots of deadlines, venue, format, eligibility, team size, tracks and required deliverables. Ignore formatting changes and failed fetches.
  - [x] Show old and new values with the official source. Update affected checks and notify opted-in followers once per change. Replay a deadline extension twice and verify one alert. Check that a scraper outage sends none.

- [x] **3. Prize & Sponsor Matcher** — Find prizes a team could pursue with its current project.
  - [x] Extract sponsor requirements, exclusions, prize combinations and separate submission steps with references.
  - [x] Compare them with the team's idea, stack and evidence. Show confirmed, potential and incompatible matches with reasons. Verify missing requirements can be added to the checklist without duplicates.

**Measure** how many confirmed blockers teams resolve before submitting, how many alerts they flag as incorrect and how often they share a report with a teammate.

## P1 · Help participants choose where and what to build

- [x] **4. Idea Reality Check** — Accept a participant's own idea. Compare it with the event rubric, team capacity and similar public projects. Show linked examples, a differentiator and a feasible MVP. Test a common idea and an idea with no reliable matches. Label estimates and gaps.
- [x] **5. Personal Opportunity Radar** — Turn a plain-language request into editable filters for eligibility, dates, location, travel support, fees and team size. Save it and alert once per new match. Verify an unknown travel policy stays unknown and an excluded event never triggers an alert.
- [x] **6. Hackathon Intelligence** — Connect past editions, public winners, projects, technologies and judging criteria. Let users inspect sources, sample sizes and missing data. Verify repeated listings do not inflate counts and a first-time event shows no invented history.

**Measure** how often users save a revised idea, track an event from a recommendation or use a past project as a reference.

## P2 · Build trust between teammates and support live competition

- [x] **7. Hackathon Passport** — Turn submitted work into a shareable case study with contribution evidence. Distinguish self-reported, teammate-endorsed and independently verified claims. Verify owners can hide entries and private team material stays private.
- [x] **8. Teammate Compatibility** — Recommend opt-in candidates using missing skills, overlapping availability, preferences and optional project history. Explain each match and support invitations. Test a newcomer without history and a participant who opts out.
- [x] **9. AI Judge & Pitch Simulator** — Run a timed voice or text rehearsal against the actual judging rubric. Ask follow-ups about the project, identify weak answers and suggest a revised pitch. Verify text practice still works when voice quotas run out.
- [x] **10. Hackathon War Room** — Combine live team progress, time remaining, blockers and submission readiness. Offer an emergency plan with owners, scope cuts and a submission buffer. Simulate three hours left with a broken deployment and ensure mandatory tasks survive replanning.

**Measure** accepted invitations that lead to a shared submission, repeat practice sessions and teams that submit before the deadline.

## Completion log

Check off a milestone after verifying it. Check off a numbered feature when its full user flow and listed checks pass. Keep incomplete work open. Record the result here in the same change and explain it to the user. Distinguish local verification from a live release.

| Date and item | What users can do now | How it works | Verification and evidence | Release status and limits |
| --- | --- | --- | --- | --- |
| 2026-12-23 · Connected account checks | Filter GitHub projects by private access and see how to grant access. | The picker checks the connected account’s GitHub App installations. Installation returns cannot exchange an OAuth code without matching state. | On production, installing the app for one private repository enabled preview and filled title and languages while leaving the repository URL blank. Closed without saving. Two calendar syncs produced one milestone on February 18, 2027. Moving it to February 19 updated the same Google event ID. | Both providers verified live using the existing controls. New filter, grant recovery and callback tested locally. 84 backend and 6 frontend tests, browser journey and production build passed. |
| 2026-12-23 · Connection release | [Settings](https://www.hack-track.tech/settings#connections) and workspace updates deployed in `36d8d1d`. | Applied migration 018 and verified row-level security and grants on both tables. | Both Vercel projects ready. Callback pages returned 200. Signed-out settings redirected to login, protected APIs returned 401, invalid feed returned 404. All 83 backend and six frontend tests, Chrome journey and production build passed. | Live private repository import and calendar writes await provider consent. |
| 2026-12-23 · Connected apps | Connect GitHub or Google from Settings. Browse repositories and languages, sync one event to Google or create a private calendar subscription. | [OAuth and provider clients](backend/src/providers.ts) use PKCE and user-bound encrypted credentials. [Connection routes](backend/src/connections.ts) scope Google changes to a dedicated calendar and recheck feed access. | [Connection tests](backend/test/connections.test.cjs) and Chrome tests covered callbacks, isolation, refresh, repeated sync, edits, revocation and private previews. GitHub returned six languages for the public HackTrack repo. | Provider consent and writes simulated. Direct Google sync runs on demand. Feed refresh depends on the calendar app. |
| 2026-12-23 · AI and workspace | Read a short plan with numbered steps. Jump to AI Project Ideas without moving the sidebar. | [Shared AI rules](backend/src/ai-policy.ts) check inputs and outputs. Copilot uses a strict schema. Only the workspace pane scrolls when a tool opens. | Structured live Groq sample and simulated refusal tests passed. [Chrome](frontend/test/workspace_checks.py) checked the Ideas jump at 1600 × 775 and scroll bounds from 320 to 1450 pixels. | English scope checks can reject ambiguous requests. The local readiness fallback remains available. |
| 2026-12-22 · Automation release | [Live on HackTrack](https://www.hack-track.tech/dashboard) since `978c5e7`. | Deployed migration 017, API and frontend. | Confirmed one active dispatcher, seven scheduled automatic reminders and zero duplicate slots. The live workspace displayed readiness and reminder controls. | GitHub and Groq responses were simulated in tests. No live email delivery test was performed. |
| 2026-12-22 · Event automation | Follow changes in registration, submission and result reminders. Choose automatic alert channels and see the next step in Overview. | The [scheduler](backend/supabase/migrations/017_automation.sql) reconciles unsent automatic alerts. The [dispatcher](backend/src/automation.ts) adds readiness counts from War Room. | [Database tests](backend/test/automation.test.cjs) cover legacy scheduling, owner access, edits, result changes and manual reminder preservation. | Verified locally. Uses the existing dispatch interval. No real test email was requested or sent. |
| 2026-12-22 · Imports and drafts | Import public or private GitHub metadata, organizer messages, PDFs and screenshots. Prepare a pitch from prioritized features and start Passport with a public evidence link. | [Repository preview](frontend/src/components/github-import.tsx) uses one browser request. [File reading](frontend/src/lib/read-document.ts) runs locally. Saving details remains explicit. | [Browser tests](frontend/test/automation_checks.py) exercised text and image PDFs, PNG, email and simulated private GitHub access. [Workspace tests](frontend/test/guardian_smoke.py) verified editable drafts. | Verified locally. Private access is a one-time token lookup. No real private repository was used. |
| 2026-12-22 · Calendar and Copilot | Download dates for a calendar. Ask for help with outstanding work in Overview. | [Calendar](frontend/src/lib/calendar.ts) exports a snapshot. [Copilot](backend/src/automation.ts) sends a limited set of counts and the user's question only after a request. | [Tests](frontend/test/automation.test.mjs) cover dates and file escaping. API tests simulated model success, rate limits and quota failure. | Verified locally. No inbox access or two-way sync. AI responses depend on provider availability. |
| 2026-12-22 · Workspace navigation and scrolling | Change stage next to the event name. Open any of the 12 tools from All tools and keep the current tool visible. | The [navigation](frontend/src/components/workspace-nav.tsx) adapts to the available width. The [stage picker](frontend/src/components/hackathon-pipeline.tsx) keeps existing confirmations. [Scroll containment](frontend/src/app/theme.css) applies only to the signed-in layout. | [Chrome checks](frontend/test/workspace_checks.py) added extra height outside a long event, scrolled repeatedly and checked keyboard focus, menu reachability and layout at 320, 390, 820 and 1450 pixels. The [journey](frontend/test/journey_checks.py) covered registration, submission retry and result correction. | [Live](https://www.hack-track.tech/dashboard) since `b5a5474`. Verified the grouped menu and repeated scrolling on a signed-in event in production. The sidebar remained at the top and the final card stayed visible. Clean local Chrome required simulated overflow to reproduce the outer scroll range. |
| 2026-12-22 · Smart Project Workspace | Start from your own solution or a generated idea in Overview. Review a build plan, suggested stack and potential prizes. Choose which tasks and checks to add. | The [planner](backend/src/project-brief.ts) reuses scope estimates, saved event rules and prize matching. The [shared brief](frontend/src/components/project-brief.tsx) fills tool inputs and prepares editable pitch and Passport drafts. [Revision checks](backend/supabase/migrations/016_project_brief.sql) protect concurrent edits and imports. | [Database and API tests](backend/test/project-brief.test.cjs) cover access, conflicting edits, duplicate imports, link validation and removal. [Chrome](frontend/test/guardian_smoke.py) covered reload, editable inputs, selected imports, mobile layout and prior report protection. All 79 backend tests and three guide tests passed. | [Live](https://www.hack-track.tech/dashboard) since `f2cd0a7`. Production checks confirmed server-only permissions, a workspace redirect and a 401 for signed-out reads. Signed-in flows ran locally with isolated accounts. Prize suggestions use the saved description. Personal credit and evidence stay manual. |
| 2026-12-22 · Theme and motion | Recognize the same visual cues across signup, discovery, workspaces and shared pages. See a paper plane when HackTrack records a submission. | [Shared illustrations](frontend/src/components/page-banner.tsx) adapt to available space. [Motion styles](frontend/src/app/theme.css) follow the device setting. The confirmation follows a successful stage save. | [Chrome layout checks](frontend/test/discovery_smoke.py) toggle motion preferences. [Workspace checks](frontend/test/guide_checks.py) cover desktop and mobile. The [submission test](frontend/test/journey_checks.py) checks failure, retry and reload. | [Live](https://www.hack-track.tech/discover) since `8ab74d7`. The signed-in journey ran locally using isolated accounts. Recording a stage does not submit anything to the organizer. |
| 2026-12-21 · Landing page | Explore tools for finding events, planning a build and submitting. Try resolving a video length warning and open the guest checker. | The [feature directory](frontend/src/components/landing/Features.tsx) links 11 tools to specific scenes in the walkthrough. The [sample check](frontend/src/components/landing/GuardianPreview.tsx) uses local example data. Platform links apply Discover filters. | [Chrome tests](frontend/test/discovery_smoke.py) covered five viewport widths, all 11 video jumps, the sample and reset, keyboard navigation, sharing metadata and a filtered search. | [Live](https://www.hack-track.tech/#features) since `f41d6d0`. The sample simulates trimming a video and does not edit files. |
| 2026-12-21 · Feature guide and video | Browse tools by goal and watch Maya use the ten roadmap features in a 100-second walkthrough. | The [shared player](frontend/src/components/demo-player.tsx) starts on demand, chooses a desktop or mobile cut and offers English captions and six chapters. The guide keeps the chosen workspace, goal and search while the video plays. | [Guide checks](frontend/test/guide_checks.py) exercised playback, captions, chapter seeking, Escape, Back and restored search. [Landing checks](frontend/test/discovery_smoke.py) exercised Watch demo and chapter seeking in both layouts. Both videos decoded through 3,000 frames. | [Live](https://www.hack-track.tech/#walkthrough) since `bc7d859`. The walkthrough uses illustrative project data. |
| 2026-12-21 · First-time participant walkthrough | Create an account, return to the chosen event, see where to register and submit, then find the submitted event again. | [Account setup](frontend/src/app/login/page.tsx) supports confirmation, correction and resend. [Stage controls](frontend/src/components/hackathon-pipeline.tsx), Checklist and War Room direct teams to the organizer and wait for a successful save before changing the tracker. Dashboard suppresses completed deadlines. | [Chrome journey](frontend/test/journey_checks.py) covered mobile and desktop, a simulated email callback, failed tracking and submission saves, reload, Passport and correcting a result. | [Live](https://www.hack-track.tech/login?mode=signup) since `3065500`. Email delivery and organizer submission were simulated. Independent participant testing remains open. |
| 2026-12-21 · Onboarding and feature discovery | Start with one event, take an optional tour and search from Dashboard, Help or an event. | The [guide](frontend/src/components/feature-guide.tsx) uses a [catalog](frontend/src/lib/feature-guide.ts) of 24 entries. Tracking opens the workspace. Suggestions consider the stage, submission date, roster and tracks. | [Catalog checks](frontend/test/feature-guide.test.mjs) verified destinations, search terms and suggested actions. [Chrome tests](frontend/test/guide_checks.py) exercised an empty account, both tracking paths, two workspaces, keyboard navigation, mobile screens, restoring tips, refresh and Back. | [Live](https://www.hack-track.tech/dashboard) since `ee71e94`. The preference is per account and browser. |
| 2026-12-21 · 10. Hackathon War Room | See blockers, time remaining, team workload and submission readiness together. Set an exact cutoff, flag blockers and switch to an emergency plan that preserves required work. | The [planner](backend/src/war-room.ts) combines Progress, Checklist and Guardian with [private team settings](backend/supabase/migrations/015_war_room.sql). The [workspace](frontend/src/components/war-room.tsx) refreshes every 30 seconds while visible. | [PostgreSQL and API tests](backend/test/war-room.test.cjs) covered a broken deployment with three hours left, a 30-minute upload buffer, overload, stale checks, edits and mandatory work. [Desktop and mobile checks](frontend/test/guardian_smoke.py) verified reload, a second member’s changes, scope cuts and checklist navigation. | [Live](https://www.hack-track.tech/dashboard) since `67b2fb2`. Estimates assume parallel availability. The team confirms the exact cutoff, checks the final links and submits manually. |
| 2026-12-21 · 9. AI Judge & Pitch Simulator | Open Pitch practice in a tracked event. Rehearse by voice or text, answer three follow-ups, inspect weak answers and revise the pitch for another run. | [Simulator](frontend/src/components/pitch-simulator.tsx), [recording controls](frontend/src/components/voice-input.tsx) and [judge API](backend/src/pitch.ts). Uses saved or organizer criteria, editable weights, optional Groq feedback and independent voice limits. Drafts use the speaker’s sentences with evidence prompts. | [API tests](backend/test/pitch.test.cjs) verified workspace access, rubric extraction, malformed responses, skipped answers, quotas and guided practice. [Chrome](frontend/test/guardian_smoke.py) verified timed practice, simulated recording and quota recovery, mobile review and retry. Live Groq checks used synthetic speech and a fictional project. | [Live](https://www.hack-track.tech/dashboard) since `7f624b3`. Rehearsals are temporary. AI judging is optional and voice sends clips for transcription. |
| 2026-12-21 · 8. Teammate Compatibility | Opt in per event, find teammates with missing skills and shared hours, inspect reasons, invite from a match and opt out without removing a post. | [Matching API](backend/src/compatibility.ts), [private candidate selection](backend/supabase/migrations/014_teammate_compatibility.sql) and [preferences and explanations](frontend/src/components/compatibility.tsx). Relevant public Passport entries can break ties with consent. | [Tests](backend/test/compatibility.test.cjs) covered newcomers, restricted database access, overnight windows, duplicates, opt-out, private history and stale invitations. [Browser tests](frontend/test/guardian_smoke.py) covered desktop and mobile, editing, reload, invitation and opt-out. | [Live](https://www.hack-track.tech/dashboard) since `485e738`. One weekly time window uses a fixed offset. Matching is off by default. |
| 2026-12-21 · 7. Hackathon Passport | Write a private case study, publish by link, optionally list on a public profile, and endorse or withdraw support for teammates. | [Editor](frontend/src/components/passport.tsx), [public case study](frontend/src/app/passport/%5Bshare%5D/page.tsx), [API and GitHub checks](backend/src/passport.ts) and [database permissions and revocation](backend/supabase/migrations/013_passport.sql). | [Tests](backend/test/passport.test.cjs) verified draft isolation, profile consent, proof scope, stale updates, duplicate and self-endorsements, hiding, removal and withdrawal. [Chrome](frontend/test/guardian_smoke.py) verified guest viewing and retired links on mobile and desktop. | [Live](https://www.hack-track.tech/dashboard) since `f4de061`. No entries were published during rollout. GitHub confirms a merged pull request and optional account control, without certifying the entire story. |
| 2026-12-21 · 6. Hackathon Intelligence | Research earlier editions, inspect projects, awards and technology counts alongside judging criteria, and add references to a Notes draft. | [Research service](backend/src/intelligence.ts) checks public directory records and Devfolio pages, confirms past dates and series, and counts each project URL once. [Workspace tab](frontend/src/components/intelligence.tsx) shows sources, denominators, gaps and optional Devfolio imports. | [Eight tests](backend/test/intelligence.test.cjs) covered repeat listings, multiple awards, first editions, invalid sources, outages and access controls. [Browser checks](frontend/test/guardian_smoke.py) verified research, source links, mobile layout, input validation and Notes. All 51 backend tests and the production build passed. | [Live](https://www.hack-track.tech/dashboard) since `62ae9c2`. Samples are incomplete and current criteria come from the saved description. |
| 2026-12-21 · 5. Personal Opportunity Radar | Describe the events you want, edit filters, preview uncertain listings separately and save one search for new in-app matches. | [English parsing and matching](backend/src/radar.ts), [private API](backend/src/radar-api.ts), [atomic notification delivery](backend/supabase/migrations/011_opportunity_radar.sql) and a [scheduled check](backend/supabase/migrations/012_radar_schedule.sql). | [Tests](backend/test/radar.test.cjs) verified a quiet baseline, one alert after overlapping scans and replay, missing travel information, exclusions, stale listings, account isolation and opt-out. [Browser checks](frontend/test/guardian_smoke.py) covered desktop and mobile previews, save, reload, update, deletion and notification links. | [Live](https://www.hack-track.tech/radar) since `5bc57e7`. Location uses text mentions. Missing required details stay out of alerts. |
| 2026-12-21 · 4. Idea Reality Check | Check a personal pitch or AI idea, compare public projects, identify missing evidence, adjust scope and add a revised plan to a Notes draft. | [Rubric extraction and capacity estimates](backend/src/idea-check.ts), [curated references and optional GitHub search](backend/src/idea-examples.ts) and the [Idea check tab](frontend/src/components/idea-check.tsx). | [Automated tests](backend/test/idea-check.test.cjs) covered ranking gaps, time, permissions and outages. [Browser tests](frontend/test/guardian_smoke.py) covered an expense tracker, a lunar folding estimator without matches, AI suggestions, draft preservation and mobile layout. | [Live](https://www.hack-track.tech/dashboard) in `31d4870`. Estimates depend on the entered scope. Similarity does not establish originality. |
| 2026-12-21 · 3. Prize & Sponsor Matcher | Open Prizes to rank awards, review sponsor conditions with teammates and add outstanding steps to Team tasks. | [Prize extraction](backend/src/prize-rules.ts), [evidence checks](backend/src/prize-matcher.ts) and [versioned checklist imports](backend/supabase/migrations/010_prize_matcher.sql) power the [team report](frontend/src/components/prize-matcher.tsx). | [Tests](backend/test/prizes.test.cjs) covered exclusions, combinations, access, concurrent imports and completed tasks. [Browser checks](frontend/test/guardian_smoke.py) covered all three statuses, saved reports, pasted rules and mobile layout. [Makeathon](https://makeathon-9.devfolio.co/prizes) yielded five awards and three Adaption conditions. | [Live](https://www.hack-track.tech/dashboard) in `8fc3f06`. Team confirmations rely on self-reported evidence. Check official terms and submit forms separately. |
| 2026-12-21 · 2. Hackathon Change Detection | Follow an event from Overview, compare changes and open alerts from Notifications. | [Source extraction](backend/src/event-snapshot.ts), [scheduled checks](backend/src/event-changes.ts) and [atomic delivery](backend/supabase/migrations/008_event_changes.sql) share snapshots per URL and refresh Guardian rules. | [Database and API tests](backend/test/event-changes.test.cjs) verified concurrent runs, two replays, an outage and opt-out. [Browser tests](frontend/test/guardian_smoke.py) verified following, comparisons, inbox navigation and unfollowing. | [Live](https://www.hack-track.tech/dashboard) in `0de4933`. In-app alerts only. Saved dates and personal reminders stay under user control. |
| 2026-12-21 · 1. Submission Guardian | Check team or guest submissions, fix issues, rerun checks and revoke shared reports. | [Rules and comparisons](backend/src/guardian.ts), [workspace and guest API](backend/src/guardian-api.ts), [private storage](backend/supabase/migrations/007_guardian.sql) and [checklist UI](frontend/src/components/guardian.tsx). | [API and database tests](backend/test/guardian.test.cjs) covered different video limits, stale results, link failures, team access and revocation. [Browser checks](frontend/test/guardian_smoke.py) covered mobile and desktop with a simulated team. | [Live](https://www.hack-track.tech/check) in `d02bb6e`. Blocked sources and missing evidence require confirmation. |

**Verification for release `8ab74d7`**

- Both Vercel projects reached Ready. Chrome verified the live sign-in and signup views, Discover results, guest submission checker and unavailable invitation at 1366 × 850 and 375 × 812. The illustrated headers and login artwork responded to reduced motion.
- The production frontend build, three guide tests and the isolated signup-to-submission suite passed. Responsive checks included 320-pixel layouts and the collapsed sidebar. Lint reported ten existing warnings and zero errors. The staged secret scan found no leaks.

**Verification for release `f41d6d0`**

- Both Vercel deployments reached Ready. The home page, share image, valley illustration, Discover and guest checker returned HTTP 200. Production Chrome checks at 1366 × 850 and 375 × 812 confirmed 11 feature links, the interactive example and reset, the link to the guest checker and captioned playback in the right video format. War Room and AI Judge opened at the expected scenes.
- Locally, the production build and three guide tests passed. The browser suite covered every preview, five widths from 320 to 1440 pixels and the signup-to-submission journey with isolated accounts and simulated external services. Lint had ten existing warnings and no errors. The staged secret scan found no leaks.

**Verification for release `bc7d859`**

- Both Vercel deployments reached Ready. Live Chrome checks at 1366 × 850 and 375 × 812 confirmed that Watch demo brought the correct 100-second video into view, started playback and displayed English captions. Seeking to War Room also displayed the matching captions. Both covers and the guide illustration returned HTTP 200.
- The local production build passed. The landing page tests covered the navigation menu, the main button and a chapter selected before playback. The signed-in guide was checked with local test accounts. Three guide catalog checks passed. Lint reported ten existing warnings and zero errors. The staged secret scan found no leaks.

**Verification for release `3065500`**

- Both Vercel deployments reached Ready. On the live site, Chrome opened signup from the mobile landing page and desktop Discover. The first Discover page displayed 20 cards. Guest tracking retained the event search through the signup switch. A failed callback showed recovery guidance. Dashboard, Help and a Checklist deep link preserved their destinations when redirecting to sign-in.
- Local Chrome tests used an isolated confirmation provider and sample workspaces. The same confirmed browser session tracked an event, recovered from failed saves, checked a project, marked it submitted, found it after reload and opened Passport. No real accounts, emails or entries were created.
- The production build, 78 backend tests, three feature-guide tests and the Discover accessibility suite passed. Lint reported ten existing warnings and zero errors. The staged secret scan found no leaks.

**Verification for release `ee71e94`**

- Both deployments reached Ready. Discover returned 200. Dashboard, Help and a Pitch practice link redirected signed-out visitors to login. The redirect retained the requested workspace and tool.
- All three catalog tests passed, covering 24 entries and all 12 workspace tabs. Local Chrome checks used simulated sign-in and isolated data. They covered returning to a Discover search, tracking via Discover and Track New, choosing an event, keyboard focus, hiding and restoring suggestions, the tour and opening tools after reload and Back. The full workspace suite and production-build Discover checks passed. No customer events were created.
- The frontend production build passed. Lint returned zero errors and ten existing warnings. The staged secret scan found no leaks.

**Verification for release `67b2fb2`**

- Production frontend and backend deployments reached Ready. API health returned 200. Signed-out War Room reads and writes returned 401 and the event workspace redirected to login.
- Applied migration 015 and verified access in a read-only transaction using the backend role. For five sampled workspaces, all five owners passed the database membership check and zero unrelated user IDs passed. Row-level security was on. Direct client reads and saves were denied. No production team plans were edited.
- All 78 backend tests passed. The production frontend build passed and lint reported zero errors and 12 existing warnings. Desktop and 390-pixel Chrome used isolated accounts and a local database. Changing emergency mode as a teammate updated the first session on its next refresh. The signed-in browser flow ran locally.
- With three hours left, a failed public deployment check prompted a 45-minute repair assigned to DevOps. The planner deferred optional polish, retained required video, checklist and source work, and left 30 minutes for upload. The overload test kept required work visible even when it could no longer fit. Stale writes were rejected and a new Guardian report reset manual confirmation.

**Verification for release `7f624b3`**

- Both production deployments reached Ready. API health returned 200, the workspace redirected signed-out visitors to login and all three pitch endpoints returned 401 without a session. The site permits same-origin microphone requests.
- All 74 backend tests and the frontend production build passed. Lint reported 12 existing warnings and zero errors. Desktop and 390-pixel Chrome checks used local test accounts and a simulated microphone. A transcription quota error preserved the typed draft. The retry produced an editable transcript. Guided practice completed the review when the AI provider was unavailable. Timer expiry, restart and switching tabs during recording also passed.
- Separate provider checks from the local backend transcribed synthetic speech and asked three questions about a fictional campus routing app. An early rewrite invented a percentage, so revisions now select original sentences and flag missing proof in brackets. The repeat check used only supplied facts. No signed-in production rehearsal was run.

**Verification for release `485e738`**

- Both production deployments reached Ready. API health returned 200, signed-out matching returned 401 and the workspace redirected to login. Supabase confirmed zero automatic opt-ins, two active cleanup triggers, row-level security and no direct client access to matching preferences or the candidate function.
- The production database check identified an account-table permission issue. The corrected query reuses the existing invitation eligibility checks. The production backend role excluded a random non-member and returned no matches for four existing opted-out posts. Local PostgreSQL tests exercised the restricted role with opted-in owners and members.
- All 69 backend tests and the frontend production build passed. Lint reported 12 existing warnings and zero errors. Desktop and 390-pixel Chrome checks used isolated accounts and simulated email delivery. Changing the schedule reduced shared availability from 28 to 14 hours, inviting showed pending status and turning matching off preserved the regular post. No real invitations were sent.

**Verification for release `f4de061`**

- Supabase confirmed row-level security on both tables, no direct anonymous or authenticated access to the tables, view or action function, service access to the function and two enabled link-retirement triggers. The public view was empty after installation.
- Both production deployments reached Ready. API health returned 200, the signed-out workspace endpoint returned 401 and a random share ID returned 404. The website displayed the unavailable-entry page. Publishing, teammate actions and hiding were tested with isolated accounts locally. No live account or project was used to publish a test entry.
- All 59 backend tests, the production build and desktop and mobile Chrome checks passed. Lint reported 12 existing warnings and no errors. Staged changes passed the secret scan. The verification service also confirmed a [public Next.js pull request](https://github.com/vercel/next.js/pull/103667) was merged. The optional account-control step was tested with simulated GitHub responses.

**Verification for release `62ae9c2`**

- Both Vercel production deployments reached Ready. The API health check returned 200. The workspace redirected signed-out visitors to login and the research endpoint returned 401 without credentials. The signed-in browser was unavailable in production. The complete authenticated flow passed locally with an isolated account.
- The compiled service read public Devfolio pages for six series. A Makeathon 9.0 lookup returned three earlier editions with no linked projects. HackPrix Season 3 returned four Season 2 projects. The ETHIndia 2025 lookup returned three award-bearing projects from 2024, including [DevXStark](https://devfolio.co/projects/devxstark-9421). These are samples, and gaps are shown in the report.
- Browser checks covered keyboard submission, the desktop and 390-pixel layouts, source links, invalid project URLs and preserving existing Notes. Lint reported zero errors and 12 existing warnings. The staged secret scan found no leaks.

**Verification for release `5bc57e7` and follow-up travel rules**

- The production app and API deployed. The signed-out page redirected to login. The API and cron routes returned HTTP 401 without credentials. Both tables enforce row-level security and block direct client reads and writes.
- Supabase confirmed the schedule is active at minutes 12 and 42. A manual authenticated request to the production worker returned HTTP 200 with no searches due. Delivery was verified with isolated accounts. No live account was subscribed for testing.
- All 43 backend tests and the production build passed. Local browser tests verified the authenticated workflow. The signed-in production browser was unavailable. Running the matcher locally on 200 live listings identified one travel offer, three explicit exclusions and 196 unknown policies. Tests include reimbursement offers, no TA/DA, questions and future intentions.

**Verification for release `31d4870`**

- Both production deployments reached Ready. All 40 backend tests and the frontend production build passed. The signed-out API request returned HTTP 401.
- A signed-in production check with eight hours, charts and an AI chatbot estimated 15 hours of work against six build hours. It linked Actual Budget and Firefly III and highlighted the missing innovation evidence in the sample rubric.
- A second live check with two hours and a lunar folding estimator recommended a prototype, removed the previous links and flagged both missing judging criteria and no reliable project matches. Neither example was saved to the workspace.

**Verification for release `8fc3f06`**

- Both production deployments reached Ready. The signed-in Prizes tab loaded the report form and displayed the pasted-rules option. A signed-out report request returned HTTP 401.
- Row-level security is enabled. Only the service role among the three tested roles can read or write reports and run the import function.
- All 33 backend tests and the production frontend build passed. The browser tests used isolated data for writes, including a second import and team review. No sample reports were saved to a live team.

**Verification for release `0de4933`**

- Makeathon’s public page and overview yielded the same eight fields. The [production schedule](backend/supabase/migrations/009_event_change_schedule.sql) checks for due work every 15 minutes. Each monitored URL is due about every three hours.
- The production worker returned HTTP 200 to an authenticated Supabase request with an empty queue. Both endpoints rejected signed-out requests, and both tables denied direct client reads.
- Simulated accounts received one alert for a deadline extension across concurrent checks and two replays. No production user was subscribed for testing. Delivery after a real organizer edit has yet to be observed.

**Verification for release `d02bb6e`**

- A 150-second video failed the two-minute rule, passed the three-minute rule and required confirmation without a published limit in automated tests.
- The live guest page found eight Makeathon requirements. A five-person team exceeded the two-to-four-person limit. Changing the size to three cleared that blocker. Signed-out access to the project repository and deployment passed.
- A second browser opened the read-only snapshot and lost access after revocation. The live team endpoint returned HTTP 401 without a session. All five Guardian tables have row-level security and deny direct client reads.
- No new paid API integrations. Guest limits are six checks per ten minutes per network address. Report links expire after 24 hours.
