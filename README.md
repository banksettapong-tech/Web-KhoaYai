# Khao Yai Stay

## Shared votes and accounts

Visitors create an account with a username and password. No email address or email verification is used. Passwords are stored as salted scrypt hashes, and sessions are stored as SHA-256 token hashes in Supabase. Each account can vote once per villa and can cancel its own vote.

The Vercel API reads `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or the legacy `SUPABASE_SERVICE_ROLE_KEY`). Keep the secret key on the server; never put it in browser code.

## Deploy

1. Run [`supabase-schema.sql`](./supabase-schema.sql) in the Supabase SQL Editor. It creates the account/session tables, associates new votes with their account, and grants the server role the required access. Existing anonymous votes stay visible.
2. Deploy the project to Vercel with all photo folders, `index.html`, `details.css`, `villa-details.js`, `villa-details-full.js`, and the files in `api/`.
3. Add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to Vercel Production, then deploy again.
4. Create an account in the site and try a vote and its cancel button.

Usernames must contain 3 to 24 English letters or digits. Passwords must contain 6 to 32 English letters or digits.
