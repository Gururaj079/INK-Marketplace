INK Marketplace - Vercel deployment copy

1. Create a new TiDB Cloud Starter instance (MySQL-compatible).
   Choose the public connection endpoint and note its host, port, user and password.
   In its SQL Editor run database/setup.sql (separate statements if needed).
   This creates rassam_market with 8 tables and 18 demo products.
2. Create a new private GitHub repository and upload the CONTENTS of this folder,
   including public/, backend/, database/, package.json, package-lock.json,
   server.js, vercel.json, .gitignore and .env.example. Never upload a real .env.
3. Import the repository at https://vercel.com/new. Use Express if detected,
   project root as the Root Directory; leave build/output settings at defaults.
4. Add these environment variables for Production before deploying:
   DB_HOST, DB_PORT, DB_USER, DB_PASSWORD (values from the connection dialog),
   DB_NAME=rassam_market, DB_SSL=true,
   ADMIN_TOKEN (your own random secret at least 32 characters).
   For a random token in PowerShell: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
5. Deploy. Open /api/health to check database connectivity, / for the home page,
   /shop.html, /feedback.html and /admin.html.
6. Enter the ADMIN_TOKEN on the admin page; do not share it.
   Changes to Vercel environment variables require a redeploy.

Optional local run with the new cloud DB: copy .env.example to .env,
fill in the actual connection values, npm ci, npm start.
Keep your original WAMP project separate (its product_id schema may differ).

Demo only: use fictitious customer/seller details. Existing order lookup and
messages use predictable order IDs and lack per-customer authentication;
seller mobiles may appear publicly. Fix these before a real public marketplace.
Large combined product images may exceed Vercel response limits; use small
images for demo or move images to object storage before production.
No live database or Vercel deployment has been tested from this workspace.
