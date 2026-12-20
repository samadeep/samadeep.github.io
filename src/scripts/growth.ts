// <div data-lab="growth"></div> -> four growth levers in 10% steps; watch orders, revenue and profit.
//
// Same model as public/labs/growth-levers/levers.py: each order is followed by another with chance r,
// so orders = visitors * conversion / (1 - r). Profit = 57% of revenue minus Rs 10 a visit.
const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};
type Lever = 'visitors' | 'conversion' | 'basket' | 'repeat';
const BASE: Record<Lever, number> = { visitors: 50_000, conversion: 0.02, basket: 700, repeat: 0.4 };
const MARGIN = 0.57, COST_PER_VISIT = 10, PER_DOT = 20, MIN = -3, MAX = 4;
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const show: Record<Lever, (v: number) => string> = {
  visitors: (v) => Math.round(v).toLocaleString('en-IN') + ' a month',
  conversion: (v) => (v * 100).toFixed(2) + '% buy',
  basket: (v) => inr(v) + ' a box',
  repeat: (v) => (v * 100).toFixed(1) + '% reorder',
};
const month = (s: Record<Lever, number>) => {
  const first = s.visitors * s.conversion, revenue = (first / (1 - s.repeat)) * s.basket;
  return { first, revenue, profit: revenue * MARGIN - s.visitors * COST_PER_VISIT };
};
const pct = (a: number, b: number) => { const p = (a / b - 1) * 100; return `${p >= 0 ? '+' : ''}${p.toFixed(1)}%`; };

export function growthLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-growth');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const steps: Record<Lever, number> = { visitors: 0, conversion: 0, basket: 0, repeat: 0 };
  const value = (k: Lever) => BASE[k] * 1.1 ** steps[k];

  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'growth.sim'), h('span', { class: 'lab-tag' }, 'runs in your browser'));
  root.append(bar);

  const labels = {} as Record<Lever, HTMLElement>;
  for (const k of Object.keys(BASE) as Lever[]) {
    const g = h('div', { class: 'lab-seg', role: 'group', 'aria-label': k });
    const minus = h('button', { type: 'button', 'aria-label': `${k} down 10%` }, '−');
    const plus = h('button', { type: 'button', 'aria-label': `${k} up 10%` }, '+');
    labels[k] = h('span', { class: 'gr-val' });
    minus.onclick = () => { steps[k] = Math.max(MIN, steps[k] - 1); draw(); };
    plus.onclick = () => { steps[k] = Math.min(MAX, steps[k] + 1); draw(); };
    g.append(h('span', { class: 'lab-seg-l' }, k), minus, labels[k], plus);
    root.append(g);
  }
  const actions = h('div', { class: 'lab-actions' });
  const reset = h('button', { type: 'button', class: 'lab-btn ghost' }, 'Reset');
  reset.onclick = () => { for (const k of Object.keys(steps) as Lever[]) steps[k] = 0; draw(); };
  actions.append(reset);

  const orders = h('div', { class: 'gr-orders', 'aria-hidden': 'true' });
  const rows = ['1st order', '2nd', '3rd', '4th', '5th'].map((name, i) => {
    const line = h('div', { class: 'gr-line' }), dots = h('div', { class: i ? 'gr-dots back' : 'gr-dots' });
    line.append(h('span', {}, name), dots); orders.append(line);
    return dots;
  });
  const stats = h('pre', { class: 'lab-term lab-stats', 'aria-live': 'polite' });
  root.append(actions, h('div', { class: 'gr-cap' }, `one dot = ${PER_DOT} orders`), orders, stats);

  const base = month(BASE);
  function draw() {
    const s = { visitors: value('visitors'), conversion: value('conversion'), basket: value('basket'), repeat: value('repeat') };
    for (const k of Object.keys(labels) as Lever[]) labels[k].textContent = show[k](s[k]);
    const m = month(s);
    rows.forEach((row, i) => {
      const want = Math.round((m.first * s.repeat ** i) / PER_DOT);
      while (row.children.length > want) row.lastElementChild!.remove();
      while (row.children.length < want) row.append(h('i', { class: 'new' }));
    });
    stats.textContent = `revenue         ${inr(m.revenue)}  ${pct(m.revenue, base.revenue)}\nleft after ads  ${inr(m.profit)}  ${pct(m.profit, base.profit)}`;
  }
  draw();
}
