// Small shared UI helpers.

export function el(tag, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  return n;
}

export function setTitle(text, sub) {
  const t = document.getElementById('tb-title');
  t.innerHTML = '';
  t.append(document.createTextNode(text));
  if (sub) {
    const s = el('span', 'tb-sub');
    s.textContent = ' · ' + sub;
    t.append(s);
  }
}

export function showBack(hash) {
  const b = document.getElementById('btn-back');
  if (hash) {
    b.hidden = false;
    b.onclick = () => { location.hash = hash; };
  } else {
    b.hidden = true;
    b.onclick = null;
  }
}

let toastTimer = null;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2000);
}

export function setActiveTab(name) {
  document.querySelectorAll('.tab').forEach(t =>
    t.classList.toggle('active', t.dataset.tab === name));
}
