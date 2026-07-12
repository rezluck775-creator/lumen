#!/usr/bin/env python3
"""Download curated public-domain sacred art from Wikimedia Commons and
convert to WebP for iPad Retina. Writes ../art/*.webp and ../data/art.json.

Usage: ./venv python fetch_art.py [only-file-id ...]
"""
import json, os, sys, time, urllib.parse, urllib.request
from io import BytesIO
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ART_DIR = os.path.join(ROOT, "art")
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "LumenBiblePWA/1.0 (personal offline Bible reader; one-time asset fetch)"}
TARGET_W = 1600
QUALITY = 78

def get(url, timeout=60):
    """GET with retry/backoff for Wikimedia rate limiting."""
    delay = 15
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 4:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise RuntimeError("unreachable")

def api(params):
    params = dict(params, format="json")
    url = API + "?" + urllib.parse.urlencode(params)
    return json.loads(get(url))

def pick_candidate(item):
    """Search Commons, return (title, thumburl, width, height, descurl) or None."""
    res = api({"action": "query", "list": "search", "srsearch": item["search"],
               "srnamespace": 6, "srlimit": 8})
    hits = [h["title"] for h in res.get("query", {}).get("search", [])
            if h["title"].lower().endswith((".jpg", ".jpeg", ".png"))]
    if not hits:
        return None
    info = api({"action": "query", "titles": "|".join(hits[:6]),
                "prop": "imageinfo", "iiprop": "url|size|mime",
                "iiurlwidth": TARGET_W})
    pages = info.get("query", {}).get("pages", {})
    surname = item["artist"].split()[-1].lower()
    title_words = [w.lower() for w in item["title"].replace("(", " ").replace(")", " ").split()
                   if len(w) > 4]
    best, best_key = None, None
    for p in pages.values():
        ii = (p.get("imageinfo") or [None])[0]
        if not ii or ii.get("width", 0) < 900:
            continue
        name = p["title"].lower()
        score = (2 if surname in name else 0) + sum(1 for w in title_words if w in name)
        # prefer earlier search rank slightly via original ordering
        rank = hits.index(p["title"]) if p["title"] in hits else 9
        key = (score, -rank, ii["width"])
        if best_key is None or key > best_key:
            best_key = key
            best = (p["title"], ii.get("thumburl") or ii["url"], ii["width"], ii["height"],
                    ii.get("descriptionurl", ""))
    return best

def fetch_and_convert(item, cand):
    title, url, w, h, descurl = cand
    raw = get(url, timeout=180)
    img = Image.open(BytesIO(raw))
    img = img.convert("RGB")
    if img.width > TARGET_W:
        img = img.resize((TARGET_W, round(img.height * TARGET_W / img.width)), Image.LANCZOS)
    out = os.path.join(ART_DIR, item["file"] + ".webp")
    img.save(out, "WEBP", quality=QUALITY, method=6)
    return {"commons": title, "source": descurl, "w": img.width, "h": img.height,
            "kb": round(os.path.getsize(out) / 1024)}

def main():
    only = set(sys.argv[1:])
    manifest = json.load(open(os.path.join(HERE, "art_list.json")))
    os.makedirs(ART_DIR, exist_ok=True)
    results, failures = {}, []
    state_path = os.path.join(HERE, "art_fetch_log.json")
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}

    for item in manifest["images"]:
        fid = item["file"]
        if only and fid not in only:
            continue
        out = os.path.join(ART_DIR, fid + ".webp")
        if not only and fid in state and os.path.exists(out):
            results[fid] = state[fid]
            continue
        try:
            cand = pick_candidate(item)
            if not cand:
                failures.append((fid, "no search results"))
                print(f"FAIL {fid}: no results")
                continue
            meta = fetch_and_convert(item, cand)
            results[fid] = meta
            state[fid] = meta
            print(f"OK   {fid}: {meta['commons']}  {meta['w']}x{meta['h']}  {meta['kb']}KB")
        except Exception as e:
            failures.append((fid, str(e)))
            print(f"FAIL {fid}: {e}")
        json.dump(state, open(state_path, "w"), indent=1)
        time.sleep(4)

    # write app-facing art.json (only successful images)
    meta_out = {}
    for item in manifest["images"]:
        fid = item["file"]
        if fid in state and os.path.exists(os.path.join(ART_DIR, fid + ".webp")):
            meta_out[fid] = {"title": item["title"], "artist": item["artist"],
                             "year": item["year"], "source": state[fid]["source"]}
    books = {k: v for k, v in manifest["books"].items() if v in meta_out}
    json.dump({"meta": meta_out, "books": books},
              open(os.path.join(ROOT, "data", "art.json"), "w"),
              ensure_ascii=False, separators=(",", ":"))
    print(f"\n{len(meta_out)} images ready, {len(failures)} failures")
    for f in failures:
        print("  FAILED:", *f)

if __name__ == "__main__":
    main()
