# CrazilyCurved Demonlist

A snowy Geometry Dash community demonlist with shared Supabase accounts, level cards, record review, and player leaderboards.

## Website

[Open the public Demonlist](https://nhufhfskfhjs.github.io/CrazilyCurved-Demonlist/)

GitHub Pages serves `docs/` from the `main` branch. Supabase provides authentication and persistent shared data. Signed-in players see a green glow around their accepted 100% completions.

## Development

Run `node build-pages.cjs` after changing the frontend and commit the generated `docs/` files. See [Supabase setup](SUPABASE-SETUP.md) for configuration and security notes.

The separate local Node server can be started with `node server.cjs` or `start.bat`. Its data is independent of Supabase.

Never commit passwords, database credentials, or service-role keys. The Supabase publishable/anon key is public by design and access is restricted by row-level security.
