# Fix My Block 🏙️

**Let's be the city that works.**

Fix My Block helps Chicago neighbors report street problems, like potholes, broken streetlights or illegal dumping, and shows everyone what the city is doing about them.

👉 **Try it now: https://fix-my-block-production.up.railway.app**

Built for the Claude Community x Tavily hackathon in Chicago (track: *City Hall Decoded*).

---

## 🤖 How we use Claude and Tavily

Claude and Tavily do three jobs. Each one is a real step in the app.

### 1. Claude: "Is this the same problem?" (stops duplicate reports)

When someone sends a report with a photo, the backend first finds existing reports **within 150 m** with the same or a related category. It then sends **both photos to Claude Sonnet 5.5 (vision)** and asks: *is this the same physical problem at the same spot, maybe from a different angle or time of day?*

Claude answers in structured JSON: `same_issue`, `confidence` and a short `reason`, for example *"same pothole, same crosswalk stripe"*. If it's a match (confidence 0.6 or higher), the app shows both photos and asks **"Is this the same problem?"** One tap adds your vote to the existing report instead of making a duplicate.

### 2. Claude: "Is this an emergency?" (sends people to 911)

At the same time, **Claude Haiku 5.5** looks at the photo *and* the words and decides if someone may be in danger right now: fire, a downed power line, gas, a crash, flooding with people trapped, an assault or a medical emergency. It returns `is_emergency` plus a one-sentence reason in plain language, which is shown on a full red **Call 911 now** screen.

A built-in list of danger words (assault, weapon, not breathing, self-harm…) backs Claude up. If the words say a person is in danger, the red screen always appears, even if the AI is down. Emergency reports are never posted on the map.

### 3. Tavily + Claude: "Who at the city is in charge?" (gets the report to a real person)

When a report reaches **15 up votes**:

1. **Tavily searches the web** (advanced depth, official `chicago.gov` pages preferred) for who currently leads the office that fixes this kind of problem, plus their public contact email.
2. **Claude Sonnet 5.5 reads only those search results** and picks one person: name, role, department, email and the source page. It is told to prefer the newest information, because old pages often list past commissioners.
3. **We double-check Claude's answer.** The name and email must literally appear in Tavily's results, or they are thrown out. Nothing is guessed. If no personal email is found, a second, focused Tavily search looks for one.
4. The backend writes an email with the report details, vote count, photo link and location, and the report page shows a **Sent to the city** card. *(Demo: the email is shown, never actually sent.)*

For example, a trash report finds **Cole Stallard, Commissioner of Streets and Sanitation**, and a pothole report finds **William Cheaks, Commissioner of the Chicago Department of Transportation**. Each comes with the chicago.gov page it was found on. Results are cached per problem type, so later reports are instant.

### Built to never get in the way

- Every AI call has a timeout. If it's slow or fails, the report is saved anyway.
- The API keys live only on the server and are never sent to the phone.
- Structured outputs (JSON schemas via the Anthropic SDK) mean the app never has to parse free text.

## What it does

**📸 Report a problem in three steps.** Take a photo (or skip it and describe the problem), confirm where it is on the map, and pick what kind of problem it is. That's it.

**👍 Neighbors vote.** Anyone can vote a problem up. Residents can also vote down problems that aren't real, are already fixed, or were reported by mistake (the app asks "Are you sure?" first). The city sees the most-wanted fixes at the top of its list.

**🚦 Follow the progress.** Every report moves through five clear steps:

> Reported → Seen → Discussed → In progress → Done

Pins on the map change color and icon as the city works on them. Only city staff can move a report forward.

**📨 Popular problems reach the right person.** When a report gets **15 up votes**, the app searches the web for the city official in charge of that kind of problem (for example, the Streets & Sanitation commissioner for trash) and prepares an email to them. The report page shows who it went to, their role, the email itself and where their name was found.

## Safety and privacy, built in

- **911 is never dialed for you.** The "Call 911" button only opens your phone app with 911 filled in. In the demo, a countdown opens a clearly labeled *practice* call screen instead.
- **Emergencies never go on the map.** If a report might be an emergency, it is not posted, even if you tap "Not an emergency". You see a safety screen with 911 and help lines, and the report is erased.
- **No real emails are sent.** The email to the city official is prepared and shown in the app, but there is no code that sends email.
- **Guests are invisible.** No name, no account, no device ID is stored.
- **Photos are cleaned.** Location and camera data (EXIF) are removed from every upload.

## Who can do what

| Log in as | Can do |
|---|---|
| 🏠 **Resident** (Maria G.) | Report problems, vote up or down |
| 👋 **Guest** | Look around and vote problems up. Nothing is saved about you, so there are no personal updates. |
| 🏛️ **Government worker** (Streets & Sanitation) | See the list ranked by votes, move reports through the steps, mark them Done |

These are demo logins: just tap a button, no password needed.

---

## Run it on your computer

You'll need **Node 20 or newer**. For iPhone testing you'll also want Xcode with an iOS simulator, or the Expo Go app on your phone. A web browser works too.

### 1. Start the backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Then open `backend/.env` and add your keys:

```
ANTHROPIC_API_KEY=your-claude-key
TAVILY_API_KEY=your-tavily-key
```

The keys stay on the server only. `.env` is never committed and the keys never reach the app. The backend starts at http://localhost:4000 with 31 sample reports across Chicago.

No keys? The app still runs; the AI features just switch off (the safety word list still catches obvious emergencies).

### 2. Start the app

```bash
cd app
npm install
npx expo start
```

Then press **w** for the browser or **i** for the iOS simulator, or scan the QR code with Expo Go.

> Using Expo Go on a real iPhone? Your phone needs your computer's address:
> `EXPO_PUBLIC_API_URL=http://<your-computer-ip>:4000 npx expo start`

### Handy commands

| Command (in `backend/`) | What it does |
|---|---|
| `npm run seed` | Reset to the 31 sample reports (restart the backend afterwards) |
| `npm run import311` | Optional: add real open requests from the City of Chicago 311 dataset |
| `curl localhost:4000/health` | Check the server and whether the AI keys were found |

---

## Demo walkthrough (about 5 minutes)

Start fresh with `npm run seed` and restart the backend. On the iOS simulator, set the location and add the demo photos first:

```bash
xcrun simctl location booted set 41.8789,-87.6359
xcrun simctl addmedia booted demo-photos/demo-pothole.jpg demo-photos/demo-power-line.jpg
```

1. **Look around as a guest.** Tap **Continue as guest**. Chicago is outlined on the map with colored pins. Open a report and tap **Upvote**.
2. **Report as a resident.** Log out and tap **Log in as resident**. Open a report: you'll see the photo, details and progress. Try **Downvote** to see the "Are you sure?" check.
3. **Catch a duplicate.** Tap **Report a problem**, choose `demo-pothole.jpg`, keep the Loop location, pick **Pothole** and send. The app asks *"Is this the same problem?"* Tap **Yes, add my vote**, and the existing report gets your vote.
4. **Spot an emergency.** Report again with `demo-power-line.jpg` and pick **Other**. The red **Call 911 now** screen appears. Wait 10 seconds for the practice call screen. Nothing is posted to the map.
5. **Reach the city.** Open the trash report at **W 18th St & S Loomis St** (it has 14 up votes) and vote it up. About 10 seconds later, a **Sent to the city** card shows the official it went to.
6. **Fix it as the city.** Log out and tap **Log in as government worker**. The list is ranked by votes. Open a report, move it to **In progress**, then **Mark as Done**. Back on the map, its pin turns green ✅.

---

## How it's built

```
app/           Expo (React Native + TypeScript). iPhone and web from one codebase.
backend/       Node + Express. Holds the API keys, stores reports, talks to Claude and Tavily.
demo-photos/   Photos for the demo walkthrough.
```

- **Models:** `claude-sonnet-5-5` compares photos and picks the right official; `claude-haiku-5-5` runs the fast emergency check.
- **Maps:** Apple Maps on iPhone, Leaflet on the web, locked to Chicago's city limits (boundary from OpenStreetMap).
- **Easy to read for everyone:** big buttons (56 pt or larger), text 18 pt or larger, high contrast, icons always paired with words, one main action per screen, and it follows your phone's text size.
- **Look and feel:** Public Sans (the U.S. government's open typeface), navy, and Chicago-flag blue and red as small accents.
- **Settings:** the 911 countdown length and demo mode are in `app/src/config.ts`.

## Deploying (Railway)

The live site runs as one Railway service. The `Dockerfile` builds the web app, and the backend serves both the website and the API from one address.

```bash
railway init --name fix-my-block
railway add --service fix-my-block
railway variables --service fix-my-block --set "ANTHROPIC_API_KEY=..." --set "TAVILY_API_KEY=..."
railway up --service fix-my-block
railway domain --service fix-my-block
```

Good to know: the hosted data resets to the sample reports on each deploy, and AI checks are limited to 30 per visitor per hour to protect the API budget (change it with `CHECK_LIMIT_PER_HOUR`).

## Credits

- Sample photos: Wikimedia Commons (see `backend/uploads/seed/CREDITS.md` for licenses).
- Chicago boundary: © OpenStreetMap contributors (ODbL).
- Map tiles: Esri.
