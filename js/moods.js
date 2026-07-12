// "How I Feel" — curated passages for the heart's seasons.

import { loadMoods, loadBook, bookMeta, loadIndex } from './bible.js';
import { el, setTitle, showBack } from './ui.js';

export async function viewMoods(view) {
  const moods = await loadMoods();
  setTitle('How I Feel');
  showBack(null);
  view.innerHTML = '';

  const intro = el('div', 'page-intro');
  intro.innerHTML = `<h1>How is your heart today?</h1>
    <p>Choose what you carry, and let Scripture answer.</p>`;
  view.append(intro);

  const grid = el('div', 'mood-grid');
  for (const m of moods.moods) {
    const card = el('button', 'mood-card');
    card.innerHTML = `<div class="m-label">${m.label}</div><div class="m-sub">${m.sub}</div>`;
    card.onclick = () => { location.hash = `#/feel/${m.id}`; };
    grid.append(card);
  }
  view.append(grid);
}

export async function viewMood(view, moodId) {
  const [moods] = await Promise.all([loadMoods(), loadIndex()]);
  const mood = moods.moods.find(m => m.id === moodId);
  if (!mood) { location.hash = '#/feel'; return; }
  setTitle(mood.label);
  showBack('#/feel');
  view.innerHTML = '';

  const intro = el('div', 'page-intro');
  intro.innerHTML = `<h1>${mood.label}</h1><p>${mood.intro}</p>`;
  view.append(intro);

  for (const p of mood.passages) {
    const card = el('div', 'passage-card');
    card.innerHTML = `<div class="p-ref">${p.ref}</div>
      <div class="p-note">${p.note}</div>
      <div class="p-excerpt">…</div>`;
    const btn = el('button', 'p-open');
    btn.textContent = 'Open in the reader →';
    btn.onclick = () => {
      location.hash = `#/read/${p.book}/${p.ch}?v=${p.v1}${p.v2 && p.v2 !== p.v1 ? '-' + p.v2 : ''}`;
    };
    card.append(btn);
    view.append(card);

    // fill excerpt asynchronously from the actual DRC text
    loadBook(p.book).then(book => {
      const verses = book.chapters[p.ch - 1];
      const upto = Math.min(p.v2 || p.v1, p.v1 + 2, verses.length);
      const text = verses.slice(p.v1 - 1, upto).join(' ');
      card.querySelector('.p-excerpt').textContent = '“' + text + '”';
    }).catch(() => {
      card.querySelector('.p-excerpt').textContent = '';
    });
  }
}
