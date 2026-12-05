# Odoch AI Music Rankings

The charts for AI-made music. People sign up in seconds, upload songs made with Suno, Udio, ElevenLabs, Riffusion/Producer.ai, Mureka, Google Lyria, Stable Audio, MusicGen, Boomy, AIVA, Soundraw, Mubert, Loudly, Beatoven.ai or any other AI tool, and listeners push them up the rankings.

## What's included

| File | What it does |
|---|---|
| `index.html` | The page layout: header, player, sign-up dialog |
| `styles.css` | All styling (light and dark mode, phone friendly) |
| `app.js` | Everything else: charts, uploads, accounts, player |
| `config.js` | **The only file you edit**: your Supabase keys |
| `supabase/schema.sql` | Database and storage setup, run once |
| `.nojekyll` | Tells GitHub Pages to serve files as they are |

Features: one-step sign-up (username, email, password), upload with a **required AI source picker** (plus model version, genre, how much was human-made, prompt, lyrics, cover), Hot / Most played / Most liked / Newest charts, a separate chart for every AI tool, genre filters (including Afrobeats, Amapiano, Bongo Flava and Kadongo Kamu), song pages with rank and prompt, creator profiles, likes, search, share links, and a player that keeps going while you browse.

## Step 1: Put it on GitHub Pages (5 minutes)

1. Sign in at github.com and create a new **public** repository, for example `odoch-ai-music`.
2. Click **Add file → Upload files**, drag in everything from this folder (including the `supabase` folder and `.nojekyll`), and click **Commit changes**.
3. Open **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute or two the site is live at `https://YOUR-USERNAME.github.io/odoch-ai-music/`.

At this point the site runs in **demo mode**: everything works, but accounts and uploads are saved only in each visitor's own browser. Demo songs come with sample audio so the charts aren't empty.

## Step 2: Turn on shared accounts and uploads (10 minutes, free)

GitHub Pages can only host files. It can't store accounts or songs, so the site uses **Supabase** (free plan: 500 MB database, 1 GB file storage) as its backend.

1. Create a free account at supabase.com and click **New project**.
2. Open **SQL Editor → New query**, paste in all of `supabase/schema.sql`, and click **Run**.
3. Go to **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email" if you want sign-up to take seconds. Leave it on if you'd rather verify every email.
4. Go to **Authentication → URL Configuration** and set **Site URL** to your GitHub Pages address.
5. Go to **Project Settings → API** (or **Data API**) and copy the **Project URL** and the **anon public** key.
6. Paste both into `config.js` on GitHub (click the file, then the pencil icon), and commit.

Reload the site. The demo banner disappears, and accounts, uploads, plays and likes are now shared with everyone. The anon key is meant to be public: the rules in `schema.sql` make sure people can only upload or delete their own songs, and nobody can edit play or like counts directly.

## Using your own domain

In **Settings → Pages → Custom domain**, enter something like `odochmusic.com` and follow GitHub's DNS instructions. Then update the Site URL in Supabase.

## Growing it

- **Storage:** 1 GB holds about 250 four-minute MP3s. Supabase Pro ($25/month) gives you 100 GB.
- **Moderation:** in Supabase, open **Table Editor → songs** to remove anything that breaks the rules.
- **Fair charts:** plays are counted once per song per visit in the browser. If people start gaming the charts, add server-side rate limiting or count plays only from signed-in listeners.
- **Ideas for next steps:** weekly chart snapshots with "up/down" arrows, comments, follow creators, playlists, a monthly "AI Song of the Month" award, and creator verification badges.

## Rights note

Each AI tool has its own terms about who owns the output and whether it can be shared or earn money (some free plans don't allow it). The upload form asks creators to confirm they have the right to share. Odoch doesn't claim ownership of uploaded songs.
