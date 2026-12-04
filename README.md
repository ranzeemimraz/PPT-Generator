# Entri Slide Studio — Cloudflare Pages + Gemini

```
public/index.html            the Slide Maker page (your template + slide engine)
functions/api/generate.js    server function that holds the Gemini key
```

## 1. Get a free Gemini API key
1. Go to https://aistudio.google.com/apikey and sign in with a Google account.
2. Click **Create API key** and copy it. Don't paste it into index.html or commit it to GitHub.

## 2. Put this folder on GitHub
1. Create a new repository (private is fine), e.g. `entri-slide-studio`.
2. Upload the contents of this folder so the repo root has `public/` and `functions/`.

## 3. Create the Cloudflare Pages project
1. Sign up / log in at https://dash.cloudflare.com (free plan).
2. **Workers & Pages → Create → Pages → Connect to Git**, then pick the repo.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **public**
4. Click **Save and Deploy**.

## 4. Add the secret key
1. Open the project → **Settings → Variables and Secrets → Add**.
2. Type **Secret**, name `GEMINI_API_KEY`, value = your key. Save.
3. Recommended: add another Secret `ACCESS_CODE` (any word you choose). The page will ask faculty for it,
   so strangers who find the link can't use up your free AI quota.
4. Go to **Deployments** and **Retry deployment** on the latest one, so the new settings apply.

Your site is now live at `https://<project-name>.pages.dev`.

## Optional settings
- `GEMINI_MODEL` — model for "Thorough" (default `gemini-flash-latest`)
- `GEMINI_MODEL_FAST` — model for "Fast" (default `gemini-flash-lite-latest`)

Check which models your free key can use, and their limits, at https://aistudio.google.com/rate-limit

## Updating later
Edit files on GitHub and commit; Cloudflare redeploys automatically (500 builds/month free).

## Deploy without GitHub (command line)
```
npm install -g wrangler
wrangler login
wrangler pages deploy public --project-name entri-slide-studio     # run from this folder
wrangler pages secret put GEMINI_API_KEY --project-name entri-slide-studio
```
Note: the dashboard's drag-and-drop upload does not run the `functions/` folder, so use GitHub or wrangler.

## Test on your computer
Create a file `.dev.vars` in this folder with `GEMINI_API_KEY=your-key`, then run
`npx wrangler pages dev public` and open the address it prints. Never commit `.dev.vars`.
-
