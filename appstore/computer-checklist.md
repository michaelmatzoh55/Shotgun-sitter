# Shotgun Sitter: computer checklist

Do these in order, at your computer. Each one is a single sitting.

## 1. Email (Brevo into Supabase), about 5 minutes
1. In Brevo, open **SMTP & API**, then the **SMTP** tab. Keep this tab open. You need the **Login** shown there and an SMTP key. If you have no key yet, press **Generate a new SMTP key** and copy it.
2. In Supabase, open the **shotgun-sitter** project, then **Authentication > Emails > SMTP Settings**.
3. Turn on **Enable custom SMTP** and fill in:
   - **Sender email:** Shotgunsitterapp@gmail.com
   - **Sender name:** Shotgun Sitter
   - **Host:** smtp-relay.brevo.com
   - **Port:** 587
   - **Username:** the Login from Brevo
   - **Password:** your Brevo SMTP key
4. Press **Save**.
5. Still in Supabase, open **Authentication > URL Configuration**. Set **Site URL** to `https://shotgun-sitter.vercel.app` and add the same address under **Redirect URLs**. Save.
6. Tell me "email done". Sign-ups skip the email check for testing right now, so on your word I'll turn the email check back on and test that the email arrives.

## 2. Apple push key (message alerts), about 5 minutes
1. Go to developer.apple.com, then **Certificates, Identifiers & Profiles > Keys**, and press **+**.
2. Name it `Shotgun Sitter alerts`, tick **Apple Push Notifications service (APNs)**, then **Continue** and **Register**.
3. Press **Download**. Apple lets you download the .p8 file only once, so keep it somewhere safe. Write down the **Key ID** shown on that page.
4. In Supabase, open **shotgun-sitter > Edge Functions > Secrets** and add three secrets:
   - **APNS_KEY:** open the .p8 file in TextEdit and paste all of it, including the BEGIN and END lines.
   - **APNS_KEY_ID:** the Key ID from step 3.
   - **APNS_TEAM_ID:** 8F3MUYPB57
5. Tell me "push key done". Alerts start working with no new build.

## 3. Demo accounts for Apple's reviewer
1. Open https://shotgun-sitter.vercel.app and sign up as a **driver** with a new email you control and a password you choose.
2. Sign out. Sign up again as a **carrier** with a second email and password.
3. Tell me the two **emails** (not the passwords). I'll make sure both can reach every screen.
4. In App Store Connect, under **App Review Information > Sign-in required**, type the driver email and password yourself. Put the carrier email and password in the review notes yourself (see listing.md).

## 4. Screenshots
Apple needs at least 3 iPhone screenshots at 1320 x 2868. Once the app is on your iPhone through TestFlight, take screenshots of the screens listed in listing.md and send them to me. I'll size them to fit and put them in place for upload.
