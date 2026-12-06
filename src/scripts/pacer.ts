// <div data-lab="pacer"></div> -> a loss cap meets RL. Push pretraining until the cap stops you,
// then push RL and watch capability climb while loss never moves.
//
// A toy, not a fit to any lab: loss L = 0.70 + 0.30 * 2^(-pre/3), so more pretraining lowers loss
// towards a floor of 0.70. Base capability rises as loss falls; RL adds a saturating gain that scales
// with the base it starts from. The cap forbids any step that takes loss below 0.85.
const svgNS = 'http://www.w3.org/2000/svg';
const s = (tag: string, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.append(e);
  return e as SVGElement;
};
const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};

const CAP = 0.85, PRE_MAX = 12, RL_MAX = 12;
export const lossOf = (pre: number) => 0.7 + 0.3 * 2 ** (-pre / 3);
export const capOf = (pre: number, rl: number) => {
  const base = 100 + 60 * (1 - (lossOf(pre) - 0.7) / 0.3);
  return base + (rl / (rl + 4)) * 0.6 * (base - 80);
};
// the furthest pretraining step that keeps loss at or above the cap
const PRE_CAP = Math.round(-3 * Math.log2((CAP - 0.7) / 0.3) * 1e6) / 1e6;   // = 3: loss is exactly 0.85 there

const VW = 440, VH = 210, X0 = 46, X1 = 420, Y0 = 186, Y1 = 14;
const L_HI = 1.0, L_LO = 0.7, C_LO = 100, C_HI = 200;
const xOf = (l: number) => X0 + ((L_HI - l) / (L_HI - L_LO)) * (X1 - X0);   // lower loss sits further right
const yOf = (c: number) => Y0 - ((c - C_LO) / (C_HI - C_LO)) * (Y0 - Y1);
const TEAL = '#00aebb', RED = '#ff6b6b', AMBER = '#f2b84b', RULE = '#1d3331', DIM = '#7f9692';

export function pacerLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-pacer');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = { pre: 0, rl: 0, shown: { pre: 0, rl: 0 }, blocked: 0 };

  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'pacer.sim'), h('span', { class: 'lab-tag' }, 'toy model, runs in your browser'));

  const knob = (label: string, key: 'pre' | 'rl', max: number) => {
    const k = h('div', { class: 'lab-seg' });
    const v = h('span', { class: 'pc-val', 'aria-live': 'polite' });
    const minus = h('button', { type: 'button', 'aria-label': `less ${label}` }, '−');
    const plus = h('button', { type: 'button', 'aria-label': `more ${label}` }, '+');
    minus.onclick = () => { st[key] = Math.max(0, st[key] - 1); go(); };
    plus.onclick = () => {
      if (key === 'pre' && st.pre + 1 > PRE_CAP) { st.blocked++; flash(); go(); return; }
      st[key] = Math.min(max, st[key] + 1); go();
    };
    k.append(h('span', { class: 'lab-seg-l' }, label), minus, v, plus);
    return { k, v, plus };
  };
  const preK = knob('pretraining', 'pre', PRE_MAX), rlK = knob('RL', 'rl', RL_MAX);

  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'pc-svg', role: 'img', 'aria-label': 'Capability against pretraining loss. Lower loss is to the right. A red line marks the loss cap at 0.85. The dot moves right with pretraining and straight up with RL.' });
  s('line', { x1: X0, y1: Y0, x2: X1, y2: Y0, stroke: RULE, 'stroke-width': 1.5 }, svg);
  s('line', { x1: X0, y1: Y0, x2: X0, y2: Y1, stroke: RULE, 'stroke-width': 1.5 }, svg);
  for (const l of [1.0, 0.9, 0.8, 0.7]) {
    const t = s('text', { x: xOf(l), y: Y0 + 18, fill: DIM, 'font-size': 12, 'text-anchor': 'middle' }, svg);
    t.textContent = l.toFixed(1);
  }
  for (const c of [100, 150, 200]) {
    const t = s('text', { x: X0 - 8, y: yOf(c) + 4, fill: DIM, 'font-size': 12, 'text-anchor': 'end' }, svg);
    t.textContent = String(c);
  }
  const fence = s('rect', { x: xOf(CAP), y: Y1, width: X1 - xOf(CAP), height: Y0 - Y1, fill: RED, opacity: 0.08 }, svg);
  s('line', { x1: xOf(CAP), y1: Y1, x2: xOf(CAP), y2: Y0, stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
  const trail = s('polyline', { fill: 'none', stroke: TEAL, 'stroke-width': 2, opacity: 0.45, points: '' }, svg);
  const dot = s('circle', { r: 7, fill: TEAL }, svg);
  const axis = h('div', { class: 'pc-axis' });
  axis.append(h('span', {}, 'x: pretraining loss, lower to the right'), h('span', { class: 'pc-cap' }, `red: the cap, loss may not go below ${CAP}`), h('span', {}, 'y: capability score'));

  const meters = h('div', { class: 'cl-meters pc-meters' });
  const row = (name: string) => {
    const r = h('div', { class: 'cl-row' });
    const track = h('span', { class: 'cl-track' }), fill = h('span', { class: 'cl-fill' }), num = h('span', { class: 'cl-num' });
    track.append(fill); r.append(h('span', { class: 'cl-name' }, name), track, num); meters.append(r);
    return { fill, num };
  };
  const lossM = row('loss'), capM = row('capability');
  const stats = h('pre', { class: 'lab-term lab-stats' });

  const actions = h('div', { class: 'lab-actions' });
  const tourB = h('button', { type: 'button', class: 'lab-btn' }, 'Play: pretrain to the cap, then RL');
  const resetB = h('button', { type: 'button', class: 'lab-btn ghost' }, 'Reset');
  actions.append(tourB, resetB);
  root.append(bar, preK.k, rlK.k, actions, svg, axis, meters, stats);

  const pts: string[] = [];
  function flash() {
    fence.setAttribute('opacity', '0.3');
    setTimeout(() => fence.setAttribute('opacity', '0.08'), reduce ? 0 : 260);
  }
  function paint() {
    const { pre, rl } = st.shown;
    const L = lossOf(pre), C = capOf(pre, rl);
    const x = xOf(L), y = yOf(C);
    dot.setAttribute('cx', String(x)); dot.setAttribute('cy', String(y));
    const p = `${x.toFixed(1)},${y.toFixed(1)}`;
    if (pts[pts.length - 1] !== p) { pts.push(p); if (pts.length > 240) pts.shift(); trail.setAttribute('points', pts.join(' ')); }
    preK.v.textContent = `${st.pre} steps`; rlK.v.textContent = `${st.rl} steps`;
    preK.plus.toggleAttribute('data-capped', st.pre + 1 > PRE_CAP);
    lossM.fill.style.width = `${((L_HI - L) / (L_HI - L_LO)) * 100}%`;
    lossM.fill.style.background = L < CAP ? RED : TEAL;
    lossM.num.textContent = L.toFixed(3);
    capM.fill.style.width = `${((C - C_LO) / (C_HI - C_LO)) * 100}%`;
    capM.fill.style.background = st.rl > 0 ? AMBER : TEAL;
    capM.num.textContent = C.toFixed(1);
    const fromRl = C - capOf(pre, 0);
    stats.textContent =
      `loss ${L.toFixed(3)}  (cap ${CAP})   capability ${C.toFixed(1)}\n` +
      `  from pretraining ${capOf(pre, 0).toFixed(1)}   from RL +${fromRl.toFixed(1)}\n` +
      `pretraining steps refused by the cap: ${st.blocked}   RL steps refused: 0\n` +
      (st.blocked ? `-X- the cap stopped pretraining at loss ${lossOf(st.pre).toFixed(3)}; RL never touches loss, so nothing stops it` : 'push pretraining until the cap refuses, then push RL');
  }
  // ease the shown state towards the target so the dot visibly travels
  let raf = 0;
  function go() {
    cancelAnimationFrame(raf);
    if (reduce) { st.shown = { pre: st.pre, rl: st.rl }; paint(); return; }
    const tick = () => {
      const d = (a: number, b: number) => (Math.abs(b - a) < 0.01 ? b : a + (b - a) * 0.18);
      st.shown = { pre: d(st.shown.pre, st.pre), rl: d(st.shown.rl, st.rl) };
      paint();
      if (st.shown.pre !== st.pre || st.shown.rl !== st.rl) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  let tour: number | undefined;
  tourB.onclick = () => {
    clearInterval(tour);
    st.pre = 0; st.rl = 0; st.blocked = 0; pts.length = 0; st.shown = { pre: 0, rl: 0 }; paint();
    let i = 0;
    tour = window.setInterval(() => {
      i++;
      if (st.pre + 1 <= PRE_CAP) st.pre++;
      else if (st.blocked < 1) { st.blocked++; flash(); }
      else if (st.rl < RL_MAX) st.rl++;
      else clearInterval(tour);
      go();
      if (i > 40) clearInterval(tour);
    }, reduce ? 60 : 420);
  };
  resetB.onclick = () => { clearInterval(tour); st.pre = 0; st.rl = 0; st.blocked = 0; pts.length = 0; trail.setAttribute('points', ''); st.shown = { pre: 0, rl: 0 }; paint(); };
  paint();
}
