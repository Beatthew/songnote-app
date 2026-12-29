/* Dobkotta: ugyanaz a formátum, mint a Song Practice appban.
   Egy ütem 4 negyed; egy negyed szóközzel tagolt helyekből áll (1 = negyed, 2 = 8-ad, 3 = triola,
   4 = 16-od, 6 = szextola). '-' = üres, '+' = együtt szól, 's>' = hangsúly, '(s)' = ghost.
   c crash, r ride, o nyitott hihat, h hihat, t tam, s pergő, f álló tam, k lábdob */
const Drums = (() => {
  const INST = [['c', 'Crash'], ['r', 'Ride'], ['o', 'Nyitott HH'], ['h', 'Hihat'], ['t', 'Tam'], ['s', 'Pergő'], ['f', 'Álló tam'], ['k', 'Lábdob']];
  const ORDER = 'crohtsfk';
  const NEXT_MARK = { '': '>', '>': 'g' };            // koppintás: hang → hangsúly → ghost → törlés

  const parseTok = tok => [tok.replace(/[()>]/g, ''), /^\(.*\)$/.test(tok) ? 'g' : tok.endsWith('>') ? '>' : ''];
  const parseBeat = str => str.trim().split(/\s+/).map(sl => new Map(sl === '-' ? [] : sl.split('+').map(parseTok)));
  const serBeat = slots => slots.map(m => m.size
    ? [...m].sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(([ins, mod]) => mod === 'g' ? `(${ins})` : ins + mod).join('+')
    : '-').join(' ');
  const isEmpty = beats => beats.every(b => /^[-\s]*$/.test(b));

  /* új felosztás: minden ütés a legközelebbi új helyre kerül */
  function resample(str, n) {
    const old = parseBeat(str), slots = Array.from({ length: n }, () => new Map());
    old.forEach((m, i) => m.forEach((mod, ins) => slots[Math.min(n - 1, Math.round(i / old.length * n))].set(ins, mod)));
    return serBeat(slots);
  }

  /* ---------- rajz ---------- */
  const TOP = 46, HS = 5.5, STEM_TOP = 8, PADL = 20, PADR = 8;
  const POS = { c: -3, h: -1, o: -1, r: 0, t: 1, s: 3, f: 5, k: 7 };
  const BEAT_W = { 1: 46, 2: 72, 3: 93, 4: 108, 6: 150 };
  const yPos = p => TOP + p * HS;
  const INK = 'currentColor';

  function head(inst, x) {
    const y = yPos(POS[inst]);
    let g = '';
    if (inst === 'c') g += `<line x1="${x - 10}" x2="${x + 10}" y1="${yPos(-2)}" y2="${yPos(-2)}" stroke="${INK}" stroke-width="1.2"/>`;
    if ('hocr'.includes(inst)) {
      g += `<path d="M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}" stroke="${INK}" stroke-width="2"/>`;
      if (inst === 'c') g += `<circle cx="${x}" cy="${y}" r="7.5" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
      if (inst === 'o') g += `<circle cx="${x + 6}" cy="${STEM_TOP - 12}" r="4" fill="none" stroke="${INK}" stroke-width="1.8"/>`;
    } else {
      g += `<ellipse cx="${x}" cy="${y}" rx="6.4" ry="4.8" transform="rotate(-20 ${x} ${y})" fill="${INK}"/>`;
    }
    return g;
  }
  const quarterRest = (x, y) => `<path d="M${x - 2} ${y - 14}l7 9-6 6 7 9c-6-3-10 0-6 6" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  function shortRest(x, y, hooks) {                     // 1 horog = nyolcad, 2 = tizenhatod szünet
    let g = `<path d="M${x + 5} ${y - 7}L${x - (hooks - 1)} ${y + 11}" stroke="${INK}" stroke-width="1.7" fill="none"/>`;
    for (let i = 0; i < hooks; i++) {
      const hx = x - i * 2, hy = y - 7 + i * 7;
      g += `<circle cx="${hx - 3}" cy="${hy + 1}" r="2.3" fill="${INK}"/><path d="M${hx - 3} ${hy + 2.5}q5 2 8 -2.5" stroke="${INK}" stroke-width="1.5" fill="none"/>`;
    }
    return g;
  }

  /* egy negyed hangjai és szünetei: { i, inst?, lvl (gerendák száma), dot } */
  function layoutBeat(slots) {
    const m = slots.length, notes = [], rests = [];
    const fillRest = (i, end) => {
      while (i < end) {
        const two = (m === 4 || m === 6) && i % 2 === 0 && end - i >= 2;
        rests.push({ i, hooks: two || m === 2 || m === 3 ? 1 : 2 });
        i += two ? 2 : 1;
      }
    };
    const hits = slots.map((s, i) => s.size ? i : -1).filter(i => i >= 0);
    if (!hits.length) return { notes, rests: [{ i: 0, quarter: true }] };
    fillRest(0, hits[0]);
    hits.forEach((i, j) => {
      const end = hits[j + 1] ?? m, d = end - i;
      let lvl, dot = false, len = d;
      if (d === m) lvl = 0;
      else if (m === 2) lvl = 1;
      else if (m === 3) { lvl = 1; len = 1; }
      else if (m === 4) { lvl = d === 1 ? 2 : 1; dot = d === 3; }
      else { lvl = d === 1 ? 2 : 1; len = Math.min(d, 2); }
      notes.push({ i, inst: [...slots[i]], lvl, dot });
      fillRest(i + len, end);
    });
    return { notes, rests };
  }

  function drawBar(beats, x0, fit = 0) {            // fit: erre a szélességre húzza szét
    const all = beats.map(parseBeat);
    if (isEmpty(beats)) {
      const w = fit || 150;
      return { w, g: `<rect x="${x0 + w / 2 - 9}" y="${yPos(2)}" width="18" height="6" fill="${INK}"/>` };
    }
    const widths = all.map(s => BEAT_W[s.length] || s.length * 26), natural = widths.reduce((a, w) => a + w, 0);
    const k = fit ? (fit - PADL - PADR) / natural : 1;
    let g = '', bx = x0 + PADL;
    all.forEach((slots, bi) => {
      const m = slots.length, bw = widths[bi] * k, { notes, rests } = layoutBeat(slots);
      const at = i => bx + (i / m) * bw;
      rests.forEach(r => { g += r.quarter ? quarterRest(at(0), yPos(4)) : shortRest(at(r.i), yPos(4), r.hooks); });
      notes.forEach(n => {
        n.x = at(n.i); n.sx = n.x + 6;
        n.inst.forEach(([ins, mod]) => {
          g += head(ins, n.x);
          const y = yPos(POS[ins]);
          if (mod === 'g') g += `<path d="M${n.x - 9} ${y - 6}q-4 6 0 12M${n.x + 9} ${y - 6}q4 6 0 12" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
          if (n.dot) g += `<circle cx="${n.x + 12}" cy="${POS[ins] % 2 === 0 ? y - HS : y}" r="1.9" fill="${INK}"/>`;
        });
        const low = Math.max(...n.inst.map(([ins]) => yPos(POS[ins])));
        g += `<line x1="${n.sx}" x2="${n.sx}" y1="${low - 2}" y2="${STEM_TOP}" stroke="${INK}" stroke-width="1.6"/>`;
        if (n.inst.some(([, mod]) => mod === '>')) {
          const ax = n.x - 3;                           // balra a szártól, hogy a nyitott hihat körével ne ütközzön
          g += `<path d="M${ax - 7} ${STEM_TOP - 16}L${ax + 4} ${STEM_TOP - 12}L${ax - 7} ${STEM_TOP - 8}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
        }
      });
      if (notes.length === 1) {
        const n = notes[0];
        for (let l = 0; l < n.lvl; l++) g += `<path d="M${n.sx} ${STEM_TOP + l * 8}q3 7 9 10q2 4-1 9" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
      } else if (notes.length) {
        const a = notes[0], z = notes[notes.length - 1];
        const beam = (x1, x2, y) => `<rect x="${x1 - .8}" y="${y}" width="${x2 - x1 + 1.6}" height="5" fill="${INK}"/>`;
        g += beam(a.sx, z.sx, STEM_TOP);
        notes.forEach((n, j) => {
          if (n.lvl < 2) return;
          const nx = notes[j + 1], pv = notes[j - 1];
          if (nx && nx.lvl >= 2) g += beam(n.sx, nx.sx, STEM_TOP + 8);
          else if (!(pv && pv.lvl >= 2)) g += nx ? beam(n.sx, n.sx + 10, STEM_TOP + 8) : beam(n.sx - 10, n.sx, STEM_TOP + 8);
        });
      }
      if ((m === 3 || m === 6) && notes.some(n => n.lvl)) {
        g += `<text x="${bx + bw * (m - 1) / m / 2 + 4}" y="${STEM_TOP - 7}" text-anchor="middle" font-size="13" font-style="italic" font-weight="700" fill="${INK}">${m}</text>`;
      }
      bx += bw;
    });
    return { w: bx - x0 + PADR, g };
  }

  /* { svg, w, h }: a két ütem egy sorban, de ha úgy túl apró lenne, egymás alatt, azonos szélességben */
  const ONE_LINE = 560, LINE_H = 112;
  function draw(beats) {
    const bars = [];
    for (let b = 0; b < beats.length; b += 4) bars.push(beats.slice(b, b + 4));
    const ws = bars.map(b => drawBar(b, 0).w), sum = ws.reduce((a, w) => a + w, 0);
    const lines = sum > ONE_LINE ? bars.map(b => [b]) : [bars], W = lines.length > 1 ? Math.max(...ws) : sum;
    let out = '';
    lines.forEach((line, li) => {
      let x = 0, g = `<path d="M0 ${TOP}V${yPos(8)}" stroke="${INK}" stroke-width="1.6"/>`;
      line.forEach(b => {
        const bar = drawBar(b, x, lines.length > 1 ? W : 0);
        x += bar.w;
        g += bar.g + `<path d="M${x} ${TOP}V${yPos(8)}" stroke="${INK}" stroke-width="1.6"/>`;
      });
      for (let l = 0; l < 5; l++) g += `<path d="M0 ${yPos(l * 2)}H${x}" stroke="${INK}" stroke-opacity=".45"/>`;
      out += `<g transform="translate(0 ${li * LINE_H})">${g}</g>`;
    });
    const w = W + 4, h = LINE_H * lines.length;
    return { w, h, svg: `<svg viewBox="-2 -14 ${w} ${h}" role="img" aria-label="Dobkotta">${out}</svg>` };
  }

  return { INST, NEXT_MARK, parseBeat, serBeat, isEmpty, resample, draw };
})();
