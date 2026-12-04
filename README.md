# Lavrel — web

Mobile-first Angular 22 frontend for Lavrel. Standalone components, signals, zoneless, lazy feature routes.

## Run it

1. Node **22.22.3+ or 24.15+** (Angular 22 refuses older 22.x).
2. Create your environment files from the template and fill in the Firebase web config
   (Firebase console → Project settings → Your apps → Web app; same project as the backend):
   ```
   cp src/environments/environment.example.ts src/environments/environment.ts
   cp src/environments/environment.example.ts src/environments/environment.development.ts
   ```
   Both copies are git-ignored.
3. Firebase console → Authentication → Sign-in method: enable **Email/Password** and **Google**.
4. `npm install` then `npm start` → http://localhost:4200
5. Start the Spring Boot API on :8080. `/api/**` is proxied there by `proxy.conf.json`, so no CORS change is needed in dev.
   To use the deployed backend instead, set `apiBaseUrl: 'https://api.lavrel.app'` in your environment file.

The backend's README (API reference section, `hectordev4/lavrel-backend`) is the source of truth for every endpoint.

When the frontend moves to another domain, add its origin to the backend's `CORS_ALLOWED_ORIGINS` and
`FRONTEND_BASE_URL`, and the domain to Firebase → Authentication → Settings → **Authorized domains**.

On macOS older than the Dart SDK supports (e.g. Monterey), Sass fails to start: set
`export NG_BUILD_SASS_EMBEDDED=false` in your shell profile to use the JavaScript compiler.

## Deploy

Production is **https://lavrel.app**, served by **Cloudflare Workers** as static assets (the Worker
`lavrel`, no Worker script), with the API at **https://api.lavrel.app**.

- **Workers Builds** is connected to this repository and deploys `main`: build command `npm run build`, deploy command
  `npx wrangler deploy`. `.nvmrc` makes it build with Node 24, like CI (Firebase needs 24.12+; without it the build
  image may pick Node 22).
- `wrangler.jsonc` names the Worker and serves `dist/lavrel-web/browser`. `not_found_handling:
  "single-page-application"` answers any address that isn't a file with `index.html`, so deep links such as
  `/games/elden-ring` load on a refresh or from a shared link instead of a 404.
- `npm run build` runs `set-env.js`, which writes `src/environments/environment.ts` from `API_BASE_URL`,
  `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` and `PRODUCTION`. They are read
  **while building**, so they go in the Worker's **Settings → Build → Build variables and secrets**, not in its
  runtime *Variables and Secrets* (the built app is plain files and never sees those).
- `observability` turns on **Workers Logs** (Worker → Observability). Requests answered with a static file don't run
  Worker code and leave no invocation log, so with only static assets they stay almost empty.
- The custom domain is attached to the Worker in **Settings → Domains & Routes**.
- `npx wrangler dev` after a build serves `dist/` locally the way Cloudflare does (it writes `.wrangler/`, ignored by
  git).

**Vercel** (the old address) only sends people on: `vercel.json` redirects every path to the same path on
`lavrel.app`, query included. It's a temporary redirect (307) for now; once the new domain has run a
week or two without problems, `"permanent": true` makes it a 308. Cloudflare ignores `vercel.json`.

The one path it doesn't redirect is `/ngsw-worker.js`. Anyone who opened Lavrel on Vercel has its service worker,
which answers from its cache and would keep showing the old copy without ever reaching the redirect (the browser
can't update a service worker through a redirect). So Vercel no longer builds the app: its build only copies
Angular's **safety worker** (`@angular/service-worker/safety-worker.js`) to `vercel-redirect/ngsw-worker.js`. The
browser picks it up as the new version, it clears the old caches and unregisters itself, and the next visit reaches
the redirect.

**`lavrel.hectorvalverde.dev`** (the address before `lavrel.app`) does the same with its own small Worker,
`lavrel-redirect`, in `redirect/`: every path goes to the same path on `lavrel.app`, query included (307), and
`/ngsw-worker.js` answers with the same safety worker (`redirect/safety-worker.mjs`, a copy of Angular's), never
cached. It has no build and no dependencies; `npm run test:redirect` tests it with Node's test runner, and CI runs
it after the unit tests. To set it up once, in this order:

1. Attach `lavrel.app` to the Worker `lavrel` (Settings → Domains & Routes) and check it loads.
2. Remove `lavrel.hectorvalverde.dev` from that same list, so the old address is free.
3. Create the Worker from the repository (Workers & Pages → Create → Import a repository → this repo) named
   `lavrel-redirect`, with **root directory** `redirect`, no build command, deploy command `npx wrangler deploy`,
   and build watch path `redirect/*` so only its own changes rebuild it. Deploying attaches
   `lavrel.hectorvalverde.dev` to it (`custom_domain` in `redirect/wrangler.jsonc`).
4. Check `https://lavrel.hectorvalverde.dev/games/elden-ring` answers 307 to `https://lavrel.app/games/elden-ring`,
   and `/ngsw-worker.js` shows *NGSW Safety Worker*.

## Errors

Expected failures (a request that doesn't load) are handled where they happen: each section or page shows its own
message and *Try again*. Anything unexpected ends in `AppErrorHandler` (`core/errors`), which logs it once with the
address it happened on and keeps the latest 20 in memory, ready for a future "report a problem" screen.

## Phone and desktop

One codebase, two layouts, switching at **64rem (1024 px)**:

- **Phone** (narrower): header on top, one column, the bottom tab bar. This is also what the Play Store app shows.
- **Desktop** (wider): the tabs move to a sidebar (`SideNav`), the header spans the width with a search field (Enter
  opens the results), and pages get wider: 48rem by default, 72.5rem for screens with their own desktop layout
  (`.page-wide`). The tab bar and the sidebar share `activeTabPath()`.

On desktop, **Home** puts the totals and the Steam line in one row, then Playing now on the left and Almost there
and Recent unlocks on the right; the **game page** shows the cover beside the title and actions, then the
achievements on the left and About, Tags and Details on the right; **search results** form a three-column grid; and
the **Search** page drops its own field, since the header's opens the results (and shows the current search on the
results page). Results keep the **filters open as a side panel** (the filters screen with `embedded`), following the
address. **Games** lists tracked games in two columns, **My library** shows four games per row, **Profile** places
its sections two by two, and the AI chat's reply box and the picker's bar sit at the window's bottom (no tab bar). On phones the same parts stack as
before (the desktop wrappers use `display: contents`).

The start-up splash is full screen on both; loading inside a page happens in the main area, so the sidebar and
header stay. The desktop mockups live on the "Lavrel — Desktop" canvas.

## Installable app and the Play Store

Lavrel is a **PWA**: `public/manifest.webmanifest`, icons in `public/icons/` (rendered from `lavrel-icon.svg`,
including a maskable one), and the Angular service worker (`ngsw-config.json`, production builds only). The service
worker caches the app's own files, never API answers, and leaves `/.well-known/` alone. When a new version has
downloaded, a line at the top offers to reload into it.

The **Play Store** app is the same site (`lavrel.app`) wrapped as a **Trusted Web Activity (TWA)** with
Google's Bubblewrap. Each deploy updates it; a store update is only needed to change the wrapper itself (icon, name,
package, domain).

1. Deploy, then check the PWA: Chrome DevTools → Application → Manifest shows no errors, and *Install Lavrel*
   appears.
2. Install Bubblewrap with Node: `npm i -g @bubblewrap/cli`. On its first run it offers to download what else it
   needs (JDK 17 and the Android command-line tools).
3. In an empty folder **outside this repo**: `bubblewrap init --manifest https://lavrel.app/manifest.webmanifest`.
   Choose the package id (for example `app.lavrel.twa`) and let it create a signing key. Keep the key and its
   passwords safe and out of git: every future update must be signed with it.
4. `bubblewrap build` produces an `.aab` (for the Play Store) and an `.apk`; `bubblewrap install` puts the `.apk` on
   a phone connected by USB.
5. Upload the `.aab` in Play Console, to **internal testing** first. New apps use **Play App Signing**: Google
   re-signs the app, so phones that install it from the store get **Google's key**, not yours.
6. Copy the **app signing key** SHA-256 from Play Console → Release → Setup → **App integrity**, then in the
   Bubblewrap folder `bubblewrap fingerprint add <sha256>` and `bubblewrap fingerprint generateAssetLinks`. Put the
   file it writes at `public/.well-known/assetlinks.json` (`docs/twa/assetlinks.example.json` shows the shape; keep
   your own key's fingerprint too to test the local `.apk`), commit and deploy. Angular copies it into the build and
   Cloudflare serves it as JSON. Check that
   `https://lavrel.app/.well-known/assetlinks.json` shows **the JSON**: until the file exists, that
   address answers with Lavrel's own page (the single-page fallback). Without it the app still opens, but with a
   browser bar.
7. Fill in the Play Console listing (see the checklist below), then move the release on: a **closed test** first,
   then production.

**Play Console checklist**

- **Privacy policy:** `https://lavrel.app/privacy`.
- **Data safety:** what the privacy page lists (e-mail, user ids, display name, optional country, uploaded photo,
  game library and achievements; nothing shared for ads, encrypted in transit). It asks whether accounts can be
  deleted: yes, in the app (Profile → *Delete account*) and on the web:
  `https://lavrel.app/privacy#delete-account`.
- **Testers:** a personal developer account created after 13 November 2023 needs a **closed test with at least 12
  testers opted in for 14 days in a row** before it can apply for production. Internal testing doesn't count.
- **Content rating** questionnaire, **target audience** (14 and over, as the privacy page says), **app access**
  (sign-in: Google, or e-mail and password; add a test account for the reviewers) and the **store listing** (name,
  descriptions, icon, screenshots from the phone layout, feature graphic).

**A wrapper built for the old Vercel address** opens Vercel, gets redirected and shows a browser bar, because it's
only verified for the domain it was built with. To move it, in its Bubblewrap folder:

1. Publish `assetlinks.json` on the new domain first (step 6), with the same package id and fingerprint.
2. In `twa-manifest.json`, set `host` to `lavrel.app` and point `webManifestUrl`, `iconUrl`,
   `maskableIconUrl` (and `fullScopeUrl`, if present) at `https://lavrel.app/…`.
3. `bubblewrap update` (regenerates the Android project and bumps the version), then `bubblewrap build`, signed with
   the **same key** and keeping the same package id: Play only accepts an update signed like the first upload.
4. Upload the new `.aab` (step 7).

The phone layout is what Android shows; the desktop layout only appears from 1024 px wide.

## Typed templates

Templates never use `$any`. A state with several shapes is read once with `@let` and switched on, so Angular narrows
it per case; form values come from template references (`#sortSelect`), and strings from selects pass a type guard
(`isGameSort`, `isLibrarySort`, `isTrackedSort`, `isTrackingStatus`) before use. A wrong field is a build error.

## Async requests

A screen must never show an answer to an older question. Two rules keep it that way:

- **Requests driven by changing input** (an address id, a search box, an order toggle, a reload after sync) go
  through `switchMap`: a new value cancels the request still running, and `takeUntilDestroyed()` cancels it when the
  screen closes. Every store and page works this way, with no exceptions: no request is ever cancelled by hand.
- **Shared stores that load with `async`/`await`** (`TrackedGames`, `PlatformAccounts`, `MyCollections`,
  `MyShelves`) use `LatestOnly` (`core/util`): each reload takes a ticket, and only the most recent one may write.

## Tests and CI

- `npm test` runs the unit tests (Vitest) and watches for changes; `npm run test:ci` runs them once.
  `npm run test:integration` runs only the integration tests (they also run with the rest).
- Every component, service and helper gets a `*.spec.ts` next to it, written with the feature that adds it.
- Shared test setup lives in `src/testing/` (left out of the app build): `testProviders()` (HTTP testing, empty
  router, test environment), `memberUser()` / `unverifiedUser()`, `FakeAuthGateway` (no Firebase, spy methods) and
  `signInAs(user)`.
- Coverage so far: **core** (auth mapper, store, guest mode, guards, interceptor, session, API clients, tracked games,
  platform accounts, messages), **shared** (every shared component, relativeTime, gameLink), **layout** (tab
  bar, header, side bar, placeholder) and every **feature** (auth, search, game, games and library, both Homes,
  profile, Steam return page, privacy) plus the root `App`. `src/testing/fixtures.ts` builds sample games, achievements, tracked
  and library games. 462 tests in 138 spec files, all run by CI.
- **Integration tests** (`src/testing/integration/*.integration.spec.ts`) start the app as the browser does: the
  real routes, guards, lazy pages and auth interceptor, with `FakeAuthGateway` instead of Firebase and
  `FakeBackend` instead of the API. `FakeBackend` is a small in-memory Lavrel API (user, linked accounts, library,
  collections, game pages with their achievements, guides) that keeps what each call saved, records every request with its headers, and can fail
  (`failNext`, status 0 for no connection) or hold (`hold`, released by the test) the next answer.
  `startApp({ user, backend })` returns an `IntegrationApp` that visits URLs and clicks, types and selects by the
  text a person sees, renders `@defer (on viewport)` blocks with `scrollThrough()` and presses the phone's back
  with `back()`. Journeys covered:
  - **auth and first setup**: welcome and the guest sign-in gate, e-mail sign-in into Home, a failed sign-in,
    the verify page, Home → setup for a new account, Skip for now and Save and continue
  - **my library**: first page and default sort, sort change, name filter after the debounce, Show more, Connect
    Steam with no account, lost connection and Try again, Tracked ↔ My library both ways
  - **collections**: create, add from a game menu, browse, rename, remove a game, delete after confirming,
    empty and duplicate names
  - **API communication**: the token on API calls only; a stale token recovering unseen; a dead session ending on
    welcome with its message (signed out, or expired when Firebase can't renew it), once for many failing calls;
    email_not_verified cleared by a fresh token or opening the verify page; guests left alone; other 403s staying
    on the page; newest answer wins; counts refreshed from the backend
  - **AI chat**: a question the backend rejects goes back to the box and is never sent again; after a failed answer
    the question is sent alone
  - **back**: game → AI guide → back arrow → game, and the phone's back then leaves the game; the same from *Not now*
    on a hidden achievement; a guide opened from a link replaced by its game; a game's chat → AI tab without the chat
    left behind it
  - **privacy**: from Welcome without an account (no API calls) and back; from Profile for a member and back;
    `/privacy#delete-account` opened directly, and back can't return to it
- **GitHub Actions** (`.github/workflows/ci.yml`) runs on pushes to `main`, `dev`, `feat/**`, `fix/**` and `ci/**`
  and on pull requests into `main` and `dev`: `npm ci`, environment files copied from `environment.example.ts`, a
  production build, `npm run test:ci` and `npm run test:redirect` (the redirect Worker in `redirect/`). A newer push
  cancels the run still going on the same branch.
- Protect `main` and `dev` on GitHub (Settings → Branches) so a pull request can only merge with **Build and test**
  passing.

## Structure

```
src/app
├── core/                     app-wide, no UI
│   ├── auth/                 AuthGateway (port), FirebaseAuthGateway + mapper (adapter),
│   │   │                     AuthStore, AuthSession (sign-out), GuestMode, guards, interceptor, AuthError
│   │   └── models/           AuthUser, AuthProvider, AuthErrorCode, AuthStatus, AuthPlace
│   ├── api/                  CurrentUserApi → GET /api/currentuser, GameCatalogApi → GET /api/games,
│   │   │                     TrackingApi → /api/currentuser/tracked (list, status, pins),
│   │                     AccountsApi → /api/currentuser/accounts (list, link, sync),
│   │                     LibraryApi → GET /api/currentuser/games
│   │   └── models/           CurrentUser, GameCard, GamePage, GameSearchParams, GameSort, GameSystem,
│   │                         TrackedGame, TrackingStatus, NextAchievement, Platform, PlatformAccount, SyncResult,
│   │                         LibraryGame, LibraryPage, LibraryParams, LibrarySort
│   ├── tracking/             TrackedGames (shared store of the member's tracked games), status labels, messages
│   ├── platforms/            PlatformAccounts (linked accounts, link, sync with pending rounds), messages
│   ├── profile/              MyAvatar (avatar, seed and initial for the header and Profile), shelf types and names
│   ├── navigation/           GoBack (what a screen's back arrow does)
│   ├── config/               AppEnv model, APP_ENV token
│   └── boot.ts               splash → welcome hand-off
├── layout/                   the frame around in-app pages
│   ├── app-shell/            header + page + tab bar
│   ├── app-header/           static wordmark, avatar (members) or Sign in (guests)
│   ├── tab-bar/              Home, Search, AI, Games on phones (Profile: the avatar at the top right)
│   ├── side-nav/             the same tabs as a sidebar on desktop
│   └── placeholder-page/     stands in for tabs whose branch hasn't landed
├── shared/ui/                dumb, reusable components
│   ├── cube-logo/            animated cube L (+ geometry, models/)
│   ├── wordmark/             cube L + AVREL
│   ├── cta-card/             call to action with the animated big L
│   ├── chip/                 toggle or removable pill button
│   ├── progress-bar/         tiered progress bar (+ progressTier, progressPercent)
│   ├── perfect-diamond/      hue-shifting diamond for 100% games
│   ├── track-control/        Track / status select / Stop tracking / pin (presentational)
│   ├── modal/                bottom sheet on the native <dialog>
│   ├── switch/               on/off setting (role="switch")
│   ├── avatar/               animated round avatar (upload, gallery or generated Pixelbot)
│   ├── search-box/, segmented/, select-field/, page-header/, connect-steam-card/, copy-button/ (shared building blocks)
├── shared/utils/             relativeTime, gameLink, avatar-art, formatPlayerId, isRare (under 5%), syncedLabel,
│                             greetingFor: helpers used by more than one page live here, never copied
│   ├── game-cover/           cover image with an initials fallback
│   ├── game-row/, game-tile/ a game in a list / in a sideways row
│   └── loading-screen/       full-screen loading page
└── features/                 one folder per feature, each owns its routes
    ├── auth/
    │   ├── pages/            welcome, email-auth (sign-in + register), verify-email, sign-in-gate
    │   ├── ui/               google-button
    │   ├── data-access/      AuthFlow facade, error messages
    │   └── models/           AuthTask, EmailAuthMode
    ├── assistant/            the AI tab and achievement guides
    │   ├── pages/            assistant (/assistant), guide (/assistant/guide/:gameId/:achievementId),
    │   │                     chat (/assistant/chat/:gameId)
    │   ├── ui/               guide-answer
    │   ├── data-access/      AssistantApi (guide, questions, chat, usage), GuideConversation, GameChat,
    │   │                     ChatGamePicker, markdown, system-language,
    │   │                     messages
    │   └── models/           GuideAnswer, GuideSource, GuideMessage, GuideStatus, AssistantUsage, ChatTurn
    ├── legal/
    │   ├── pages/            privacy (/privacy)
    │   ├── privacy-policy    the policy's date, contact, deletion deadline, minimum age, and its sections
    │   └── models/           PageSection
    ├── platforms/
    │   └── pages/            steam-linked (where Steam's login returns)
    ├── players/              public profiles
    │   ├── pages/            player (/players/:publicId), players (/players, search)
    │   ├── ui/               shelf, player-row
    │   ├── data-access/      PlayersApi → GET /api/users/{publicId}, GET /api/users?q=, PlayerSearch, shelf labels
    │   └── models/           PublicProfile, Shelf and its items, PlayerPageState
    ├── profile/
    │   ├── pages/            profile (the Profile tab), picker, picker-games, picker-achievements
    │   ├── ui/               account-section, account-end, privacy-section, platforms-section, avatar-picker,
    │   │                     shelves-section (the Profile page only shows the header and places these)
    │   ├── data-access/      AccountApi (name, country, countries, delete), MyAccount, PrivacyApi, messages
    │   └── models/           Country, AccountState, ProfileSettings
    ├── games/                the Games tab for members
    │   ├── pages/            games (tracking list), library (/library)
    │   ├── ui/               tracked-card, library-card, collections-bar, library-game-menu
    │   ├── data-access/      tracked-list (filter and sort), MyLibrary (paging), MyCollections, CollectionsUi,
    │   │                     library labels, messages
    │   └── models/           StatusFilter, TrackedSort, LibraryQuery, LibraryState, Collection
    ├── game/
    │   ├── pages/            game (/games/:slug): loads the game and lays out its parts
    │   ├── sections/         achievements (progress + list, own data and error, deferred)
    │   ├── ui/               progress-card, achievement-item, game-tracking, game-about, game-labels
    │   ├── data-access/      GameDetailsApi → GET /api/games/{id}, GameAchievementsApi → …/achievements,
    │   │                     GamePage, GameAchievementsStore (filter, show all, reveal), game-facts, messages
    │   └── models/           GameDetails, GamePageState, Achievement, GameAchievements, AchievementFilter,
    │                         AchievementsState
    ├── home/
    │   ├── pages/            home (members: greeting + sections), guest-home (discover)
    │   ├── sections/         sync, stats, playing-now, almost-there, recent-unlocks, discover (each loads and fails on its own)
    │   ├── ui/               pinned-row, almost-tile, stats-row, recent-unlock
    │   ├── data-access/      HomeProfile (loads the current user), Discover (popular, newest), AlmostThere,
    │   │                     sectionLoader (switchMap + error state per section), messages
    │   └── models/           HomeState, DiscoverSection, AlmostThereState, MemberStats, RecentUnlock
    └── search/
        ├── pages/            search (box + suggestions), results, filters (full screen)
        ├── ui/               suggestion-list, result-card, typeahead-field
        ├── data-access/      QuickSearchApi → GET /api/search, FilterOptionsApi → GET /api/tags, /api/creators,
        │                     SearchSuggestions and OptionSearch (debounced), SearchResults (paging),
        │                     search-query (address ↔ filters ↔ API), labels, messages
        └── models/           QuickResults, TagOption, CreatorOption, CreatorRole, FilterOption, SuggestionsState,
                              SearchFilters, NamedFilter, PlayerMode, ResultsState
```

### Conventions

- **One responsibility per file.** Types and interfaces go in `*.model.ts` files under a `models/` folder;
  components keep their template in `.html` and styles in `.scss`, never inline.
- **Feature folders:** `pages/` (routed screens), `ui/` (presentational pieces), `data-access/`
  (services, facades, messages), `models/`.
- **Imports go one way:** features and layout → core and shared; shared never imports features; features never
  import each other. Only `firebase-auth.gateway.ts` and `firebase-auth.mapper.ts` import Firebase.
- A data client used by one feature lives in that feature's `data-access/`; it moves to `core/api/`
  once a second feature needs it.

## Flow

Splash (logo builds, then a light chases through it) → **/welcome** → Google popup (redirect fallback on
browsers that block popups) or **/sign-in** / **/register** with e-mail. New e-mail accounts get a
verification e-mail and land on **/verify-email** until they confirm; then the ID token is refreshed so the
backend sees `email_verified=true`. Verified users land on **/home**.

**Skip for now** on the welcome page opens the app without an account and is remembered in this browser
(signing in or out forgets it). Guests can use Home (discover), Search and game pages; the Games and Profile
tabs show a sign-in screen.

| Route | Signed out | Unverified | Member |
|---|---|---|---|
| `/` | welcome, or home after *Skip for now* | verify-email | home |
| `/welcome`, `/sign-in`, `/register` | ✓ | verify-email | home |
| `/home` | discover home | verify-email | member home |
| `/search`, `/search/results`, `/search/filters`, `/games/:slug`, `/players`, `/players/:publicId` | ✓ | verify-email | ✓ |
| `/games`, `/library`, `/assistant`, `/profile` | sign-in screen | verify-email | ✓ |
| `/privacy` | ✓ | ✓ | ✓ |

**Back arrows** (`PageHeader`, and *Not now* on a hidden achievement's guide) go to the screen's parent page through
`GoBack` (`core/navigation`): the AI guide → its game, a game's chat → the AI tab, Find players → Search, the picker →
Profile. When the page before it in the app is that parent, the arrow steps back in history, so it and the phone's back
do the same thing. Otherwise (a shared link, a reload, arriving from somewhere else) it opens the parent **in place of**
the page: pushing it would leave the page behind its parent, and back from there would bring you to it again
(game → guide → game → guide…). A middle or Ctrl/⌘ click still opens the parent in a new tab. The router uses
`canceledNavigationResolution: 'computed'`, so a back the picker cancels (*Leave without saving your picks?*) leaves
history as it was.

Pages opened from several places use `backTo="previous"` (`GoBack.back(fallback)`): the arrow returns wherever you
came from, or opens the fallback in place of the page when it was the first one opened. Privacy is the one so far.

**When the API refuses a signed-in person** (`core/auth/auth.interceptor.ts`). Firebase keeps players signed in
on its own (local persistence, a fresh ID token every hour). Even so, the backend can answer 401, or 403
`email_not_verified`:

1. The call is sent again once with a fresh token: usually the token was just stale, and nobody notices.
2. Firebase can't give a fresh token (password changed elsewhere, account disabled or deleted) → the session
   ends with `session_expired`.
3. Still 401 → the session ends with `signed_out`.
4. Still 403 `email_not_verified` → the account is marked unverified and the verify page opens.

Ending a session (`AuthSession.endSession(reason)`) signs out, clears the user and guest mode, and opens
`/welcome?reason=…`. Several failing calls share one sign-out. Welcome shows the reason's text from
`core/auth/sign-out-reason.ts` in its alert spot, and only for reasons it knows:

| `reason` | Welcome says |
|---|---|
| `session_expired` | Your session has expired. Please sign in again. |
| `signed_out` | You’ve been signed out. Please sign in again. |

Guests get no retry and stay where they are; their page shows its own error.

## Privacy

**`/privacy`** says what Lavrel keeps about people, who helps run it, and how to delete it all. It's open to everyone
(signed in or not, no API calls) and full-screen, and it's the **privacy policy** and **account-deletion page** Google
Play asks for: `https://lavrel.app/privacy` and `…/privacy#delete-account`. Welcome (under *Skip for
now*), Profile (above *Sign out*), the Delete account sheet and the desktop side bar link to it.

- **Sections:** the short version (private by default; no ads, analytics or selling; AI chats aren't kept; delete
  it all from Profile), what Lavrel keeps (account, Steam, what you organise, and why: country only for per-country
  percentages, shown from 20 players), what others can see (nothing until *Public profile*, then only what's switched
  on; never the e-mail or which Steam account), the AI (questions go to Cloudflare Workers AI and aren't stored;
  saved guides are shared and never say who asked; a daily answer count), the device (Firebase's sign-in, the guest
  choice, the app's own files; no ad or analytics cookies), who helps run Lavrel (Firebase, Supabase, Render,
  Cloudflare, Steam; Google Fonts, Steam pictures and wiki icons load from their servers), deleting the account (in
  Profile, or by e-mail; unlinking only Steam), and the person's rights (GDPR, Spain's AEPD).
- **What's not in the code** lives in `features/legal/privacy-policy.ts`: the date it last changed, the contact
  e-mail (`privacy@lavrel.app`), the deadline for e-mailed deletions (30 days) and the minimum age (14).
  **Change the date with anything the page says**, and keep it true to the code: a new kind of data, a new service
  or a change to what deleting removes means updating the page in the same branch.
- An index of the sections (chips on a phone, a sticky list on desktop) scrolls within the page, without history
  entries. `/privacy#delete-account` opens on that section: the page scrolls once it has rendered, and the router
  doesn't scroll to the top when there is a fragment.
- Its back arrow returns wherever you came from (`backTo="previous"`), or to `/` when opened directly.

## Search

Typing in the Search tab suggests up to 5 games, 5 tags and 3 franchises after a 250 ms pause (2 characters
minimum). Enter or *See all results* opens `/search/results`.

Every filter lives in the address, so results can be reloaded and shared:

| Parameter | Example | Notes |
|---|---|---|
| `q` | `q=witcher` | typo tolerant, 2+ characters |
| `tag` | `tag=1716:Roguelike` | repeat for more, up to 5, all must apply |
| `franchise`, `developer`, `publisher` | `franchise=55:Monster Hunter` | one each |
| `mode` | `mode=co-op` | `single-player`, `co-op`, `multiplayer`; repeat, all must apply |
| `system` | `system=PC` | `PC`, `XBOX`, `PLAYSTATION` |
| `sort` | `sort=rating` | `relevance` (default with `q`), `popular` (default without), `rating`, `newest`, `name` |

Named filters travel as `id:name` so chips show the name without another request; only the id goes to the
API. Results load 20 at a time; *Show more* appears while the backend reports `hasMore`.

The **Filters** button opens `/search/filters`, a full-screen sheet (no header or tab bar). Tags and creators
are picked from type-aheads (`GET /api/tags`, `GET /api/creators?role=`), showing each option's game count.
Changes stay in a draft until *Show results*; *Clear all* keeps the typed query.

## Game page

`/games/{slug}`, loaded with `GET /api/games/slug/{slug}`; the returned id is used for the achievements, tracking
and guides. Slugs are unique and never change (a repeated title gets `-2`, `-3`…). Every link to a game goes
through `gameLink(slug)` in `shared/utils`. **Nothing else lives under `/games/`** besides the Games tab itself:
any other page (My library, stats…) gets its own top-level path, so no slug can clash with it. Public. The release date shows once,
under the title; Details lists developer, publisher, franchise, price (free or paid), systems, player modes,
controller and accessibility, taken from the game's grouped store features. Tapping a tag opens search
filtered by it. Systems come from the backend's `availableOn`, or PC when Steam lists a desktop platform.

Achievements come from `GET /api/games/{id}/achievements`. Everyone sees the list with worldwide percentages
(first 10, then *Show all*). Signed in, the token adds a **Your progress** card (tiered bar, diamond at 100%),
unlock dates, the percentage in your country (“—” until enough players there own the game) and an
All / Unlocked / Locked filter. Hidden achievements stay blurred, unless you unlocked them: under the blurred name, a
gold eye with *Hidden to avoid spoilers*, and *Tap to reveal* in bold on the next line (*Click to reveal* with a mouse,
chosen by how the device points, not by its width). The whole row is one button, so a tap or click anywhere on it
reveals it; only the Guide button keeps its own action. On desktop the row lights up under the mouse; with the
keyboard it takes the gold focus ring. The tracked-game cards' *Easiest next* lines work the same way, with the gold
eye before the blurred name.
The percentage on the bar is rounded down, so it only reads 100% when everything is unlocked.

## Tracking

Members add catalog games (owned or not) to their tracking list with a status: Playing, Backlog, Completed or
Dropped, and pin up to 20 of them to Home (quick access). `TrackedGames` in `core/tracking` loads the list once on
first use and every screen reads from it, so a change on one screen shows everywhere. It clears itself on
sign-out. Actions return an error message or null; a 21st pin is stopped before calling the backend.

The **Games tab** (`/games`) shows the list with status chips and counts, a sort (newest release first, title,
recently changed; games without a release date last) and one card per game: status select, pin (gold when
pinned), *Remove from tracking* after a confirmation, progress with the tiered bar, and the three easiest
achievements left. Filtering and sorting happen in the browser on the loaded list.

The **track control** appears on the game page (status select and pin) and, for members, on each search result
(status only). *Track* adds the game as Playing; the select changes the status or stops tracking after a
confirmation. Guests see *Sign in to track* on the game page.

## Profile

The Profile tab shows the initial avatar, display name, player id (grouped in fours, with a copy button; a green tick beside it confirms the copy for a second) and country. Rows
open sheets to change the display name (`PATCH /api/currentuser/username`; names don't need to be unique) and the
country (`GET /api/countries`, `PATCH /api/currentuser/country`, only used for country statistics). The e-mail is
shown as private. The page ends with *Privacy and your data* (opens `/privacy`, styled like the button under it),
*Sign out*, and *Delete account*, which asks you to type DELETE, then calls `DELETE /api/currentuser?confirm=true`
and signs out; its sheet links to *What gets deleted* (`/privacy#delete-account`).

**Public profile** switches (`GET` / `PATCH /api/currentuser/profile`): public, show country, show platforms, show
avatar and, once the backend sends `showLibrarySize`, show how many games you own. All off by default; the detail
switches are disabled while the profile is private. Each change saves at once and switches back if it fails.

**Platforms**: Steam connected shows a round badge (a slot for Steam's official logo from its brand assets), the
Steam display name, a green *Connected* (`--connected`, only on your own settings), when it last synced, *Sync
automatically* (`GET` / `PUT /api/currentuser/auto-sync`), *Sync now* and *Unlink Steam* after a confirmation
(`DELETE /api/currentuser/accounts/{platform}/{externalId}`). Not connected: *Connect Steam*. Xbox and PlayStation
show as coming soon.

## First setup

Until the backend says otherwise, a member who reaches Home goes to `/setup`, "Make it yours": the name Lavrel gave
them, the generated avatar (*Change avatar* opens the avatar sheet) and an optional country. The flag comes from the
same `GET /api/currentuser` Home already makes: `setupCompleted` is `false` for a new account. *Save and continue*
saves only what changed; *Skip for now* keeps the defaults (the given name, the generated avatar, no country). Either
way `FirstSetup` calls `PUT /api/currentuser/setup` (no body, 204) and goes to Home. If that call fails the person
still goes on, and the setup is offered again the next time Lavrel opens. It follows the account across devices;
everything stays editable in Profile.

## Avatars

Every robot is **[Pixelbot](https://www.dicebear.com/styles/pixelbot/) by DiceBear**, released under
**CC0 1.0** (public domain, no attribution required; the avatar sheet credits it anyway), drawn in the browser with
`@dicebear/core` (MIT) and `@dicebear/styles`, both pinned. Every avatar uses Pixelbot's built-in CSS animation at
the slow speed; the SVG stops moving by itself for people who ask for reduced motion. DiceBear is loaded on first
use, so it isn't part of the first download.

| Kind | What shows | Backend |
|---|---|---|
| Generated (default) | the Pixelbot seeded with the member's public id | `DELETE /api/currentuser/profile/avatar` goes back to it |
| Gallery | the Pixelbot seeded with the gallery id (`gallery-01`…) | ids from `GET /api/avatars/gallery`; `PUT …/avatar/gallery` |
| Upload | the member's picture at `imageUrl` (public `avatars` bucket) | `PUT /api/currentuser/profile/avatar` with the file as the body |

Every avatar endpoint answers `{"kind", "galleryId", "imageUrl"}`. Uploads: JPG or PNG up to 2 MB (the backend crops
them to a 256×256 square and strips hidden photo data), GIF up to 1 MB and 512×512 with animation kept. The sheet
checks type and size before uploading; the backend's `invalid_avatar` message covers the rest.

The header and the Profile tab share `MyAvatar`, so a new avatar shows everywhere at once.

## Public profiles

`/players/{publicId}` (`GET /api/users/{publicId}`, no account needed) shows the avatar, name, player id and month
joined, plus country, round platform badges and the picture only when the owner turned them on. Then each shelf in
the owner's order: games (`COLLECTION`, `RECENTLY_PLAYED`, `PLAYING`, `COMPLETED`) as a row linking by slug,
`ACHIEVEMENTS` as a list with rare ones (under 5%) in gold, and `STATS` (games owned only if `showLibrarySize` is
on). Untitled shelves use their type's name. A private profile reads *Profile not found*, exactly like an unknown
one. The Profile tab links to your own. Covers on shelves and in My library keep Steam's wide 460×215 shape.

**Managing shelves** (Profile tab, `/api/currentuser/profile/shelves`): up to 10. Drag a shelf by its six-dot
handle to reorder (Angular CDK drag and drop; the tile floats on its own layer, a gold dashed slot shows where it
lands, and the arrow keys on the handle do the same). The new order shows at once, sends the whole order, and is put
back if the save fails. Tap a shelf's name to change its title (empty: the type's name); the bin removes it after a
confirmation sheet. **Pick** on an `ACHIEVEMENTS` shelf opens the achievements picker page. *Add a shelf* only offers types you don't have yet; collections can repeat and need a
collection. **The achievements picker** (`/profile/shelves/{shelfId}/achievements`) picks up to 12 from any of your games, in two
steps on one page: your games with unlocks (`GET /api/currentuser/achievements/games`: search, Recent or Name, 24 per
page), then one game's unlocks (`GET /api/currentuser/games/{gameId}/achievements/unlocked`, rarest or newest first,
rare ones in gold). A bar at the bottom shows *N of 12 picked*, opens the picks in order to remove one, and saves them
(`PUT …/shelves/{id}/achievements`), then returns to Profile. It starts from the shelf's `achievements` (sent in full
by `GET /api/currentuser/profile/shelves`); the rest turn off at 12; leaving with unsaved picks asks first.
`CollectionsApi` and `MemberOverviewApi` live in `core/api` because Games, Home and Profile all use them.

**Finding players** (`/players`, from *Looking for a player?* in the Search tab): `GET /api/users?q=` (answers
`{"players": [...], "page": 0}`, each with the profile header's fields) with a name
(2+ characters, after a 300 ms pause) or a player id typed with or without its spaces. Only public profiles appear.
Each result shows the avatar, name, player id and country. The Search tab stays lit on `/players` and on public
profiles.

## AI guides

Members get a **Guide** button on each achievement of a game page. It opens `/assistant/guide/{gameId}/{achievementId}`:

1. A sheet asks **Spoilers or no spoilers?**, explaining both. The choice holds for the whole conversation.
2. The guide (`GET …/guide?spoilers=&lang=`), then the fixed line *Is there anything else I can help with?* and a reply
   box for follow-ups (`POST …/guide/questions`, with the same spoiler choice).
3. Each answer: a note when `grounded` is false (couldn't be checked against a source, may be inaccurate), the text,
   and its **sources at the very bottom** (see below).
4. Under the reply box: the new answers left today (`GET /api/currentuser/assistant/usage`). Saved guides don't count.

**Sources** close an answer as one small button: each wiki's icon once (overlapping, up to three), *N sources* and a
chevron. It opens a list in place (no floating menu): per page, the wiki's icon and name, then the page title, each
row opening the page in a new tab; then *Text under* each license once, linked to `licenseUrl` when one of its sources
has it (only `http(s)` links), which completes the credit CC BY-SA asks for. Each source is
`{title, url, site, license, licenseUrl}`: the name is `site` (*Terraria Wiki*), or the page's host when `site` is null
(older saved guides, wikis not re-approved since backend 0.17.0). The icon (`SiteIcon`) is `iconUrl` if the backend
ever sends one, else `{wiki}/favicon.ico` loaded straight from the wiki with no referrer, else a tile with the wiki's
initial. Sources can come from Fandom, wiki.gg or any approved MediaWiki site; guides and chat answers share this.

Questions are up to **500 characters**, the backend's limit (`MAX_QUESTION_LENGTH` in
`features/assistant/data-access/question-limit.ts`); from 400 the box shows *x / 500*, in gold when full. A question
whose request fails (too long, the assistant resting, no connection) leaves the thread and goes back into the box to
edit or send again, so only answered questions are ever sent back with the next one. Enter while an answer is on its
way leaves the question in the box.

A hidden achievement keeps its name out of the title until spoilers are chosen; asked without spoilers, the backend's
`SPOILER_CONSENT_REQUIRED` shows a consent step. `lang=` is the device's language (two letters, English if unknown).
Conversations live only while the screen is open and are never stored. Answers are Markdown rendered with `marked`
(MIT, pinned): raw HTML is shown as text, only `http(s)` links are kept and open in a new tab, images are dropped, and
Angular's sanitizer cleans the result. The cheerful tone is set by the backend's prompt, which never ends with its own
question, so the app's follow-up line never appears twice.

**Open chat** (`/assistant/chat/{gameId}`, `POST /api/games/{gameId}/chat`): from the AI tab (a *Which game?* search,
plus your pinned and Playing games) or *Ask the AI about this game* on a game page. It starts with a greeting and three
starter questions. The app keeps the conversation and sends it with each question (`{"messages": [{"role", "content"}],
"lang"}`, up to 40; the backend reads the last 12); nothing is stored. The backend keeps story spoilers out of the
open chat, so it has no spoiler sheet. Answers look like guides: sources as pills when `grounded`, a **Reviewed** badge
when `curated` (written or rewritten by an admin). Admins are unlimited (`unlimited: true`): the screens then say
*No daily limit for you*.

## My library

`/library` lists the games owned on linked accounts (`GET /api/currentuser/games`), 48 at a time with
*Show more*: cover, title, tiered bar, unlocked of total, playtime and the diamond at 100%. A name filter (2+
characters, after a 300 ms pause) and five sorts: recently played (default), name, most played, most completed and
newest release. Without Steam it shows *Connect Steam*. The Games tab stays lit on /games and /library but not on game pages.
Both views share one nav, `GamesViews` (`features/games/ui/games-views`): *Tracked* (/games) and *My library*
(/library), with its own router directives, so which view is on (and `aria-current`) comes from the address.

**Collections** (`/api/currentuser/collections`, owned games only, up to 50): chips above the grid switch between
*All games* and each collection with its game count; *New collection* opens a sheet for the name (up to 40
characters). Inside a collection: *Rename*, *Delete* (the games stay in the library) and, per game, *Remove from …*.
Every game's menu has *Add to collection…*, a sheet listing the collections. Sheets use the shared `Modal`.
While a name is being saved, the sheet's button is disabled and reads *Creating…* or *Saving…*, and a second tap
or Enter is ignored: one request per name, never a false "name taken".

## Home for members

Home is built from **self-contained sections**. The page itself only waits for the first `GET /api/currentuser` (which
creates the user), greets, and places them. Each section loads its own data and, if that fails, shows one quiet line
with *Try again* while the rest of Home stays. Almost there, Recent unlocks and Discover are in `@defer (on viewport)`,
so their code loads as they scroll into view.

In order: a greeting with the username, the Steam line (*synced 2 hours ago* and **Sync now**, which shows how many
games came in), **Playing now** (pinned games in their pin order, with the tiered bar and the diamond at 100%,
*Edit* opening Games and *Pin a game*), and **Almost there** (owned games closest to 100%, from the library sorted by
progress, reloaded after each sync). Until Steam is connected, a *Connect Steam* card replaces the Steam line and
*Popular on Lavrel* and *New releases* follow. Everything waits for the first `GET /api/currentuser`, which creates
the user on the backend.

Under the greeting, **totals** (`GET /api/currentuser/stats`): achievements unlocked, average completion (over games
with at least one unlock; "—" while there are none) and perfect games with the diamond, shown once you own games.
After Almost there, **Recent unlocks** (`GET /api/currentuser/achievements/recent`, 3 newest): icon, name, game (links
to its page), when, and the share of players who have it, in gold as *Rare* under 5%. Hidden achievements aren't
blurred here: they're your own unlocks. Both reload after each sync. An *All* link waits for a paged list.

## Linking and syncing Steam

1. *Connect Steam* calls `POST /api/currentuser/accounts/steam/link` and sends the browser to the `redirectUrl`.
2. After the Steam login, the backend redirects to `{FRONTEND_BASE_URL}/steam/linked?status=success`
   (or `status=error&reason=…`). Set `FRONTEND_BASE_URL` in the backend to this app's address
   (`http://localhost:4200` in development).
3. `/steam/linked` runs the first sync right away. A sync imports a limited number of new games per call, so
   *Sync now* calls `POST /api/currentuser/accounts/{platform}/{externalId}/sync` again while `gamesPending` is above
   0 (up to 10 calls), then reloads the accounts and the tracked games.

Errors are explained in words: a private Steam profile (set **Game details** to Public), Steam not answering, or
too many syncs.

Every *Connect Steam* button goes through `PlatformAccounts.connect()`: it reloads the linked accounts first and, if
Steam is already linked to you, **syncs instead of opening the Steam login** (no double login from a double tap
either). `/steam/linked` tells three outcomes apart: linked but the sync didn't finish (*Sync again*, never a new
login), not linked (*Connect Steam*), and linked to another Lavrel account (`account_linked_elsewhere`, no retry). An
"already linked" answer counts as success when the account is yours. The page cleans its address after reading it,
and goes Home when opened without a result.

Why the Steam login didn't link (linked elsewhere, `link_expired`, not confirmed) is shown on `/steam/linked`
only. `PlatformAccounts.message`, which Home and Profile show, holds sync, connect and unlink errors. The store
belongs to one signed-in member: signing out or switching accounts clears the accounts, the message and any sync
or link in progress, and drops a load still on its way.

## Logo modes (`<app-cube-logo mode="…">`)

`still`, `intro` (cubes drop in one by one with a gold unlock flash, then idle), `idle` (a shake wave runs
through the cubes every 7 s), `loading` (light chase), `boot` (intro + chase). Reduced motion is respected.

## Designs

The screens live on the **Lavrel — Main view** design canvas:
https://claude.ai/artifact/8qm291jDAfC7MbEtQwetLq (private to the owner until shared). All game names and numbers on it
are example data.

| Row | Screens |
|---|---|
| Getting in | Welcome (sign in or *Skip for now*), Home without an account, Profile without an account |
| Signed in | Home (returning player), Home (first visit), Games: tracked, Games: my library, Progress bar tiers |
| Search and game pages | Search suggestions, Search results, Filters, Game page, AI guide, AI guide spoiler check |
| Profile | Settings, Settings without Steam, Avatar picker, Public profile (full), Public profile (simple) |

### Design rules

- **Palette** (from the app icon): ink `#1c1c1c` background, raised `#262624`, cream `#f2f0ea` text and primary
  buttons, muted `#a19e95`, gold `#e8b84a` for unlocks and focus, green `#6fcf8f` only for a platform's
  *Connected* state as the owner sees it. Fonts: Manrope (UI), IBM Plex Mono (wordmark, numbers).
- **Cube L.** The small L in the header is static. Every big L (splash, welcome, call-to-action cards, loading
  screens) is animated: cubes drop in one by one with a gold flash, then a shake wave runs through them every 7 s.
- **Progress bars** by completion:

  | Progress | Bar |
  |---|---|
  | 0–19% | gray |
  | 20–49% | bronze |
  | 50–79% | silver |
  | 80–89% | gold |
  | 90–99% | gold with a steady aura |
  | 100% | hue-shifting with an aura, plus the diamond |

- **Perfect games** (100%) show a faceted diamond whose colours cycle through the hues. Reduced motion stops
  every animation.
- **Platform badges** are round with the platform's official logo inside (from the platform's brand assets).
- **Without an account** people can browse and search the catalog and open game pages. Games (tracking, library)
  and Profile show a sign-in screen instead.
- **Privacy.** Public profiles are opt-in; country, platforms, avatar and (pending in the backend) library size
  each have their own switch, off by default.
- **Game page** keeps the release date under the title only; the developer is in Details; no minimum age or
  age ratings.

## Roadmap (one `feat/*` branch each, merged into `dev`)

1. `feat/app-shell` ✓: header, tab bar, browsing without an account, call-to-action cards, discover home
2. Search, in three branches:
   - `feat/search-suggestions` ✓: search box with grouped suggestions (games, tags, franchises)
   - `feat/search-results` ✓: results with paging, sort and removable filter chips
   - `feat/search-filters` ✓: filters screen (tags, franchise, developer, publisher, modes, system)
3. Game page, in two branches:
   - `feat/game-page` ✓: cover, title, release date, rating, systems, about, tags, genres, details
   - `feat/game-achievements` ✓: your progress and the achievement list with worldwide and country percentages
4. Tracking, in three branches:
   - `feat/tracking-core` ✓: tracking API and the shared TrackedGames store
   - `feat/tracking-list` ✓: the Games tab for members (statuses, sort, pins, easiest next achievements)
   - `feat/tracking-actions` ✓: Track and pin on the game page and on search results
5. Signed-in Home, in two branches:
   - `feat/platform-accounts` ✓: linked accounts, Connect Steam, Sync now, the /steam/linked return page
   - `feat/member-home` ✓: greeting, Sync now, Playing now (pinned), Almost there
   - `feat/game-slugs` ✓: game pages at /games/{slug}, My library at /library
   - `feat/home-stats` ✓: totals and recent unlocks
6. Library, in two branches:
   - `feat/library-list` ✓: My library grid with name filter, five sorts and paging
   - `feat/collections` ✓: collections (create, rename, delete, browse, add and remove games)
7. Profile, in several branches:
   - `feat/profile-account` ✓: header, display name, country, e-mail, sign out, delete account
   - `feat/profile-privacy` ✓: public profile switches
   - `feat/profile-platforms` ✓: Steam (connected state, Sync now, automatic sync, unlink); Xbox and PlayStation later, after a separate discussion
   - `feat/profile-avatar` ✓: animated avatars and the avatar picker (generated, gallery, upload)
8. Public profiles, in branches:
   - `feat/public-profile` ✓: the public profile page with its shelves
   - `feat/profile-shelves` ✓: adding, titling, ordering and removing your shelves; picking achievements
   - `feat/player-search` ✓: finding players by name or id
9. AI, in branches:
   - `feat/ai-nav` ✓: tab bar Home, Search, AI, Games; the AI tab
   - `feat/ai-guide` ✓: a Guide button on each achievement, spoiler choice, chat screen, sources, daily allowance
   - `feat/ai-chat` ✓: open chat about a game from the AI tab and game pages; Reviewed badge; unlimited admins

Done alongside: `ci/github-actions` ✓ (build and tests on GitHub Actions) and the `test/*` pass ✓ (`test/core`,
`test/shared`, `test/layout`, `test/features`) adding specs for every component built so far. From here on, every
feature branch brings its own specs. Then `test/integration` ✓ (journeys across pages, routes and the API, see
Tests and CI) and `test/e2e` next (Playwright in a real browser, mocked API, Firebase Auth emulator).
