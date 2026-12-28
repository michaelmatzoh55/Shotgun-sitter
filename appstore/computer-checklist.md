# Shotgun Sitter: computer checklist

What's done, and what's left for you at a computer. Never type a password into this file.

## Done
- **Email:** Brevo sends sign-up and password emails through Supabase (Dec 14).
- **Web address:** shotgunsitter.com (bought Dec 28). In Supabase, Authentication > URL Configuration, the Site URL is https://shotgunsitter.com, and both https://shotgunsitter.com/** and https://shotgun-sitter.vercel.app/ are allowed return addresses, so the old address keeps working.
- **Message alerts:** the "Shotgun Sitter alerts" key (Key ID Y273MW6K4T, Sandbox & Production) is in Supabase secrets as APNS_KEY. The key ID and team ID are written into the alert sender itself, so no other alert secrets are needed. Tested on a real iPhone Dec 28.
- **Demo accounts:** demo driver shotgunsitterapp+driver@gmail.com and demo carrier michaelmatzoh55+driver@gmail.com (the carrier's email says "driver"). Passwords are yours only.
- **Screenshots:** 6 pictures loaded into the listing by the "App Store screenshots" button (Dec 28).

## Left, one at a time
1. **iPhone build:** https://github.com/michaelmatzoh55/Shotgun-sitter/actions/workflows/ios-build.yml, press Run workflow, then the green Run workflow button.
2. **App Store text:** https://github.com/michaelmatzoh55/Shotgun-sitter/actions/workflows/appstore-text.yml, press Run workflow, then the green button. It fills the subtitle, category, promotional text, description, keywords, support and privacy addresses from listing.md, and picks the newest finished build. It never submits.
3. **Stripe receipts (optional):** https://dashboard.stripe.com/settings/emails, turn on Successful payments.
4. **In App Store Connect (you type these):** age rating, content rights, App Privacy answers (from listing.md), price and countries, copyright, review contact (your name, phone, email), and in App Review Information the demo email and password plus the review notes from listing.md with both passwords filled in.
5. **Submit:** only when you say so.
