# Khao Yai Stay

## Vote storage

When deployed with Supabase configured, votes are stored in the shared `villa_votes` table and shown to every visitor. The Supabase secret key is read only by the Vercel function in `api/votes.js`; do not put it in `index.html` or commit it to Git. The function also supports the legacy service role key.

Without the API (for example, opening `index.html` directly), the demo stores votes in that browser's `localStorage`. Those votes are not shared between devices.

## Deploy to Vercel with shared votes

1. Create a Supabase project and run [`supabase-schema.sql`](./supabase-schema.sql) in the Supabase SQL Editor.
2. Import this project into Vercel. Keep `index.html`, all 11 photo folders, `details.css`, `villa-details.js`, `villa-details-full.js`, and `api/votes.js` in the project root.
3. In Vercel Project Settings → Environment Variables, add `SUPABASE_URL` (the project URL) and `SUPABASE_SECRET_KEY` (the server secret key from Supabase API keys). If the project only has legacy keys, add `SUPABASE_SERVICE_ROLE_KEY` instead. Apply them to Production and Preview as needed, then redeploy.
4. Open the deployed site and place one test vote. Check the Supabase table `villa_votes` to confirm it appears.

Names are unique per villa. The website currently does not require a login, so a visitor could reuse a different name; real identity verification needs an authentication service.

