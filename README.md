# INK Marketplace

INK Marketplace is a web application for students and makers to buy electronic components, list unused components for sale, track orders and communicate with the administrator. The application uses a Node.js/Express REST API and a MySQL-compatible TiDB Cloud database.

## Project links

- **Source code (GitHub):** [add actual repository URL here]
- **Deployed application (Vercel):** [INK Marketplace](https://ink-marketplace.vercel.app/)
- **Published portfolio:** [add actual portfolio URL here]

The deployed homepage was successfully accessed on 24 December 2026. The database health endpoint and full application workflows have not been independently verified. Add the remaining GitHub and portfolio URLs before submission.

## Features

- Browse electronic components, search and filter products.
- Add components to a cart and place cash-on-delivery orders.
- Submit a seller listing with description, price, condition, quantity and optional image.
- Track an order using its order reference and send messages to the administrator.
- Admin dashboard for products, sellers, buyers and orders; update delivery status and reply to messages.
- Automatically mark an awaiting-payment order as paid when the administrator marks it delivered.
- Buyer and seller feedback with a rating and comments, visible to the administrator.

## Technologies and dependencies

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | TiDB Cloud (MySQL-compatible), SQL |
| Database driver | mysql2 |
| Configuration | dotenv |
| Deployment | Vercel, GitHub |

Required software: Node.js (a supported LTS version), npm, Git (if cloning or uploading the repository), and access to a TiDB Cloud database.

The Node.js dependencies are declared in `package.json` and pinned in `package-lock.json`:

| npm package | Declared version |
|---|---|
| express | ^5.3.0 |
| mysql2 | ^3.26.6 |
| dotenv | ^18.0.6 |

## Project structure

```text
public/                 Frontend pages, scripts, styles and images
backend/lib/mysql.js    Database connection pool
database/setup.sql      Database schema and catalogue seed data
server.js               Express application and API routes
package.json            Dependencies and start command
package-lock.json       Locked dependencies
vercel.json             Deployment routing
.env.example            Environment variable template
.gitignore              Excludes local secrets and dependencies
README.md               Setup and project documentation
```

## Local installation and setup

1. Clone the repository or extract the supplied source ZIP. Open the project root (the folder containing `package.json`) in VS Code.
2. Install the required packages:

   ```powershell
   npm ci
   ```

   If needed, `npm install` is an alternative for installing the declared dependencies.

3. Prepare TiDB Cloud. The configured instance is `ink361` and the database name is `ink_market`. For a new database, open `database/setup.sql` and replace both instances of the original database name, `rassam_market`, with `ink_market`. Run the SQL in the TiDB SQL Editor (one statement at a time if necessary). It creates eight tables and inserts 18 initial catalogue products. If the database is already prepared, do not recreate it unnecessarily.

4. Make a local environment file in the project root:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` with the connection parameters from the instance's Connect dialog:

   ```dotenv
   DB_HOST=YOUR_TIDB_HOST
   DB_PORT=4000
   DB_USER=YOUR_TIDB_USERNAME
   DB_PASSWORD="YOUR_TIDB_PASSWORD"
   DB_NAME=ink_market
   DB_SSL=true
   ADMIN_TOKEN=7f50014aade01d27237e3e60e13bf4d59a95166a18d0012bea8f705e03e731e6
   ```

   Generate a random admin token if necessary:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Keep `.env` private. Ensure your TiDB public endpoint allows the backend to connect and that TLS remains enabled. The cloud-hosted version does not require WAMP.

5. Run the application:

   ```powershell
   npm start
   ```

6. Open http://localhost:3000/ in a browser. Keep the server terminal running.

## Access and login

| User | How to access | Credentials |
|---|---|---|
| Buyer | `/` or `/shop.html` | No account or password required |
| Seller | Seller listing form in the website | No account or password required |
| Admin | `/admin.html` | No separate username; enter the value of `ADMIN_TOKEN` |

For faculty evaluation, provide an approved demonstration admin token separately through a private submission channel. Do not publish the actual admin token, TiDB database password or other credentials in the README, repository or a public portfolio. The demo token grants admin access.

## API and application checks

With the server running, test these routes:

| Route | Expected result |
|---|---|
| `/` | Home page |
| `/shop.html` | Product catalogue |
| `/buy.html` | Buy components page |
| `/feedback.html` | Feedback form |
| `/admin.html` | Admin token entry |
| `/api/health` | JSON with success true and database connected |
| `/api/products` | JSON product list |

Use fictional data to verify listing submission, checkout, order tracking, feedback, admin replies and delivery/payment updates.

## Deploy to Vercel

1. Upload the source to a GitHub repository. The real `.env` file and `node_modules/` must remain excluded; include `.env.example` and the lockfile.
2. Import the repository into Vercel and choose the project root. Use the Express framework preset if detected and leave build settings at their defaults.
3. Add the same environment variable keys and actual values from the working local setup in Vercel's environment variable settings.
4. Ensure the TiDB networking settings allow the deployment to access the database. Vercel uses dynamic outbound IPs unless static IP networking is enabled. Use appropriate network restrictions and strong credentials.
5. Deploy and copy the actual production URL into Project links above. Test the production URL and its `/api/health` endpoint. Redeploy after changing environment variables.

## Submission checklist

- [ ] Source code and documentation are uploaded to the correct GitHub repository.
- [ ] README contains the actual repository, deployed app and portfolio URLs.
- [ ] Local installation and startup verified.
- [ ] Live home page, product catalogue and database health endpoint verified.
- [ ] Buyer/seller and admin workflows tested with fictitious data.
- [ ] Portfolio URL opens for the intended evaluator.
- [ ] Admin demo access provided privately if required.
- [ ] No database passwords, admin tokens or other secrets committed.

## Current limitations

This is an academic demonstration, not a production marketplace. Order lookup and messaging use predictable order references without individual customer authentication, and seller contact details can be exposed. Use fictional customer/seller details only. For production, add user authentication, per-order authorization, rate limits and appropriate privacy safeguards. Large collections of embedded images should be moved to object storage to avoid response-size limits.
