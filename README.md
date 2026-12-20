# SystemDesign 3D
**Learn, Visualize & Architect** is an interactive studio for engineering students, internship applicants and software interview preparation.

## Try the packaged guest edition

If the ZIP includes `guest-build/`, unzip it, open a terminal in the project folder, and run `node scripts/serve-guest.mjs`. Open http://localhost:3000. This uses the prebuilt assets and does not need `npm install`, an account, or an API key.

## Run locally
Requires Node.js 20.9+; Node.js 24 LTS is recommended.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Learn, run simulations, build architectures, record notes and complete quizzes as a guest. You don't need an account or an AI key. On Windows, install Node.js first and run the commands in PowerShell inside this project folder.

## What's included
- 14 expandable curriculum modules with 256 structured lessons. The 25 LLD lessons include Java, Python and UML source; examples cover the core mechanism rather than complete production applications.
- 12 built-in scenario templates plus custom graphs. Load balancing, sharding, CAP, Kafka and caching have scenario-specific controls. Other topics link to related reusable scenes rather than a unique simulation for every topic. Fullscreen depends on browser support. 2D and reduced-graphics modes are available.
- 50 high-level and 20 low-level design studies: requirements, capacity, storage/API design, scaling stages, failure scenarios, trade-offs and Java/Python examples. All company labels are representative practice, not verified interview history. Figures are assumptions, not company traffic or production measurements.
- Visual architecture builder with drag/connect controls, named saved designs, import/export, SVG diagrams, side-by-side comparisons and a deterministic simulation. Throughput, utilization, cost and availability are illustrations, not benchmarks or operating quotes.
- Chapter quizzes, failure drills, final assessment, daily challenges, flashcards, progress, XP, streaks, bookmarks, notes and roadmaps.
- Mock interviews use five guided rounds with optional AI follow-ups and a transparent weighted topic checklist. The score checks coverage, not semantic correctness or hiring suitability.
- Tutor uses built-in curriculum and basic rule-based graph review offline. AI mode is optional and sends the prompt and selected context to your configured provider. Don't include credentials, production data or private information.
- Local browser progress is stored per device. Optional Supabase cloud backup is explicit and covers learning progress; architecture designs stay in local storage and can be exported separately. Signing out does not erase local data on a shared device.

## Enable optional integrations
Copy `.env.example` to `.env.local` for local development. Restart the server after changing settings.

**Gemini:** set `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and optionally `GEMINI_MODEL`.  
**OpenAI-compatible:** set `AI_PROVIDER=openai`, `OPENAI_API_KEY`, and optionally `OPENAI_MODEL` and `OPENAI_BASE_URL`. Use an HTTPS provider base URL compatible with the chat completions endpoint. Keep these values server-only, not `NEXT_PUBLIC_*`. Set reasonable provider quotas before public use. The built-in throttle is per server process, not a distributed quota; put a managed rate limiter or authenticated service boundary in front of an internet-facing tutor. Built-in guidance is available when the server is not configured or the provider is unavailable.

**Supabase:**
1. Create a Supabase project. In SQL Editor, run `supabase/schema.sql` as your project administrator.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (legacy anon key is also supported). Never use a service-role key in the browser.
3. Configure allowed Auth URLs for your deployment and local URL. Email verification behavior follows your Supabase settings.
4. Under Profile & Settings, sign up or sign in, then use explicit backup or restore. Row-level security restricts rows to their owner. Test with two accounts before production use.

### Enable the administrator and email registration
1. In your Supabase project, enable email/password sign-up and **Confirm email**; configure the URL and redirect allowlist for the app. For real public registrations, configure transactional email delivery in Supabase.
2. In the Supabase SQL Editor, run `supabase/schema.sql` followed by `supabase/admin-bootstrap.sql`. Fill in your verified account email in the SQL Editor's `designated_email` setting before running the second script. The public repository contains no owner's email, password or payment QR. A private handoff may include `supabase/admin-bootstrap-owner-private.sql`; use that instead of the generic admin script. It does not create an auth account, send a message, or set a password.
3. Rebuild the app with your project URL and publishable key, then use **Profile & Settings → Sign up with email**. The designated administrator should create a new, unique password directly in the hosted sign-up form and verify the email. Other verified accounts remain learners. The admin overview shows only aggregate counts.
4. To enable accounts in the static hosted edition, set both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as build-time environment variables and run `npm run guest:build`. Leave both unset for a guest-only build. The static edition never enables the server-side tutor API. If hosting is private, invite approved visitors or separately approve changing the site audience. Auth inside the app does not override hosting access.

Never send a password, secret key, service-role key, or database credentials in chat or commit them.

## Optional paid access and manual UPI payments
1. Configure Supabase email/password authentication with **Confirm email** on. Set up the administrator as above, then run `supabase/monetization.sql` as the project administrator. Never publish the private admin migration or a live QR in source.
2. In the **Next.js** deployment, configure the public Supabase settings and set `NEXT_PUBLIC_ENABLE_BILLING=1` at build and runtime. The app offers a free starter lesson; the full catalog and tutor route verify account access on the server. The buildless static guest edition deliberately has no paid checkout. This repo is public so the source itself is not a paid-content protection system.
3. Under **Profile & Settings → Full access**, sign in with the verified administrator email. Set the full-access price in INR and upload a merchant UPI QR (PNG, JPEG or WebP only). Prefer a QR without a fixed amount so buyers can pay a discounted total. Verify your merchant recipient before publishing the QR.
4. Administrators can generate a full-access code or a fixed/percentage discount, and optionally set an expiration and maximum redemptions. A full-access code unlocks immediately. A discount reduces the amount due and is reserved when a user makes a payment request; rejection releases it.
5. A registered learner scans the QR with their UPI app, checks the recipient/amount, and submits the transaction reference. The payment stays pending. Admin approval must follow verification in the merchant's bank or UPI records: match the reference, actual credited amount and recipient. Approve only after verification. Submitting a UTR, screenshot, or user claim does not verify payment.
6. Access is a one-time unlock. This is manual payment collection, **not** a payment gateway. It has no automatic verification, refunds, subscriptions or settlements. Handle refunds with your merchant provider and define your customer terms before going live. No payment method is active without an admin-configured QR and Supabase.
 
## Tests and build
```bash
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

The Playwright suite starts a local dev server by default. Use `TEST_BASE_URL` to target an already running copy. `CHROMIUM_PATH` can point to a supported installed Chromium browser. Unit tests cover catalog and scoring invariants and both simulation engines. Provider credentials and live cloud authentication are not required for the guest test suite.

## Deploy your copy
**Vercel:** Import the source in a Next.js project. Install with `npm ci`, build with `npm run build`, and configure secrets in the project's Environment Variables. Configure the correct Supabase Site URL and redirect allowlist if using cloud accounts.

**Docker:**
```bash
docker build -t systemdesign-3d .
docker run --rm -p 3000:3000 systemdesign-3d
```
For cloud accounts, provide the two public Supabase values as Docker build arguments so Next.js can inline them. Configure private server-side AI keys only at runtime, for example `--env-file /secure/path/systemdesign.env`. Don't send AI keys as Docker build arguments.

The hosted guest edition is static: no provider calls, no cloud authentication. To build that edition yourself, run `npm run guest:build` and serve `out/` using an HTTP static host. It reuses the same React UI through a Vite adapter. Use the full Next.js server for live AI and cloud authentication. 

## Project map
| Folder | Purpose |
|---|---|
| `src/app` | Next.js application and optional server-side tutor API |
| `src/content` | Typed lesson and interview case data |
| `src/sim` | Three.js / React Three Fiber / Drei lab and deterministic metrics |
| `src/playground` | XYFlow graph editing, Zustand storage and architecture export |
| `src/studio` | Learning interface, local state, assessments and mock interviews |
| `src/account` / `supabase` | Optional Supabase sign-in, backup, PostgreSQL/RLS |
| `e2e` | Playwright guest workflows |

