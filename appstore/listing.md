# Shotgun Sitter: App Store Connect answers (draft, nothing sent)

Copy each part into App Store Connect when you set up the app. Every line here matches what the app does today.

## App information
- **Name:** Shotgun Sitter (check it's free when you make the app record)
- **Subtitle (30 max):** Find your team driving partner
- **Bundle ID:** com.shotgunsitter.app
- **Primary category:** Business
- **Secondary category:** Navigation (or leave empty)
- **Privacy policy URL:** https://shotgun-sitter.vercel.app/privacy.html
- **Support URL:** https://shotgun-sitter.vercel.app/support.html
- **Support and review contact email:** shotgunsitterapp@gmail.com
- **Price:** Free. No in-app purchases.
- **Devices:** iPhone only
- **Age rating:** answer Apple's questions as "None", except say yes to chat between users (user-generated content). Apple sets the rating from that. Terms already say users must be 18+.

## Promotional text (170 max)
Twice the miles. Half the wait. Find a co-driver who runs the way you do, then try them out on a 14-day Shakedown Run. Free for drivers.

## Description
Twice the miles. Half the wait.

Shotgun Sitter helps truck drivers find a co-driver to run team, matched on what matters in the cab.

FIND A MATCH
Set up your rig in a minute: how you drive, years driving, home time, pace, smoking, pets, driving shift and music. See drivers who fit how you run, and pass on the ones who don't. You can look around before you make an account.

CB CHAT AND CHANNEL 19
Talk it over before you share a cab. Everyone goes by a CB handle, and your real name stays private until you both say yes. Channel 19 is an open room for all drivers. Block or report anyone, anytime.

TEAM UP
Lock in with a co-driver and you become a ready team that carriers can invite to jobs. A meet-up checklist and Call 911 and Text family buttons help you meet safely.

SHAKEDOWN RUN
Once a carrier hires you as a team, you get a 14-day Shakedown Run. If it isn't working, either driver can split before day 14. After running together, you each leave a review.

TEAM JOBS FROM CHECKED CARRIERS
Carriers post team jobs after their USDOT number, operating authority and insurance are checked against FMCSA records. Owner-operators can post a co-driver seat too. Apply alone or with your partner.

Free for drivers. Always.

## Keywords (100 max)
team driver,co-driver,trucker,CDL,truck driver,team trucking,OTR,carrier,trucking jobs,partner

## App Review notes
Shotgun Sitter matches truck drivers who want to drive as a team in one truck, and lets checked carriers post team jobs.

Two demo accounts are below, one driver and one carrier, so you can see every screen without signing up.

How to test:
1. Sign in as the driver. Open Matches to see drivers who fit, open a profile, and send a CB Chat message. Channel 19 is the open room in CB Chat.
2. In My Rig, open Team up to see how two drivers lock in as a team.
3. Open Team Jobs to see jobs from checked carriers and apply.
4. Sign out and sign in as the carrier. Open Jobs to post a team job, Applied to see who applied, and Teams to see ready teams.
5. Account deletion is in My Rig > Delete my account (carriers: My Co > Delete my account).

Safety: every profile and chat has Block and Report. Chat filters threats and slurs, two reports from different users hide an account until the owner reviews it, and reports are handled within 24 hours. Users agree to the Terms (18+, zero tolerance for abusive content) before making an account.

Carriers pay a placement fee only when a team they hire stays past day 14 of its Shakedown Run. It is a fee for a real-world hiring service, paid with the carrier's card on Stripe's own checkout page. Drivers never pay. The app does not use location.

Demo driver: (you type the email and password here)
Demo carrier: (you type the email and password here)

## Screenshots to take (6.9-inch iPhone, 1320 x 2868)
1. Matches, with a few drivers showing.
2. A driver's profile with the checkmark and reviews.
3. CB Chat with a conversation open.
4. Shakedown Run in progress.
5. Team jobs list.

## Still to do before submitting (your steps)
Everything is in computer-checklist.md, in order: email, push key, demo accounts, screenshots. Then make the app record in App Store Connect (bundle ID com.shotgunsitter.app).


## App Privacy answers (App Store Connect > App Privacy)
Data linked to the user, not used for tracking, used for App Functionality only:
- Contact info: email address; name (real name, shown only after both sides say yes)
- User content: messages (CB Chat, Channel 19), other user content (profile answers, reviews, job posts), photos or files (PSP report the driver uploads)
- Identifiers: user ID; device ID (push token)
- Financial info: payment info (carriers only, card kept by Stripe; app stores last 4 digits)
- Sensitive info: photo ID and selfie, only if a driver starts the ID check (collected by Stripe Identity)
No ads. No data sold. No tracking.
