# Shared accounts with Supabase

The CrazilyCurved production project is configured in `supabase-config.js` and
the published copy under `docs/`. The initial schema has already been applied.
Do not rerun the initial schema against an existing database.

The GitHub Pages site can use Supabase Auth and Postgres for shared accounts, levels, and reviews.

1. Create a free Supabase project. Check the provider's current free-plan limits before enabling paid features.
2. Run `supabase-schema.sql` in the project's SQL editor on a new database.
3. In Auth settings, enable email/password sign-in and disable email confirmation for this username-only setup. Usernames map to synthetic email addresses. This means there is no email-based password recovery and usernames are not verified.
4. Put the project URL and **publishable or anon key** in `supabase-config.js`. Never commit a service-role key, database password or user passwords.
5. Run `node build-pages.cjs` and commit the updated `docs/` files. GitHub Pages will rebuild.
6. Create the intended accounts through Auth, then run the commented admin assignment statement at the end of `supabase-schema.sql` in the SQL editor. Use strong unique passwords.

The database enforces access with row-level security. Only admins can edit levels or review records. Review comments and pending submissions are visible to their owner and admins. Accepted completion summaries are public.

Without configuration, Pages remains a browser-local demonstration. Its accounts and changes do not sync and cannot provide real access control.

The separate Node server is for local use. Do not expose it directly to the internet.
