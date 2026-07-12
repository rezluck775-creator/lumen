// Lumen — boot, router, chrome.

import { store } from './bible.js';
import { setActiveTab } from './ui.js';
import { viewBooks, viewChapters, viewReading, initSwipe, clearSelection } from './reader.js';
import { viewMoods, viewMood } from './moods.js';
import { viewRosaryHome, viewRosarySet, viewPrayers } from './rosary.js';

const THEME_COLORS = { sepia: '#f3ead8', light: '#fbfaf6', dark: '#16130e' };

// ————— appearance —————

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = THEME_COLORS[theme];
  document.querySelectorAll('.theme-chip').forEach(c =>
    c.classList.toggle('active', c.dataset.themePick === theme));
  store.set('theme', theme);
}
function applyFontSize(px) {
  document.documentElement.style.setProperty('--fs', px + 'px');
  store.set('fs', px);
}

function initSettings() {
  const pop = document.getElementById('settings');
  const scrim = document.getElementById('scrim');
  const open = show => { pop.hidden = !show; scrim.hidden = !show; };
  document.getElementById('btn-settings').onclick = () => open(pop.hidden);
  scrim.onclick = () => open(false);
  document.querySelectorAll('.theme-chip').forEach(c => {
    c.onclick = () => applyTheme(c.dataset.themePick);
  });
  const slider = document.getElementById('fs-slider');
  slider.value = store.get('fs', 21);
  slider.oninput = () => applyFontSize(Number(slider.value));
}

// ————— router —————

const view = document.getElementById('view');
let routing = false;

async function route() {
  if (routing) return;
  routing = true;
  try {
    document.getElementById('settings').hidden = true;
    document.getElementById('scrim').hidden = true;
    const hash = location.hash || '#/read';
    const [path, query] = hash.slice(2).split('?');
    const params = new URLSearchParams(query || '');
    const seg = path.split('/').filter(Boolean);

    if (!seg.length || seg[0] === 'read') {
      setActiveTab('read');
      if (seg.length >= 3) await viewReading(view, seg[1], Number(seg[2]), params);
      else if (seg.length === 2) await viewChapters(view, seg[1]);
      else await viewBooks(view);
      if (seg.length < 3) document.getElementById('copybar').hidden = true;
    } else if (seg[0] === 'feel') {
      setActiveTab('feel');
      document.getElementById('copybar').hidden = true;
      if (seg.length >= 2) await viewMood(view, seg[1]);
      else await viewMoods(view);
    } else if (seg[0] === 'rosary') {
      setActiveTab('rosary');
      document.getElementById('copybar').hidden = true;
      if (seg.length >= 2) await viewRosarySet(view, seg[1]);
      else await viewRosaryHome(view);
    } else if (seg[0] === 'prayers') {
      setActiveTab('prayers');
      document.getElementById('copybar').hidden = true;
      await viewPrayers(view);
    } else {
      location.hash = '#/read';
    }
    if (!location.hash.match(/^#\/read\/[\w-]+\/\d+/)) scrollTo(0, 0);
  } catch (err) {
    view.innerHTML = `<div class="page-intro"><h1>Something went astray</h1>
      <p>${String(err.message || err)}</p></div>`;
  } finally {
    routing = false;
  }
}

function initTabs() {
  document.querySelectorAll('.tab').forEach(t => {
    t.onclick = () => {
      clearSelection();
      location.hash = '#/' + t.dataset.tab;
    };
  });
}

// ————— boot —————

applyTheme(store.get('theme', 'sepia'));
applyFontSize(store.get('fs', 21));
initSettings();
initTabs();
initSwipe();
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
