# Lumen ✦ Catholic Bible PWA

A calm, offline-first Douay-Rheims (Challoner) Bible reader for iPad — all 73 books
with the deuterocanon, curated sacred art, a "How I Feel" Scripture guide, the
interactive Rosary, and the common prayers. Everything is bundled: after the first
load it works with no internet at all.

## What's inside

| Piece | Where |
|---|---|
| App shell | `index.html`, `css/app.css`, `js/*.js` |
| Bible text (73 books, 35,808 verses) | `data/books/*.json` + `data/index.json` |
| "How I Feel" curated map (editable!) | `data/moods.json` |
| Rosary mysteries + closing prayer | `data/rosary.json` |
| Common prayers (14, full text) | `data/prayers.json` |
| Sacred art (60 public-domain works, WebP) | `art/*.webp` + `data/art.json` (captions/credits) |
| Fonts (EB Garamond, OFL license) | `fonts/` |
| PWA layer | `manifest.json`, `sw.js`, `icons/` |
| Build pipeline (not shipped to the app) | `tools/` |

## Run locally

```bash
cd lumen
python3 -m http.server 8471
# open http://localhost:8471
```

## Deploy to GitHub Pages (recommended)

1. Create a new GitHub repository (e.g. `lumen`), public or private-with-Pages.
2. From the `lumen/` folder:
   ```bash
   git init
   git add -A
   git commit -m "Lumen"
   git branch -M main
   git remote add origin https://github.com/YOURNAME/lumen.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: main / (root) → Save.**
4. Wait ~1 minute. Your app is at `https://YOURNAME.github.io/lumen/`.

All asset paths are relative, so it works from a subpath out of the box.

## Install on your iPad

1. Open `https://YOURNAME.github.io/lumen/` in **Safari** on the iPad.
2. Let the page sit open for a minute on first visit — the service worker is
   downloading the whole Bible + art (~26 MB) into the offline cache.
3. Tap the **Share** button → **Add to Home Screen** → **Add**.
4. Launch **Lumen** from the Home Screen: it opens fullscreen, no browser chrome.

### Confirm it works offline

1. Open Lumen from the Home Screen once (with internet), browse a page or two,
   then leave it open ~1 minute.
2. Turn on **Airplane Mode** (Settings, or Control Center).
3. Force-quit Lumen (swipe up) and reopen it.
4. Open a book you've never opened, the Rosary, and How I Feel — everything
   should load instantly. If a page ever fails, turn Wi-Fi back on, reload once,
   wait a minute, and retry.

## Editing the "How I Feel" map

`data/moods.json` is meant to be edited by hand — add moods, passages, or reword
the notes. Each passage needs: `ref` (display label), `book` (file name in
`data/books/`, e.g. `psalms`, `1-kings`), `ch`, `v1`, `v2`, `note`.
Remember: chapter/verse numbers refer to **this app's data** (DRC numbering —
Psalms are numbered the Septuagint way, one behind modern Bibles).
After any edit, regenerate the service worker manifest and redeploy:

```bash
python3 tools/build_sw.py
git add -A && git commit -m "tweak moods" && git push
```

(Changing `sw.js` is what tells installed iPads to fetch the new content.)

## Rebuilding the data from scratch

```bash
cd tools
python3 -m venv .venv && ./.venv/bin/pip install Pillow
curl -sL -o DRC_source.json https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/DRC.json
python3 build_bible.py            # 73 books -> ../data/books + index.json
./.venv/bin/python fetch_art.py   # Wikimedia Commons -> ../art + ../data/art.json
./.venv/bin/python make_icons.py  # app icons
python3 build_sw.py               # precache manifest -> ../sw.js  (run LAST, after any change)
```

## Credits

- Bible text: Douay-Rheims Bible, Challoner revision — public domain
  (via scrollmapper/bible_databases; three missing verses restored from
  Project Gutenberg eBook #1581).
- Art: 60 public-domain works via Wikimedia Commons; artist/title/date shown
  under each image, source URLs in `data/art.json`.
- Type: EB Garamond (SIL Open Font License).
