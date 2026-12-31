# ShopCite

AI Search & Agent Readiness Fix Pack for Shopify and E-Commerce stores.

Paste any product URL (or raw product copy) to get an AI Search Readiness score (0–100), a Before/After AI recommendation preview, and ready-to-paste files:
- `llms.txt` — machine-readable store & product summary for AI crawlers and shopping agents
- `Product` + `FAQPage` JSON-LD schema — ready to paste into a Shopify product template
- AI-ready product copy & 4 FAQ pairs
- Personalized 2-sentence outreach pitch (DM + email) for direct store sales
- Public JSON API + MCP manifest (`/.well-known/mcp.json`) for AI agents

## Run Locally

Requires Node.js 18+ (zero external npm dependencies).

```bash
npm start
# Open http://localhost:3000
```

## API & AI Agent Endpoints

- `GET /api/health` — health check
- `GET /api/demos` — list built-in example stores
- `GET /api/audit?url=https://yourstore.com/products/item` — single-URL audit returning JSON
- `POST /api/scan` — accepts `{ "url": "..." }`, `{ "mode": "demo", "demoId": "sola-skincare" }`, or `{ "mode": "paste", "storeName": "...", "productTitle": "...", "price": "...", "description": "..." }`
- `GET /.well-known/mcp.json` — MCP-style tool manifest for agent discovery

## Connecting Global Payments — Polar.sh ($19 One-Time)

ShopCite is pre-wired for **Polar.sh** (Merchant of Record with hosted Checkout Links, tax handling, and global payouts):
1. Create an account on [polar.sh](https://polar.sh) and add your **$19 one-time** product (`ShopCite Complete Fix Pack`).
2. Create a **Checkout Link** for that product and set its **Success URL** to:
   `https://YOUR-SITE.netlify.app/?unlock=success`
   *(ShopCite saves the buyer's latest scan in `sessionStorage` so their exact Fix Pack reopens unlocked when Polar.sh redirects back.)*
3. Paste the Checkout Link into `CHECKOUT_URL` at the top of `public/app.js`, commit, and push to GitHub so Netlify auto-deploys.
4. Confirm your payout details inside Polar.sh (Stripe Connect Express; check current individual/business verification rules for Pakistan).

Legal pages included and linked in the footer: `/terms.html`, `/privacy.html`, and `/refund.html`.

## Free-Tier Deployment

### Option 1: Netlify (Recommended — fast CDN + no sleep delay)
This repo includes `netlify.toml` and `netlify/functions/api.js`, which serve `public/` on Netlify's CDN and run all `/api/*` + `/.well-known/mcp.json` routes as serverless functions.

1. Push this repo to GitHub.
2. In **Netlify**, click **Add new site → Import an existing project → GitHub** and select `shopcite`.
3. Netlify reads `netlify.toml` automatically (publish directory `public`, functions directory `netlify/functions`). Click **Deploy site**.
4. You'll get a live HTTPS URL like `https://your-site.netlify.app`.

*(Note: Plain drag-and-drop only uploads static HTML/CSS/JS — use GitHub import or Netlify CLI so the `/api/*` serverless function deploys too.)*

### Option 2: Render or Railway
Connect this repo, leave build command blank, and set start command to `npm start` (`render.yaml` is included).

- **Custom domain** (optional): ~$10–12/year on Namecheap or Cloudflare Registrar.

## 30-Day Launch Checklist

- **Days 1–3:** Deploy live, connect your `$19` checkout link, verify on 3 real Shopify stores.
- **Days 4–14:** Run ShopCite on **20 Shopify stores/day**. Copy the generated **Outreach Pitch** tab (it auto-inserts each store's exact score and biggest missing signal) and send personalized DMs/emails.
- **Days 15–21:** Post 3 short before/after screenshots on X, LinkedIn, and e-commerce subreddits showing how a store goes from ~30/100 to 90+/100.
- **Days 22–30:** Submit `/.well-known/mcp.json` and your live URL to AI tool and MCP directories. Offer Shopify agencies a multi-store pack ($79–$99).
