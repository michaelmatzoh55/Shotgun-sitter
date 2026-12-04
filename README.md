# Shotgun Sitter

Team-driver matching app. Static site (index.html + truck3d.js + vendor/supabase.js), no build step.
Backend: Supabase project `shotgun-sitter` (ref rsffywvecqheojszwems).
Deploy: Vercel, static, output = repo root. Pushing to `main` redeploys.

Live on Supabase (driver side): email sign-up / log-in, profiles, real drivers in Matches (mixed with sample drivers),
passes, real-time CB Chat, CDL photo upload for manual review (bucket `cdl`, status `pending`), block, report,
log out, delete account (`delete_my_account()`).

Still demo-only: selfie + driving record steps, Shakedown Run, Team Jobs, carrier side.
