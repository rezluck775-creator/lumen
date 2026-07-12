// The Holy Rosary — interactive bead walkthrough — and common prayers.

import { loadRosary, loadPrayers, loadArt, loadBook, bookMeta, loadIndex, citation, store } from './bible.js';
import { el, setTitle, showBack } from './ui.js';

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];

function prayerText(prayers, id) {
  return prayers.prayers.find(p => p.id === id)?.text || '';
}

// ————— rosary home —————

export async function viewRosaryHome(view) {
  const [rosary, art] = await Promise.all([loadRosary(), loadArt()]);
  setTitle('The Holy Rosary');
  showBack(null);
  view.innerHTML = '';

  if (art.meta['madonna-rosary']) {
    const hero = el('figure', 'rosary-hero book-art');
    const m = art.meta['madonna-rosary'];
    hero.innerHTML = `<img src="art/madonna-rosary.webp" alt="${m.title}">
      <figcaption>${m.title} — ${m.artist}, ${m.year}</figcaption>`;
    view.append(hero);
  }

  const todayId = rosary.days[String(new Date().getDay())];
  const todaySet = rosary.sets.find(s => s.id === todayId);
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const line = el('p', 'today-line');
  line.textContent = `Today is ${weekday} — the Church prays ${todaySet.name}.`;
  view.append(line);

  const saved = store.get('rosary');
  if (saved && rosary.sets.find(s => s.id === saved.set)) {
    const s = rosary.sets.find(x => x.id === saved.set);
    const card = el('div', 'passage-card resume-card');
    card.innerHTML = `<div class="p-ref">A Rosary awaits</div>
      <div class="p-note">You paused partway through ${s.name}. Our Lady is patient.</div>
      <div class="rc-actions"><button class="rc-resume">Continue praying</button>
      <button class="rc-discard">Start over</button></div>`;
    card.querySelector('.rc-resume').onclick = () => { location.hash = `#/rosary/${saved.set}`; };
    card.querySelector('.rc-discard').onclick = () => { store.del('rosary'); viewRosaryHome(view); };
    view.append(card);
  }

  const grid = el('div', 'set-grid');
  for (const s of rosary.sets) {
    const card = el('button', 'set-card' + (s.id === todayId ? ' today' : ''));
    card.innerHTML = `<div class="s-name">${s.name}</div><div class="s-days">${s.days}</div>` +
      (s.id === todayId ? `<div class="s-today-tag">Today's mysteries</div>` : '');
    card.onclick = () => {
      const sv = store.get('rosary');
      if (!sv || sv.set !== s.id) store.set('rosary', { set: s.id, idx: 0 });
      location.hash = `#/rosary/${s.id}`;
    };
    grid.append(card);
  }
  view.append(grid);
}

// ————— step builder —————

async function buildSteps(set, rosary, prayers) {
  const [index] = [await loadIndex()];
  const sign = prayerText(prayers, 'sign-of-the-cross');
  const our = prayerText(prayers, 'our-father');
  const hail = prayerText(prayers, 'hail-mary');
  const glory = prayerText(prayers, 'glory-be');
  const fatima = prayerText(prayers, 'fatima-prayer');
  const kind = set.name.replace('The ', '').replace(' Mysteries', '');

  // preload scripture for the five mysteries
  const scriptures = [];
  for (const m of set.mysteries) {
    const book = await loadBook(m.book);
    const verses = book.chapters[m.ch - 1].slice(m.v1 - 1, m.v2);
    scriptures.push({ text: verses.join(' '), cite: citation(bookMeta(m.book), m.ch, m.v1, m.v2) + ' (DRC)' });
  }

  const steps = [];
  steps.push({ kicker: 'Begin', title: 'The Sign of the Cross', prayer: sign });
  steps.push({ kicker: 'Begin', title: "The Apostles' Creed", prayer: prayerText(prayers, 'apostles-creed') });
  steps.push({ kicker: 'Begin', title: 'The Our Father', prayer: our });
  const intentions = ['for the virtue of faith', 'for the virtue of hope', 'for the virtue of charity'];
  intentions.forEach((intent, i) => {
    steps.push({ kicker: `Hail Mary ${intent}`, title: 'Hail Mary', prayer: hail, beads: { n: i + 1, of: 3 } });
  });
  steps.push({ kicker: 'Begin', title: 'The Glory Be', prayer: glory });

  set.mysteries.forEach((m, d) => {
    const kicker = `${ORDINALS[d]} ${kind} Mystery`;
    steps.push({
      kicker, title: m.name, fruit: `Fruit of the mystery: ${m.fruit}`,
      scripture: scriptures[d], art: m.art, announce: true,
    });
    steps.push({ kicker: `${kicker} · ${m.name}`, title: 'The Our Father', prayer: our, art: m.art });
    for (let i = 1; i <= 10; i++) {
      steps.push({ kicker: `${kicker} · ${m.name}`, title: 'Hail Mary', prayer: hail, beads: { n: i, of: 10 }, art: m.art });
    }
    steps.push({ kicker: `${kicker} · ${m.name}`, title: 'The Glory Be', prayer: glory, art: m.art });
    steps.push({ kicker: `${kicker} · ${m.name}`, title: 'The Fatima Prayer', prayer: fatima, art: m.art });
  });

  steps.push({ kicker: 'Conclusion', title: 'Hail, Holy Queen', prayer: prayerText(prayers, 'hail-holy-queen') });
  steps.push({ kicker: 'Conclusion', title: 'Closing Prayer', prayer: rosary.closingPrayer });
  steps.push({ kicker: 'Conclusion', title: 'The Sign of the Cross', prayer: sign });
  return steps;
}

// ————— praying view —————

export async function viewRosarySet(view, setId) {
  const [rosary, prayers, art] = await Promise.all([loadRosary(), loadPrayers(), loadArt()]);
  const set = rosary.sets.find(s => s.id === setId);
  if (!set) { location.hash = '#/rosary'; return; }
  setTitle(set.name);
  showBack('#/rosary');

  const steps = await buildSteps(set, rosary, prayers);
  let saved = store.get('rosary');
  if (!saved || saved.set !== setId) saved = { set: setId, idx: 0 };
  let idx = Math.min(saved.idx, steps.length - 1);

  view.innerHTML = '';
  const wrap = el('div', 'rosary-step');
  view.append(wrap);

  function render() {
    store.set('rosary', { set: setId, idx });
    const s = steps[idx];
    wrap.innerHTML = '';

    const setTitleEl = el('div', 'rs-set-title');
    setTitleEl.textContent = `${set.name} · ${idx + 1} of ${steps.length}`;
    const bar = el('div', 'rs-overall');
    bar.innerHTML = `<i style="width:${Math.round(100 * (idx + 1) / steps.length)}%"></i>`;
    wrap.append(setTitleEl, bar);

    if (s.art && art.meta[s.art] && (s.announce || s.title === 'The Our Father')) {
      const m = art.meta[s.art];
      const fig = el('figure', 'rs-art');
      fig.innerHTML = `<img src="art/${s.art}.webp" alt="${m.title}">
        <figcaption>${m.title} — ${m.artist}, ${m.year}</figcaption>`;
      wrap.append(fig);
    }

    const card = el('div', 'rs-card');
    let inner = `<div class="rs-kicker">${s.kicker}</div><div class="rs-title">${s.title}</div>`;
    if (s.fruit) inner += `<div class="rs-fruit">${s.fruit}</div>`;
    if (s.scripture) inner += `<div class="rs-scripture">“${s.scripture.text}”<cite>— ${s.scripture.cite}</cite></div>`;
    if (s.prayer) inner += `<div class="rs-prayer">${s.prayer}</div>`;
    if (s.beads) {
      inner += `<div class="rs-beads">` +
        Array.from({ length: s.beads.of }, (_, i) => `<i class="${i < s.beads.n ? 'done' : ''}"></i>`).join('') +
        `</div>`;
    }
    card.innerHTML = inner;
    wrap.append(card);

    const hint = el('div', 'rs-tap-hint');
    hint.textContent = idx === steps.length - 1 ? 'Tap to finish' : 'Tap the card to continue';
    wrap.append(hint);

    const controls = el('div', 'rs-controls');
    const back = el('button'); back.textContent = '‹ Step back';
    back.disabled = idx === 0;
    back.onclick = e => { e.stopPropagation(); if (idx > 0) { idx--; render(); } };
    const leave = el('button'); leave.textContent = 'Set down for now';
    leave.onclick = e => { e.stopPropagation(); location.hash = '#/rosary'; };
    controls.append(back, leave);
    wrap.append(controls);

    card.onclick = () => {
      if (idx < steps.length - 1) { idx++; render(); scrollTo(0, 0); }
      else finish();
    };
  }

  function finish() {
    store.del('rosary');
    wrap.innerHTML = '';
    const done = el('div', 'rs-card');
    done.innerHTML = `<div class="rs-kicker">${set.name}</div>
      <div class="rs-title">The Rosary is complete</div>
      <div class="rs-fruit">May its fruits remain with you today.</div>
      <div class="rule-orn">✦ ✦ ✦</div>`;
    const back = el('button', 'p-open');
    back.textContent = 'Return';
    back.onclick = () => { location.hash = '#/rosary'; };
    done.append(back);
    wrap.append(done);
  }

  render();
}

// ————— prayers —————

export async function viewPrayers(view) {
  const prayers = await loadPrayers();
  setTitle('Prayers');
  showBack(null);
  view.innerHTML = '';

  const intro = el('div', 'page-intro');
  intro.innerHTML = `<h1>Common Prayers</h1><p>The prayers every Catholic carries — tap one to open it.</p>`;
  view.append(intro);

  for (const p of prayers.prayers) {
    const item = el('div', 'prayer-item');
    const head = el('button', 'pr-head');
    head.innerHTML = `<span>${p.name}</span><span class="chev">›</span>`;
    const body = el('div', 'pr-body');
    body.textContent = p.text;
    body.innerHTML = body.innerHTML.replace(/℣\./g, '<span class="vr">℣.</span>').replace(/℟\./g, '<span class="vr">℟.</span>');
    head.onclick = () => item.classList.toggle('open');
    item.append(head, body);
    view.append(item);
  }
}
