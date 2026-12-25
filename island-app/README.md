# Island life simulator: web app

The simulator with GitHub sign-in, activity logging, a "My data" page for players and an admin dashboard.
It runs on Cloudflare's free tier: Workers for the server, D1 for the database. No credit card is needed, and the app doesn't sleep.

```
src/worker.js       server: GitHub OAuth, sessions, event API, admin API, page protection
schema.sql          database tables (users, sessions, events)
public/index.html   the game (copied from ../index.html by `npm run sync`, plus track.js)
public/track.js     batches game actions to /api/events, shows the account chip
public/login.html   sign-in page with the "what we record" notice
public/account.html a player's own data: view, download, delete
public/admin.html   admin dashboard: players, live feed, per-player timeline
```

## What gets recorded

Sign in and out, opening and leaving the game, every power used (with what and where), people moved,
weather, speed, play/pause, scenario and new-island changes, picks in the Create panel, "describe your own" text,
and a world summary once a minute (year, population, civilisations, most advanced age).
Only the GitHub username, display name and avatar are stored. The GitHub access token is used once and thrown away.
Session tokens are stored only as SHA-256 hashes.

## Run it locally

```
npm install
copy .dev.vars.example .dev.vars      (then set ADMIN_LOGINS=tester to try the admin page)
npm run db:local
npm run dev                           → http://localhost:8787
```

With `DEV_LOGIN=1` the login page shows a "local test sign-in" link, so you don't need GitHub to try it. It only works on localhost.

On Windows, if wrangler fails with `spawn ... workerd.exe ENOENT`, the folder path is too long (over 260 characters).
Move the project to a shorter path such as `C:\dev\island-app`.

## Deploy (free)

1. **Cloudflare account.** Sign up free at dash.cloudflare.com, then run `npx wrangler login`.
2. **Database.** Run `npx wrangler d1 create island-sim`, copy the `database_id` it prints into `wrangler.toml`, then run `npm run db:remote`.
3. **First deploy.** Run `npm run deploy`. It prints your URL, e.g. `https://island-sim.<you>.workers.dev`.
4. **GitHub OAuth app.** On GitHub go to Settings → Developer settings → OAuth Apps → New OAuth App:
   - Homepage URL: your workers.dev URL
   - Authorization callback URL: `https://island-sim.<you>.workers.dev/auth/callback`
   - Generate a client secret.
5. **Secrets.** Run `npx wrangler secret put GITHUB_CLIENT_ID`, then `npx wrangler secret put GITHUB_CLIENT_SECRET`, and paste each value when asked.
6. **Admins.** In `wrangler.toml` set `ADMIN_LOGINS = "your-github-username"`, then run `npm run deploy` again.

Free-tier limits (plenty for a hobby game): 100,000 requests a day, 5 GB of database storage, and 5 million row reads and 100,000 row writes a day.
The game sends actions in batches every 10 seconds, so one player for an hour uses roughly 360 requests.

## Updating the game

Edit `../index.html` (the simulator), then run `npm run deploy`. `sync` copies it into `public/` and adds the tracker.

## Notes

- The AI features (AI director, interviews, "describe your own" with AI) only work inside claude.ai. On your own site they fall back to the built-in behaviour.
- If you open the game to the public, link a privacy policy from the login page. Depending on where your players live, rules like GDPR may apply. The login notice and the My data page (view, download, delete) are a good start but not legal advice.
