# HackTrack - Hackathon Command Center

[![Status](https://img.shields.io/badge/status-active-brightgreen)](https://hack-track.tech)
[![Demo](https://img.shields.io/badge/demo-hack--track.tech-blue)](https://hack-track.tech)

HackTrack is your all-in-one hackathon command center. From finding the perfect hackathon to building your idea, tracking progress, and bringing home the trophy, we've got you covered.

<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,typescript,tailwind,express,nodejs,python,fastapi,supabase,groq,playwright&theme=light&perline=10" alt="Technology stack" />
</p>

See the [prioritized feature checklist](MOATS.md) for upcoming work, acceptance tests and completion notes.

## Core Features

| Feature | Description |
|---------|-------------|
| **Hackathon Change Detection** | Select **Follow changes** in a tracked event’s Overview. Open Notifications to compare previous and current details with the official source. |
| **Prize & Sponsor Matcher** | Open **Prizes** in a tracked event to compare the team’s idea, tools and evidence with sponsor rules. Review conflicts and add missing steps to the shared checklist. |
| **Idea Reality Check** | Open **Idea check** to compare a pitch with judging criteria, available hours and related public projects. Refine the scope and add the chosen plan to your Notes draft. |
| **Hackathon War Room** | See team progress, blockers and submission readiness. Allocate time and owners, protect essential work and defer optional tasks. |
| **AI Judge & Pitch Simulator** | Rehearse a timed demo by voice or text, answer three follow-ups, and refine a draft against the event rubric. |
| **Teammate Compatibility** | Find opted-in participants who cover missing skills, compare shared working hours and goals, and invite someone directly from a recommendation. |
| **Hackathon Passport** | Publish a personal case study, attach contribution evidence, collect teammate endorsements and optionally feature it on your public profile. |
| **Hackathon Intelligence** | Research previous editions in a tracked event, inspect projects, awards, judging criteria and technology counts, and save references in Notes. |
| **Personal Opportunity Radar** | [Describe the events you want](https://www.hack-track.tech/radar), review the filters, preview the directory and save a search for new matches in Notifications. |
| **Submission Guardian** | Open the Checklist tab or use [the guest checker](https://www.hack-track.tech/check) to review event requirements, test signed-out access and compare video length and team size. |
| **Smart Link Scraper** | Paste an event link (Devfolio, DevPost, Unstop) and our platform-aware scraper extracts all crucial details: deadlines, prize pools, tracks, teams, and more. |
| **Live Hackathon Discovery** | Browse open hackathons scraped directly from the web—no hunting required. Real-time updates ensure you never miss an opportunity. |
| **Visual Dashboard & Kanban Board** | Track your hackathon lifecycle across stages: `Interested` -> `Building` -> `Submitted` -> `Won`. Drag-and-drop workflow keeps progress organized. |
| **Live Countdown Timers** | Never miss a registration or submission deadline. Smart alerts notify you of approaching cutoffs. |
| **Team Collaboration** | Invite teammates via email. Shared workspace visibility ensures everyone stays aligned. |
| **Rich Notes System** | Capture brainstormed ideas, tech stack decisions, and mentor feedback in one centralized place. |
| **AI Idea Generator** | Stuck on a problem statement? Generate targeted, winnable project ideas powered by GPT-OSS via Groq. |
| **Public Profiles** | Showcase your hackathon wins and participation stats. Share your public profile at `hack-track.tech/u/[username]`. |

## Architecture Overview

```mermaid
flowchart LR
    subgraph Frontend
        FE[Next.js 16<br/>React/TypeScript]
    end
    
    subgraph Backend
        BE[Express<br/>TypeScript]
    end
    
    subgraph Scraper
        SC[FastAPI<br/>Playwright]
    end
    
    subgraph Database
        DB[Supabase<br/>PostgreSQL]
    end
    
    FE <--> |REST API| BE
    BE <--> |Admin Client| DB
    SC <--> |HTTP API| BE
    BE <--> |HTTP API| DB
```

### Data Flow

1. **Discovery**: Scraper crawls Devfolio, DevPost, and Unstop -> populates `public_hackathons` table
2. **User Tracking**: Users track hackathons via API -> stored in `hackathons` table
3. **Collaboration**: Team invites via `team_invites` table, membership in `team_members` table
4. **AI Features**: Problem statements + Groq API -> generate ideas stored in `hackathon_ideas`

## Project Structure

```
d:\Hacktrack/
├─ backend/                    # Node.js/Express API server
│  ├─ src/                    # Main API implementation (index.ts)
│  ├─ api/                    # Vercel serverless entry point
│  ├─ supabase/               # SQL migrations (schema, access policies and schedules)
│  ├─ .env                    # Environment variables
│  ├─ package.json            # Dependencies: express, groq-sdk, @supabase/supabase-js, resend
│  ├─ tsconfig.json
│  └─ vercel.json             # API rewrites configuration
│
├─ frontend/                   # Next.js 16 application
│  ├─ src/
│  │  ├─ app/                 # App Router pages (pages, dashboard, discover, etc.)
│  │  │  ├─ landing/         # Landing page components
│  │  │  ├─ dashboard/         # User dashboard
│  │  │  ├─ hackathon/         # Hackathon workspace
│  │  │  ├─ discover/        # Public hackathon discovery
│  │  │  ├─ auth/            # Authentication callbacks
│  │  │  ├─ u/[username]/    # Public profiles
│  │  │  └─ api/             # API routes (OG images)
│  │  ├─ components/          # Reusable UI components (shadcn/ui)
│  │  │  ├─ ui/              # Base components (button, input, dialog, etc.)
│  │  │  └─ landing/         # Landing page sections
│  │  └─ ...                 
│  ├─ tailwind.config.js      # Design system with custom colors and animations
│  ├─ next.config.mjs
│  └─ .env.local              # Supabase keys
│
├─ scraper/                   # Python/FastAPI web scraper
│  ├─ app.py                  # Main scraper with Playwright automation
│  ├─ Dockerfile              # Production container
│  ├─ requirements.txt        # Dependencies: fastapi, playwright, pydantic, groq
│  └─ .env                    # Shared scraper service secret
│
│
├─ .gitignore
├─ CLAUDE.md
└─ README.md                  # This file
```

## Technology Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| **Next.js 16** | App Router, Server Components, SSR |
| **React 18** | UI library with hooks and context |
| **TypeScript** | Type safety throughout |
| **Tailwind CSS** | Utility-first styling |
| **Framer Motion** | Page and component animations |
| **shadcn/ui** | Accessible React components |
| **Dndkit** | Kanban drag-and-drop ordering |
| **Supabase SSR** | Client-side authentication hydration |

### Backend
| Technology | Purpose |
|------------|---------|
| **Node.js** | Runtime environment |
| **Express** | REST API server |
| **TypeScript** | Type safety |
| **Supabase JS** | Database client with Row Level Security |
| **Groq SDK** | GPT-OSS API integration for AI features |
| **Resend** | Transactional email service |
| **CORS** | Cross-origin request handling |

### Scraper
| Technology | Purpose |
|------------|---------|
| **Python 3.11** | Scripting language |
| **FastAPI** | Async API server |
| **Playwright** | Browser automation for JS-rendered content |
| **Pydantic** | Request/response validation |
| **Uvicorn** | ASGI server |

### Database & Infrastructure
| Technology | Purpose |
|------------|---------|
| **Supabase (PostgreSQL)** | Auth, database, real-time subscriptions |
| **Groq API** | GPT-OSS inference for idea generation |
| **Vercel** | Frontend deployment |
| **Docker** | Container deployment |

## Development Setup

### Prerequisites

- **Node.js** 22.13+ and **npm**
- **Python** 3.11+ 
- **Git**
- **Supabase** account (database and auth)
- **Groq API** key (for AI features)
- **Resend** API key (for emails)

### 1. Clone the repository

```bash
git clone https://github.com/rudraparmar76/hacktrack.git
cd hacktrack
```

### 2. Set up environment variables

Create `.env` files for each service:

**Backend (`backend/.env`):**
```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SCRAPER_URL=http://127.0.0.1:8000
SCRAPER_SECRET=replace-with-a-random-secret
PORT=4000
RESEND_API_KEY=re_your_key_here
SCHEDULED_EMAILS_ENABLED=false
RESEND_FROM_EMAIL=HackTrack <events@your-verified-domain.example>
GROQ_API_KEY=your_key_here
CRON_SECRET=use-a-separate-random-secret-at-least-24-characters-long
FRONTEND_URL=http://localhost:3000
```

**Frontend (`frontend/.env.local`):**
```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=http://localhost:4000
```

**Scraper (`scraper/.env`):**
```bash
SCRAPER_SECRET=use-the-same-value-as-the-backend
```

### 3. Install dependencies

```bash
# Backend
cd backend
npm ci

# Frontend
cd ../frontend
npm ci

# Scraper
cd ../scraper
pip install -r requirements.txt
playwright install chromium
```

Apply [001_hacktrack.sql](backend/supabase/migrations/001_hacktrack.sql) to your Supabase project before starting the app. It creates the tables, enforces workspace access and provisions a profile for each account.

### Submission Guardian

Apply [007_guardian.sql](backend/supabase/migrations/007_guardian.sql) after the base schema and before deploying Guardian. The API uses the existing Supabase service role. There are no new provider keys. Event rules are cached for up to an hour when opening a workspace. Rechecking requests a fresh copy unless you supply pasted rules. Automated checks cover recognizable English text and signed-out HTTP access. Verify eligibility, playback and any missing requirements with the organizer.

Team inputs are visible to authorized workspace members. Guests can run six checks per ten minutes per network address. Optional sharing creates a fixed snapshot with no submitted URLs or rule text. Anyone holding the viewer link can read it for 24 hours. Use the originating browser to revoke it early. The browser stores the separate revocation key locally.

Run `npm test` in `backend` for the API and database tests. Run `frontend/test/guardian_smoke.py` using the scraper test environment with Playwright Chromium installed. It starts local Next.js and authentication fixtures. Set `CHROME_CHANNEL=chrome` to use installed Chrome.

### Hackathon Change Detection

Apply [008_event_changes.sql](backend/supabase/migrations/008_event_changes.sql) after workspace security and Guardian. Deploy the API, then apply [009_event_change_schedule.sql](backend/supabase/migrations/009_event_change_schedule.sql) with the existing Supabase Vault scheduler setup. No additional provider keys are needed.

Following is personal. The first successful fetch sets a baseline. The scheduler checks for due sources every 15 minutes and processes up to 16 distinct URLs per batch. Each source is due again after three hours, or after an hour if unavailable. Manual refreshes are limited to one per source per five minutes. A recent matching Devpost directory record can supply dates, prizes and tracks when direct HTML is blocked.

Overview keeps the last 20 updates per source. The timestamp is when HackTrack detected the change. Missing fields retain their previous values. In-app notifications group fields from one check into one alert per follower. Check the organizer’s instructions before editing your saved dates or reminders. Changing the event URL ends existing subscriptions for that workspace.

### Prize & Sponsor Matcher

Apply [010_prize_matcher.sql](backend/supabase/migrations/010_prize_matcher.sql) after Guardian and workspace security, before deploying the API. No new keys or background jobs are required. Build the backend before running the browser smoke test. Its prize workflow uses the local Express API and an ephemeral PostgreSQL database.

Open **Prizes**, enter a project or choose an existing AI idea, and select **Find prize matches**. The matcher reads Devfolio prize listings, recognizable English prize sections on event pages, or the saved description. If the source is incomplete, paste the official rules with one `## Prize title` per award and shared restrictions under `General rules`. The report covers up to 30 prizes. Use **Refresh matches** to check again.

The team shares the latest report. Stack overlap helps rank awards. Explicit implementation evidence or team review can satisfy conditions. A conflict makes the match incompatible. Confirmed means the extracted conditions were met according to your team. Check the original terms and submit any required forms yourself. Checklist imports preserve existing tasks, including completed ones.

### Idea Reality Check

Open **Idea check** in a tracked hackathon. Enter one core idea or choose an AI suggestion. Put extras on separate lines in priority order. Confirm how many people are building, the focused hours each person has left and which skills are available. **Check again** compares a revision. **Add plan to Notes draft** appends the result locally. Review and save it in **Notes** to share with the workspace.

The [checker](backend/src/idea-check.ts) reads recognizable English judging criteria from the saved description or public event page. Pasted criteria take priority. The report highlights possible wording matches and missing evidence. It makes no prediction of judging scores. Estimates start at four person-hours for one working path and two for each extra, with allowances for recognized integrations and unfamiliar skills. At least a quarter of the time is reserved for testing, the demo and submission. Check deadlines and technical dependencies separately.

The [reference collection](backend/src/idea-examples.ts) links to public repositories. Optional live GitHub search sends only the public keywords you enter and standard repository filters. Results must overlap with the pitch. Search outages, missing criteria and absent matches are labeled separately. The checker uses existing workspace access and the Guardian usage limit function. It needs no new database migration, credentials or model calls. Run `npm test` in `backend`, followed by the workspace browser test described under Submission Guardian.

### Personal Opportunity Radar

Open **Opportunity Radar** from the sidebar or Discover. Try “Free online hackathons for college students with teams of 3 next month, excluding web3”. Select **Apply request**, review each editable filter and choose **Preview matches**. Save one active radar per account. The parser recognizes common English phrases and translates relative dates into fixed, inclusive UTC dates. Locations and topics use listing text and tags. Check the actual venue and detailed eligibility with the organizer.

The [matcher](backend/src/radar.ts) reads Discover’s combined public directory. Listings with missing required details appear under **Needs verification** and cannot trigger alerts. Saving or updating establishes a quiet baseline. A subsequent match produces one in-app notification per event URL for the lifetime of the radar. **Stop alerts** removes the saved search and its seen history. Prior notifications stay in the inbox.

Apply [011_opportunity_radar.sql](backend/supabase/migrations/011_opportunity_radar.sql) after the directory, workspace security and Guardian migrations. Deploy the [API](backend/src/radar-api.ts), then install [012_radar_schedule.sql](backend/supabase/migrations/012_radar_schedule.sql) using the existing Vault setup. The scheduler runs at minutes 12 and 42 UTC and skips HTTP calls when no radar is due. The worker processes the oldest 100 due searches per run, so larger queues can take additional cycles. Discovery schedules, paid API usage and email delivery are unchanged.

### Hackathon Intelligence

Open **Intelligence** in a tracked hackathon and select **Research past editions**. The [report](frontend/src/components/intelligence.tsx) shows the evidence for each edition, the projects with documented awards, the number with technology tags and any explicitly labeled judging criteria. **Add reference to notes** appends the project and source links to your editable draft. Save from Notes to keep it.

The [research service](backend/src/intelligence.ts) checks up to 100 recent finished public directory candidates across platforms. It compares normalized series names, dates and edition numbers, skips explicit first editions, and merges repeat URLs and matching editions. It recognizes labeled project and winner lines with HTTPS links. For Devfolio it also tries up to three prior event addresses based on the current URL and a small index of known public pages. It reads the published project data and checks the linked edition before counting a result. You can supply up to three more Devfolio project URLs per report. No private workspace notes or ideas are sent to providers.

Counts describe the available sample. Missing pages, name changes, unknown dates and client-rendered galleries can leave gaps. Project tags are self-reported and awards include sponsor prizes. Current criteria come from the saved description. Reports are on demand, limited to ten requests per user per ten minutes using the existing Guardian budget function. They require no new keys, scheduled jobs or schema changes.

### Hackathon Passport

Open **Passport** in a tracked event. Each workspace member has one private draft. Write the problem, solution and personal contribution, choose a public name or alias, review the event name and include a public HTTPS evidence link. Save and preview before sharing. The only prefilled field is the editable event name. Workspace notes, files, tasks, teammates and account contact details are never copied into the entry.

**Publish entry** is available for submitted events, wins and losses. Anyone with the resulting link can read the entry without signing in. Team members see it under **Teammate case studies**. Listing on a public profile is a separate opt-in. Making a profile private removes the listing from public view. Use **Hide entry** to retire the share URL itself, remove endorsements and return to a private draft. Republishing creates a new URL. Leaving the team or moving the event back to an ineligible stage retires live links. Hiding cannot recall copies already saved by visitors.

- **Self-reported** covers the author's story and contribution. A project link alone is supporting material.
- **Teammate-endorsed** means another current member confirmed the contribution. Each member gets one revocable endorsement per publication. Readers see only the count.
- **Independently verified** is limited to the public GitHub pull request. **Check GitHub evidence** confirms the merge and author handle. Temporarily putting the draft code into the author's public GitHub bio also demonstrates account control. Remove the code after confirmation. A check records the date and does not certify participation, prizes or the entire story. Editing clears the check. Verification is optional and subject to GitHub availability and rate limits.

Apply [013_passport.sql](backend/supabase/migrations/013_passport.sql) before deploying the [Passport API](backend/src/passport.ts) and [workspace editor](frontend/src/components/passport.tsx). The migration uses existing workspace membership and service-role access. There are no new API keys, OAuth permissions, cron jobs or paid subscriptions.

### Teammate Compatibility

In **Find teammates**, create a post with your skills and the roles you need. Choose **Set up matching** to add up to eight missing skills, the days and hours you can work, a UTC offset, work style and project goal. Select **Turn on matching** to see suggestions. Matching is optional per post. Turning it off clears those preferences while the ordinary post remains visible and open to regular invitations. Remove the post to stop appearing on the board.

The [matcher](backend/src/compatibility.ts) uses a weekly window repeated on each selected day. An earlier end time crosses midnight. The UTC offset stays fixed until edited. A candidate needs at least one missing skill and a continuous overlap of 30 minutes or more. Skills listed on your own and other opted-in team posts in the workspace count as covered. Skill tags match by normalized name and common aliases. The matcher ranks skill coverage first, followed by preferences and mutual needs, total shared minutes and a relevant Passport reference as a tie-breaker.

[Recommendations](frontend/src/components/compatibility.tsx) explain gaps, shared time in your offset and preference alignment. They do not expose the other person's full weekly settings. Optional Passport matching checks contribution text from the three latest entries listed on a currently public profile. Project history is never required. Only workspace owners can send invitations. The API checks current matching eligibility again and uses the existing private invitation flow. **Refresh matches** fetches changes. **All posts** keeps ordinary browsing available.

Install [014_teammate_compatibility.sql](backend/supabase/migrations/014_teammate_compatibility.sql) after the teammate invitation and Passport migrations, before deploying the API. Existing posts remain opted out. No new scheduled task or external matching service is required.

### AI Judge & Pitch Simulator

Open a tracked event and choose **Pitch practice**. Verify the extracted judging criteria and weights against the organizer’s rules. If the rubric is missing, paste one criterion per line or explicitly choose general practice. Select a 30–180 second target. Type a draft, rehearse with the countdown, or start a recording. Review the transcript before requesting questions.

**Use AI judge** is optional. With consent, the API sends the rehearsal and criteria to Groq for three follow-ups and a review. HackTrack assembles a revised draft by selecting sentences from the pitch and answers, with bracketed prompts for missing details. Check the claims, edit the draft and copy it before leaving. The simulator holds drafts in the current page only. It does not save recordings, transcripts or reviews to the workspace.

Voice is a separate choice. It requires a secure browser context and microphone permission. Stopping a recording or reaching its limit sends the clip to Groq for transcription. Cancel before stopping to discard the clip. The pitch uses the chosen time limit and each answer allows up to 60 seconds. Type instead if the microphone or voice service is unavailable.

The API uses the backend `GROQ_API_KEY` and the existing `guardian_budget` function. Per user, separate ten-minute limits allow 8 clips up to 3 MiB each, 12 AI requests and 20 rubric lookups. Text practice with rule-based feedback remains available if AI requests fail or the key is absent. Practice feedback is an estimate. It does not predict the judges’ decision.

### Event automation

Apply [017_automation.sql](backend/supabase/migrations/017_automation.sql) after migrations 001–016. It replaces the insert-only reminder trigger. The existing 15-minute dispatcher handles all channels. Automatic alerts belong to the event owner. In **Overview → Automation & AI Copilot** choose email and in-app, in-app only or off. Changing this preference leaves manual reminders and separate digest subscriptions alone.

Tracking or editing a workspace schedules future reminder times only. Registration alerts stop after leaving Interested. Submission alerts stop when the event is submitted. Result alerts stop after an outcome is recorded. The lead times are seven days, one day and zero days respectively. The scheduler interprets date-only values at midnight UTC. Saving fresh dates reschedules eligible alerts. Older pending alerts are matched by owner, template and exact timing. An alert that was manually edited or whose source date changed before the migration may need manual review.

The expandable panel refreshes the War Room summary when opened with Overview, every five minutes while visible and on return to the browser. Scheduled submission reminders include counts from the team board, rules and the last Guardian report. Run Guardian explicitly to check live links. Copilot sends only a question, stage, submission date and counts or readiness flags to Groq on request. It cannot change the event. Without an available provider the response is a labeled local summary.

Use **Track New → Import a PDF, screenshot or email** to review suggested fields. PDF.js and Tesseract run in the browser using assets prepared from local dependencies during dev and build. The parser accepts English month names with a year or ISO dates. A calendar download is an all-day snapshot. It does not subscribe an inbox or keep a calendar synchronized.

### Connected apps

Open **Settings → Connected apps** to connect or disconnect providers. Stored connections use encrypted credentials on the backend. Disconnecting removes the saved credential and leaves previously imported information and calendar events in place. Revoke grants or personal tokens at the provider if needed.

- **GitHub** — Connect your account in Settings. For private projects, follow **Grant access to selected repositories** and install the GitHub App on the account that owns your repository. Choose **Only select repositories** and review permissions. In a tracked event, open **Overview → Set up project** or **Edit project**, then **Import from GitHub → Private repositories**. Use **Refresh repositories** after changing access. Select a project to preview its metadata and languages. Review **Fill blank fields** before saving to the shared workspace. Private links and source files are excluded. The optional saved fine-grained token in Settings goes to the backend. The separate one-time lookup in the project editor sends its token directly to GitHub. Use [read-only Metadata](https://docs.github.com/en/rest/repos/repos#list-repositories-for-the-authenticated-user).
- **GitHub activity** — Open **Progress → Choose a repository** and pick a connected repository. Choose **Track commits in Progress**. This starts immediately, even without saving a project draft. Only you see your selected repository, seven daily counts (UTC) and latest commit time. The worker checks the default branch every 15 minutes and reads up to 100 commits per check. It saves no messages or code. A push never completes tasks. Use **Stop tracking** to remove the link and counters.
- **AI progress analysis** — After linking a repository, select **Enable AI analysis** in **Progress**. This authorizes HackTrack to send filtered commit subject lines, dates and up to 40 open task titles with status and priority to Groq. Do not opt in for projects whose content must stay private from external AI providers. No diffs, files, commit bodies or author fields are sent. Generated reports are encrypted with the existing repository link. Choose a UTC date to read its summary. Review the linked commit before using **Mark done** on the shared board. **Keep open** dismisses the suggestion for the current view. **Turn off and clear report** removes the report while keeping basic tracking.
- **Google Calendar** — Automatic sync is on by default for connected accounts. Adding an event with dates or editing the name or dates of an event you own queues a one-way update. Removed milestones clear on sync. Connecting does not backfill unchanged events. Pause future changes in **Settings → Connected apps**. For an immediate update or an event owned by a teammate, use **Overview → Automation & AI Copilot → Connect a calendar → Sync to Google Calendar**. Disconnecting or deleting a workspace stops updates and leaves existing Google entries in place.
- **Live subscription** — For automatic updates instead, create a private link and subscribe by URL in your calendar app. The app controls refresh timing. Anyone with that URL can read the event name and dates. Replace or revoke it in the same panel. Cached calendar entries can remain after revocation.
- **Copilot** — Ask a specific hackathon question in English. A response includes a short summary and numbered actions. Unrelated requests can be redirected and unvalidated model responses fall back to a local readiness summary.

#### Deployment

Apply [018_connections.sql](backend/supabase/migrations/018_connections.sql) after migration 017. Configure the following on the backend only. Keep secrets out of client variables, logs and version control.

AI reports reuse the existing GitHub worker and server-side `GROQ_API_KEY`. Each 15-minute check compares the seven-day window, subjects and tasks to the previous input. Unchanged successful reports are reused. A new UTC day starts a new window. Missing AI results fall back to counts and open tasks, with another attempt after an hour or when the inputs change. Reports use at most 100 recent default-branch commits and do not verify tests, deployment or submission.

Apply [019_provider_sync.sql](backend/supabase/migrations/019_provider_sync.sql) before deploying the automatic sync backend. Once the protected worker is live, run [020_provider_schedule.sql](backend/supabase/migrations/020_provider_schedule.sql) with the existing cron Vault settings. Each minute the scheduler checks for due jobs. Idle checks make no external calls. Failed jobs retry with increasing delays up to six hours. Private commit tracking additionally needs [Contents read access](https://docs.github.com/en/rest/commits/commits#list-commits) on the selected repository.

| Variable | Purpose |
| --- | --- |
| `HACKTRACK_CONNECTION_KEY` | 32 securely generated random bytes encoded as 64 hex characters. Preserve this key across deployments. Replacing it without migrating credentials makes existing connections unreadable. |
| `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_SLUG` | Register the [GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) with read-only Metadata access and callback `https://www.hack-track.tech/connect/github`. |
| `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET` | Enable the Calendar API and configure a web OAuth client with redirect URI `https://www.hack-track.tech/connect/google` and [calendar.app.created](https://developers.google.com/workspace/calendar/api/auth) access. Include test users while the consent screen is in testing. |
| `CONNECTION_ORIGIN` | Optional non-production frontend origin. Defaults to `http://localhost:3000`. Register matching callback URLs for local tests. |

### Smart Project Workspace

Apply [016_project_brief.sql](backend/supabase/migrations/016_project_brief.sql) after the workspace migrations. The API uses one private record per event and checks membership at both the HTTP and database layers. `POST /api/hackathons/:id/brief` supports read, save, apply and clear. A stale revision returns HTTP 409.

In Overview choose **Set up project** or **Use this idea** on an AI idea. Enter a title, solution and time budget. Optionally add the problem, your stack, extra features in priority order and public links. Saving shares the brief with teammates. HackTrack uses local rules and the saved event description to estimate scope, suggest a stack when omitted, and identify possible prizes. Run the full tools separately for fresh research and verification.

Review suggestions and choose which to add to Progress and Checklist. Repeated imports skip matching titles. Removing the brief keeps existing board items and reports. Idea Check, Prizes and Guardian can reuse inputs. Pitch practice starts with an editable script. Creating a Passport case study copies the project details into a private draft and leaves personal credit, contribution and evidence for you to supply. Nothing is automatically submitted or published.

### Hackathon War Room

Apply [015_war_room.sql](backend/supabase/migrations/015_war_room.sql) after workspace security and Submission Guardian. It adds a private team plan and two backend-only database functions. No new provider, key or scheduled job is needed.

Open a tracked hackathon → **War Room** beside Overview. Check the organizer’s cutoff and enter the exact deadline in your local time zone. The workspace date alone does not specify an hour. The team shares one instant, and a changed submission date requires reconfirmation. The default buffer reserves 30 minutes for upload, link verification and the receipt.

The room refreshes when opened, on return to the browser and every 30 seconds while visible. It reads the current Progress board, team checklist, Guardian requirements, completion ticks and last report. Rerun Guardian from Checklist after a failed check, a changed rubric or one hour. Review items require team confirmation for the current report. A green readiness indicator still requires a human to submit and verify the receipt.

Use the pencil to set remaining minutes, assign a plan owner or flag a blocker. Automatic assignments use existing assignees before balancing estimated work across the roster. The plan assumes concurrent availability and reserves a final Guardian check when needed. Estimates are editable and do not count down as completed work. Update tasks and checklist items in their original tabs.

Every task starts protected. Mark only non-urgent Progress tasks as optional. The planner defers optional work that does not fit. **Emergency mode** defers all optional work and keeps blockers, urgent tasks, requirements and checklist items. Leaving emergency mode restores optional work that still fits. Replanning never deletes work or changes the original board. If two people edit the plan at once, the later save must be reviewed against the latest version.

### Onboarding and feature guide

The empty dashboard offers **Browse hackathons**, **I have an event** and an optional **Quick tour**. Choosing Track while signed out returns to an event-name search after sign-in. Confirm tracking there to open the new workspace. Register separately on the organizer’s site.

Open **Feature guide** from Dashboard, Help or a tracked event. Choose a goal or search by a term such as “pitch”, “sponsor” or “deadline”. From Dashboard and Help, select the event to use. Guide links such as `/hackathon/<id>?tool=pitch` require workspace access and survive a refresh. Workspaces show one suggested next step based on stage, team and dates. Hide or restore suggestions in the guide. This preference is local to the current account and browser.

The [feature catalog](frontend/src/lib/feature-guide.ts) maps search terms to fixed routes, tabs and sections. Run `node --test frontend/test/feature-guide.test.mjs` with Node 24. The [Chrome workspace suite](frontend/test/guardian_smoke.py) includes the [onboarding journey](frontend/test/guide_checks.py) with isolated data.

### 4. Run locally

```bash
# Terminal 1: Start Scraper
cd scraper
python app.py

# Terminal 2: Start Backend
cd ../backend
npm run dev

# Terminal 3: Start Frontend
cd ../frontend
npm run dev
```

The application will be available at:
- **Frontend**: <http://localhost:3000>
- **Backend API**: <http://localhost:4000>
- **Scraper API**: <http://localhost:8000>

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Compile TypeScript or build for production |
| `npm run start` | Run production server |
| `npm run lint` | Run Next.js ESLint |

## API Reference

### Authentication
All protected endpoints require a `Bearer` token in the `Authorization` header.

```http
Authorization: Bearer your-supabase-jwt
```

### Hackathons

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/hackathons` | GET | List user's hackathons (owned + shared) |
| `/api/hackathons` | POST | Create new hackathon tracking |
| `/api/hackathons/:id` | GET | Get specific hackathon details |
| `/api/hackathons/:id` | PUT | Update hackathon details |
| `/api/hackathons/:id` | DELETE | Delete hackathon (owner only) |

### Team Management

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/hackathons/:id/team` | GET | List team members |
| `/api/hackathons/:id/team` | POST | Add team member |
| `/api/hackathons/:id/invites` | POST | Create team invite |
| `/api/team-invites/preview` | POST | Preview an invitation as its verified recipient with `{token}` |
| `/api/team-invites/accept` | POST | Accept team invite |

### Checklist & Tasks

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/hackathons/:id/checklist` | GET | Get user's checklist |
| `/api/hackathons/:id/tasks` | GET | Get tasks |
| `/api/hackathons/:id/tasks` | POST | Create task |
| `/api/tasks/:id` | PUT | Update task |

### AI Features

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/hackathons/:id/generate-ideas` | POST | Generate AI project ideas |
| `/api/hackathons/:id/ideas` | GET | Get saved ideas |

### Scraper Proxy

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/scrape` | POST | Scrape hackathon from URL (body: `{url: string}`) |

### Public Discovery

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/public/hackathons` | GET | Browse open hackathons (filtered, paginated) |
| `/api/public/profile/:username` | GET | Get public profile data |

### Cron Jobs

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/cron/scrape-hackathons` | POST | Crawl all platforms (auth required) |
| `/api/cron/reminder-dispatch` | POST | Send due reminder emails |
| `/api/cron/provider-sync` | POST | Process due calendar and repository updates |
| `/api/cron/daily-deadlines` | POST | Send daily digest emails |

## Deployment

### Production setup

1. Apply [the database migration](backend/supabase/migrations/001_hacktrack.sql) using the Supabase SQL editor. For an existing project, test it on a database copy first. It updates grants on the HackTrack tables.
2. Apply [workspace security](backend/supabase/migrations/003_workspace_security.sql) before deploying the API and frontend. It links existing teammates to verified accounts through accepted invitations. Review any legacy roster entries without an accepted invitation before rollout. Deploy the scraper using its Dockerfile. Configure `SCRAPER_SECRET` on both the scraper and backend. The container listens on `PORT` (default 8000). For a private Hugging Face Space, set `SCRAPER_HOST_TOKEN` on the backend to a token with read access to that Space.
3. Deploy the API with `backend` as the Vercel root. Set `SCRAPER_URL` to the scraper HTTPS origin, `FRONTEND_URL` to the frontend origin, and the remaining backend variables listed above. Use a verified Resend sender.
4. Deploy the frontend with `frontend` as the root. Set `NEXT_PUBLIC_API_URL` to the backend origin **before building**, and configure the Supabase auth site URL and allowed callback URL for the frontend domain.
5. In Supabase Vault, create secrets named `hacktrack_api_origin` (the backend HTTPS origin) and `hacktrack_cron_secret` (the backend's `CRON_SECRET`). Apply [the schedule migration](backend/supabase/migrations/002_schedule.sql). It uses Supabase Cron and pg_net. After the staging check passes and the production sender is verified, set `SCHEDULED_EMAILS_ENABLED=true` on the production backend and redeploy to start scheduled deliveries.

### Discovery and schedule setup

After deploying the current API, apply [003_hybrid_discovery.sql](backend/supabase/migrations/003_hybrid_discovery.sql) after 002. Install [004_directory.sql](backend/supabase/migrations/004_directory.sql) before starting the new directory API. The combined results prefer an exact name and date match with a registration deadline over an undated MLH or Hack Club registration. Platform filters retain the source records. Reapply 003 if reinstalling 002. All jobs use UTC.

| Job | Schedule | Purpose |
| --- | --- | --- |
| scrape-hackathons | `15 */3 * * *` | Devfolio, DevPost and Unstop via the existing scraper |
| discover-direct | `20 */3 * * *` | MLH season schedules, Hack Club, ETHGlobal and Hack2Skill public listings |
| discover-firecrawl | `25 */6 * * *` | Optional Firecrawl web search |
| discover-tinyfish | `35 */12 * * *` | Optional TinySearch |
| close-expired | `5 * * * *` | Close expired directory listings without deleting tracked events |
| reminder-dispatch | `*/15 * * * *` | Personal reminders |
| daily-deadlines | `0 7-10 * * *` | Daily digest with retries |

The seven direct sources work with no search keys. The search adapters use a common validator for DoraHacks, HackerEarth, Internshala, San Diego DEVx, university and independent events. Only approved HTTPS event links with explicit, future registration deadlines qualify. Indexed snippets may be incomplete. Missing or blocked sources never trigger stale cleanup. Track New recognizes matches from the directory without fetching arbitrary organizer URLs.

Both search engines are optional. Start with one. Use dedicated, unbilled free accounts with paid upgrades and automatic recharge disabled. Confirm current plan limits before activation. Set only server-side production variables in Vercel and redeploy the backend. Keep these flags off on paid or shared accounts.

* TinyFish uses `TINYFISH_API_KEY` and `TINYFISH_FREE_ONLY=true`. TinySearch runs up to seven domain-filtered queries per batch, 14 per day. When snippets lack deadlines, TinyFetch shares seven page reads across approved event sites per batch, at most 14 URLs per UTC day. Each site gets a first pass before spare reads go to other candidates. Redirected pages, conflicting deadlines and human verification pages are skipped. The cron response includes rejection counts and unavailable page totals. No agent, browser, wallet purchase or paid fallback. See [TinyFish pricing](https://www.tinyfish.ai/pricing).
* Firecrawl uses `FIRECRAWL_API_KEY` and `FIRECRAWL_FREE_ONLY=true`. Basic web search rotates through two sources per run. At two credits per ten results, the ceiling is 496 search credits per 31 days. Each batch checks for a positive plan allocation no larger than 1,000 and at least 20 remaining credits. Unknown balances stop search. See [Firecrawl pricing](https://www.firecrawl.dev/pricing).
* Optional topic extraction uses `DISCOVERY_GROQ_FREE_ONLY=true` with a confirmed free `GROQ_API_KEY`. At most one batch of ten new or changed public snippets per reserved search run. No user data, model-generated dates or model-generated URLs. Direct feeds use structured fields.

Apply [005_manual_discovery.sql](backend/supabase/migrations/005_manual_discovery.sql) to support early runs. For an operator test, POST to `/api/cron/discover-tinyfish` using the cron bearer token and `X-HackTrack-Manual: true`. A morning run can consume the remaining afternoon UTC slot. The corresponding automatic job will then skip it. This never borrows from tomorrow. Compare the per-source hit, valid-link and acceptance counts with the actual directory after each run. An upsert can refresh an existing listing.

Database reservations prevent replay of a provider batch within the same UTC interval. No provider requests run when the key or its opt-in is missing. The flags are operator confirmations, not control over vendor billing. Search jobs report disabled, already_reserved, credit_guard, partial or completed, with counts. POST to `/api/cron/<job>` with the cron bearer token to check a deployment. Inspect the HTTP response in pg_net in addition to pg_cron execution history. Daily email acceptances are recorded per recipient and UTC date. Inbox delivery is tracked separately by Resend.

### Verification

Run `npm test` in `backend` for the migration, access control and digest replay tests. Run `npm run build` in `frontend` and `python -m unittest` in `scraper`. After building the frontend, run `frontend/test/discovery_smoke.py` with that Python environment to check the mobile discovery flow in Chromium.

## Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Install dependencies and set up your local environment
4. Make your changes, ensuring tests pass
5. Commit with a clear message
6. Push and open a Pull Request

### Local Development Guidelines

- Use TypeScript for type safety
- Follow the existing code style (prettier configured)
- Write meaningful commit messages
- Update documentation for new features

