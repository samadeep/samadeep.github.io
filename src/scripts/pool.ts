// <div data-lab="pool"></div> -> Kevin Grittner's thought experiment from 11 January 2010, drawn.
//
// 100 requests arrive in the same instant. Each needs exactly 1 second of the only CPU, and switching is free.
// The pool lets P of them in at a time (first come, first served) and the CPU is shared equally by whoever is in.
// Each row is one request: grey while it queues for the pool, teal while it is inside the database.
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

const N = 100, STOPS = [1, 2, 4, 5, 10, 20, 25, 50, 100];
const VW = 600, ROW = 2.4, H = N * ROW;

// equal jobs, equal shares: a full batch of P enters together, slows to 1/P speed, and leaves together
const simulate = (p: number) =>
  Array.from({ length: N }, (_, i) => {
    const batch = Math.floor(i / p), size = Math.min(p, N - batch * p);
    return { start: batch * p, end: batch * p + size };
  });

export function poolLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-pool');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'pool.sim'), h('span', { class: 'lab-tag' }, 'runs in your browser'));

  let k = STOPS.indexOf(20), clock = N, raf = 0;
  const knob = h('label', { class: 'pl-knob' });
  const val = h('span', { class: 'pl-val', 'aria-live': 'polite' });
  const range = h('input', { type: 'range', min: '0', max: String(STOPS.length - 1), step: '1', value: String(k), 'aria-label': 'Pool size: how many requests run at once' }) as HTMLInputElement;
  knob.append(h('span', { class: 'pl-l' }, 'pool size'), range, val);

  const cap = h('div', { class: 'pl-cap' });
  cap.append(h('span', { class: 'pl-key wait' }, 'waiting for a connection'), h('span', { class: 'pl-key run' }, 'inside the database'));
  const svg = s('svg', { viewBox: `0 0 ${VW} ${H}`, class: 'pl-svg', role: 'img', preserveAspectRatio: 'none' });
  const rows = Array.from({ length: N }, (_, i) => ({
    wait: s('rect', { x: 0, y: i * ROW, height: ROW - 0.7, fill: '#24403d' }, svg),
    run: s('rect', { y: i * ROW, height: ROW - 0.7, fill: '#00aebb' }, svg),
  }));
  const avgLine = s('line', { y1: 0, y2: H, stroke: '#ffd166', 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }, svg);
  const axis = h('div', { class: 'pl-axis' });
  axis.append(h('span', {}, '0 s'), h('span', {}, '50 s'), h('span', {}, '100 s'));

  const nums = h('div', { class: 'pl-nums' });
  const num = (label: string, cls = '') => { const b = h('div', { class: `pl-num ${cls}` }), v = h('b'); b.append(v, h('span', {}, label)); nums.append(b); return v; };
  const nAvg = num('average answer', 'hot'), nFirst = num('first answer'), nLast = num('last answer');
  const actions = h('div', { class: 'lab-actions' });
  const play = h('button', { type: 'button', class: 'lab-btn' }, 'Play the 100 seconds');
  actions.append(play);
  root.append(bar, knob, cap, svg, axis, nums, actions);

  function draw() {
    const p = STOPS[k], sim = simulate(p), X = VW / N;
    sim.forEach((r, i) => {
      const w = Math.min(r.start, clock), e = Math.max(0, Math.min(r.end, clock) - r.start);
      rows[i].wait.setAttribute('width', String(w * X));
      rows[i].run.setAttribute('x', String(r.start * X));
      rows[i].run.setAttribute('width', String(e * X));
    });
    const avg = sim.reduce((a, r) => a + r.end, 0) / N;
    val.textContent = p === N ? '100 (everyone in at once)' : p === 1 ? '1 (one at a time)' : String(p);
    range.setAttribute('aria-valuetext', String(p));
    avgLine.setAttribute('x1', String(Math.min(VW - 2, avg * X))); avgLine.setAttribute('x2', String(Math.min(VW - 2, avg * X)));
    avgLine.setAttribute('opacity', clock >= avg ? '1' : '0');
    nAvg.textContent = `${avg.toFixed(1)} s`; nFirst.textContent = `${sim[0].end} s`; nLast.textContent = `${N} s`;
    svg.setAttribute('aria-label', `100 requests, pool of ${p}: the average answer arrives after ${avg.toFixed(1)} seconds, the first after ${sim[0].end}, the last after 100.`);
  }
  const halt = () => { cancelAnimationFrame(raf); raf = 0; clock = N; play.textContent = 'Play the 100 seconds'; };
  range.oninput = () => { halt(); k = Number(range.value); draw(); };
  play.onclick = () => {
    if (raf || reduce) { halt(); draw(); return; }
    let t0 = 0; clock = 0; play.textContent = 'Stop';
    const step = (t: number) => { t0 ||= t; clock = Math.min(N, ((t - t0) / 5000) * N); draw(); if (clock < N) raf = requestAnimationFrame(step); else halt(); };
    raf = requestAnimationFrame(step);
  };
  draw();
}
