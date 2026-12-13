# LET'S NOT TALK ABOUT WORK.

**Same friends. Different conversations.**
A social game for the overly acquainted.

A conversation camera for people who already know each other. Someone pulls out their phone mid-dinner, picks the mood of the table and takes the first shot. The people around the table are the entertainment; the phone just gives them something better to talk about.

---

## The concept: a flash camera at the dinner table

After dark, direct flash, cherry lacquer. Every question is a **shot taken at the table**: you hold the shutter, it charges, you let go, the screen flashes white and the question develops out of the glare like a CCD photo. A real date stamp sits in the corner. The last question shrinks into a little camera-roll photo in the bottom-left corner, and you tap it to go back.

**Look:** deep cherry and burgundy, saturated red, faded ivory. A heavy condensed sans (Archivo) is set against a fashion italic (Bodoni Moda), with a marker script for the odd signature. Flash fall-off, a glint on the lacquer, viewfinder corners and moving grain over everything, flash included.

**Four moods, one palette lit four ways:**

| Mood | Lighting | Voice |
|---|---|---|
| The Usual | Cherry lacquer under flash | Heavy sans, sentence case |
| Hot Takes | Saturated red screen, black type | Shouty condensed capitals |
| After Hours | Near-black burgundy, pink accents | Bodoni italic |
| The Deep End | Ivory paper, cherry ink | Bodoni roman |
| Surprise Us | All four, your choice | |

**Four mechanics (one phone, the whole table, no scores):**
- **You’re up:** the phone shuffles through and picks who answers first (“Whoever last sent a voice note.”). Tap to re-pick, then reveal the question. Everyone joins in.
- **Pick a side:** the phone goes in the middle, split into two sides. Tap *On three, point*: 3, 2, 1, the flash goes off, everyone holds up one or two fingers. The minority explains first.
- **Point fingers:** *Count us in*: 3, 2, 1, flash, everyone points at someone. *Most fingers? Explain yourself.*
- **Confession:** a playful selector chooses who answers first, then a tap reveals the question publicly. Anyone can pass.

**Controls:** tap the shutter (or hold and release it) (or swipe left) for the next shot. Tap the camera-roll photo (or swipe right) to go back. Double-tap the shot to save it.

## Mobile UX refinement

The landing poster, mood chooser and active game each fit the dynamic mobile viewport. The optional saved-question list may scroll. After Hours is explicitly opted into for each Surprise Us mix.

## Project structure

```
.
├── build.mjs            # zero-dependency build: public/ → dist/, plus one page per question
├── vercel.json          # build command, output dir, clean URLs, cache headers
├── package.json
└── public/
    ├── index.html       # app shell (with %%PLACEHOLDERS%% the build fills in)
    ├── styles.css       # the whole look
    ├── app.js           # the whole engine
    ├── prompts.js       # ← the content bank
    ├── 404.html
    ├── fonts/           # Archivo, Bodoni Moda, Mrs Saint Delafield (subset)
    ├── favicon.svg, favicon-32.png, apple-touch-icon.png, icon-192/512.png
    ├── og.png           # 1200×630 social card
    └── manifest.webmanifest
```

## Deploy to Vercel

**Option A: Git (recommended)**
1. Push this folder to a GitHub, GitLab or Bitbucket repo.
2. On vercel.com: **Add New → Project →** import the repo.
3. Leave everything at its defaults. `vercel.json` already sets the build command (`node build.mjs`) and the output folder (`dist`). Framework preset: **Other**.
4. Deploy.

**Option B: CLI**
```bash
npm i -g vercel
vercel          # first time: answer the prompts, accept defaults
vercel --prod
```

**Custom domain?** Add it in Vercel → Project → Settings → Domains. Then set an environment variable `SITE_URL=https://your-domain.com` and redeploy, so the social preview images point at the custom domain. Without it, the build uses the domain Vercel provides automatically (`VERCEL_PROJECT_PRODUCTION_URL`).

Share links are always built in the browser from the address the site is served at, so nothing is ever hardcoded to a preview URL.

## Run locally

```bash
node build.mjs
npx serve dist        # serve handles clean URLs, so /q/H-012 works
```
Open the printed address on your phone (same Wi-Fi) for the real experience.

## Editing the content

Everything lives in `public/prompts.js`:

```js
["U-081", "Who here would be the worst houseguest?", "point"],
["H-062", "Is it ever acceptable to clap when the plane lands?", "side", ["Always", "Never"]],
["A-077", "What’s the last thing you lied about?"],          // uses the mood's default mechanic
```

- **Mechanics:** `up`, `side`, `point`, `confess`. If you leave it out, the mood's default applies (The Usual and The Deep End: `up`, Hot Takes: `side`, After Hours: `confess`).
- **Pick a side** prompts need their two sides.
- **Who goes first** lines for *You’re up* are in `CHOOSERS`, per mood.
- **Add a prompt:** use the next unused number for that mood. **Retire one:** delete its line and never reuse the ID.
- **Add a mood:** add it to `MODES`, give it a lighting set in `styles.css` (`[data-m="X"] { --base; --hot; --edge; --ink; --ink-2; --acc; --rule; --ring }`) and a question typeface rule (`[data-m="X"] .s-q p`).

The build fails loudly on duplicate IDs or unknown mood prefixes.

## Local storage

One key, `est.v1`, holds: seen prompt IDs per mood, saved IDs, shot counter, last mood, Surprise Us mix, sound preference. (The key name is kept from v1 so existing visitors keep their history.) Clear site data to reset.
