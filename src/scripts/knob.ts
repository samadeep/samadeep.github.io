// <div data-lab="knob"></div> -> find the best pool size yourself. Every number it shows was measured: Postgres 16.16
// on 2 cores behind HikariCP 7.1.0 (medians from public/labs/connection-pool-sizing/results/). Nothing is simulated.
// A size stays hidden until you run it. The first run, 5, is what 2 x cores + 1 disk says.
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

// [connections, queries per second, % of the two cores in use]
type Run = [number, number, number];
const DISKS: { name: string; best: number; runs: Run[]; end: string }[] = [
  { name: 'fast disk', best: 16, end: 'Best: 16 connections. The formula\'s 5 left 37% of the work undone.',
    runs: [[1, 486, 22], [2, 947, 37], [4, 1332, 58], [5, 1514, 66], [8, 1919, 81], [12, 2204, 91], [16, 2394, 94], [20, 2310, 93], [30, 2258, 97], [50, 2234, 98], [100, 1916, 100], [200, 1741, 100]] },
  { name: 'slow disk', best: 100, end: 'Best: 100 connections. At 20 the two cores were busy a third of the time.',
    runs: [[1, 20, 3], [4, 82, 9], [8, 166, 15], [20, 431, 32], [50, 1047, 76], [100, 1383, 100], [150, 1323, 100], [200, 1277, 100], [250, 1171, 100]] },
  { name: 'slow and rationed', best: 6, end: 'Best: 6 connections. After that the disk hands out no more reads, however many ask.',
    runs: [[1, 20, 4], [2, 40, 6], [3, 62, 8], [4, 82, 10], [5, 104, 13], [6, 106, 14], [8, 105, 13], [20, 105, 8], [100, 104, 10]] },
  { name: 'all in memory', best: 6, end: 'A tie. From 3 to 50 connections the gaps are smaller than the noise between runs.',
    runs: [[1, 1136, 42], [2, 2510, 87], [3, 2719, 94], [4, 2664, 100], [5, 2689, 100], [6, 2911, 100], [8, 2753, 100], [10, 2692, 100], [20, 2616, 100], [50, 2777, 100], [100, 2465, 100], [200, 2568, 100]] },
];
const VH = 230, L = 14, TOP = 34, BASE = 196;

export function knobLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-knob');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'find-the-pool'), h('span', { class: 'lab-tag' }, 'real measurements'));

  let d = 0, k = 0;
  const first = (i: number) => DISKS[i].runs.findIndex((r) => r[0] === (i === 1 ? 4 : 5)); // the slow disk was measured at 4, not 5
  const tried: Set<number>[] = DISKS.map((_, i) => new Set([first(i)]));
  const order: number[][] = DISKS.map((_, i) => [first(i)]);

  const seg = h('div', { class: 'lab-seg', role: 'radiogroup', 'aria-label': 'Where the data lives' });
  DISKS.forEach((x, i) => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0) }, x.name);
    b.onclick = () => { d = i; k = order[i][order[i].length - 1]; seg.querySelectorAll('button').forEach((y) => y.setAttribute('aria-checked', String(y === b))); sync(); };
    seg.append(b);
  });
  const row = h('div', { class: 'pl-knob kn-row' });
  const val = h('span', { class: 'pl-val' });
  const range = h('input', { type: 'range', min: '0', step: '1', 'aria-label': 'Pool size to try' }) as HTMLInputElement;
  row.append(h('span', { class: 'pl-l' }, 'pool size'), range, val);
  const svg = s('svg', { class: 'kn-svg', role: 'img' });
  const say = h('p', { class: 'kn-say', 'aria-live': 'polite' });
  const actions = h('div', { class: 'lab-actions' });
  const run = h('button', { type: 'button', class: 'lab-btn' }) as HTMLButtonElement;
  const all = h('button', { type: 'button', class: 'lab-btn ghost' }, 'Show every run');
  actions.append(run, all);
  root.append(bar, seg, row, svg, say, actions);

  const fmt = (n: number) => n.toLocaleString('en-US');
  function draw() {
    const VW = Math.max(280, Math.min(720, svg.clientWidth || 640)), R = VW - 14; // drawn at its real width, so labels stay readable on a phone
    const X = (n: number) => L + 12 + (Math.log(n) / Math.log(250)) * (R - L - 24);
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); svg.setAttribute('height', String(VH));
    const { runs, best, end } = DISKS[d], max = Math.max(...runs.map((r) => r[1])) * 1.05, Y = (v: number) => BASE - (v / max) * (BASE - TOP);
    svg.replaceChildren();
    s('path', { d: `M${L} ${BASE}H${R}`, stroke: '#1d3331', 'stroke-width': 2 }, svg);
    for (const n of [1, 2, 5, 10, 20, 50, 100, 250]) { const t = s('text', { x: X(n), y: BASE + 24, 'text-anchor': 'middle', fill: '#8e8c80', 'font-size': 15 }, svg); t.textContent = String(n); }
    const done = tried[d].size === runs.length, last = order[d][order[d].length - 1];
    if (done) s('polyline', { points: runs.map((r) => `${X(r[0])},${Y(r[1])}`).join(' '), fill: 'none', stroke: '#00aebb', 'stroke-width': 2 }, svg);
    if (!tried[d].has(k)) s('path', { d: `M${X(runs[k][0])} ${TOP - 12}V${BASE}`, stroke: '#e8e4d3', 'stroke-width': 1.5, 'stroke-dasharray': '3 5', opacity: .6 }, svg);
    runs.forEach((r, i) => {
      if (!tried[d].has(i)) return;
      const top = done && r[0] === best && d !== 3;
      s('path', { d: `M${X(r[0])} ${BASE}V${Y(r[1])}`, stroke: '#24403d', 'stroke-width': 3 }, svg);
      s('circle', { cx: X(r[0]), cy: Y(r[1]), r: top || i === last ? 7 : 5, fill: top ? '#ffd166' : i === last ? '#00aebb' : '#5f8f8b' }, svg);
      if (top || (i === last && !done)) { const x = X(r[0]), t = s('text', { x: Math.max(50, Math.min(VW - 50, x)), y: Y(r[1]) - 13, 'text-anchor': 'middle', fill: '#e8e4d3', 'font-size': 16, 'font-weight': 700 }, svg); t.textContent = `${fmt(r[1])}/s`; }
    });
    val.textContent = `${runs[k][0]} connection${runs[k][0] === 1 ? '' : 's'}`;
    range.setAttribute('aria-valuetext', val.textContent);
    run.disabled = tried[d].has(k); run.textContent = run.disabled ? `${runs[k][0]} is on the chart` : `Run it with ${runs[k][0]}`;
    all.toggleAttribute('disabled', done);
    const r = runs[last], n = tried[d].size, top = Math.max(...[...tried[d]].map((i) => runs[i][1]));
    say.textContent = done ? end
      : n === 1 ? `${r[0] === 5 ? 'The formula says 5' : 'The formula says 5, and the nearest run is 4'}: ${fmt(r[1])} queries a second, cores ${r[2]}% busy. Can you beat it?`
        : `${r[0]} connections: ${fmt(r[1])} queries a second, cores ${r[2]}% busy. ${r[1] === top ? 'Your best so far.' : `Your best is still ${fmt(top)}.`}`;
    svg.setAttribute('aria-label', `${DISKS[d].name}. Runs so far: ${[...tried[d]].sort((a, b) => a - b).map((i) => `${runs[i][0]} connections, ${fmt(runs[i][1])} queries a second`).join('; ')}.`);
  }
  function sync() { range.max = String(DISKS[d].runs.length - 1); range.value = String(k); draw(); }
  range.oninput = () => { k = Number(range.value); draw(); };
  run.onclick = () => { tried[d].add(k); order[d].push(k); draw(); };
  all.onclick = () => { DISKS[d].runs.forEach((_, i) => tried[d].add(i)); draw(); };
  k = order[0][0];
  sync();
  let was = 0;
  new ResizeObserver(() => { if (svg.clientWidth !== was) { was = svg.clientWidth; draw(); } }).observe(svg);
}
