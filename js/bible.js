// Lumen data layer: Bible index, book loading, psalm numbering, persisted state.

const mem = { index: null, art: null, moods: null, prayers: null, rosary: null, books: new Map() };
const BOOK_CACHE_MAX = 6;

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`fetch ${url}: ${r.status}`);
  return r.json();
}

export async function loadIndex() {
  if (!mem.index) mem.index = await getJSON('data/index.json');
  return mem.index;
}
export async function loadArt() {
  if (!mem.art) mem.art = await getJSON('data/art.json').catch(() => ({ meta: {}, books: {} }));
  return mem.art;
}
export async function loadMoods() {
  if (!mem.moods) mem.moods = await getJSON('data/moods.json');
  return mem.moods;
}
export async function loadPrayers() {
  if (!mem.prayers) mem.prayers = await getJSON('data/prayers.json');
  return mem.prayers;
}
export async function loadRosary() {
  if (!mem.rosary) mem.rosary = await getJSON('data/rosary.json');
  return mem.rosary;
}

export async function loadBook(id) {
  if (mem.books.has(id)) {
    const b = mem.books.get(id);           // refresh LRU position
    mem.books.delete(id); mem.books.set(id, b);
    return b;
  }
  const b = await getJSON(`data/books/${id}.json`);
  mem.books.set(id, b);
  if (mem.books.size > BOOK_CACHE_MAX) mem.books.delete(mem.books.keys().next().value);
  return b;
}

export function bookMeta(id) {
  return (mem.index || []).find(b => b.id === id) || null;
}

// ————— Psalm numbering (DRC/Septuagint vs modern/Hebrew) —————

export function modernPsalm(n) {
  if (n <= 8 || n >= 148) return String(n);
  if (n === 9) return '9–10';
  if (n <= 112) return String(n + 1);
  if (n === 113) return '114–115';
  if (n === 114 || n === 115) return '116';
  if (n <= 145) return String(n + 1);
  return '147';
}

// "Psalm 22 (23)" / "Genesis 4"
export function chapterLabel(meta, ch) {
  if (meta.id === 'psalms') return `Psalm ${ch} (${modernPsalm(ch)})`;
  return `${meta.name} ${ch}`;
}

// citation for copying: "Psalms 22 (23):1–3" / "John 3:16"
export function citation(meta, ch, v1, v2) {
  const base = meta.id === 'psalms' ? `Psalm ${ch} (${modernPsalm(ch)})` : `${meta.name} ${ch}`;
  const vs = v2 && v2 !== v1 ? `${v1}–${v2}` : `${v1}`;
  return `${base}:${vs}`;
}

// ————— persisted state —————

const K = k => `lumen:${k}`;
export const store = {
  get(k, fallback = null) {
    try { const v = localStorage.getItem(K(k)); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem(K(k), JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(K(k)); } catch {} },
};

export function markChapterRead(bookId, ch) {
  const read = store.get('read', {});
  const set = new Set(read[bookId] || []);
  set.add(ch);
  read[bookId] = [...set];
  store.set('read', read);
}
export function chaptersRead(bookId) {
  const read = store.get('read', {});
  return new Set(read[bookId] || []);
}

export function savePosition(bookId, ch, scrollRatio) {
  store.set('pos', { book: bookId, ch, scroll: scrollRatio || 0, t: Date.now() });
}
export function lastPosition() { return store.get('pos'); }
