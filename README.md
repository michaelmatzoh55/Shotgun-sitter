# Shotgun Sitter

Team-driver matching app. Static site (index.html + truck3d.js + vendor/supabase.js), no build step.
Backend: Supabase project `shotgun-sitter` (ref rsffywvecqheojszwems).
Deploy: Vercel, static, output = repo root. Pushing to `main` redeploys.

Live on Supabase (driver side): email sign-up / log-in, profiles, real drivers in Matches (mixed with sample drivers),
passes, real-time CB Chat, CDL photo upload for manual review (bucket `cdl`, status `pending`), block, report,
log out, delete account (`delete_my_account()`).

Owner tools (profiles.is_admin): My Rig → Owner review — approve/reject CDLs, handle reports (ban = profiles.banned),
read Contact us messages (table support_messages). Terms: terms.html, Privacy: privacy.html. Sign-up requires agreeing to Terms.

Carrier side is real: carriers sign up as carriers, add their company, send USDOT, MC and an insurance photo for a hand check by the owner (Owner review screen), post team jobs, see applicants, message them and mark them interview, hired or declined.
Team jobs are real: drivers only see jobs from carriers the owner has checked, and can apply alone or with a driver they already chat with, see their status and withdraw.

Support email: shotgunsitterapp@gmail.com (also the sender for sign-up emails, through Brevo).

Shakedown Run is real: it counts actual days from the start date and saves to your account (private: your partner never sees it).

Shown as "Coming soon" (not faked): selfie check, driving record check.
Sample drivers appear only when no real drivers exist, labeled "Example profile", and can't be messaged.
Shakedown Run is a private on-device tracker.

## iPhone app
The App Store build wraps this same site with Capacitor (`ios/`, app ID com.shotgunsitter.app). See `appstore/build-on-mac.md` to build it. The site itself still deploys to Vercel with no build step (`.vercelignore` keeps the iPhone files out). Inside the app, sign-up email links and Terms/Privacy open the website.
