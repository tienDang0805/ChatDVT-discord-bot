# DVT Control Center technical audit

- React 18, React Router 6, Vite, Tailwind 3 and Lucide serve public and Admin pages. The former Admin used the public SPA entry, a single sidebar, a local-storage JWT check and the shared Axios client. The public site's prerender and hydration are independent of Admin.
- Express hosts the website and API alongside discord.js. Prisma 5 uses SQLite. Blog uses BlogPost. Prompt and persona configuration use BotConfig and GuildConfig. Conversation history and Riki notifications use ChatLog and RikiNotificationSetting. Facebook has its own stored chat history and prompt configuration.
- Retain blog authoring, Riki notification settings and test delivery, Discord conversation history, localized web prompts, Facebook prompts and Messenger setup, and global/server bot persona and Gemini configuration. Reuse the editors and their APIs where possible.
- Retire the old Admin dashboard, member identity editor, user management, pet screens and settings, couple administration, public quiz shortcut, game prompt toolbox, and generic Discord control panel from the new route tree. The database and bot commands behind these features have other callers.
- Migration risks include the former redirect from /admin/ to /admin, service-worker scope overlap, legacy bearer clients, configuration inheritance, and existing SQLite data. The Admin now serves a separate shell. The legacy API contracts and public SSR entry stay in use. The primary public pages now use anonymous first-party reporting. Legacy callers of the webhook endpoint keep their API, and past webhook events are outside the new reports. The deployment workflow already applies additive Prisma changes with db push.

## Implemented modules

| Workspace | Pages |
| --- | --- |
| Overview | Operational ledger with service health first, separate website and Admin histories, and a compact seven-day traffic strip |
| Website | Analytics, CV manager and blog management |
| ChatDVT | Usage over 7 or 30 days, Discord servers and member personas, Discord Quiz history and per-question results, Discord system prompt previews, Discord and Facebook conversations, web and Facebook prompt editing, bot persona and Gemini configuration, Riki notifications |
| System | Activity logs, preferences and iPhone installation, infrastructure health |

The current ChatDVT workspace restores read access to member personas and Discord system prompts. The `/admin/identity`, `/admin/users`, `/admin/control`, and `/admin/prompts` links redirect to their current modules. Pet Hub, Couple System, and the public quiz remain outside the Admin route tree.

### ChatDVT data flow

```mermaid
flowchart LR
    UI["ChatDVT in /admin"] --> API["Owner session · /api/admin/v1/chatdvt"]
    API --> Logs["SQLite · Discord and Facebook logs"]
    API --> Members["Discord gateway and live member directory"]
    API --> Saved["SQLite · saved activity, identities and guild configuration"]
    API --> Preview["ChatDVT prompt compiler · sample user"]
    Preview --> Saved
```

- Usage counts stored exchanges and uses calendar days in Vietnam time. A Discord server filter limits the report to that server. The all-channel view also counts Facebook exchanges.
- The directory uses live Discord membership when available and saved member activity as a fallback. Persona details show the ChatDVT nickname and bio stored for each Discord user.
- The Discord prompt view shows the saved override and the effective prompt assembled by the bot compiler for a sample user.

### Discord Quiz history

```mermaid
flowchart LR
    Discord["Discord · /quiz setup and answer buttons"] --> Engine["Quiz service"]
    Engine -->|"First question delivered"| Run["SQLite · run and published questions"]
    Engine -->|"Accepted response"| Answer["SQLite · one answer per user and question"]
    Engine -->|"Answer announced"| Run
    Run --> API["Owner-only Quiz reports by server"]
    Answer --> API
    API --> UI["Admin · server → Quiz → session → question"]
```

- A run counts as started after Discord accepts the first question. Reports use Vietnam calendar days and count distinct users who submitted at least one accepted answer. Badges distinguish active, completed, cancelled and interrupted runs. Bot startup marks runs left active by the prior process as interrupted.
- The detail view shows only questions published by the bot. The server withholds the correct answer, option counts and scores for a question until its answer announcement is recorded. Rankings show up to 100 players based on revealed questions.
- Recording starts once the additive Prisma schema is applied and the updated bot runs. The previous Discord Quiz service kept sessions in memory. Deployment applies the schema through its existing `prisma db push` step.

## Source inventory

- `client/admin/index.html` and `client/vite.config.ts` define the Admin entry independently of the public entry.
- `client/src/admin/main.tsx`, `core/AdminApp.tsx`, `core/registry.tsx`, and `layouts/AdminLayout.tsx` provide the authenticated shell, search, module routing and responsive navigation.
- `client/src/admin/modules/{overview,website,chatdvt,system}/` contains the workspace screens. `client/src/admin/shared/{data.ts,ui.tsx}` and `client/src/admin/styles.css` contain common requests, controls and design tokens.
- `client/public/admin/` contains the manifest, service worker, offline page and four icon assets.
- `client/src/App.tsx`, `client/src/shared/api/index.ts`, and `client/src/shared/contexts/ThemeContext.tsx` connect the new entry, session, and theme. `client/src/features/admin/blog/pages/BlogManager.tsx` adapts the retained editor.
- `client/src/site/components/SiteLayout.tsx`, `client/src/site/websiteAnalytics.ts` and the primary `client/src/site/pages/` connect website tracking and the CV link.
- `src/api/control-center/{activity,routes,session,shell,website}.ts`, `src/api/server.ts`, `src/api/middleware/auth.ts`, and `src/api/routes/admin.ts` implement collection, reporting, activity, sessions and compatible Admin writes.
- `prisma/schema.prisma` and `prisma/migrations/20261127100000_control_center/migration.sql` add `WebsiteEvent` and `AdminActivity`. `tests/control-center.test.cjs` exercises sessions, events, CV delivery and service-worker request filtering.

## Deployment and verification

- Deploy the built Admin entry and apply the additive Prisma schema change using the existing deployment workflow. A stable `JWT_SECRET` preserves sessions across process restarts.
- On iPhone, open the deployed Admin in Safari, tap **Share → Add to Home Screen → Add**, and launch **DVT Admin**. Sign in there if prompted. Enable **Open as Web App** if Safari offers it. The same directions are available under **More → Install on iPhone** on a narrow screen.
- Production build, backend TypeScript, Admin-scoped lint and the 27 Admin, cache, SEO and CI/CD tests passed. The repository-wide frontend type check reports existing diagnostics and the default lint configuration is incompatible with its declared ESLint toolchain.
- The pre-polish build was verified in normal Safari and as an installed Home Screen app on the iOS 18.1 Simulator. The approved operational ledger was verified in desktop and touch-width Chromium, including mobile navigation, installation guidance, CV downloads and offline fallback.
- The new reports collect activity from the primary public pages after deployment. Infrastructure currently checks the application API, SQLite and Discord gateway. The test environment used a temporary database and a disconnected Discord bot, so live Discord delivery and Facebook provisioning remain deployment checks.

## Website traffic and readiness

- The main dashboard reports browser traffic estimates. Collection drops recognized crawler, headless, prefetch, opted-out, and signed-in owner requests. Earlier records remain in the database but are excluded from the classified totals. Browser-based automation cannot always be identified.
- To exclude the owner's Mac or iPhone, use **System → Settings → Exclude this device** in each browser that visits the public website. This also excludes earlier classified events with the current anonymous browser identifier. The exclusion cookie is valid for up to a year after activation. Private browsing, a cleared cookie store, and the installed iPhone app may have separate storage. Re-enabling collection starts a new anonymous browser identity.
- Location and network show the city, region, country and organization visible to Cloudflare. A relay or VPN can affect these estimates. The origin accepts these fields from authenticated edge requests. Bind the current `scripts/cloudflare/dvt-traffic.mjs` to `devtiendang.blog/api/website/events*`, `devtiendang.blog/api/website/cv/download*`, and `devtiendang.blog/downloads/Dang_Van_Tien_CV_Public.pdf*`. Configure the same random `DVT_TRAFFIC_EDGE_SECRET` as a Worker secret and a GitHub Actions repository secret. Deploy Worker updates separately from the origin release. The dashboard shows missing fields as unavailable. The analytics event stores these derived fields along with device type, OS family and browser family.
- The deploy workflow applies additive schema changes, starts the service, then checks `/api/health` from the origin. The readiness endpoint returns 503 until SQLite and the Admin analytics/audit schema respond. Discord gateway status and measured heartbeat latency are shown separately from storage readiness. Discord readiness covers the logged-in client connection.
