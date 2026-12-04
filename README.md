# Shotgun Sitter

Team-driver matching app. Static site (index.html + truck3d.js + vendor/supabase.js), no build step.
Backend: Supabase project `shotgun-sitter` (ref rsffywvecqheojszwems).
Deploy: Vercel, static, output = repo root. Pushing to `main` redeploys.

Live on Supabase (driver side): email sign-up / log-in, profiles, real drivers in Matches (mixed with sample drivers),
passes, real-time CB Chat, CDL photo upload for manual review (bucket `cdl`, status `pending`), block, report,
log out, delete account (`delete_my_account()`).

Owner tools (profiles.is_admin): My Rig → Owner review — approve/reject CDLs, handle reports (ban = profiles.banned),
read Contact us messages (table support_messages). Terms: terms.html, Privacy: privacy.html. Sign-up requires agreeing to Terms.

Shown as "Coming soon" (not faked): selfie check, driving record check, carrier side, team jobs (examples only).
Sample drivers appear only when no real drivers exist, labeled "Example profile", and can't be messaged.
Shakedown Run is a private on-device tracker.
