# Shotgun Sitter: App Store Connect answers (draft, nothing sent)

Copy each part into App Store Connect. Every line here matches what the app does today (checked Dec 28, 2026). The "App Store text" button on GitHub (Actions > App Store text > Run workflow) fills the subtitle, category, promotional text, description, keywords, support and privacy addresses from this file. It never submits.
Never type a password into this file. Passwords go only in App Store Connect, typed by the owner.

## App information
- **Name:** Shotgun Sitter
- **Subtitle (30 max):** Find your team driving partner
- **Bundle ID:** com.shotgunsitter.app
- **Primary category:** Business
- **Secondary category:** leave empty
- **Privacy policy URL:** https://shotgunsitter.com/privacy.html
- **Support URL:** https://shotgunsitter.com/support.html
- **Support and review contact email:** shotgunsitterapp@gmail.com
- **Price:** $0 (Apple's free price). No in-app purchases. (Carriers pay a placement fee for a real-world hire, outside Apple, on Stripe's page. See review notes.)
- **Devices:** iPhone only
- **Age rating:** answer Apple's questions as "None", except say yes to user-generated content and to messaging/chat between users. Terms say users must be 18+.

## Promotional text (170 max)
Twice the miles. Half the wait. Find a co-driver whose shift, home time and habits fit yours, then prove it on a 14-day Shakedown Run.

## Description
Twice the miles. Half the wait.

Shotgun Sitter helps truck drivers find a co-driver to run team, matched on what matters in the cab.

FIND A MATCH
Set up your rig in two minutes: how you drive, years with a CDL, home time, how many hours you drive per shift, freight, smoking, pets, day or night shift, music, cab temperature and more. See drivers who fit how you run, and pass on the ones who don't.

YOUR TEAM ROTATION
Open a driver and see how your two shifts would trade off under the federal hours-of-service rules, so you know before you meet if the truck keeps rolling.

CB CHAT AND CHANNEL 19
Talk it over before you share a cab. Everyone goes by a CB handle, and your real name stays private until you both say yes. Channel 19 is an open room for all drivers. Block or report anyone, anytime.

TEAM UP
Lock in with a co-driver and you become a ready team that carriers can invite to jobs. A meet-up checklist and Call 911 and Text family buttons help you meet safely.

SHAKEDOWN RUN
Once a carrier hires you as a team, you get a 14-day Shakedown Run. If it isn't working, either driver can split before day 14. After running together, you each leave a review.

ALERTS ON YOUR PHONE
Get an alert the moment someone messages you, answers your application or asks you to team up. Tap it to go straight to what it's about. Share a job with a partner right from the app.

TEAM JOBS FROM CHECKED CARRIERS
Carriers post team jobs after their USDOT number, operating authority and insurance are checked against FMCSA records. Owner-operators can post a co-driver seat too. Apply alone or with your partner.

No fee to join or match. Sharing your FMCSA safety report (PSP) is optional; FMCSA charges $10 for it on its own site. Posting jobs costs nothing. Companies and owner-operators pay a placement fee only when someone they hire is still together after the 14-day Shakedown Run.

## Keywords (100 max)
team driver,co-driver,trucker,CDL,truck driver,team trucking,OTR,carrier,trucking jobs,partner

## TestFlight description
Shotgun Sitter matches truck drivers who want to run as a team in one truck, and helps them find carriers hiring teams. Match on what matters in the cab, chat on CB Chat, and team up. Thanks for testing it early.

## TestFlight what to test
Make your driver profile and look at your matches. Message another driver. Turn on alerts and see if a message buzzes your phone. Log out, log back in, and say yes to Face ID, then log out again and get back in with just a look. Tell us anything confusing or broken.

## App Review notes (paste everything between the two --- lines)
---
Shotgun Sitter matches truck drivers who want to drive as a team in one truck, and lets checked carriers post team jobs. Truckers spend days on the road away from a computer, so the main thing the iPhone app adds is alerts: a driver hears right away when someone messages them, answers their application or invites them to team up, without keeping a website open. The app also shares a job straight to a text, gives a light tap on key actions, and uses the camera for a profile photo.

DEMO ACCOUNTS
- Demo driver: shotgunsitterapp+driver@gmail.com
- Demo carrier: michaelmatzoh55+driver@gmail.com (the email says "driver", but this account is the carrier)
- Passwords: password in App Store Connect review notes field, entered by the owner

The two demo accounts live in a separate test space: they see each other and our team, never real users, so no real driver's information is shown during review. Because of that, Matches shows a few profiles marked "Example profile". Example profiles show how matching works but can't be messaged.

WHAT THE IPHONE APP ADDS
1. Alerts (Apple Push Notifications). On the iPhone, log in as the demo carrier, go to Company and tap Turn on alerts, then Allow. Then on a computer, open https://shotgunsitter.com, log in as the demo driver, go to Team Jobs and tap Message on the demo carrier's job, and send a message. The alert arrives on the iPhone within seconds; tapping it opens that chat. Alerts are also sent when a driver applies to a carrier's job, when a carrier interviews, hires or passes on an application, when a driver is invited to team up (and when that invite is accepted or locked in), and when a carrier invites a ready team to a job.
2. Share a job. As the demo driver: Team Jobs > the share button (square with an arrow) on a job opens the iPhone share sheet, so a driver can text the job to a partner. As the demo carrier, each live job under Jobs has the same button. The message holds only the company name and the route, plus a link to the job.
3. A light tap (haptics) when you apply to a job, invite someone to team up, accept a team-up or lock in as a team, and when a carrier marks a team hired.
4. Camera: My Rig > Add photo > Take Photo uses the camera for a profile photo.

HOW TO TEST (driver)
5. Log in as the demo driver. Matches: swipe or tap View driver to see the side-by-side compare and "Your team rotation" (how two drivers' shifts trade off under federal hours-of-service rules).
6. Team Jobs: you'll see the demo carrier's team job. Tap Message to open a CB Chat with the carrier, or Apply.
7. CB Chat: private chats and Channel 19 (open room for all drivers). Every chat has Report and Block.
8. My Rig > CDL & record: CDL info, the FMCSA safety report (PSP) and the ID + selfie check are all OPTIONAL. Tap "Skip for now" or Done. Nothing in the app is locked behind them.
9. My Rig > Team up shows how two drivers lock in as a team (it needs a second real driver, so in the demo it shows the empty state).

HOW TO TEST (carrier)
10. Log out (My Rig > Log out) and log in as the demo carrier. The demo carrier is already a checked carrier, so it skips the FMCSA check. (A new carrier account needs a real USDOT number that matches FMCSA's public records, so please use the demo carrier.)
11. Jobs: post or edit a team job. Applied: see drivers who applied (apply as the demo driver first), message them, move them to interview. Teams: ready teams show here. Company: company info and payment card.
12. Marking someone Hired asks for a payment card first. Adding a card opens Stripe's own page in Safari and charges nothing. You don't need to hire anyone to review the app.

FACE ID (optional)
After a password login, the app asks once whether to use Face ID next time. If you say yes, the email and password are stored only in this iPhone's Keychain, locked behind Face ID, and never sent anywhere. Turn it off any time in My Rig or Company. Deleting the account erases it.

ACCOUNT DELETION
In the app: drivers My Rig > Delete my account; carriers Company > Delete my account.

USER SAFETY (1.2)
Every profile and chat has Block and Report. Messages with threats or slurs are blocked before they send. When two different users report the same account, it is hidden right away until we review it. Reports are reviewed within 24 hours. Users must agree to the Terms (18+, zero tolerance for abusive content) to make an account. Contact us is inside the app (My Rig or Company > Contact us) and at shotgunsitterapp@gmail.com.

PAYMENTS (3.1)
No fee to join or match: making an account, matching, chat, team up, applying and the ID check are free for everyone. Nothing in the app is unlocked by a payment, and the app sells no digital content.
Carriers pay a placement fee for a real-world hiring service: $999 when a company hires a two-driver team, $199 when an owner-operator hires a co-driver, no fee on a solo hire. It is charged only if the hired team is still together after its 14-day Shakedown Run, to a card the carrier saves on Stripe's own checkout page (opened in Safari). Posting jobs costs nothing. We believe this falls under guideline 3.1.3(e) (services consumed outside the app).
Drivers may choose to share their FMCSA Pre-employment Screening Program (PSP) report. If they want one, they buy it from FMCSA's official PSP website for $10, paid to FMCSA. We don't sell it and get no money from it.

OTHER
- The app does not use the device's location. Home city is typed by the user.
- Alerts are asked for only after a user sends a message, applies, invites someone to team up, posts a job, or taps Turn on alerts. Morning reminders are asked for only when a user taps "Remind me each morning". Reminders are set on the phone itself; nothing about them is sent to us.
- The ID + selfie check is run by Stripe Identity on Stripe's page; the app only keeps whether it passed.
---

### Before you paste (owner only, don't paste this part)
- Alerts were tested on a real iPhone on Dec 28, 2026 (alert arrived on a locked phone; tapping it opened the chat), so step 1 is true.
- Confirm the demo driver email above is the one you signed up as a driver. (The database marks shotgunsitterapp+driver@gmail.com and michaelmatzoh55+driver@gmail.com as the two demo accounts.)
- Log in to both demo accounts once on your phone: the demo carrier should show "Checked carrier" and have one open team job, or step 2 above won't match.
- In **App Review Information > Sign-in required**, type the demo driver email and password yourself. In the review notes box, replace the "Passwords:" line with both passwords yourself, in App Store Connect only.
- Before you send it to Apple: remove the two check accounts (handles "QA Check A" and "QA Check B"), because the reviewer would see them in Matches. Keep a few Prolific tester profiles, or add one full demo driver, so the reviewer can message a real match instead of only Example profiles.

## Screenshots (iPhone 6.9-inch slot; current files are 1290 x 2796)
Files in appstore/screenshots/, loaded by the "App Store screenshots" GitHub workflow (Actions > App Store screenshots > Run workflow). It only uploads the PNGs; it never submits.
1. 1-matches.png: Matches, with the match gauge and reasons (hours per shift). Retaken Dec 26.
2. 2-driver-profile.png: side-by-side compare with a match. Retaken Dec 26.
3. 3-team-rotation.png: Your team rotation (truck rolls about 23 hrs a day). New Dec 26.
4. 4-cb-chat.png: CB Chat. OK.
5. 5-shakedown-run.png: Shakedown Run. OK.
6. 6-team-jobs.png: Team jobs. OK.
All six match the app as of Dec 26. Sample people and companies in them are made up.

## App Privacy answers (App Store Connect > App Privacy)
Tracking: No. Data is not used for ads and not sold.
All data below is **linked to the user**, **not used for tracking**, used for **App Functionality** only:
- **Contact info:** Email address; Name (real name, shown to others only after both sides say yes)
- **Location:** Coarse location (only the home city the user types; the app never reads device location)
- **Financial info:** Payment info (carriers only: the card is kept by Stripe; the app stores the last 4 digits and the fees charged)
- **Sensitive info:** only if a driver starts the optional ID + selfie check (Stripe Identity collects a license photo and a selfie and matches them; we keep only pass or fail)
- **User content:** Emails or text messages (CB Chat, Channel 19); Photos or videos (optional profile photo; optional photo of the PSP report); Customer support (Contact us messages); Other user content (profile answers including sex and partner preference, CDL info, pet peeve, reviews, job posts, team-up and exit-plan answers, reports filed)
- **Identifiers:** User ID; Device ID (push notification token, iPhone app only)
- **Other data:** carrier company info (company name, USDOT and MC numbers, FMCSA public record results); optional PSP report file (PDF)
Not collected: precise location, contacts, browsing or search history, usage data, diagnostics, advertising data.
