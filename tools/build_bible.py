#!/usr/bin/env python3
"""Lumen data pipeline: source DRC JSON -> per-book JSON files + index.

Source: scrollmapper/bible_databases DRC.json (Douay-Rheims, Challoner revision,
public domain). The source uses modern book names and appends 5 non-canonical
apocrypha; we keep exactly the 73 Catholic canonical books, renamed to the
traditional Douay-Rheims names, in the order the source already provides
(which is traditional Catholic order).
"""
import json, os, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "DRC_source.json")
OUT_BOOKS = os.path.join(ROOT, "data", "books")
OUT_INDEX = os.path.join(ROOT, "data", "index.json")

# (source name, traditional DRC name, modern name or None, deutero)
# Order must match the source's canonical order.
BOOKS = [
    ("Genesis", "Genesis", None, False),
    ("Exodus", "Exodus", None, False),
    ("Leviticus", "Leviticus", None, False),
    ("Numbers", "Numbers", None, False),
    ("Deuteronomy", "Deuteronomy", None, False),
    ("Joshua", "Josue", "Joshua", False),
    ("Judges", "Judges", None, False),
    ("Ruth", "Ruth", None, False),
    ("I Samuel", "1 Kings", "1 Samuel", False),
    ("II Samuel", "2 Kings", "2 Samuel", False),
    ("I Kings", "3 Kings", "1 Kings", False),
    ("II Kings", "4 Kings", "2 Kings", False),
    ("I Chronicles", "1 Paralipomenon", "1 Chronicles", False),
    ("II Chronicles", "2 Paralipomenon", "2 Chronicles", False),
    ("Ezra", "1 Esdras", "Ezra", False),
    ("Nehemiah", "2 Esdras", "Nehemiah", False),
    ("Tobit", "Tobias", "Tobit", True),
    ("Judith", "Judith", None, True),
    ("Esther", "Esther", None, False),
    ("Job", "Job", None, False),
    ("Psalms", "Psalms", None, False),
    ("Proverbs", "Proverbs", None, False),
    ("Ecclesiastes", "Ecclesiastes", None, False),
    ("Song of Solomon", "Canticle of Canticles", "Song of Songs", False),
    ("Wisdom", "Wisdom", None, True),
    ("Sirach", "Ecclesiasticus", "Sirach", True),
    ("Isaiah", "Isaias", "Isaiah", False),
    ("Jeremiah", "Jeremias", "Jeremiah", False),
    ("Lamentations", "Lamentations", None, False),
    ("Baruch", "Baruch", None, True),
    ("Ezekiel", "Ezechiel", "Ezekiel", False),
    ("Daniel", "Daniel", None, False),
    ("Hosea", "Osee", "Hosea", False),
    ("Joel", "Joel", None, False),
    ("Amos", "Amos", None, False),
    ("Obadiah", "Abdias", "Obadiah", False),
    ("Jonah", "Jonas", "Jonah", False),
    ("Micah", "Micheas", "Micah", False),
    ("Nahum", "Nahum", None, False),
    ("Habakkuk", "Habacuc", "Habakkuk", False),
    ("Zephaniah", "Sophonias", "Zephaniah", False),
    ("Haggai", "Aggeus", "Haggai", False),
    ("Zechariah", "Zacharias", "Zechariah", False),
    ("Malachi", "Malachias", "Malachi", False),
    ("I Maccabees", "1 Machabees", "1 Maccabees", True),
    ("II Maccabees", "2 Machabees", "2 Maccabees", True),
    ("Matthew", "Matthew", None, False),
    ("Mark", "Mark", None, False),
    ("Luke", "Luke", None, False),
    ("John", "John", None, False),
    ("Acts", "Acts", None, False),
    ("Romans", "Romans", None, False),
    ("I Corinthians", "1 Corinthians", None, False),
    ("II Corinthians", "2 Corinthians", None, False),
    ("Galatians", "Galatians", None, False),
    ("Ephesians", "Ephesians", None, False),
    ("Philippians", "Philippians", None, False),
    ("Colossians", "Colossians", None, False),
    ("I Thessalonians", "1 Thessalonians", None, False),
    ("II Thessalonians", "2 Thessalonians", None, False),
    ("I Timothy", "1 Timothy", None, False),
    ("II Timothy", "2 Timothy", None, False),
    ("Titus", "Titus", None, False),
    ("Philemon", "Philemon", None, False),
    ("Hebrews", "Hebrews", None, False),
    ("James", "James", None, False),
    ("I Peter", "1 Peter", None, False),
    ("II Peter", "2 Peter", None, False),
    ("I John", "1 John", None, False),
    ("II John", "2 John", None, False),
    ("III John", "3 John", None, False),
    ("Jude", "Jude", None, False),
    ("Revelation of John", "Apocalypse", "Revelation", False),
]
NT_START = "Matthew"  # first NT book

# The source pads to KJV-style versification, leaving 12 empty verses.
# Three are genuinely missing mid-chapter text, restored here from the
# Project Gutenberg Douay-Rheims edition (eBook #1581); the other nine are
# chapter-final padding (DRC text already complete in the prior verse) and
# are dropped.
PATCHES = {
    ("I Kings", 17, 19): "And Elias said to her: Give me thy son. And he took him out of her bosom, and carried him into the upper chamber where he abode, and laid him upon his own bed.",
    ("Proverbs", 30, 29): "There are three things, which go well, and the fourth that walketh happily:",
    ("Baruch", 6, 37): "They shall not pity the widow, nor do good to the fatherless.",
}
KNOWN_FINAL_EMPTIES = {
    ("II Samuel", 13, 39), ("Psalms", 150, 6), ("Sirach", 29, 35),
    ("Isaiah", 46, 13), ("John", 11, 57), ("II Corinthians", 1, 24),
    ("I Thessalonians", 4, 18), ("II Thessalonians", 2, 17), ("III John", 1, 15),
}


def slugify(name):
    s = unicodedata.normalize("NFKD", name.lower())
    return "".join(c if c.isalnum() else "-" for c in s).strip("-")


def clean(text):
    # normalize whitespace; source is already plain text
    return " ".join(text.split())


def main():
    with open(SRC) as f:
        src = json.load(f)
    by_name = {b["name"]: b for b in src["books"]}

    os.makedirs(OUT_BOOKS, exist_ok=True)
    index = []
    in_nt = False
    total_verses = 0

    for src_name, trad, modern, deutero in BOOKS:
        if src_name == NT_START:
            in_nt = True
        b = by_name[src_name]
        slug = slugify(trad)
        chapters = []
        for ch in sorted(b["chapters"], key=lambda c: c["chapter"]):
            verses = []
            src_verses = sorted(ch["verses"], key=lambda v: v["verse"])
            for v in src_verses:
                text = clean(v["text"])
                key = (src_name, ch["chapter"], v["verse"])
                if not text:
                    if key in PATCHES:
                        text = PATCHES[key]
                    elif key in KNOWN_FINAL_EMPTIES and v["verse"] == src_verses[-1]["verse"]:
                        continue  # KJV padding; DRC chapter genuinely ends earlier
                    else:
                        raise AssertionError(f"unexpected empty verse in {trad} {ch['chapter']}:{v['verse']}")
                verses.append(text)
            chapters.append(verses)
        total_verses += sum(len(c) for c in chapters)

        with open(os.path.join(OUT_BOOKS, slug + ".json"), "w") as f:
            json.dump({"id": slug, "name": trad, "modern": modern, "chapters": chapters},
                      f, ensure_ascii=False, separators=(",", ":"))

        index.append({
            "id": slug,
            "name": trad,
            "modern": modern,
            "testament": "nt" if in_nt else "ot",
            "deutero": deutero,
            "chapters": len(chapters),
            "verses": [len(c) for c in chapters],
        })

    with open(OUT_INDEX, "w") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))

    ot = sum(1 for i in index if i["testament"] == "ot")
    nt = sum(1 for i in index if i["testament"] == "nt")
    deutero = sum(1 for i in index if i["deutero"])
    print(f"Wrote {len(index)} books ({ot} OT / {nt} NT, {deutero} deuterocanonical), {total_verses} verses")
    assert len(index) == 73 and ot == 46 and nt == 27 and deutero == 7


if __name__ == "__main__":
    main()
