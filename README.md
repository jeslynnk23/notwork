# LET'S NOT TALK ABOUT WORK.

**Same friends. Different conversations.**
A social game for the overly acquainted.

A mobile-first conversation card game for people who already know each other. Pick a mood and draw a card. One phone, the whole table, no scores.

## v1.6 — All four moods reviewed

110 further cards rewritten: 44 The Usual, 32 After Hours and 34 The Deep End. Hot Takes is unchanged from v1.5. All 281 active cards remain available; retired cards retain their original IDs for shared links and favourites. No visual or gameplay changes.

## v1.5 — Hot Takes, rewritten

61 active Hot Takes: 12 originals retained, 49 new cards. Retired cards remain accessible by existing shared links and saved favourites, but are excluded from random draws. Other moods and the visual interface are unchanged.

## v1.4 — The deck, refined

Four distinctive deck colours (yellow, red, burgundy and cobalt) with editorial typography. The landing page introduces the deck, with Play now and an optional five-step visual How to play walkthrough. Clearly defined controls use consistent icons, large touch targets and tactile pressed states. Swiping remains optional.

- **You’re Up:** reveal the selected person, then reveal their question publicly.
- **Pick a Side:** show both unnumbered choices, choose simultaneously in person, then discuss. No countdown or winner.
- **Point Fingers:** start the countdown, point together, discuss.
- **Confession:** select a person and reveal their question publicly. Anyone can pass.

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
    ├── fonts/           # Fraunces, Familjen and legacy type assets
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
["H-111", "A new debate prompt goes here?", "side", ["First position", "Second position"]],
["A-077", "What’s the last thing you lied about?"],          // uses the mood's default mechanic
```

- **Mechanics:** `up`, `side`, `point`, `confess`. If you leave it out, the mood's default applies (The Usual and The Deep End: `up`, Hot Takes: `side`, After Hours: `confess`).
- **Pick a side** prompts need their two sides.
- **Who goes first** lines for *You’re up* are in `CHOOSERS`, per mood.
- **Add a prompt:** use the next unused number for that mood. **Retire one:** delete its line and never reuse the ID.
- **Add a mood:** add it to `MODES`, give it a lighting set in `styles.css` (`[data-m="X"] { --base; --hot; --edge; --ink; --ink-2; --acc; --rule; --ring }`) and a question typeface rule (`[data-m="X"] .s-q p`).

The build fails loudly on duplicate IDs or unknown mood prefixes.

## Local storage

One key, `est.v1`, holds: seen prompt IDs per mood, saved IDs, card counter, last mood, Surprise Us mix, sound preference. (The key name is kept from v1 so existing visitors keep their history.) Clear site data to reset.
