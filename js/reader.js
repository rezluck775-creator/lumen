// Lumen reader: book picker, chapter grid, reading view.

import {
  loadIndex, loadArt, loadBook, bookMeta, chapterLabel, citation, modernPsalm,
  markChapterRead, chaptersRead, savePosition, lastPosition,
} from './bible.js';
import { el, setTitle, showBack, toast } from './ui.js';

// ————— book picker —————

export async function viewBooks(view) {
  const [index] = await Promise.all([loadIndex(), loadArt()]);
  setTitle('Lumen');
  showBack(null);
  view.innerHTML = '';

  const pos = lastPosition();
  if (pos && bookMeta(pos.book)) {
    const meta = bookMeta(pos.book);
    const card = el('button', 'continue-card');
    card.innerHTML = `<span class="cc-label">Continue reading</span>
      <div class="cc-ref">${chapterLabel(meta, pos.ch)}</div>
      <span class="cc-arrow">→</span>`;
    card.onclick = () => { location.hash = `#/read/${pos.book}/${pos.ch}?resume=1`; };
    view.append(card);
  }

  for (const t of ['ot', 'nt']) {
    const h = el('div', 'testament-h');
    h.textContent = t === 'ot' ? 'The Old Testament' : 'The New Testament';
    view.append(h);
    const list = el('div', 'book-list');
    for (const b of index.filter(x => x.testament === t)) {
      const read = chaptersRead(b.id).size;
      const item = el('button', 'book-item');
      item.innerHTML = `<span class="b-name">${b.name}</span>` +
        (b.modern ? `<span class="b-modern">${b.modern}</span>` : '') +
        (b.deutero ? `<span class="b-deut">Deuterocanon</span>` : '') +
        (read ? `<span class="b-progress"><i style="width:${Math.round(100 * read / b.chapters)}%"></i></span>` : '');
      item.onclick = () => { location.hash = `#/read/${b.id}`; };
      list.append(item);
    }
    view.append(list);
  }
}

// ————— chapter grid —————

function artFigure(art, bookId, cls = 'book-art') {
  const artId = art.books[bookId];
  if (!artId || !art.meta[artId]) return null;
  const m = art.meta[artId];
  const fig = el('figure', cls);
  fig.innerHTML = `<img src="art/${artId}.webp" alt="${m.title}" loading="lazy">
    <figcaption>${m.title} — ${m.artist}, ${m.year}</figcaption>`;
  return fig;
}

export async function viewChapters(view, bookId) {
  const [index, art] = await Promise.all([loadIndex(), loadArt()]);
  const meta = bookMeta(bookId);
  if (!meta) { location.hash = '#/read'; return; }
  setTitle(meta.name);
  showBack('#/read');
  view.innerHTML = '';

  const fig = artFigure(art, bookId);
  if (fig) view.append(fig);

  const head = el('div', 'book-head');
  head.innerHTML = `<h1>${meta.name}</h1>` +
    (meta.modern ? `<div class="bh-modern">${meta.modern}</div>` : '') +
    `<div class="bh-meta">${meta.chapters} ${meta.id === 'psalms' ? 'psalms' : meta.chapters === 1 ? 'chapter' : 'chapters'}${meta.deutero ? ' · Deuterocanonical' : ''}</div>`;
  view.append(head);
  view.append(Object.assign(el('div', 'rule-orn'), { textContent: '✦ ✦ ✦' }));

  const read = chaptersRead(bookId);
  const grid = el('div', 'chapter-grid' + (meta.id === 'psalms' ? ' psalm-grid' : ''));
  for (let c = 1; c <= meta.chapters; c++) {
    const cell = el('button', 'ch-cell' + (read.has(c) ? ' read' : ''));
    if (meta.id === 'psalms') cell.innerHTML = `${c}<small>(${modernPsalm(c)})</small>`;
    else cell.textContent = c;
    cell.onclick = () => { location.hash = `#/read/${bookId}/${c}`; };
    grid.append(cell);
  }
  view.append(grid);
}

// ————— reading view —————

const selected = new Set();
let selCtx = null; // {bookId, ch}

function updateCopybar(meta, ch, verses) {
  const bar = document.getElementById('copybar');
  if (!selected.size) { bar.hidden = true; return; }
  const vs = [...selected].sort((a, b) => a - b);
  const contiguous = vs[vs.length - 1] - vs[0] === vs.length - 1;
  const ref = citation(meta, ch, vs[0], contiguous ? vs[vs.length - 1] : null) +
    (contiguous ? '' : ' (selection)');
  bar.hidden = false;
  document.getElementById('copybar-ref').textContent = ref;
  document.getElementById('copybar-copy').onclick = async () => {
    const text = vs.map(v => verses[v - 1]).join(' ') + `\n— ${citation(meta, ch, vs[0], contiguous ? vs[vs.length - 1] : null)}, DRC`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.append(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    toast('Copied ' + citation(meta, ch, vs[0], contiguous ? vs[vs.length - 1] : null));
    clearSelection();
  };
  document.getElementById('copybar-clear').onclick = clearSelection;
}

export function clearSelection() {
  selected.clear();
  document.querySelectorAll('.verse.sel').forEach(n => n.classList.remove('sel'));
  document.getElementById('copybar').hidden = true;
}

let saveTimer = null;

export async function viewReading(view, bookId, ch, params) {
  const [index, art] = await Promise.all([loadIndex(), loadArt()]);
  const meta = bookMeta(bookId);
  if (!meta || !(ch >= 1 && ch <= meta.chapters)) { location.hash = '#/read'; return; }
  const book = await loadBook(bookId);
  const verses = book.chapters[ch - 1];

  setTitle(chapterLabel(meta, ch));
  showBack(`#/read/${bookId}`);
  view.innerHTML = '';
  if (selCtx && (selCtx.bookId !== bookId || selCtx.ch !== ch)) clearSelection();
  selCtx = { bookId, ch };

  const wrap = el('div', 'reading');

  if (ch === 1) {
    const fig = artFigure(art, bookId);
    if (fig) wrap.append(fig);
  }

  const kicker = el('div', 'chapter-kicker');
  kicker.textContent = meta.name + (meta.modern ? ` · ${meta.modern}` : '');
  const num = el('div', 'chapter-num');
  num.textContent = meta.id === 'psalms' ? `Psalm ${ch} (${modernPsalm(ch)})` : `Chapter ${ch}`;
  const readCount = chaptersRead(bookId).size;
  const prog = el('div', 'chapter-progress');
  prog.textContent = `${ch} of ${meta.chapters} · ${Math.round(100 * Math.max(readCount, 1) / meta.chapters)}% of ${meta.name} visited`;
  wrap.append(kicker, num, prog);

  const vwrap = el('div', 'verses');
  verses.forEach((text, i) => {
    const p = el('p', 'verse');
    p.dataset.v = i + 1;
    p.innerHTML = `<span class="vn">${i + 1}</span>`;
    p.append(document.createTextNode(text));
    p.onclick = () => {
      const v = i + 1;
      if (selected.has(v)) { selected.delete(v); p.classList.remove('sel'); }
      else { selected.add(v); p.classList.add('sel'); }
      updateCopybar(meta, ch, verses);
    };
    vwrap.append(p);
  });
  wrap.append(vwrap);

  // prev / next chapter
  const nav = el('div', 'ch-nav');
  const prev = el('button'); prev.innerHTML = '‹ ' + (ch > 1 ? chapterLabel(meta, ch - 1) : 'Previous');
  const orn = el('span', 'orn'); orn.textContent = '✦';
  const next = el('button'); next.innerHTML = (ch < meta.chapters ? chapterLabel(meta, ch + 1) : 'Next') + ' ›';
  prev.disabled = ch <= 1; next.disabled = ch >= meta.chapters;
  prev.onclick = () => { location.hash = `#/read/${bookId}/${ch - 1}`; };
  next.onclick = () => { location.hash = `#/read/${bookId}/${ch + 1}`; };
  nav.append(prev, orn, next);
  wrap.append(nav);

  view.append(wrap);

  markChapterRead(bookId, ch);
  savePosition(bookId, ch, 0);

  // restore scroll or jump to deep-linked verse
  const vparam = params.get('v');
  if (vparam) {
    const [v1, v2] = vparam.split('-').map(Number);
    scrollTo(0, 0);
    // wait for the view's entry animation before scrolling (mid-animation
    // scrolling paints incorrectly on some engines)
    setTimeout(() => {
      const target = vwrap.querySelector(`[data-v="${v1}"]`);
      if (target) {
        const r = target.getBoundingClientRect();
        scrollTo(0, Math.max(0, scrollY + r.top - innerHeight / 2 + r.height / 2));
        for (let v = v1; v <= (v2 || v1); v++) {
          vwrap.querySelector(`[data-v="${v}"]`)?.classList.add('flash');
        }
      }
    }, 320);
  } else if (params.get('resume')) {
    const pos = lastPosition();
    if (pos && pos.book === bookId && pos.ch === ch && pos.scroll > 0) {
      setTimeout(() => {
        const h = document.documentElement.scrollHeight - innerHeight;
        scrollTo(0, pos.scroll * h);
      }, 320);
    }
  } else {
    scrollTo(0, 0);
  }

  // persist scroll position (throttled)
  clearInterval(saveTimer);
  saveTimer = setInterval(() => {
    if (!location.hash.startsWith(`#/read/${bookId}/${ch}`)) { clearInterval(saveTimer); return; }
    const h = document.documentElement.scrollHeight - innerHeight;
    savePosition(bookId, ch, h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0);
  }, 1500);
}

// ————— swipe gestures (chapter navigation) —————

export function initSwipe() {
  let sx = 0, sy = 0, st = 0, tracking = false;
  addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { tracking = false; return; }
    const m = location.hash.match(/^#\/read\/([\w-]+)\/(\d+)/);
    tracking = !!m;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const m = location.hash.match(/^#\/read\/([\w-]+)\/(\d+)/);
    if (!m) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Date.now() - st > 600 || Math.abs(dx) < 70 || Math.abs(dy) > 80) return;
    if (getSelection()?.toString()) return;
    const meta = bookMeta(m[1]);
    const ch = Number(m[2]);
    if (dx < 0 && ch < meta.chapters) location.hash = `#/read/${m[1]}/${ch + 1}`;
    if (dx > 0 && ch > 1) location.hash = `#/read/${m[1]}/${ch - 1}`;
  }, { passive: true });
}
