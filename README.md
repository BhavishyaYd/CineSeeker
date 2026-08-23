# CineSeeker

CineSeeker is a movie discovery site built with HTML, CSS, and vanilla JavaScript, powered by live data from The Movie Database (TMDB). It has a secure serverless proxy so no API key ever reaches the browser, and optional Supabase-backed accounts so a user's watchlist follows them across devices.

## Quick-start checklist

Do these in order — each one builds on the last:

1. [Clone the repo](#1-clone-the-repository)
2. [Get a TMDB API key](#2-tmdb-api-setup-required-for-live-movie-data)
3. [Set up Supabase](#3-supabase-setup-required-for-accounts--cloud-watchlist) (skip if you don't want accounts)
4. [Run it locally](#4-run-it-locally) to check everything works
5. [Push to GitHub](#5-push-to-github)
6. [Deploy to Vercel](#6-deploy-to-vercel)

No `npm install` is needed anywhere in this — there are no build-time dependencies. Supabase's client library loads from a CDN in the browser, and the serverless function uses only the native `fetch`.

## Features

- Trending, popular, top rated, and upcoming movie sections
- Search-as-you-type with debounce and clear button
- Movie details page with cast, director, trailer, and recommendations
- Favorites/watchlist stored locally for guests, synced to the cloud for signed-in users
- User accounts (sign up / sign in / sign out) via Supabase Auth
- Dark mode with persistent preference
- Responsive "Midnight Marquee" cinema-themed UI with skeleton loaders and animations
- Recently viewed movies and copy/share movie link actions
- Accessible semantic markup and keyboard-friendly controls
- TMDB API key kept server-side only, via a rate-limited serverless proxy

## Folder Structure

```
CineSeeker/
├── index.html
├── movie.html
├── favorites.html
├── about.html
├── api/
│   └── tmdb.js               # Vercel Serverless Function — TMDB proxy
├── css/
│   ├── style.css
│   ├── responsive.css
│   └── variables.css
├── js/
│   ├── config.js
│   ├── api.js
│   ├── auth.js                # Supabase sign up / sign in / sign out + UI
│   ├── watchlist.js            # Cloud sync of favorites for signed-in users
│   ├── supabaseClient.js
│   ├── main.js
│   ├── movie.js
│   ├── favorites.js
│   ├── theme.js
│   ├── utils.js
│   └── components.js
├── supabase/
│   └── migrations/
│       └── 0001_create_watchlist.sql
├── assets/
│   ├── images/
│   └── icons/
├── vercel.json                # Security headers (CSP, etc.)
├── package.json
├── .env.example
└── README.md
```

## 1. Clone the repository

```bash
git clone https://github.com/BhavishyaYd/CineSeeker.git
cd CineSeeker
```

(If you're starting from this upgraded copy instead of your existing repo, copy these files into your existing `CineSeeker` folder, or `git init` a fresh one — see [step 5](#5-push-to-github).)

## 2. TMDB API Setup (required for live movie data)

The TMDB API key is never stored in the frontend — it's read server-side by `api/tmdb.js` from an environment variable.

1. Create a free account at [themoviedb.org](https://www.themoviedb.org) and generate an API key from your account settings (Settings → API).
2. Keep that key handy — it goes into a `.env` file for local dev (step 4) and into Vercel's dashboard for production (step 6). It never goes into any file you commit.

If the key is missing or a request fails, the site automatically falls back to bundled demo movie data, so it keeps working either way.

## 3. Supabase Setup (required for accounts + cloud watchlist)

Accounts and cross-device watchlists are optional — the site works fine as a guest-only, local-favorites app without this step. Skip to [step 4](#4-run-it-locally) if you don't need accounts yet.

1. Create a free project at [supabase.com](https://supabase.com).
2. In your Supabase project, go to **SQL Editor**, paste in the contents of [`supabase/migrations/0001_create_watchlist.sql`](supabase/migrations/0001_create_watchlist.sql), and click **Run**. This creates the `watchlist` table and locks it down with Row Level Security so each user can only ever read or write their own rows.
3. Go to **Project Settings → API** and copy your **Project URL** and **anon/public key**.
4. Open `js/config.js` and replace the placeholders:
   ```js
   export const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
   export const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
   ```
   These two values are safe to commit and expose in client-side code — access is enforced by the database policies from step 2, not by hiding this key.
5. By default, Supabase requires email confirmation on sign-up. For quick testing, either confirm the email each time, or turn confirmation off under **Authentication → Providers → Email**.

## 4. Run it locally

This project uses a serverless function (`api/tmdb.js`), so a plain static-file server (like VS Code's Live Server) will load the pages but the `/api/tmdb` calls will 404. To run the whole thing — frontend and proxy — locally, use the Vercel CLI:

```bash
npm install -g vercel
vercel login
```

Create a `.env` file in the project root (this file is git-ignored — never commit it):

```
TMDB_API_KEY=your_real_tmdb_key_here
```

Then start the local dev server:

```bash
vercel dev
```

Open the URL it prints (usually `http://localhost:3000`). Both the site and the `/api/tmdb` proxy will run together, and `.env` is picked up automatically.

## 5. Push to GitHub

If you're updating your existing `BhavishyaYd/CineSeeker` repo:

```bash
git add .
git commit -m "Upgrade: secure TMDB proxy, Supabase accounts, Midnight Marquee redesign"
git push origin main
```

If you're setting up a brand-new repo instead:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 6. Deploy to Vercel

**Option A — Vercel dashboard (recommended for first deploy):**

1. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Click **Import** next to your `CineSeeker` repo.
3. Leave the framework preset as "Other" — no build command is needed.
4. Before clicking Deploy, expand **Environment Variables** and add:
   - Key: `TMDB_API_KEY`
   - Value: your real TMDB key
5. Click **Deploy**. Vercel will detect `api/tmdb.js` automatically as a Serverless Function and apply the headers from `vercel.json`.

**Option B — Vercel CLI:**

```bash
vercel link      # first time only, connects this folder to a Vercel project
vercel env add TMDB_API_KEY production
# paste your real TMDB key when prompted
vercel --prod
```

Either way, once deployed, your live URL will serve the site with the proxy and (if configured) Supabase accounts working exactly as they do locally.

## Security Notes

- The real TMDB key lives only in a Vercel environment variable, read by `api/tmdb.js`. The frontend never sees it.
- The proxy only allows a fixed allow-list of TMDB endpoints and applies a basic per-IP rate limit.
- The Supabase URL/anon key are meant to be public; real protection comes from the Row Level Security policies in the migration file, which restrict every row to its owning user.
- `vercel.json` sets a Content-Security-Policy and other standard security headers.

## Screenshots

Add screenshots of the home page, movie details page, favorites page, and mobile navigation here.

## Future Improvements

- Infinite scrolling for large movie lists
- Genre-specific landing pages
- Advanced recommendation ranking
- Server-side image optimization
- Password reset flow

## Acknowledgements

- TMDB for movie data and artwork
- Supabase for authentication and database hosting
- Google Fonts for Bebas Neue, Inter, and JetBrains Mono

## License

This project is provided for educational and portfolio use.
