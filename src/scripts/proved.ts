// <div data-lab="proved"></div>   -> pick the check you would trust, run it, then ship the search and grow the array
//
// Every verdict and every ending is one a real run printed (public/labs/prove-java-python-code/results/): random tests, JBMC on small
// arrays, KeY with school numbers, KeY with Java numbers, and the JVM on arrays of up to 1.5 billion bytes.
import './proved.css';
import proofs from '../data/proofs.json';

const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};
const NS = 'http://www.w3.org/2000/svg';
const s = (tag: string, a: Record<string, string>, t = '') => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (t) e.textContent = t; return e; };
const fmt = (n: number) => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('en-US');

type Check = { name: string; who: string; busy: string; said: [string, string]; bad?: boolean };
const CHECKS: Check[] = [
  { name: 'A million random tests', who: 'arrays of up to 1,000 items', busy: 'Running a million arrays.', said: ['0 wrong.', 'Every answer matched a plain left to right scan.'] },
  { name: 'Every small array', who: 'all of them, up to 8 items', busy: 'Trying every array and every key.', said: ['No failure exists.', 'Not one array of 8 ints or fewer breaks it, whatever you search for.'] },
  { name: 'A proof', who: 'any size, any contents', busy: 'Proving it for every size at once.', said: ['Proved.', 'For every array, of every length, with every key.'] },
  { name: 'A proof that knows Java', who: 'the same, with 32-bit numbers', busy: 'Proving it again, with Java\'s numbers.', said: ['Not proved.', "The tool got stuck, and it doesn't say why."], bad: true },
];

export function provedLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-proved');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pick = -1, timer = 0, next: () => void = () => {};
  const marks = CHECKS.map(() => ['', '']);

  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'would-you-ship-it'), h('span', { class: 'lab-tag' }, 'pick the check you trust'));

  const list = h('div', { class: 'pv-checks', role: 'radiogroup', 'aria-label': 'The check you trust' });
  const rows = CHECKS.map((c, i) => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': 'false' });
    b.append(h('b', {}, c.name), h('span', { class: 'pv-who' }, c.who), h('span', { class: 'pv-mark' }));
    b.onclick = () => { pick = i; ready(); };
    list.append(b); return b;
  });

  // 0 sits at x = 120. An array of a billion items reaches x = 270, and so does everything below zero, the other way.
  const Z = 128, X = (v: number) => Z + 112 * (v / proofs.fits);
  const svg = s('svg', { viewBox: '0 0 360 84', class: 'pv-pic', role: 'img', 'aria-label': 'An array drawn to the right of zero, with a marker for the item the search looks at. Left of zero there are no items.' });
  const arr = s('rect', { x: String(Z), y: '36', width: '1', height: '18', class: 'pv-array' });
  const size = s('text', { x: String(Z), y: '26', class: 'pv-t' }), mark = s('g', { class: 'pv-mid' });
  const markT = s('text', { x: '0', y: '29', 'text-anchor': 'middle' }, 'looks here'); mark.append(s('path', { d: 'M-5 0 L5 0 L0 -8 Z' }), markT);
  svg.append(s('rect', { x: '4', y: '36', width: String(Z - 4), height: '18', class: 'pv-void' }), s('text', { x: String(Z / 2 + 2), y: '49', class: 'pv-t dim', 'text-anchor': 'middle' }, 'no items here'), arr, s('line', { x1: String(Z), y1: '30', x2: String(Z), y2: '60', class: 'pv-zero' }), size, mark);

  const say = h('div', { class: 'pv-say', 'aria-live': 'polite' }), head = h('b'), why = h('span'); say.append(head, why);
  const actions = h('div', { class: 'lab-actions' });
  const go = h('button', { type: 'button', class: 'lab-btn' }, 'Run the check') as HTMLButtonElement; go.onclick = () => next(); actions.append(go);
  root.append(bar, list, svg, say, actions);

  const words = (tone: string, a: string, b = '') => { say.className = `pv-say ${tone}`; head.textContent = a; why.textContent = b ? ` ${b}` : ''; };
  const step = (label: string, f: () => void) => { go.disabled = false; go.textContent = label; next = f; };
  const grow = (n: number, at: number, bad = false) => { arr.setAttribute('width', String(Math.max(2, X(n) - Z))); size.textContent = `${fmt(n)} items`; mark.setAttribute('transform', `translate(${X(at)} 66)`); mark.setAttribute('class', `pv-mid ${bad ? 'bad' : ''}`); markT.setAttribute('x', String(Math.max(0, 34 - X(at)))); };
  const paint = () => rows.forEach((b, i) => { b.setAttribute('aria-checked', String(i === pick)); const m = b.querySelector('.pv-mark')!; m.textContent = ''; marks[i].forEach((x) => x && m.append(h('span', { class: x[0] === '+' ? 'ok' : 'bad' }, x.slice(1)))); });
  function run(ms: number, frame: (t: number) => void, end: () => void) {
    clearInterval(timer); go.disabled = true;
    if (reduce) { frame(1); end(); return; }
    const t0 = performance.now();
    timer = window.setInterval(() => { const t = Math.min(1, (performance.now() - t0) / ms); frame(t); if (t === 1) { clearInterval(timer); end(); } }, 33);
  }
  // the search walks right to the last item, so the marker sits near the end of the array
  const sizes = (top: number) => (t: number) => { const n = Math.round(8 + (top - 8) * t * t); grow(n, n - 1); };

  function ready() {
    clearInterval(timer); grow(8, 7); paint();
    if (pick < 0) { words('', 'It works on 8 items.', 'What would you want to see before it goes into Java?'); go.disabled = true; go.textContent = 'Run the check'; return; }
    words('', CHECKS[pick].name + '.', 'Ready when you are.'); step('Run the check', check);
  }
  function check() {
    const c = CHECKS[pick]; words('', c.busy);
    run(1100, () => {}, () => { words(c.bad ? 'bad' : 'ok', ...c.said); marks[pick] = [c.bad ? '-stopped you' : '+passed', '']; paint(); c.bad ? step('Fix one line and prove it again', fix) : step('Ship it', ship); });
  }
  function ship() {
    words('', 'In use.', 'The arrays get bigger every year.');
    run(3200, sizes(proofs.fits), () => { grow(proofs.breaks, proofs.mid, true); marks[pick][1] = '-crashed'; paint(); words('bad', 'Crash.', `At ${fmt(proofs.breaks)} items it reaches for item ${fmt(proofs.mid)}.`); step('Back to the start', () => { pick = -1; ready(); }); });
  }
  function fix() {
    words('', 'Changing how it finds the middle.');
    run(1100, () => {}, () => { words('ok', 'Proved.', 'Any size, any contents, in Java\'s own numbers.'); step('Ship it', () => {
      words('', 'In use.', 'The arrays get bigger every year.');
      run(3200, sizes(1500000000), () => { words('ok', 'It holds.', '1.5 billion items, and it finds the last one.'); marks[3][1] = '+held'; paint(); step('Next morning, a new version', swap); });
    }); });
  }
  function swap() {
    grow(8, 7); words('ok', 'Proved.', "It's shorter, much faster, and comes with a proof in Java's numbers."); step('Ship that too', () => {
      words('', 'In use.', 'Looking for 40 in 3, 8, 12, 19, 24, 31, 40, 57.');
      run(1300, () => {}, () => { marks[3][1] = '-finds nothing'; paint(); words('bad', '"Not here."', 'It says that every time. The whole search is now return -1, and nothing in the proof said it had to find things.'); step('Back to the start', () => { pick = -1; ready(); }); });
    });
  }
  ready();
}
