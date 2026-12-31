// Looping figures: ```loop scene="london" title="<the conclusion>" alt="..."``` (the fence body is empty).
// Each scene is a pure function of time that returns SVG, so the build can print one frame (no JS, covers, feeds) and
// src/scripts/loops.ts can play, pause and scrub the rest. Same stage, same colours in every scene:
//   grey = waiting or missed, teal = reached the plane, red = the enemy, or a call that broke.
import flights from '../data/flights.json' with { type: 'json' };

const r = (n) => Math.round(n * 10) / 10;
const clamp = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const text = (x, y, s, cls = '', anchor = 'middle') => `<text x="${r(x)}" y="${r(y)}" class="lp-t ${cls}" text-anchor="${anchor}">${s}</text>`;
const box = (x, y, w, h, cls = '') => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" class="lp-b ${cls}"/>`;
const chip = (at, y, s, cls = '', o = 1) => { const w = 9 + 6.7 * String(s).length, x = Math.max(w / 2 + 1, Math.min(399 - w / 2, at)); return `<g opacity="${r(o)}">${box(x - w / 2, y - 9, w, 18, `chip ${cls}`)}${text(x, y + 4, s, `chip ${cls}`)}</g>`; };
const line = (x1, y1, x2, y2, cls = '') => `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" class="lp-l ${cls}"/>`;

const GY = 124; // the ground
const A = [108, 58], B = [292, 58], ENEMY = [374, 98];
const plane = (x, y, dir = 1) => `<path transform="translate(${r(x)} ${r(y)}) scale(${1.25 * dir} 1.25)" class="lp-plane" d="M-13 0 L9 -2.5 Q14 0 9 2.5 Z M-2 0 L-8 9 L-4 9 L5 0 L-4 -9 L-8 -9 Z M-11 0 L-15 5 L-12 5 L-8 0 L-12 -5 L-15 -5 Z"/>`;
const enemy = (o) => (o ? `<g opacity="${r(o)}"><path d="M367 ${GY} L374 102 L381 ${GY} Z" class="lp-l red"/><circle cx="374" cy="99" r="3.2" class="lp-dot red"/>${text(392, 137, 'enemy', 'red', 'end')}</g>` : '');
const nets = (inA) => `<path d="M8 ${GY} A100 104 0 0 1 208 ${GY} Z" class="lp-net ${inA ? 'on' : ''}"/><path d="M192 ${GY} A100 104 0 0 1 392 ${GY} Z" class="lp-net ${inA ? '' : 'on'}"/>`
  + `<line x1="0" y1="${GY}" x2="400" y2="${GY}" class="lp-l soft"/>` + text(16, 18, 'net A', inA ? '' : 'dim', 'start') + text(384, 18, 'net B', inA ? 'dim' : '', 'end');
// a list the base keeps: a title, then rows of [left, right, tone]
const list = (x, w, title, rows) => box(x, 142, w, 56) + text(x + 9, 157, title, 'dim', 'start')
  + rows.map(([a, b, cls = ''], i) => text(x + 9, 173 + 16 * i, a, cls, 'start') + text(x + w - 9, 173 + 16 * i, b, cls, 'end')).join('');
// the eight orders of every loop, and who read each one
const strip = (fates) => fates.map((f, i) => box(77 + 31 * i, 210, 27, 18, `chip ${f}`) + text(90.5 + 31 * i, 223, i + 1, `chip ${f}`)).join('');
const status = (s, cls = '') => text(200, 247, s, cls);
const at = (steps, t) => { let s = steps[0]; for (const x of steps) if (t >= x[0]) s = x; return s; };
// an order leaves the base at s, flies for d, and lands (or fades where nobody is)
const fly = (t, s, from, to, label, cls, d = 0.7) => { const k = seg(t, s, s + d); return t < s || t > s + d + 0.12 ? '' : chip(mix(from[0], to[0], k), mix(from[1], to[1], k), label, cls, t > s + d ? 0.4 : 1); };
const cross = (x, y) => `<path d="M${r(x - 6)} ${r(y - 6)}l12 12m0 -12l-12 12" class="lp-l red thick"/>`;
const course = (t, len = 7) => [42 + 296 * clamp(t / len), 58 - 10 * Math.sin(Math.PI * clamp(t / len))]; // over the border at len * 0.53
const under = (p) => [p[0], p[1] + 40]; // where an order lands: just below the address
const tagged = (p, s, cls, dir) => plane(...p, dir) + chip(p[0], p[1] + 24, s, cls);

const van = { len: 9, poster: 3.4, h: 252, draw(t) {
  const k = t < 8 ? t / 8 : 1, x = 48 + 300 * (k < 0.5 ? seg(k, 0, 0.5) : 1 - seg(k, 0.5, 1)), masts = [70, 200, 330];
  const near = masts.reduce((a, m) => (Math.abs(m - x) < Math.abs(a - x) ? m : a)), n = Math.min(9, Math.floor(t / 0.9 + 1e-6)), u = (t % 0.9) / 0.9;
  const p = u < 0.5 ? [mix(x, near, u * 2), mix(150, 72, u * 2)] : [mix(near, 200, u * 2 - 1), mix(72, 38, u * 2 - 1)];
  return `<path d="M10 172 A190 158 0 0 1 390 172 Z" class="lp-net on"/>` + text(16, 18, 'one radio network', 'dim', 'start')
    + masts.map((m) => `<path d="M${m - 26} 100 L${m} 76 L${m + 26} 100" class="lp-l"/>` + line(m, 78, m, 64, m === near ? 'teal' : '')).join('')
    + line(x, 156, near, 66, 'teal') + line(near, 66, 200, 40, 'teal') + box(168, 30, 64, 18, 'solid') + text(200, 43, 'gateway')
    + (t < 8.1 ? `<circle cx="${r(p[0])}" cy="${r(p[1])}" r="4" class="lp-dot teal"/>` : '')
    + line(0, 172, 400, 172, 'soft') + `<path transform="translate(${r(x)} 172) scale(${k < 0.5 ? 1 : -1} 1)" class="lp-plane" d="M-17 -5 V-19 H9 L17 -11 V-5 Z M-12 -5 a4 4 0 1 0 8 0 Z M5 -5 a4 4 0 1 0 8 0 Z"/>`
    + chip(x, 188, 'same address', 'teal') + text(200, 218, `packets through: ${n}`) + status('The van moves. Its network, and its address, don\'t.', 'dim');
} };

const lost = { len: 9.2, poster: 6.2, h: 252, draw(t) {
  const p = course(t), inA = p[0] < 200, from = [200, 134], dead = t > 6.9;
  const rows = [['10.0.1.2:42000', 'the plane', t < 5.4 ? 'teal' : '']]; if (t > 5.4) rows.push(['10.0.2.2:42000', 'nobody', 'red']);
  const f = Array.from({ length: 8 }, (_, i) => (i < 3 ? (t > [1.1, 2, 2.9][i] ? 'teal' : '') : t > 7 ? 'gone' : ''));
  return nets(inA) + enemy(0) + (dead ? '' : line(from[0], from[1], p[0], p[1] + 34, inA ? 'teal' : 'dash')) + tagged(p, inA ? '10.0.1.2' : '10.0.2.2', dead ? 'red' : inA ? 'teal' : '')
    + [0.4, 1.3, 2.2].map((s, i) => fly(t, s, from, under(course(s + 0.7)), i + 1, 'teal')).join('')
    + fly(t, 4, from, A, 4, 'gone') + fly(t, 4.6, under(course(4.6)), from, 'still here', 'teal') + fly(t, 6.2, from, under(course(6.9)), 'no such call', 'red')
    + (dead ? cross(200, 100) : '') + list(92, 216, "the base's list", rows) + strip(f)
    + status(...at([[0, 'The base finds the call by its address.', 'dim'], [3.7, 'New network, new address.'], [4.6, 'The plane checks in.'], [5.4, 'No such address on the list.', 'red'], [6.9, 'The base hangs up.', 'red']], t).slice(1));
} };

const london = { len: 12, poster: 9.9, h: 252, draw(t) {
  const p = course(t), inA = p[0] < 200, from = [200, 134], took = t > 7.7, e = seg(t, 6.6, 7);
  const last = took ? ['port 42000', '10.0.3.3', 'red'] : t > 4.9 ? ['port 42000', '10.0.2.2', 'teal'] : ['port 42000', '10.0.1.2', 'teal'];
  const S = [0.4, 1.3, 2.2, 4.95, 5.55, 6.15, 8.1, 9], f = S.map((s, i) => (t > s + 0.7 ? (i > 5 ? 'red' : 'teal') : i === 3 && t > 4 ? 'gone' : ''));
  const link = took ? line(...from, ...ENEMY, 'red') : line(...from, p[0], p[1] + 34, inA || t > 4.9 ? 'teal' : 'dash');
  return nets(inA) + link + tagged(p, inA ? '10.0.1.2' : '10.0.2.2', took ? '' : 'teal') + enemy(e)
    + S.map((s, i) => fly(t, s, from, i > 5 ? ENEMY : under(course(s + 0.7)), i + 1, i > 5 ? 'red' : 'teal')).join('')
    + fly(t, 4.2, under(course(4.2)), from, 'still here', 'teal') + fly(t, 7, ENEMY, from, 'port 42000', 'red')
    + list(92, 216, 'last heard from', [last, ['address', 'not checked', 'dim']]) + strip(f)
    + status(...at([[0, 'The base finds the call by its port.', 'dim'], [3.7, 'New network, new address.'], [4.2, 'The plane checks in, and the call moves with it.'], [6.6, 'Someone else heard the port number.'], [7.7, 'One packet, and the call moves again.', 'red']], t).slice(1));
} };

const directory = { len: 12.5, poster: 5.6, h: 252, draw(t) {
  const p = course(t), inA = p[0] < 200, from = [104, 134], dir = [296, 134], took = t > 8.5, e = seg(t, 6.8, 7.2);
  const row = t > 7.8 ? ['the plane', 'over here', 'red'] : t > 5 ? ['the plane', 'net B', 'teal'] : ['the plane', 'net A', 'teal'];
  const aim = took ? ['send to', 'the enemy', 'red'] : t > 5.6 ? ['send to', 'net B', 'teal'] : ['send to', 'net A', inA ? 'teal' : ''];
  const S = [0.4, 1.3, 2.2, 5.7, 5.85, 6.35, 8.7, 9.6], f = S.map((s, i) => (t > s + 0.7 ? (i > 5 ? 'red' : 'teal') : (i === 3 && t > 3.9) || (i === 4 && t > 4.8) ? 'gone' : ''));
  const link = took ? line(...from, ...ENEMY, 'red') : t > 5.6 || inA ? line(...from, p[0], p[1] + 34, 'teal') : line(...from, ...A, 'dash');
  return nets(inA) + link + tagged(p, '10.0.7.7', took ? '' : 'teal') + enemy(e)
    + S.map((s, i) => fly(t, s, from, i > 5 ? ENEMY : under(course(s + 0.7)), i + 1, i > 5 ? 'red' : 'teal')).join('')
    + fly(t, 3.9, from, A, 4, 'gone') + fly(t, 4.7, from, A, 5, 'gone') + fly(t, 4.3, under(course(4.3)), dir, 'I moved to B', 'teal') + fly(t, 7.1, ENEMY, dir, 'I am the plane', 'red')
    + list(8, 184, 'base', [aim]) + list(208, 184, 'directory', [row]) + fly(t, 5.05, [230, 184], [150, 184], 'net B', 'teal', 0.5) + fly(t, 7.9, [230, 184], [150, 184], 'moved', 'red', 0.5) + strip(f)
    + status(...at([[0, 'The base asks a directory where the plane is.', 'dim'], [3.7, 'The plane moved. The base is still aiming at net A.'], [5.6, 'The base finds out, and the late orders arrive together.'], [6.8, 'Nobody checks who is reporting.'], [8.5, 'So the enemy reports.', 'red']], t).slice(1));
} };

const both = { len: 11, poster: 4.75, h: 252, draw(t) {
  const X = (u) => [200 - 118 * Math.cos((Math.min(u, 9.6) * Math.PI) / 2.4), 56], p = X(t), inA = p[0] < 200, from = [200, 134], e = seg(t, 7.6, 8);
  const S = Array.from({ length: 8 }, (_, i) => 0.3 + 1.05 * i), n = S.filter((s) => t > s).length;
  const f = S.map((s) => (t > s + 0.7 ? 'teal' : ''));
  const pairs = S.map((s, i) => { const to = X(s + 0.7), hitA = to[0] < 200; return fly(t, s, from, hitA ? B : A, i + 1, 'gone') + fly(t, s, from, under(to), i + 1, 'teal'); }).join('');
  return nets(inA) + line(...from, ...(inA ? under(p) : A), inA ? 'teal' : 'dash') + line(...from, ...(inA ? B : under(p)), inA ? 'dash' : 'teal') + tagged(p, '10.0.7.7', 'teal', Math.sin((Math.min(t, 9.6) * Math.PI) / 2.4) >= 0 ? 1 : -1) + enemy(e) + pairs
    + fly(t, 8.2, ENEMY, from, 'hello?', 'red') + fly(t, 9.1, from, ENEMY, 'no such call', 'red')
    + list(92, 216, 'gateway: copy to both nets', [['orders sent', n], ['packets on the air', 2 * n, 'teal']]) + strip(f)
    + status(...at([[0, 'Every order goes out twice. One copy always lands.', 'dim'], [7.6, 'The enemy is not on the list.'], [9.1, 'So the base hangs up on it.', 'teal']], t).slice(1));
} };

const quic = { len: 12, poster: 8.5, h: 252, draw(t) {
  const p = course(t), inA = p[0] < 200, from = [200, 134], e = seg(t, 6.6, 7), id = flights.quicName;
  const S = [0.4, 1.3, 2.2, 4.4, 5.2, 6, 8.6, 9.5], f = S.map((s) => (t > s + 0.7 ? 'teal' : ''));
  const lock = (x, y, cls) => `<g transform="translate(${r(x)} ${r(y)})"><rect x="-5" y="-3" width="10" height="8" rx="1.5" class="lp-dot ${cls}"/><path d="M-3 -3 v-2.5 a3 3 0 0 1 6 0 V-3" class="lp-l ${cls}"/></g>`;
  const refused = t > 7.75 && t < 9.4;
  const rows = [[`call ${id}`, t > 4.3 ? '10.0.2.2' : '10.0.1.2', 'teal'], refused ? ["key doesn't fit", 'dropped', 'red'] : ['key', 'fits', 'teal']];
  return nets(inA) + line(...from, p[0], p[1] + 34, 'teal') + tagged(p, inA ? '10.0.1.2' : '10.0.2.2', 'teal') + lock(p[0] + 41, p[1] + 24, 'teal') + enemy(e)
    + S.map((s, i) => fly(t, s, from, under(course(s + 0.7)), i + 1, 'teal')).join('')
    + fly(t, 3.75, under(course(3.75)), from, `call ${id}`, 'teal', 0.5) + fly(t, 7, ENEMY, from, `call ${id}`, 'red') + (refused ? cross(226, 122) : '')
    + list(92, 216, "the base's list", rows) + strip(f)
    + status(...at([[0, 'The base finds the call by name, and checks the lock.', 'dim'], [3.7, 'New address, same name, same key.'], [6.6, 'The enemy has the name.'], [7.75, "It doesn't have the key.", 'teal']], t).slice(1));
} };

// ---- the recorded flights, on one clock: 0 is the moment the plane crosses ----
const FROM = -1.6, TO = 5.8, LANE = 74, TOP = 30;
export const replay = { len: TO - FROM + 2.4, poster: TO - FROM, w: 720, h: TOP + LANE * flights.runs.length + 30, wide: true, draw(t, W = 720) {
  const now = Math.min(FROM + t, TO), left = 8, right = W - 8, X = (s) => left + ((s - FROM) / (TO - FROM)) * (right - left), small = W < 560;
  let s = '';
  flights.runs.forEach((run, k) => {
    const y = TOP + LANE * k, up = y + 30, base = y + 52, down = y + 64; // plane line, base line, enemy line
    let teal = 0, red = 0, g = '';
    s += (k ? line(left, y - 4, right, y - 4, 'soft') : '');
    for (const [sent, read, who] of run.orders) {
      if (sent < FROM || sent > TO) continue;
      const over = who ? now >= read : now > sent + 0.4, cls = who === 'plane' ? 'teal' : who === 'enemy' ? 'red' : 'gone', yy = who === 'enemy' ? down : up;
      if (over && who === 'plane') teal++; if (over && who === 'enemy') red++;
      const live = now >= sent;
      if (!who) g += `<g class="${live ? '' : 'lp-ghost'}">${line(X(sent), base, X(sent) + 5, base - 9, 'gone')}</g>`;
      else if (read <= TO) g += `<g class="${live ? '' : 'lp-ghost'}">${line(X(sent), base, X(Math.min(read, live ? Math.max(now, sent) : read)), live && now < read ? mix(base, yy, clamp((now - sent) / (read - sent))) : yy, cls)}${over || !live ? `<circle cx="${r(X(read))}" cy="${yy}" r="3" class="lp-dot ${cls}"/>` : ''}</g>`;
    }
    const cut = Math.min(now, TO);
    s += line(X(cut), up, right, up, 'ghost') + line(X(cut), base, right, base, 'ghost') + line(left, up, X(cut), up, 'soft') + line(left, base, X(cut), base, 'soft') + g;
    if (now >= run.enemy) s += `<path d="M${r(X(run.enemy) - 5)} ${down + 5} l5 -9 l5 9 Z" class="lp-dot red"/>`;
    s += text(left, y + 14, run.name, 'b', 'start') + (small ? '' : text(left + 7.4 * run.name.length + 14, y + 14, run.when, 'dim', 'start'))
      + text(right, y + 14, `<tspan class="teal">${teal} plane</tspan>  <tspan class="${red ? 'red' : 'dim'}">${red} enemy</tspan>`, '', 'end');
  });
  const foot = TOP + LANE * flights.runs.length;
  flights.runs.forEach((_, k) => { const y = TOP + LANE * k; s += line(X(0), y + 20, X(0), y + 69, 'dash') + line(X(now), y + 20, X(now), y + 69, 'head'); }); // in the lanes only, so no line runs through a name
  s += text(X(0), 13, small ? 'crosses' : 'the plane crosses');
  for (let q = -1; q <= 5; q++) s += text(X(q), foot + 18, q === 0 ? '0 s' : q > 0 ? `+${q}` : q, 'dim');
  return s;
} };

export const scenes = { van, lost, london, directory, both, quic, replay };
export const frame = (name, t, w) => scenes[name].draw(t, w);
