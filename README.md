# Shotgun Sitter

Team-driver matching app. Static site (index.html + truck3d.js + vendor/supabase.js), no build step.
Backend: Supabase project `shotgun-sitter` (ref rsffywvecqheojszwems).
Deploy: Vercel, static, output = repo root. Pushing to `main` redeploys.

Live on Supabase (driver side): email sign-up / log-in, profiles, real drivers in Matches (mixed with sample drivers),
passes, real-time CB Chat, block, report, log out, delete account (`delete_my_account()`).

No hand-checking by the owner:
- CDL info is driver-stated (class, endorsements, state, expiry; cdl_status `stated`). No license photos or numbers stored.
- PSP: drivers order their own report from FMCSA and upload it (bucket `psp`, private). Only carriers they applied to can open it (`psp_url`).
- Carriers: edge function `carrier_check` checks USDOT against FMCSA's public data on data.transportation.gov, no key needed:
  Company Census File az4n-8mr2 (active, legal/DBA name match) and carrier authority file 6eyk-hxee (for-hire authority active, BI/PD insurance on file).
  If that data is down, the carrier waits on Owner review.
- Reports: 2 different trusted reporters auto-hide a user (trigger `reports_auto_hide`, profiles.auto_hidden). Owner can restore.
- Chat: trigger `messages_filter` blocks threats and slurs.
- Founding Driver: first 100 drivers with a name get profiles.founding. Welcome screen shows spots left; totals stay hidden until 500 drivers (`SHOW_TOTALS_AT`).

Flow: Match → CB chat → Team up (meet-up checklist) → both lock in = ready team → apply together →
carrier marks Hired → 14-day Shakedown Run (applications.hired_at/shake). Either driver can split (`shake_split`) before day 14.
Carrier sees "fee due after day 14" / "split, no fee". Reviews open 2 days into a hired run together.
Owner-operators (answers.co.kind='oo', job info.kind='oo') post co-driver seats paid per mile or % of load; hiring one co-driver
also starts a Shakedown Run, and either side can split. Founding Carrier: first 10 approved carriers (profiles.founding) owe no fee on
their first team. Safety: Call 911 / Text family buttons on the meet-up and Shakedown screens.

Owner tools (profiles.is_admin): My Rig → Owner review — approve/reject CDLs, handle reports (ban = profiles.banned),
read Contact us messages (table support_messages). Terms: terms.html, Privacy: privacy.html. Sign-up requires agreeing to Terms.

Carrier side is real: carriers sign up as carriers, add their company, send USDOT, MC and an insurance photo for a hand check by the owner (Owner review screen), post team jobs, see applicants, message them and mark them interview, hired or declined.
Team jobs are real: drivers only see jobs from carriers the owner has checked, and can apply alone or with a driver they already chat with, see their status and withdraw.

Support email: shotgunsitterapp@gmail.com (also the sender for sign-up emails, through Brevo).

Shakedown Run is real: it counts actual days from the start date and saves to your account (private: your partner never sees it).

ID + selfie check: Stripe Identity via edge functions `id_start` (ping/start/status, max 3 tries) and `id_webhook`
(Stripe webhook, signature-checked). Needs secrets STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET; until set, the app shows it as "Coming soon".
Webhook URL: https://rsffywvecqheojszwems.supabase.co/functions/v1/id_webhook (events identity.verification_session.*). Placement-fee billing isn't built yet.
Sample drivers appear only when no real drivers exist, labeled "Example profile", and can't be messaged.

## iPhone app
The App Store build wraps this same site with Capacitor (`ios/`, app ID com.shotgunsitter.app). See `appstore/build-on-mac.md` to build it. The site itself still deploys to Vercel with no build step (`.vercelignore` keeps the iPhone files out). Inside the app, sign-up email links and Terms/Privacy open the website.

## Billing (Stripe)
Edge function `billing`: carriers save a card (Checkout setup mode, nothing charged). Fee is set on the hire by the
`guard_application` trigger: $999 company team, $199 owner-op co-driver, Founding Carrier first team free (fee_status 'free').
Hiring needs a card (`card needed`), undo only in the first 24h (`hire locked`). A split goes to split_state 'pending';
the other side answers with `split_answer` (agree -> fee waived, dispute -> fee stands); no answer in 7 days = agreed.
Re-hiring the same driver within 12 months of a split keeps the fee (applications.rehire). pg_cron job `ss-billing-daily`
(15:17 UTC) calls `billing` {action:'run'} with the token in `ss_private` to auto-agree stale splits and charge day-15 teams.
Owner screen lists carriers with 3+ splits (`split_flags`). Uses the same STRIPE_SECRET_KEY as the ID check (sandbox now).

## Email confirmation
On since Dec 14, 2026: sign-up emails go out through Brevo SMTP (smtp-relay.brevo.com:587, sender Shotgunsitterapp@gmail.com).
The testing trigger `ss_test_autoconfirm` was dropped; its function is kept. To auto-confirm again for testing:
`create trigger ss_test_autoconfirm before insert on auth.users for each row execute function public.ss_test_autoconfirm();`
