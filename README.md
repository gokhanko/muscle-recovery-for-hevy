# Muscle Recovery for Hevy

**Live app:** https://planci.app/rest/ · **Privacy notice:** https://planci.app/rest/privacy/

Muscle Recovery for Hevy turns your Hevy training history into answers to three questions:
*which muscles are ready to train today, which lifts have stalled, and how strong am I compared with standard strength levels?*
Connect with Hevy (OAuth) and it works straight away. It has no account, no ads and no tracking.

<p>
  <img src="screenshots/1-recovery.png" width="260" alt="Recovery map">
  <img src="screenshots/2-plateaus.png" width="260" alt="Plateau detection">
  <img src="screenshots/3-level.png" width="260" alt="Strength levels">
</p>

## What it does

| Tab | What you get |
| --- | --- |
| **Recovery** | Front/back body map colored per muscle (ready / recovering / fatigued). The model weighs sets, effort (RPE), primary vs. secondary muscles and time since training, and it adjusts for age, sleep, protein, stress and creatine. Tap a muscle for its history and time until it is ready. Weekly set and volume totals. |
| **Plateaus** | Finds exercises with no estimated 1RM (e1RM) record for 8+ weeks, comebacks after a break and lifts that are still progressing. Shows a trend chart and a concrete suggestion for each. |
| **Program** | Reads your Hevy routines and folders. Shows the program week you are in, which days are done, the next day and your completion rate. |
| **Stats** | This week compared with last week (volume, sets, workouts, duration), a 12-week chart against your average, and weekly sets per muscle compared with your 8-week average. |
| **Level** | Compares each lift's e1RM with bodyweight-based strength standards (Beginner → Elite). Shows the weight needed for the next level at your usual rep count and an estimate of how many weeks that takes at your current pace. |

The interface is in English or Turkish; switch in Settings.

## How it uses the Hevy API

- **Sign-in:** OAuth 2.0 authorization code flow with the scopes `read-workout`, `read-routine` and `read-exercise` (read-only; no body-measurement scope). A personal Hevy API key (Hevy Pro) also works as a fallback.
- **Sync:** the first sync pages through `/v1/workouts`; after that the app fetches only `/v1/workouts/events` since the last sync. It also reads routines, routine folders and exercise templates (for primary and secondary muscle groups).
- **Token handling:** the client secret never reaches the browser. A small, stateless function ([`supabase/functions/hevy-oauth`](supabase/functions/hevy-oauth/index.ts)) swaps the authorization code for tokens and refreshes them. It stores nothing and only accepts calls from the app's own origin. Refresh tokens are single-use. Refreshes are serialized across browser tabs with the Web Locks API, and a 401 response triggers one refresh and one retry.
- **Your data stays in your browser:** workouts are cached in `localStorage` and all analysis runs on your device. No Hevy data is stored on our server. Disconnecting clears the local data; you can also revoke access in Hevy → Settings → Apps and AI plugins.

## Project layout

```
app/index.html                          the whole app: one HTML file, no build step, no dependencies
app/privacy/index.html                  privacy notice (EN/TR)
supabase/functions/hevy-oauth/index.ts  stateless OAuth token exchange (Deno / Supabase Edge Function)
screenshots/                            screenshots
```

## Running it yourself

1. Create an OAuth app in the Hevy developer portal and set its redirect URI to the URL where you will serve `app/`.
2. Deploy `supabase/functions/hevy-oauth` with the environment variables `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET`, and add your origin to `ALLOWED` in that file.
3. Point `OAUTH_FN` in `app/index.html` at your function and serve `app/` as static files.

To try the app without OAuth, open it and paste a personal Hevy API key under Settings → "Or use a personal API key (Hevy Pro)".

## Notes

Recovery times and strength standards are estimates based on common training literature and published bodyweight ratios. They are not medical advice.

Muscle Recovery for Hevy is an independent project. It is not affiliated with or endorsed by Hevy.

## License

[MIT](LICENSE)
