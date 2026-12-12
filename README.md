# Fix My Block

Hackathon build (Claude Community x Tavily, Chicago, track **City Hall Decoded**).

Chicago residents report street problems with a photo. Neighbors **upvote** problems that need fixing (or **downvote** ones that aren't real, are already fixed, or were reported by mistake — the app asks “are you sure?” first), so the city can see which problems matter most. Every report shows where it is in five steps: **Reported → Seen → Discussed → In progress → Done**. Only city staff can move a report forward or mark it **Done**.

Claude helps in two places:
1. **Same-problem check.** Before a new report is saved, Claude compares its photo with nearby reports. If they look like the same problem, the app offers "Yes, add my vote" instead of creating a second report.
2. **Emergency check.** If the photo or text looks dangerous (fire, downed wire, gas, injury, crash, people trapped), a full red screen tells the user to call 911.

3. **Sent to the city (Tavily + Claude).** When a report reaches **15 up votes**, the backend searches the web with Tavily (official chicago.gov pages preferred) and Claude picks the official currently in charge of that problem type, using only names and emails that appear in the search results. The app shows a "Sent to the city" card with their name, role, department, the source page and the full email. **No email is ever sent**: there is no mail code; the message is only shown as sent (demo). Results are cached per category in `backend/data/contacts.json`. Needs `TAVILY_API_KEY` in `backend/.env`. Demo: `r_seed13` (trash, W 18th St) starts at 14 up votes; vote it up once.

**Who can do what.** Residents report and vote up or down. Guests can only vote up (nothing is saved about them). City staff move reports through the steps.

**Emergencies never go on the map.** If a report may be an emergency, it is not saved, even if the person taps "Not an emergency". A safety screen keeps "Call 911" one tap away and lists help lines; the report is erased. Words about a person in danger (assault, weapons, medical, self-harm…) always trigger the red screen, even if the AI is down, and the server refuses to save them.

**No photo?** Under the photo options there is an underlined **Report without a photo** link. A report without a photo must have a short description instead. Claude still runs the emergency check on the words alone. The same-problem check is skipped, because it compares photos. Reports without a photo show a gray panel with the category icon and "No photo added".

```
app/        Expo (SDK 58) React Native app, TypeScript, expo-router (routes in app/src/app)
backend/    Node + Express + TypeScript (tsx). Holds the Claude API key. In-memory store saved to data/db.json
demo-photos/  photos for the demo script (pothole, downed power line)
```

## Run it

You need Node 20+ and either Xcode with an iOS simulator runtime, Expo Go on an iPhone, or a desktop browser.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then put your key in .env:  ANTHROPIC_API_KEY=sk-ant-...
npm run dev                 # http://localhost:4000  (seeds 31 demo reports on first start)
```

The API key goes **only** in `backend/.env`. That file is gitignored, and the key is never sent to the app.

Without a key, the app still works, but the two Claude checks are skipped. The emergency check still catches obvious danger words in the description, such as "fire" or "power line down".

Other backend commands:

| Command | What it does |
|---|---|
| `npm run seed` | Reset the demo data. Restart the server afterwards. |
| `npm run import311 [N]` | Optional. Add about 20 open requests from the City of Chicago 311 open dataset (`v6vf-nfxy`) as extra pins. |
| `scripts/smoke.sh [API_URL]` | Endpoint smoke test. It creates test reports, so run `npm run seed` afterwards. |
| `curl localhost:4000/health` | Returns `{ ok, ai }`. `ai: true` means the key was found. |

Models used:
- `claude-sonnet-5-5` for the photo-to-photo same-problem check.
- `claude-haiku-5-5` for the fast emergency check.

Each call has a timeout. If a call fails or is slow, the report is saved anyway; reporting is never blocked.

### 2. App

```bash
cd app
npm install
npx expo start              # then press i (iOS simulator) or w (web), or scan the QR with Expo Go
```

- **iOS simulator:** works as is, because the simulator can reach `localhost:4000`.
- **iPhone with Expo Go:** your phone needs your computer's address. Run `EXPO_PUBLIC_API_URL=http://<your-computer-LAN-IP>:4000 npx expo start`.
- **Browser:** `npx expo start --web`. On the web, the map uses a Leaflet stand-in (`app/src/web/react-native-maps.web.tsx`, wired in `metro.config.js`); iOS uses `react-native-maps` (Apple Maps).

### Simulator setup for the demo

```bash
# Put the simulator in the Loop, right at the seeded demo pothole (300 S Wacker Dr)
xcrun simctl location booted set 41.8789,-87.6359
# Add the demo photos to the simulator's photo library
xcrun simctl addmedia booted demo-photos/demo-pothole.jpg demo-photos/demo-power-line.jpg
```

## Logins (mock)

| Button | Account |
|---|---|
| Log in as resident | Maria G. (`u_res`) |
| Log in as government worker | Streets & Sanitation (`u_gov`) |
| Continue as guest | No account. Nothing is stored: no name, no ID, no device ID. Guests can report **and vote**; they just get no personal follow-up. Their reports show "Anonymous". Because nothing identifies a guest, "one vote per guest" is enforced only for the current app session (in memory). |

## Emergency screen (demo-only behavior)

`app/src/config.ts` holds these settings:
- `emergencyCountdownSeconds` (default 10)
- `emergencyDemoMode` (default true)

How the screen behaves:
- **"Call 911" button:** opens the phone dialer with 911 filled in. The user still has to press call themselves.
- **Countdown:** when it runs out, the app opens a **simulated** call screen labeled "Demo: 911 call simulated". The app never dials a number on its own.
- **Demo mode off:** there is no countdown and no simulated screen.

## Demo script

Start from a fresh seed (`npm run seed`, then restart the backend) and set the simulator location as shown above.

1. **Guest report.** Open the app and choose **Continue as guest**. The map shows Chicago outlined, with colored pins. Each pin's icon shows its step: flag = Reported, eye = Seen, speech bubbles = Discussed, wrench = In progress, check = Done. Tap **Report a problem**, choose a photo, keep the location, pick **Pothole**, then **Send report**. The report shows "Anonymous".
2. **Resident vote.** Tap **Log out**, then **Log in as resident**. Tap a pin, or open **Show list** and tap a row. You'll see the photo, details and the 5-step progress. Press **Upvote**: the count goes up and the button shows "Upvoted". Press **Downvote**: a "Vote this down?" warning appears; **Cancel** leaves your vote as it was.
3. **Same-problem check.** Tap **Report a problem** and choose `demo-pothole.jpg` at the Loop location (300 S Wacker). Pick **Pothole** and **Send report**. The "Is this the same problem?" screen shows both photos. Choose **Yes, add my vote**, and the existing report's count goes up. *Needs the API key.*
4. **Emergency check.** Tap **Report a problem**, choose `demo-power-line.jpg`, pick **Other**, and type "power line down". The red screen appears; don't touch it. When the countdown runs out, the **Demo: 911 call simulated** screen appears.
5. **City staff.** Tap **Log out**, then **Log in as government worker**. The list is ranked by score (up votes minus down votes). Open a report and move it to **In progress**, then **Mark as Done**. Tap **View map**: that pin is now green with a check mark.

## Design notes

- Accessibility rules followed:
  - touch targets of at least 56 pt
  - text of at least 18 pt
  - WCAG AA contrast (ratios checked)
  - the app follows the phone's text size setting
  - an icon always comes with a text label
  - every action has a visible button, with no hidden gestures
  - one main action per screen
- Typeface: Public Sans, the U.S. government's open-source typeface.
- Colors: navy, plus Chicago-flag sky blue and red as small accents only.
- Maps are limited to Chicago: the city boundary is drawn, everything outside is dimmed, and you can't pan or zoom out of the city (`app/src/components/ChicagoMap.tsx`, boundary from OpenStreetMap, ODbL).
- Photo credits: `backend/uploads/seed/CREDITS.md` lists the Wikimedia Commons photos (public domain, CC0, CC BY and CC BY-SA).
- Privacy: uploaded photos have EXIF/GPS data removed. Nothing is logged about guests.

## Deploy (Railway)

Live demo: https://fix-my-block-production.up.railway.app

One service runs everything: the `Dockerfile` builds the Expo web app, and the backend serves both the API and the web build on one URL (the web app calls its own origin).

```bash
railway init --name fix-my-block
railway add --service fix-my-block
railway variables --service fix-my-block --set "ANTHROPIC_API_KEY=..." --set "TAVILY_API_KEY=..."
railway up --service fix-my-block
railway domain --service fix-my-block
```

Notes: data lives in the container (`backend/data`, `backend/uploads`) and resets to the seed data on every redeploy. AI checks are limited to `CHECK_LIMIT_PER_HOUR` (default 30) per visitor IP, counted in memory only.
