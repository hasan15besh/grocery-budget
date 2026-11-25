# Family Grocery Budget (Lebanon)

Static app + a daily job that refreshes Al Makhazen (Khaldeh) prices.

- `public/` the site (deployed by Vercel, no build step)
- `public/data/makhazen.json` prices, rewritten daily
- `scripts/refresh.mjs` pulls the catalog (zero dependencies, Node 20+)
- `.github/workflows/refresh.yml` runs the script daily and commits changes; Vercel redeploys on each commit

Run locally: `cd public && python3 -m http.server 8000` then open http://localhost:8000
Refresh by hand: `node scripts/refresh.mjs`

User data (weight, plan, lists, saved recipes) is stored in the browser only (localStorage), so every visitor has their own private settings and nobody's changes affect anyone else.
