# AiCarrierBuilder

A mobile app for building resumes and managing job application materials with AI assistance.

## Account recovery and resume import

- Password recovery sends a 6-digit code to the account email. Configure `RESEND_API_KEY` and `RESET_EMAIL_FROM` on the backend; the sender domain must be verified with Resend. Reset codes expire after 10 minutes.
- Phone sign-in is temporarily hidden in the app; the existing SMS backend and phone login screen remain in place.
- Resume import accepts text-based PDF and Word `.docx` files up to 10 MB. The backend extracts the text, sends it to the configured Groq model for scoring and structuring, then saves an editable resume. Scanned image PDFs are not supported because OCR is not configured.
- Configure `GROQ_API_KEY` on the backend for import scoring. Deploy the backend so the new Prisma migration runs, then create a new Android production build to include the document picker and recovery screen.

## Run on iPhone

The same Expo app supports iOS and Android. To try it on an iPhone, install Expo Go from the App Store, connect the iPhone and development computer to the same network, then run:

```sh
cd mobile
npm install
npm start
```

Scan the QR code with the iPhone Camera and open it in Expo Go. If the devices cannot connect over the local network, use `npx expo start --tunnel` instead (Expo may prompt to install its tunnel dependency). The app uses the API URL in `mobile/app.json`; the backend must be reachable from the iPhone.

### Test locally in the iOS simulator

With Xcode and an iOS simulator installed, start the app on port 8082 so it can run alongside an app using Expo's default port 8081:

```sh
cd mobile
npm run start:simulator
```

In another terminal, open Simulator, find the simulator ID, and open the project in Expo Go on that simulator:

```sh
open -a Simulator
xcrun simctl list devices booted
xcrun simctl openurl <simulator-id> exp://127.0.0.1:8082
```

Confirm **Open** if iOS asks to open Expo Go. The simulator must be booted and have Expo Go for SDK 54 installed. If port 8082 is occupied, run `npx expo start --go --localhost --port <free-port>` instead and use the same port in the URL. This localhost URL is for the simulator, not a physical iPhone. The development app still uses the configured hosted API and may modify real account data.

To use a separate local backend in the simulator, start that backend with a dedicated test database, then start Expo with `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:4001/api npx expo start --go --localhost --port 8082`. The override applies only in development; production builds continue to use `mobile/app.json`. Local test accounts and data are separate from the hosted service.

For a standalone iPhone build, use `eas build --platform ios --profile preview` for internal testing or `eas build --platform ios --profile production` for distribution. iOS device builds require Apple signing credentials and an Apple Developer account; App Store distribution also requires App Store Connect setup. A new native build is needed to pick up the app icon and native configuration.

## Store releases

- Release version `1.0.3` uses Android version code `9` and iOS build number `2` in `mobile/app.json`. Confirm these identifiers have not already been uploaded before publishing. Before each future upload, increase the Android version code above every code already uploaded to Google Play and choose an unused iOS build number for the App Store version. The production EAS profile does not automatically increment these values.
- Google Play accepts a signed Android App Bundle (`.aab`) using the app's registered upload key. Upload it to a testing or production track in Play Console and complete the release checks before publishing.
- Apple apps are distributed through App Store Connect, not Google Play. A store build requires an Apple Distribution certificate and an App Store provisioning profile for `com.bikashkumar.aicarrierbuilder`, as well as an App Store Connect app record with that bundle ID. Upload the signed `.ipa` to App Store Connect, test it through TestFlight, and submit it for review.
- The production configuration points at the hosted API. Deploy compatible backend changes and migrations before releasing a build that depends on them.
- Mock interviews and personalized job alerts require the backend routes in this version and the job-alert database migration. Deploy the backend and migrations before distributing new iOS and Android builds; an older backend may return `Application not found` for alert preferences. Mock interviews additionally require a working `GROQ_API_KEY`; email and WhatsApp alerts require the provider configuration in `backend/.env.example`.
- Mock interviews support private, banking and government job categories, suggested roles and organizations, and custom entries. Questions are AI-generated practice material, not actual or guaranteed interview questions.
- The job calendar shows saved application follow-ups and exam deadlines. Exam deadlines are stored on the device; manage dates in the application tracker and government-prep screen. Job updates open National Career Service vacancy pages and its recruitment news carousel within the app, not an aggregated general-news feed. Verify each vacancy and deadline on its official notice.
- Worldwide IT jobs are fetched directly from selected companies' public Greenhouse job boards on opening or refresh and cached in memory for five minutes. Search by role, company, location or remote; the list is a title-based subset, not all companies or all jobs worldwide. The separate IT calendar has posting-date and deadline views and location filters for India, the US and the UK. Filters infer countries from listing text and can miss ambiguous or unspecified locations. Dates use the device's time zone; only structured application deadlines are shown, and most listings do not provide one. Board failures are reported in the app, and users should verify the job and deadline on the linked company page. This feed is independent of the India NCS pages and the personal saved-date calendar.
- Cognizant, Wipro and Tech Mahindra are linked to their official career websites from worldwide jobs and the IT calendar. Their listings are not imported into the automatic calendar feed.
- Native iOS and Android session tokens use Expo SecureStore; an existing AsyncStorage token is migrated on first use. Web storage is unchanged and does not have the same protection. A new native build is required to include SecureStore.
- Login, phone OTP and password-reset endpoints have per-IP and per-account/phone rate limits; these are in-memory limits per backend instance, not a distributed abuse defense. Phone OTPs use cryptographic randomness and are consumed transactionally. For production, configure SMS, a strong unique `JWT_SECRET`, HTTPS, monitoring, and shared rate limiting at the edge or in a shared store. Local console OTP delivery is disabled unless `NODE_ENV=development` and `DEV_LOG_OTP=true`; never enable it in production. No change guarantees complete security.
- Account deletion is available on Home → Account → Delete account. After confirmation the API deletes the account, resumes (including uploaded files), saved applications, subscription record, related referral records and login codes in one transaction. Other users' referral links to the account are cleared. Deleted-account tokens no longer authenticate. Device-local career plans, exam data, custom job links and reminders are removed on the device performing the deletion; these device-level items can be shared by accounts on that device. The app warns if local cleanup fails. Backups and external provider retention are separate and must be checked before making retention claims. A record with an active external subscription is blocked from deletion until subscription support resolves it; this app currently has no payment flow.

### App Review preparation (draft; verify before submitting)

Deploy the backend changes, produce a new signed iOS build, and test that exact build on supported physical devices before review. Verify production registration, login, account deletion, resume creation/import, interview practice and job features. Record the flow on a physical iPhone running the latest supported iOS, starting with launching the app and including registration, login, and deletion. Supply an accessible recording link in App Review Information; do not substitute a simulator recording.

Suggested review notes (replace placeholders and verify all statements against the submitted build and deployed services):

> AiCarrierBuilder helps job seekers create and improve resumes, prepare for interviews, explore job opportunities and track applications. It is intended for individual job seekers, including IT, banking and government-job candidates.
>
> Start the app, select a language, and register with an email and password or sign in with the review account supplied in App Review Information. On Home, open Resumes to create or import a text-based PDF or DOCX resume, or use the preparation links for mock interviews and job search. Home → Account → Delete account permanently deletes the account and its saved server data. Use a disposable review account when testing deletion. Recording: [insert accessible physical-device recording link].
>
> The backend uses Groq for AI features and audio transcription, PostgreSQL for app data, and Resend or Gmail for account emails when configured. Optional WhatsApp alerts use Twilio; phone OTP uses MSG91 but phone sign-in is currently hidden. Worldwide listings use selected Greenhouse public job boards. Job updates display National Career Service pages; other job and company links open third-party sites. Service configuration and availability must be verified for the deployed backend.
>
> Features are generally available across regions, but the government/banking resources emphasize India; external job boards, listings, country filters and provider availability differ by region. The app does not provide a social publishing feature for user-created resumes or application notes; these are private account data. The current app has no in-app purchase or payment flow. [Confirm any relevant regulated-industry authorizations and third-party material rights before submission.]

Provide a working demo account through App Store Connect's secure review credentials fields, not in this repository. Confirm email delivery, AI provider access, third-party content permissions, regional availability and any required authorizations; do not submit unverified claims.

## Project structure

- backend/ - API services and business logic
- mobile/ - React Native + Expo app
