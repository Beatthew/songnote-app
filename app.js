/* Songnote – dalonként egy szabad vászon szöveggel és dobkottával. Minden a készüléken tárolódik (localStorage). */
const $ = id => document.getElementById(id);
const KEY = 'songnote.v1';
const STAGE = 360;                 // a vászon szélessége saját egységben; minden pozíció ebben értendő, így minden kijelzőn ugyanúgy áll
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- tárolás ----------
   songs: [{ id, title, items: [{ id, type:'text', text, x, y, s } | { id, type:'drum', beats, x, y, s }] }]
   A tömb sorrendje a lista sorrendje. */
let songs = [];
try {
  const data = JSON.parse(localStorage.getItem(KEY));
  if (data && Array.isArray(data.songs)) songs = data.songs;
} catch {
  try { localStorage.setItem(KEY + '.serult-' + Date.now(), localStorage.getItem(KEY)); } catch { /* nincs mit menteni */ }
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ songs })); return true; }
  catch { toast('Nem sikerült menteni: betelt vagy le van tiltva a tárhely.'); return false; }
}
window.addEventListener('storage', e => {            // másik lapon módosult
  if (e.key !== KEY || !e.newValue) return;
  songs = JSON.parse(e.newValue).songs;
  if (!comp) route();
});

let toastTimer;
function toast(msg, action, fn) {
  const [span, btn] = $('toast').children;
  span.textContent = msg;
  btn.hidden = !action;
  btn.textContent = action || '';
  btn.onclick = () => { $('toast').hidden = true; fn(); };
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

/* görgetés húzás közben: ugyanakkora sebesség 60 és 120 Hz-es kijelzőn is */
let lastFrame = 0;
function frameStep(now, speed) { const dt = Math.min(32, now - lastFrame); lastFrame = now; return Math.max(1, Math.round(speed * dt / 1000)); }

/* ---------- navigáció: #dal/<id> vagy lista ---------- */
let song = null;
const goList = () => { location.hash = ''; };
function route() {
  if (comp) commit();
  leaveSong();
  const id = (location.hash.match(/^#dal\/(.+)$/) || [])[1];
  song = songs.find(s => s.id === id) || null;
  $('listView').hidden = !!song;
  $('noteView').hidden = !song;
  song ? showSong() : renderList();
}
window.addEventListener('hashchange', route);
function leaveSong() {                               // az üresen hagyott új dal nem marad a listában
  if (!song || song.title.trim() || song.items.length) return;
  songs = songs.filter(s => s !== song);
  persist();
}

/* ---------- lista ---------- */
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const titleOf = s => s.title.trim() || 'Cím nélkül';
const textOf = s => s.items.filter(i => i.type === 'text').map(i => i.text).join(' · ').replace(/\s+/g, ' ');
const GRAB = '<svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg>';

function renderList() {
  const q = fold($('search').value.trim()), ol = $('songs');
  const hits = songs.filter(s => !q || fold(s.title + ' ' + textOf(s)).includes(q));
  ol.replaceChildren(...hits.map(s => {
    const li = document.createElement('li');
    li.dataset.id = s.id;
    li.innerHTML = `<button class="open"><span class="num"></span><span><b></b><small></small></span></button>` +
      (q ? '' : `<button class="grab" aria-label="Áthelyezés (fel és le nyíllal is)">${GRAB}</button>`);
    li.querySelector('.num').textContent = songs.indexOf(s) + 1;
    li.querySelector('b').textContent = titleOf(s);
    li.querySelector('small').textContent = textOf(s) || (s.items.length ? 'Kotta' : 'Üres jegyzet');
    return li;
  }));
  $('listEmpty').hidden = hits.length > 0;
  $('listEmpty').textContent = songs.length ? 'Nincs ilyen dal.' : 'Még nincs dalod. Az Új dal gombbal kezdheted el a listát.';
}
$('search').oninput = renderList;
$('search').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('addSong').onclick = () => {
  const s = { id: uid(), title: '', items: [] };
  songs.push(s);
  if (!persist()) { songs.pop(); return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  $('search').value = '';
  history.pushState(null, '', '#dal/' + s.id);       // azonnal, hogy a billentyűzet iOS-en is feljöjjön
  route();
  $('title').focus();
};
$('songs').onclick = e => {
  const b = e.target.closest('.open');
  if (b) location.hash = 'dal/' + b.parentNode.dataset.id;
};

/* sorrend: a sor a fogantyújánál húzható */
let row = null;
function saveOrder() {
  const ids = [...$('songs').children].map(li => li.dataset.id);
  songs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  persist();
  [...$('songs').children].forEach((li, i) => { li.querySelector('.num').textContent = i + 1; });
}
$('songs').addEventListener('pointerdown', e => {
  const h = e.target.closest('.grab');
  if (!h || row || e.button) return;
  const li = h.parentNode;
  row = { li, id: e.pointerId, y: e.clientY, off: e.clientY - li.getBoundingClientRect().top };
  li.classList.add('drag');
  requestAnimationFrame(rowFrame);
});
function rowFrame(now) {
  if (!row) return;
  const step = frameStep(now, 480);
  const ol = $('songs'), { li } = row, box = ol.getBoundingClientRect();
  if (row.y < box.top + 40) ol.scrollTop -= step;
  else if (row.y > innerHeight - 60) ol.scrollTop += step;
  li.style.transform = '';
  const mid = row.y - row.off + li.offsetHeight / 2;
  for (let p; (p = li.previousElementSibling) && mid < p.getBoundingClientRect().top + p.offsetHeight / 2;) p.before(li);
  for (let n; (n = li.nextElementSibling) && mid > n.getBoundingClientRect().top + n.offsetHeight / 2;) n.after(li);
  li.style.transform = `translateY(${row.y - row.off - li.getBoundingClientRect().top}px)`;
  requestAnimationFrame(rowFrame);
}
window.addEventListener('pointermove', e => { if (row && e.pointerId === row.id) row.y = e.clientY; });
const endRow = e => {
  if (!row || e.pointerId !== row.id) return;
  row.li.classList.remove('drag');
  row.li.style.transform = '';
  row = null;
  saveOrder();
};
window.addEventListener('pointerup', endRow);
window.addEventListener('pointercancel', endRow);
$('songs').addEventListener('keydown', e => {
  const h = e.target.closest('.grab');
  if (!h || !/^Arrow(Up|Down)$/.test(e.key)) return;
  e.preventDefault();
  const li = h.parentNode, to = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
  if (!to) return;
  e.key === 'ArrowUp' ? to.before(li) : to.after(li);
  h.focus();
  saveOrder();
});

/* ---------- jegyzet: fejléc ---------- */
function showSong() {
  $('title').value = song.title;
  selected = null;
  $('canvas').scrollTop = 0;
  renderStage();
}
$('title').oninput = () => { song.title = $('title').value; persist(); };
$('title').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('back').onclick = goList;
$('save').onclick = () => { if (persist()) goList(); };
$('delSong').onclick = () => {
  const s = song, at = songs.indexOf(s);
  songs.splice(at, 1);
  persist();
  song = null;
  goList();
  toast(`„${titleOf(s)}” törölve.`, 'Visszavonás', () => { songs.splice(at, 0, s); persist(); if (!song) renderList(); });
};

/* ---------- vászon ---------- */
let selected = null;                                 // az utoljára mozgatott / létrehozott elem: ezen látszik a méretező
const scale = () => $('canvas').clientWidth / STAGE;
const elOf = it => $('stage').querySelector(`[data-id="${it.id}"]`);

function place(it, el = elOf(it)) { el.style.transform = `translate(${it.x}px,${it.y}px) scale(${it.s})`; el.querySelector('.grip').style.transform = `scale(${1 / it.s})`; }
function itemEl(it) {
  const el = document.createElement('div');
  el.className = 'item';
  el.dataset.id = it.id;
  if (it.type === 'text') {
    const t = document.createElement('div');
    t.className = 'txt';
    t.textContent = it.text;
    el.append(t);
  } else {
    const d = Drums.draw(it.beats);
    el.innerHTML = d.svg;
    const w = Math.min(328, d.w * .8);
    el.firstChild.style.cssText = `width:${w}px;height:${w * d.h / d.w}px`;
  }
  const grip = document.createElement('div');
  grip.className = 'grip';
  el.append(grip);
  place(it, el);
  return el;
}
function renderStage() {
  $('stage').replaceChildren(...song.items.map(itemEl));
  $('hint').hidden = song.items.length > 0;
  select(selected);
  fitStage();
}
function select(it) {
  selected = it;
  $('stage').querySelectorAll('.sel').forEach(el => el.classList.remove('sel'));
  const el = it && elOf(it);
  if (el) el.classList.add('sel');
}
const sizeOf = it => { const el = elOf(it); return { w: el.offsetWidth * it.s, h: el.offsetHeight * it.s }; };
function fitStage() {                                // a vászon lefelé annyival hosszabb a legalsó elemnél, hogy legyen hova írni
  const k = scale(), view = $('canvas').clientHeight;
  $('stage').style.transform = `scale(${k})`;
  const low = Math.max(0, ...song.items.map(it => it.y + sizeOf(it).h));
  const h = Math.max(view, song.items.length ? low * k + Math.min(200, view / 3) : 0);
  $('stage').style.height = h / k + 'px';
  $('stage').style.marginBottom = h - h / k + 'px';  // a transform nem változtatja a görgethető magasságot
}
function keepIn(it) {
  const { w } = sizeOf(it);
  it.x = clamp(it.x, 32 - w, STAGE - 32);
  it.y = Math.max(4, it.y);
}
new ResizeObserver(() => { if (song) fitStage(); }).observe($('canvas'));
document.fonts && document.fonts.ready.then(() => { if (song) fitStage(); });

/* húzás = mozgatás · két ujj vagy a zöld pont = méretezés · koppintás = szerkesztés */
let g = null, suppressClick = false;
const toStage = p => {                               // képernyő → vászon-egység
  const r = $('canvas').getBoundingClientRect(), k = scale();
  return { x: (p.x - r.left) / k, y: (p.y - r.top + $('canvas').scrollTop) / k };
};
function rebase() {                                  // új ujj vagy elengedett ujj: a mozdulat innen folytatódik
  const pts = [...g.pts.values()].map(toStage), it = g.it;
  g.x = it.x; g.y = it.y; g.s = it.s;
  g.from = pts;
}
$('canvas').addEventListener('pointerdown', e => {
  if (e.button) return;
  if (g) {
    if (g.pts.size < 2 && !g.grip) { g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); g.moved = true; rebase(); }
    return;
  }
  suppressClick = false;
  const el = e.target.closest('.item');
  if (!el) return;
  const it = song.items.find(i => i.id === el.dataset.id);
  g = { it, el, grip: !!e.target.closest('.grip'), pts: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]), moved: false, sx: e.clientX, sy: e.clientY, old: { ...it } };
  rebase();
});
window.addEventListener('pointermove', e => {
  if (!g || !g.pts.has(e.pointerId)) return;
  g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!g.moved) {
    if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 6) return;
    g.moved = true;
  }
  if (!g.started) {
    g.started = true;
    select(g.it);
    g.el.classList.add('moving');
    if (!g.grip) $('trash').classList.add('on');
    requestAnimationFrame(edgeScroll);
  }
  applyGesture();
});
function applyGesture() {
  const { it } = g, pts = [...g.pts.values()].map(toStage), w0 = g.el.offsetWidth, h0 = g.el.offsetHeight;
  const minS = Math.min(1, 36 / Math.max(w0, h0)), size = s => clamp(s, Math.max(.3, minS), 5);
  if (g.grip) {                                      // a bal felső sarok a helyén marad
    const d = p => Math.max(1, (p.x - g.x) * w0 + (p.y - g.y) * h0);
    it.s = size(g.s * d(pts[0]) / d(g.from[0]));
  } else if (pts.length === 2) {
    const [a, b] = pts, [a0, b0] = g.from;
    it.s = size(g.s * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, Math.hypot(a0.x - b0.x, a0.y - b0.y)));
    const r = it.s / g.s;                            // a két ujj közti pont alatt marad
    it.x = (a.x + b.x) / 2 - ((a0.x + b0.x) / 2 - g.x) * r;
    it.y = (a.y + b.y) / 2 - ((a0.y + b0.y) / 2 - g.y) * r;
  } else {
    it.x = g.x + pts[0].x - g.from[0].x;
    it.y = g.y + pts[0].y - g.from[0].y;
  }
  keepIn(it);
  place(it, g.el);
  const t = $('trash').getBoundingClientRect(), p = [...g.pts.values()][0];
  g.hot = !g.grip && g.pts.size === 1 && Math.hypot(p.x - (t.left + t.width / 2), p.y - (t.top + t.height / 2)) < 46;
  $('trash').classList.toggle('hot', g.hot);
  g.el.classList.toggle('trashing', g.hot);
}
function edgeScroll(now) {                            // a vászon szélén a húzás görget
  if (!g) return;
  const step = frameStep(now, 320);
  const c = $('canvas'), r = c.getBoundingClientRect(), p = [...g.pts.values()][0];
  if (!g.hot && g.pts.size === 1) {
    const v = p.y > r.bottom - 36 ? step : p.y < r.top + 28 ? -step : 0;
    if (v) {
      if (v > 0) fitStage();
      const was = c.scrollTop;
      c.scrollTop += v;
      if (c.scrollTop !== was) applyGesture();
    }
  }
  requestAnimationFrame(edgeScroll);
}
const endGesture = e => {
  if (!g || !g.pts.has(e.pointerId)) return;
  g.pts.delete(e.pointerId);
  if (g.pts.size) return rebase();
  const { it, el, hot, old, moved } = g;
  g = null;
  suppressClick = moved;
  el.classList.remove('moving', 'trashing');
  $('trash').classList.remove('on', 'hot');
  if (!moved) return;
  if (hot) { Object.assign(it, old); removeItem(it); }
  persist();
  fitStage();
};
window.addEventListener('pointerup', endGesture);
window.addEventListener('pointercancel', endGesture);

function removeItem(it) {
  const s = song, at = s.items.indexOf(it);
  s.items.splice(at, 1);
  persist();
  renderStage();
  toast('Elem törölve.', 'Visszavonás', () => { s.items.splice(at, 0, it); persist(); if (song === s) renderStage(); });
}
$('canvas').addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; return; }
  const el = e.target.closest('.item');
  if (el) openComposer(song.items.find(i => i.id === el.dataset.id));
  else openComposer(null, toStage({ x: e.clientX, y: e.clientY }));
});

/* ---------- szerkesztő: szöveg- vagy kottabillentyűzet ---------- */
let comp = null;                                     // { it, at, mode, beats, sel (kijelölt negyed | null), undo }
const newBar = () => ['- -', '- -', '- -', '- -'];
const SUBS = [[1, '1/4', 'Negyed'], [2, '1/8', 'Nyolcad'], [3, '3', 'Triola'], [4, '1/16', 'Tizenhatod'], [6, '6', 'Szextola']];
$('subs').innerHTML = SUBS.map(([n, t, name]) => `<button data-n="${n}" aria-label="${name}">${t}</button>`).join('');
$('lens').innerHTML = [1, 2].map(n => `<button data-n="${n}">${n} ütem</button>`).join('');

function openComposer(it, at) {
  $('title').blur();
  comp = { it, at, mode: it ? it.type : 'text', beats: it && it.type === 'drum' ? [...it.beats] : newBar(), sel: null, undo: [] };
  $('text').value = it && it.type === 'text' ? it.text : '';
  $('grid').scrollLeft = 0;
  select(null);
  if (it) elOf(it).classList.add('editing');
  $('composer').hidden = false;
  $('hint').hidden = true;
  setMode(comp.mode);
  $('text').setSelectionRange($('text').value.length, $('text').value.length);
}
function setMode(mode) {
  comp.mode = mode;
  const drum = mode === 'drum';
  $('text').hidden = drum;
  $('preview').hidden = $('keys').hidden = !drum;
  $('modeText').classList.toggle('on', !drum); $('modeText').setAttribute('aria-pressed', !drum);
  $('modeDrum').classList.toggle('on', drum); $('modeDrum').setAttribute('aria-pressed', drum);
  if (drum) { $('text').blur(); renderDrums(); }
  else { $('text').focus({ preventScroll: true }); growText(); }
  fitComposer();
}
function growText() { const t = $('text'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
$('text').oninput = growText;
function fitComposer() {                             // a sáv mindig a telefon billentyűzete fölött ül
  if (!comp) return;
  const v = window.visualViewport;
  if (!v) return;
  $('composer').style.top = v.offsetTop + 'px';
  $('composer').style.height = v.height + 'px';
  growText();
}
if (window.visualViewport) ['resize', 'scroll'].forEach(t => visualViewport.addEventListener(t, fitComposer));

/* a sáv gombjai ne vegyék el a fókuszt, különben a billentyűzet ugrálna */
$('bar').addEventListener('pointerdown', e => e.preventDefault());
$('bar').addEventListener('mousedown', e => e.preventDefault());
$('modeText').onclick = () => setMode('text');
$('modeDrum').onclick = () => setMode('drum');
$('cancel').onclick = () => closeComposer();
$('done').onclick = () => commit();
$('work').onclick = e => { if (e.target === $('work')) commit(); };
document.addEventListener('keydown', e => {
  if (!comp) return;
  if (e.key === 'Escape') closeComposer();
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commit();
});

function closeComposer() {
  if (!comp) return;
  comp = null;
  $('text').blur();
  $('composer').hidden = true;
  $('hint').hidden = !song || song.items.length > 0;
  $('stage').querySelectorAll('.editing').forEach(el => el.classList.remove('editing'));
}
/* pipa: a szöveg és a kotta is a vászonra kerül, ha mindkettőbe írtál */
function commit() {
  const { it, at, beats } = comp;
  const got = [];
  const text = $('text').value.replace(/\s+$/, '');
  if (text.trim()) got.push({ type: 'text', text });
  if (!Drums.isEmpty(beats)) got.push({ type: 'drum', beats });
  closeComposer();
  if (it && !got.some(n => n.type === it.type)) {    // kiürítette
    if (!got.length) return removeItem(it);
    song.items.splice(song.items.indexOf(it), 1);
  }
  let below = null, last = null;
  got.forEach(n => {
    if (it && n.type === it.type) { Object.assign(it, n); last = it; return; }
    last = { id: uid(), ...n, x: 0, y: 0, s: 1, fresh: true };
    song.items.push(last);
  });
  selected = last;
  renderStage();
  got.length && song.items.filter(n => n.fresh).forEach(n => {
    delete n.fresh;
    const { w, h } = sizeOf(n);
    if (below || it) {
      const ref = below || (song.items.includes(it) ? { x: it.x, y: it.y + sizeOf(it).h + 14 } : { x: it.x, y: it.y });
      n.x = clamp(ref.x, 12, Math.max(12, STAGE - 12 - w)); n.y = ref.y;
    } else {
      n.x = clamp(at.x - w / 2, 12, Math.max(12, STAGE - 12 - w)); n.y = Math.max(8, at.y - h / 2);
    }
    below = { x: n.x, y: n.y + h + 14 };
    place(n);
  });
  persist();
  fitStage();
}
window.addEventListener('pagehide', () => { if (comp) commit(); });

/* ---------- kottabillentyűzet ---------- */
function edit(fn) {
  comp.undo.push(JSON.stringify(comp.beats));
  fn();
  renderDrums();
}
function renderDrums() {
  const { beats, sel } = comp;
  $('preview').innerHTML = Drums.draw(beats).svg;
  const n = beats.map(b => b.trim().split(/\s+/).length);
  const cur = sel === null ? (n.every(x => x === n[0]) ? n[0] : 0) : n[sel];
  [...$('subs').children].forEach(b => { b.classList.toggle('on', +b.dataset.n === cur); b.setAttribute('aria-pressed', +b.dataset.n === cur); });
  [...$('lens').children].forEach(b => { const on = +b.dataset.n * 4 === beats.length; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('undo').disabled = !comp.undo.length;

  let h = '<div class="col names"><span></span>' + Drums.INST.map(([, name]) => `<span>${name}</span>`).join('') + '</div>';
  beats.forEach((str, bi) => {
    const slots = Drums.parseBeat(str);
    h += `<div class="col beat${bi % 4 === 0 ? ' bar-start' : ''}"><button class="bh${sel === bi ? ' on' : ''}" data-head="${bi}" aria-pressed="${sel === bi}" aria-label="${bi + 1}. negyed kijelölése">${bi % 4 + 1}</button>`;
    Drums.INST.forEach(([ins, name]) => {
      h += '<div class="cells">' + slots.map((m, si) => {
        const mod = m.get(ins), on = mod !== undefined;
        const state = !on ? 'üres' : mod === '>' ? 'hangsúly' : mod === 'g' ? 'ghost' : 'hang';
        return `<button class="cell${on ? ' on' : ''}${mod === 'g' ? ' ghost' : ''}" data-b="${bi}" data-s="${si}" data-i="${ins}" aria-label="${name}, ${bi + 1}. negyed ${si + 1}/${slots.length}: ${state}">${mod === '>' ? '&gt;' : mod === 'g' ? '( )' : ''}</button>`;
      }).join('') + '</div>';
    });
    h += '</div>';
  });
  const left = $('grid').scrollLeft;
  $('grid').innerHTML = h;
  $('grid').scrollLeft = left;
}
$('grid').onclick = e => {
  const hd = e.target.closest('.bh'), c = e.target.closest('.cell');
  if (hd) { const b = +hd.dataset.head; comp.sel = comp.sel === b ? null : b; return renderDrums(); }
  if (!c) return;
  const { b, s, i } = c.dataset;
  edit(() => {
    const slots = Drums.parseBeat(comp.beats[b]), m = slots[s];
    if (!m.has(i)) m.set(i, '');
    else if (Drums.NEXT_MARK[m.get(i)]) m.set(i, Drums.NEXT_MARK[m.get(i)]);
    else m.delete(i);
    comp.beats[b] = Drums.serBeat(slots);
  });
  $('grid').querySelector(`[data-b="${b}"][data-s="${s}"][data-i="${i}"]`).focus({ preventScroll: true });
};
$('subs').onclick = e => {
  const b = e.target.closest('button');
  if (b) edit(() => { comp.beats = comp.beats.map((str, i) => comp.sel === null || comp.sel === i ? Drums.resample(str, +b.dataset.n) : str); });
};
$('lens').onclick = e => {
  const b = e.target.closest('button'), n = b && +b.dataset.n * 4;
  if (!b || n === comp.beats.length) return;
  edit(() => {                                       // a 2. ütem az első másolataként indul
    comp.beats = n === 8 ? [...comp.beats, ...comp.beats] : comp.beats.slice(0, 4);
    if (comp.sel !== null && comp.sel >= n) comp.sel = null;
  });
};
$('undo').onclick = () => {
  comp.beats = JSON.parse(comp.undo.pop());
  if (comp.sel >= comp.beats.length) comp.sel = null;
  renderDrums();
};

/* ---------- indulás ---------- */
songs = songs.filter(s => s.title.trim() || s.items.length);
route();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw'))) navigator.serviceWorker.register('sw.js');
