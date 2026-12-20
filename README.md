# RailBuddy • Fog Mode

RailBuddy helps passengers decide whether they can still catch a connecting train during a disruption. The demo uses an illustrative Indian timetable, scripted updates, and a transparent decision rule. All timestamps on the timetable are IST. This is a hackathon simulator. Check real services with the railway.

**Start here for the complete app** — [Windows, API and AWS setup](backend/README.md) · [Backend endpoints](backend/docs/API.md). The guide separates the local server replay from the optional railway provider and AWS deployment.

## Folder structure

- **frontend/** contains React, Tailwind CSS, the Vite configuration, static assets and UI tests.
- **backend/** contains the TypeScript API, Web Push monitor, shared train rules, tests and AWS SAM template.
- The top-level package.json runs both projects. Keep the two folders together because the frontend imports the train rules from backend/src/engine.

## Run on Windows

Use Node.js 22.13+ or the current LTS. In File Explorer, extract the whole ZIP. Open the inner RailBuddy folder containing this README and package.json. Double-click START-WINDOWS.cmd or open that folder in VS Code and use the Command Prompt terminal.

```cmd
dir package.json
npm run setup
npm run full
```

Open the local URL printed by Vite, normally http://127.0.0.1:4173. Keep this terminal running during the demo. Ctrl+C stops the server. For development, use npm run dev. No API keys or AWS account are needed.

| Edition | Monitoring | How to open |
| --- | --- | --- |
| Full project | Local journey monitor, saved server watches, optional provider and AWS client | npm run full |
| Browser planner with local Web Push | Node checks enabled journeys every second, stores recent alerts and supports optional Web Push | npm start or npm run dev |
| Hosted demo | In-app monitoring across passenger pages while open | Try passenger demo |
| Portable offline file | Same in-app scenario without an installation | Open frontend/demo/RailBuddy.html directly |

The hosted and offline copies cannot send closed-page notifications. Browser storage is separate for each origin. Enable alerts only on a device you control. A saved plan never purchases or changes a ticket.

## Present the demo

See [DEMO.md](DEMO.md) for a short judge walkthrough. Choose **Try passenger demo** or **Try admin demo** on the sign-in page. Sign-up creates a local sample passenger profile. Use test data only.

| Role | Demo email | Demo password |
| --- | --- | --- |
| Passenger | passenger@railbuddy.example | Journey24 |
| Admin | admin@railbuddy.example | Dispatch24 |

1. Select an incoming train, your destination, a matching connection and the transfer date. Choose **Compare trains** to see fares and arrival times for your stop. The train may continue beyond it. Changing to a different destination clears an incompatible train and invalidates the previously saved backup after you check the connection. The day controls operating calendars in a simulated service day. An overnight train checks the following date. Sample train names and numbers are illustrative. Only listed connections within the sample window are supported.
2. Open Transfer preferences to change walking needs and backup priorities. Station layouts model shared islands, bridge paths and lifts at New Delhi, Kanpur Central and Jaipur. Railway events can move the assigned platform.
3. Choose Check connection. Open Why this alert? to see the timing calculation. Save a reachable backup to display transfer instructions.
4. Turn on alerts. In the local build, check Alert history for Server monitoring and optionally choose Enable browser push. Browser push needs permission, internet and a supported browser with a working push provider. If push fails, the server still stores changes. Keep the terminal running. Close just the tab during the 28-second scenario and reopen the same origin and profile to inspect the inbox.
5. Run the 28-second demo to load the sample journey, reset saved backup and turn on alerts. Manual changes under Test different conditions stop playback. Reset restores fresh conditions. The simulator advances report age with elapsed time and advances train times through reported delays. It does not replay a live railway clock.
6. For the shared disruption, choose incoming 12002 with 12004, enable alerts and sign out. Sign in as Admin on the same origin and simulate +3 hours. See the passenger impact and reroute AMZ-PRIME-104. Sign back in as the original passenger. Reset the incident in Admin Ops.
7. Luggage Locker, Quick Essentials, Offline Videos and Prime rescue remain available. Cart, storage, pass, offline playback, and dispatch operations are simulations. The video player shows in-app transfer alerts.

## How the decision works

- The first arrival estimate is scheduled arrival plus the last reported delay. The late end of the window adds ceil(report age / 3), ceil(max(age − 15, 0) / 3) and ceil(recent delay growth / 2), in minutes. These are tunable heuristics. No calibrated probability or weather forecast is claimed.
- Nominal margin is the updated second departure minus expected arrival and the estimated walk. Cautious margin subtracts forecast uncertainty and walking variation. Walking time uses the station, island, passage, crowd and traveller profile.
- Cancellation and negative nominal margin take priority. A report at least 30 minutes old or a negative cautious margin yields Uncertain. Under ten cautious minutes yields Tight. Other journeys are Safe in the simulation.
- A separate interruption rule uses the nominal margin minus ceil(age / 2) and ceil(recent delay growth / 2). At three minutes or less it warns. A cancellation, platform change, material departure change, lost saved option or replacement recommendation during a warning can trigger an update. Recovery normally requires eight stable seconds in this accelerated demo. Repeated identical non-escalating notices are suppressed for 45 seconds.
- The planner excludes the wrong route, day, departure window, unavailable seats, cancellations and inadequate margins from selection. Ranking favours comfortable connections, then regular services, then earliest arrival, fare, walking time or time to change according to the preference. Confirm platform and ticket with the railway.

## Check the evidence

```sh
npm test
npm run evaluate
npm run standalone
```

The evaluation uses 600 synthetic snapshots of 11072 to 12004 at New Delhi with deterministic seed 42. It varies delay, age, trend, walking profile, crowd and second-train delay. Simulated outcomes draw separate additional delays and walk times. The comparison rule reproduces the former gap, platform-distance walk and five-minute allowance after 15 minutes. Both rules see the same second-train departure. A warning is scored once per snapshot. A missed warning means a simulated missed train without an alert. A false alert means the transfer was ultimately possible.

| Rule | Misses warned | Misses without warning | False alerts | Correctly quiet |
| --- | ---: | ---: | ---: | ---: |
| Previous fixed rule | 166 | 168 | 7 | 259 |
| Fog Mode | 305 | 29 | 51 | 215 |

595 of 600 recommended options remained reachable in the generated outcomes. This is a development benchmark used while adjusting the rules. It is limited to one journey, includes assumed walking times and delay distributions, and provides no field accuracy estimate. Validate with independent journey histories before relying on it. The planner benchmark uses simulated data. The separate server panel supports optional provider and AWS configuration. There is no production SMS, ticketing, weather service or payment integration.

## Code map and data boundaries

- backend/src/engine/connection.js holds the illustrative timetable, rules and station layouts. monitor.js handles timed changes, decisions and alert history. evaluate.js contains the reproducible benchmark.
- frontend/src/features/trains/Watch.jsx keeps monitoring above the passenger tabs. JourneyForm.jsx, Trains.jsx and Backups.jsx render the experience. frontend/src/features contains login, lockers, essentials, video and admin. frontend/src/components and frontend/src/styles hold shared React and Tailwind controls.
- backend/server/monitor.js provides the Node monitor at /api/fog through Vite middleware. The local API accepts a per-profile random watch identifier. Alerts and server-generated VAPID material are written to .railbuddy-data in the local project directory. Keep that directory private. Never include it in an archive. The server expires watches four hours after registration or update. Reopening an enabled journey can renew its watch. Alert monitoring can continue after sign-out. Turn alerts off before sharing your computer. To reset all local data, stop the server, clear browser site data and delete only the generated .railbuddy-data folder.
- Local profiles and mock orders use browser storage. Demo roles are browser controls without production authorization. The server is a single-process local demo with a file store. Keep it on loopback. The Web Push sender contacts a supported push provider only for subscribed journeys. Tests substitute an in-memory sender. Offline cache is available on a local production build after its service worker installs. The portable HTML includes its own assets.
