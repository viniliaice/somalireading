# Access states — what a customer sees

SomaliReading shares one Supabase project (and one identity per person) with JollyPhonetic.
Access to this site's paid content (the learning app at `#/dugsi`, the bookshelf/reader, and the
legacy phonics & culture experience at `#/xaraf`) is **granted only by a person** in the admin
dashboard (`https://jollyphonetic.vercel.app/admin`) after a payment has been recorded and
verified. This site files requests; it never grants them.

Owner decisions this implementation follows (answered 2026-11-28):

1. **Signed-out visitors** do *not* get open access to books/lessons: every learning route shows
   the sign-in prompt. The marketing homepage, pricing, help/privacy/terms and the auth pages
   stay public.
2. **Plans**: `sr-website-access` ($5.99) and `sr-website-lessons` ($25.00) were inserted into
   `public.subscription_plans` (site `somali-reading`). `duration_days` stays `null` until the
   owner decides the billing period. The placeholder `sr-standard` row was left untouched.
3. **No content is exempt** — nothing inside the gate is free.
4. **No confirmation emails**: email auto-confirm is enabled on the shared project
   (`mailer_autoconfirm = true`), so a sign-up gets its session immediately and the access
   request is filed in the same breath. Redirect URLs allow-list both production sites and
   `http://localhost:5173` (needed for password-recovery links).

## The states

All state copy is bilingual (Somali first). Every state is rendered from the server row returned
by `my_access()` — the frontend never decides approval itself.

| Server row | Where the customer sees it | What it says |
|---|---|---|
| signed out, opens any learning route | Access gate | "Akoon ayaa loo baahan yahay" — an approved account is needed; buttons to `#/signup` / `#/signin` with the destination kept in `?next=`. |
| `status: none`, no request | gate + `#/account` | "Codsiga gelitaanka weli lama soo gudbin" — account exists, no access yet; a **Request access** button files one. |
| `status: pending` | gate + `#/account` | **"Your account is awaiting approval."** plus: there is no card payment on this page — the payment is checked first, then a person grants access by hand. |
| `status: active`, `approved: true` | gate passes through; `#/account` shows plan name, granted date, end date (if any) and "Gal madasha · Enter the site". | What they have, until when, and a link into the content. |
| `status: expired` (or `active` but `approved: false` — expiry is evaluated server-side on every call) | gate | "Gelitaankaaga wuu dhamaayay" with the recorded end date; the help page is how they ask to renew. |
| `status: suspended` | gate + `#/account` | An administrator paused this account's access; the admin's written **reason** is shown verbatim; the help page is how they ask about it. |
| `status: revoked` | gate + `#/account` | Access has been withdrawn by an administrator; reason shown; help page. |
| `request_status: rejected` | gate + `#/account` | The honest version: **a person reviewed the request and did not approve it**, the reason is shown, and filing a **new request is allowed** (button included). |
| `my_access()` probe fails | gate / `#/account` | "Xiriirka server-ka wuu fashilmay" with a retry button — no fake content. |
| Supabase env vars missing | gate / `#/account` | A clear "not configured on this deployment" message — never open content. |

The **JollyPhonetic row** of the same person is displayed on `#/account` too (both sites share
the database — seeing the other site's state is correct), read-only, with a link to that site.

## How a request is filed

- Sign-up (`#/signup`): after `signUp` succeeds, `request_access` is called with the typed name,
  phone (optional) and plan (`?plan=sr-website-access|sr-website-lessons` from the pricing
  buttons). If the session ever lags behind an email confirmation, the values are remembered in
  `localStorage` and filed the moment the session appears.
- Pricing buttons (`#/`): signed-out → `#/signup?plan=…`; signed-in → the dialog files the
  request immediately and sends them to `#/account`.
- `#/account`: a plain "Request access" button (no plan) when no request exists; a new request
  is also allowed after a rejection.
- The other site's access can **only** be managed on jollyphonetic.vercel.app — this site never
  files requests for it.

## What was actually verified

Run on 2026-11-28, in the repo sandbox (`npm test`, `npm run lint`, `npm run build`):

- `npx vitest run tests` → **17 files, 142 tests, all passing** (13 new access tests: gate
  states for signed-out/pending/approved/suspended/expired/rejected, `requestSiteAccess`
  targeting `somali-reading`, remembered-registration auto-filing, `#/account` both-sites
  rendering, sign-up-fails-a-request with plan + name + phone).
- `npm run lint` → clean. `npm run build` (tsc + vite) → clean.
- Database (via the Supabase connector, confirmed with `select … from subscription_plans`):
  `sr-website-access` 5.99 USD and `sr-website-lessons` 25.00 USD exist for `somali-reading`,
  both active, `duration_days` null.
- Auth config (via the connector): `mailer_autoconfirm: true`; redirect allow-list =
  `https://somalireading.vercel.app/**, https://jollyphonetic.vercel.app/**, http://localhost:5173/**`.

Not verified here, and why:

- **The full approve → open / suspend → closed loop against the live database.** It needs a real
  customer account + an admin session. Every step of the loop is covered by unit tests that mock
  the exact RPC shapes (`my_access`, `request_access`), but the live round-trip must be done by
  the owner: register on the deployed site → request → pending → approve in the dashboard →
  reload (content opens) → suspend in the dashboard → reload (gate shows the reason).
- **E2E (playwright) runs**: this sandbox cannot launch Chromium (system libraries `libnss3` /
  `libnspr4` are absent, and the serverless Chromium build also fails on the missing loader).
  The specs were rewritten for the gated behaviour but could not be executed here.
- **Screenshots**: same Chromium limitation — `#/signup`, `#/account` and the gate should be
  captured once the deployed preview is available; the e2e specs write them to `screenshots/`
  (`gate-mobile.png`, `gate-desktop.png`) when a capable environment runs them.
- The reference repo `viniliaice/jollyphonetic` could not be cloned from this sandbox (the
  GitHub token is scoped to `somalireading`), so `src/access/` follows the interface and states
  specified in the task brief, restyled for this site rather than ported line-by-line.
