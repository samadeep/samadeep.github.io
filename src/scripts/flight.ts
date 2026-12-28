// <div data-lab="flight"></div>              -> pick a plan, fly the plane from net A to net B, then let the enemy try
// <div data-lab="flight" data-all></div>     -> the same, with the plan nobody could build in 1979 as a fifth button
//
// Every fate below is one that a real run printed (public/labs/tcp-connection-ip-address-change/results/):
// ports--today, ports, lookup and lookup--enemy, both and both--enemy, quic. The game squeezes each run into 12 orders.
const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};
type Fate = 'ok' | 'late' | 'lost' | 'theft';
type Plan = { name: string; who: string; cross: Fate; held: number; flew: [string, string]; enemy?: { fate: Fate; say: [string, string] } };
const PLANS: Plan[] = [
  { name: 'Leave TCP alone', who: 'the rule since 1974', cross: 'lost', held: 0,
    flew: ['Cut off.', "The plane checks in from its new address. The base has no call from that address, so it hangs up. Orders 5 to 8 never arrive."] },
  { name: 'Forget the address', who: 'London, Sept 1979', cross: 'ok', held: 2,
    flew: ['It worked.', 'The base matches the port numbers, ignores the new address, and carries on. One order waited for the plane to check in.'],
    enemy: { fate: 'theft', say: ['Taken.', 'The enemy sent one packet with the right ports. The base thinks the plane moved again, and the rest of the orders go to the enemy.'] } },
  { name: 'Ask a directory', who: 'California, Mar 1980', cross: 'ok', held: 4,
    flew: ['It worked, slowly.', 'The plane reports its new net, the base looks it up, and four orders arrive late in one lump.'],
    enemy: { fate: 'theft', say: ['Taken.', 'The enemy told the directory "the plane is here". Nobody checked.'] } },
  { name: 'Send to both nets', who: 'Radia Perlman, June 1980', cross: 'ok', held: 0,
    flew: ['Nothing lost.', 'The plane keeps one address and every order goes out over both nets, so one copy always lands.'],
    enemy: { fate: 'ok', say: ['Safe.', 'The base hangs up on the enemy. The price: two radio packets for every one, and a third net would make it three.'] } },
  { name: 'Name the call, and lock it', who: 'QUIC, 2021', cross: 'ok', held: 0,
    flew: ['Nothing lost.', "The packets carry the call's name and are locked with a key both ends agreed at the start. The base moves over to the new address."],
    enemy: { fate: 'ok', say: ['Safe.', "The enemy has the name and not the key, so the base can't unlock its packet and throws it away. One packet per order."] } },
];
const NS = 'http://www.w3.org/2000/svg';
const s = (tag: string, a: Record<string, string>, t = '') => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (t) e.textContent = t; return e; };

export function flightLab(root: HTMLElement) {
  const all = root.dataset.all !== undefined, plans = all ? PLANS : PLANS.slice(0, 4);
  root.classList.add('lab', 'lab-flight');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pick = all ? 4 : -1, step: 'ready' | 'busy' | 'crossed' | 'done' = 'ready', timer = 0;
  const score = plans.map(() => ({ cross: '', enemy: '' }));

  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'flight.sim'), h('span', { class: 'lab-tag' }, 'pick a plan, then fly'));

  const list = h('div', { class: 'fl-plans', role: 'radiogroup', 'aria-label': 'Your plan' });
  const rows = plans.map((p, i) => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': 'false' });
    b.append(h('b', {}, p.name), h('span', { class: 'fl-who' }, p.who), h('span', { class: 'fl-mark' }));
    b.onclick = () => { pick = i; reset(); };
    list.append(b); return b;
  });

  const svg = s('svg', { viewBox: '0 0 360 121', class: 'fl-sky', role: 'img', 'aria-label': 'A plane crossing from the radio range of net A into the range of net B, with the base on the ground between them' });
  svg.append(
    s('path', { d: 'M4 106 A92 88 0 0 1 188 106 Z', class: 'fl-net a' }), s('path', { d: 'M172 106 A92 88 0 0 1 356 106 Z', class: 'fl-net b' }),
    s('line', { x1: '0', y1: '106', x2: '360', y2: '106', class: 'fl-ground' }),
    s('text', { x: '62', y: '98', class: 'fl-t' }, 'net A'), s('text', { x: '262', y: '98', class: 'fl-t' }, 'net B'),
  );
  const link = s('line', { x1: '180', y1: '97', x2: '60', y2: '46', class: 'fl-link' });
  const base = s('g', {}); base.append(s('rect', { x: '170', y: '94', width: '20', height: '12', rx: '2', class: 'fl-base' }), s('text', { x: '180', y: '117', class: 'fl-t', 'text-anchor': 'middle' }, 'base'));
  const enemy = s('g', { class: 'fl-enemy' }); enemy.append(s('path', { d: 'M322 106 l7 -16 l7 16 Z' }), s('circle', { cx: '329', cy: '87', r: '3' }), s('text', { x: '329', y: '117', class: 'fl-t', 'text-anchor': 'middle' }, 'enemy'));
  const plane = s('g', { class: 'fl-plane' }); plane.append(s('path', { d: 'M-13 0 L9 -2.5 Q14 0 9 2.5 Z M-2 0 L-8 9 L-4 9 L5 0 L-4 -9 L-8 -9 Z M-11 0 L-15 5 L-12 5 L-8 0 L-12 -5 L-15 -5 Z' }));
  svg.append(link, base, enemy, plane);

  const strip = h('div', { class: 'fl-orders', 'aria-hidden': 'true' });
  const chips = Array.from({ length: 12 }, (_, i) => { const c = h('i', {}, String(i + 1)); strip.append(c); return c; });
  const key = h('div', { class: 'fl-key' });
  key.append(h('span', { class: 'ok' }, 'plane reads it'), h('span', { class: 'lost' }, 'nobody does'), h('span', { class: 'theft' }, 'enemy reads it'));
  const say = h('div', { class: 'fl-say', 'aria-live': 'polite' }), head = h('b'), why = h('span'); say.append(head, why);
  const actions = h('div', { class: 'lab-actions' });
  const go = h('button', { type: 'button', class: 'lab-btn' }, 'Fly the plane') as HTMLButtonElement;
  go.onclick = () => (step === 'crossed' ? attack() : fly());
  actions.append(go);
  root.append(bar, list, svg, strip, key, say, actions);

  const at = (t: number) => { // t: 0 over net A, 1 over net B
    const x = 60 + 212 * t, y = 46 - 12 * Math.sin(Math.PI * t);
    plane.setAttribute('transform', `translate(${x} ${y})`);
    link.setAttribute('x2', String(x)); link.setAttribute('y2', String(y + 5));
  };
  const words = (tone: string, a: string, b: string) => { say.className = `fl-say ${tone}`; head.textContent = a; why.textContent = b ? ` ${b}` : ''; };
  const chip = (i: number, f: Fate | '') => { chips[i].className = f; };
  function marks() {
    rows.forEach((b, i) => {
      b.setAttribute('aria-checked', String(i === pick));
      const m = b.querySelector('.fl-mark')!, c = score[i]; m.textContent = '';
      if (c.cross) m.append(h('span', { class: c.cross }, c.cross === 'ok' ? '✓ crossed' : '✗ cut off'));
      if (c.enemy) m.append(h('span', { class: c.enemy }, c.enemy === 'ok' ? '✓ safe' : '✗ taken'));
    });
  }
  function reset() {
    clearInterval(timer); step = 'ready'; at(0); chips.forEach((_, i) => chip(i, i < 4 ? 'ok' : ''));
    link.setAttribute('class', 'fl-link on'); enemy.setAttribute('class', 'fl-enemy');
    go.disabled = pick < 0; go.textContent = 'Fly the plane'; marks();
    if (pick < 0) words('', 'Orders 1 to 4 got through.', 'The plane is about to leave net A, and its address will change. Pick your plan.');
    else words('', plans[pick].name + '.', 'Orders 1 to 4 got through on net A. Ready when you are.');
  }
  function run(ms: number, frame: (t: number) => void, end: () => void) {
    step = 'busy'; go.disabled = true;
    if (reduce) { frame(1); end(); return; }
    const t0 = performance.now();
    clearInterval(timer);
    timer = window.setInterval(() => { const t = Math.min(1, (performance.now() - t0) / ms); frame(t); if (t === 1) { clearInterval(timer); end(); } }, 33);
  }
  function fly() {
    const p = plans[pick], good = p.cross === 'ok'; reset(); words('', 'Leaving net A.', 'The address changes about now.');
    run(2600, (t) => {
      at(Math.min(1, t * 1.25));
      const due = Math.floor(Math.max(0, t - 0.4) / 0.6 * 4 + 1e-6); // orders 5 to 8 go out after the crossing
      for (let k = 0; k < due; k++) chip(4 + k, !good ? 'lost' : due < p.held ? 'late' : 'ok');
      const heard = t < 0.4 || (good && due >= p.held);
      link.setAttribute('class', `fl-link ${heard ? 'on' : 'off'}`);
    }, () => {
      const [a, b] = p.flew; words(good ? 'ok' : 'bad', a, b); score[pick].cross = good ? 'ok' : 'bad'; go.disabled = false;
      if (p.enemy) { step = 'crossed'; go.textContent = 'An enemy was listening. Let it try'; enemy.setAttribute('class', 'fl-enemy on'); }
      else { step = 'done'; go.textContent = 'Fly it again'; }
      marks();
    });
  }
  function attack() {
    const p = plans[pick], e = p.enemy!; words('', 'One packet, from the enemy.', '');
    enemy.setAttribute('class', 'fl-enemy on');
    run(1500, (t) => {
      const due = Math.floor(t * 4 + 1e-6);
      for (let k = 0; k < due; k++) chip(8 + k, e.fate);
      if (e.fate === 'theft' && due) { link.setAttribute('x2', '329'); link.setAttribute('y2', '87'); link.setAttribute('class', 'fl-link theft'); }
    }, () => {
      const safe = e.fate === 'ok'; words(safe ? 'ok' : 'bad', e.say[0], e.say[1]); score[pick].enemy = safe ? 'ok' : 'bad';
      step = 'done'; go.disabled = false; go.textContent = 'Fly it again'; marks();
    });
  }
  reset();
}
