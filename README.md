# CrazilyCurved Demonlist

A snowy Geometry Dash community demonlist with level cards, player profiles, record submissions and admin reviews.

## GitHub Pages

The Pages site is a **browser-local preview**. Accounts, passwords, levels and reviews in the preview stay on that browser and do not sync. Use a throwaway password. Edit `docs/levels.json` to publish a shared read-only starting list. Each level has `id`, `rank`, `name`, `creator`, `verifier`, `points`, and optional HTTPS `thumbnail`.

## Full local server

Install Node.js 18+, then run `node server.cjs` and open http://localhost:3000. Create an account and use the setup code shown in the console under Profile → Settings to claim admin access. Add levels and review records in the Admin panel. The server stores data in `data.json`; keep it private and never commit it.

Accepted 100% completions count once per level toward the leaderboard. Partial records remain visible to their owners.

## Deployment

GitHub Pages serves static files only. The Node server currently binds to localhost. Shared online accounts and reviews require a separate production backend, HTTPS, persistent storage, and security hardening. The preview is not a secure multi-user service.

After changing the frontend, run `node build-pages.cjs` to regenerate `docs/`. Pages is configured to serve the `main` branch's `/docs` folder.

## Run on Windows

Extract or clone the repository and double-click `start.bat`.

## Shared accounts

See [Supabase setup](SUPABASE-SETUP.md) for the optional hosted backend and row-level security schema. The backend is not configured until a Supabase project is connected.
