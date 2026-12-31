// Loops for the proved binary search post. Every number comes from src/data/proofs.json (public/labs/prove-java-python-code/results).
// Grey is waiting or ruled out, teal is what holds, red is where it breaks.
import proofs from '../data/proofs.json' with { type: 'json' };
import { r, clamp, seg, mix, text, box, chip, line, status, at, cross } from './loop-kit.mjs';

const say = (steps, t) => status(...at(steps, t).slice(1));
const fmt = (n) => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('en-US');
const rows = (x, y, w, title, list) => box(x, y, w, 24 + 16 * list.length) + text(x + 9, y + 15, title, 'dim', 'start')
  + list.map(([a, b, cls = ''], i) => text(x + 9, y + 32 + 16 * i, a, '', 'start') + text(x + w - 9, y + 32 + 16 * i, b, cls, 'end')).join('');
const stamp = (x, y, s, cls, o = 1) => { const w = 18 + 7.4 * s.length; return o ? `<g opacity="${r(o)}">${box(x - w / 2, y - 12, w, 24, `chip ${cls}`)}${text(x, y + 4.5, s, `b ${cls}`)}</g>` : ''; };

// ---- how the search works, and the promise the proof leans on ----
const VALUES = [3, 8, 12, 19, 24, 31, 40, 57], CX = (i) => 41 + 45.5 * i;
const search = { len: 9.9, poster: 5.6, h: 252, draw(t) {
  const steps = [[0, 7, 3], [4, 7, 5], [6, 7, 6]], k = t < 3.4 ? 0 : t < 6.4 ? 1 : 2, [low, high, mid] = steps[k], u = t - [0, 3.4, 6.4][k];
  const looked = u > 1.1, found = k === 2 && looked;
  let s = text(12, 22, 'looking for 40', 'b', 'start') + text(388, 22, `look ${k + 1} of 3`, 'dim', 'end');
  VALUES.forEach((v, i) => { const out = i < low || i > high, m = i === mid && u > 0.5; s += box(CX(i) - 20, 62, 40, 32, `chip ${out ? 'gone' : m && found ? 'teal' : m ? 'solid' : ''}`) + text(CX(i), 82, v, out ? 'dim' : m && found ? 'teal b' : m ? 'b' : ''); });
  const x1 = CX(low) - 22, x2 = CX(high) + 22;
  s += `<path d="M${r(x1)} 104 v7 H${r(x2)} v-7" class="lp-l teal"/>` + text(Math.min(270, (x1 + x2) / 2), 128, 'if 40 is here, it is in this part', 'teal');
  if (u > 0.5) s += chip(CX(mid), 48, 'mid', found ? 'teal' : '');
  s += rows(92, 146, 216, 'one look', [['low + high', `${low} + ${high} = ${low + high}`], ['mid', u > 0.5 ? `${mid}, which holds ${VALUES[mid]}` : '...', found ? 'teal' : '']]);
  return s + say([[0, 'Look in the middle.', 'dim'], [1.1, '19 is too small, so the left part is out.'], [3.4, 'Look in the middle of what is left.', 'dim'], [4.5, '31 is too small as well.'], [6.4, 'Once more.', 'dim'], [7.5, 'Found it, in three looks out of eight items.', 'teal']], t);
} };

// ---- the sum that runs off the end ----
const MAX = 2147483647, RX = (v) => 200 + 180 * (v / 2147483648);
const ruler = (y) => line(20, y, 380, y) + line(20, y - 8, 20, y + 8) + line(380, y - 8, 380, y + 8) + line(200, y - 5, 200, y + 5, 'soft')
  + text(20, y + 24, '-2,147,483,648', 'dim', 'start') + text(200, y + 24, '0', 'dim') + text(380, y + 24, '2,147,483,647', 'dim', 'end');
const wrap = { len: 11.2, poster: 8.9, h: 252, draw(t) {
  const y = 84, grow = seg(t, 0.4, 4.6), n = t < 4.7 ? Math.round(mix(100000000, proofs.fits, grow)) : t < 5.8 ? proofs.fits : proofs.breaks, high = n - 1;
  const over = t > 5.8, jump = seg(t, 5.9, 7.1), landed = t > 7.1, half = seg(t, 8, 8.8);
  let s = text(12, 22, 'every number a Java int can hold', 'dim', 'start') + ruler(y);
  const X = over ? (jump < 0.3 ? mix(380, 398, jump / 0.3) : jump < 0.7 ? 420 : mix(4, 20, (jump - 0.7) / 0.3)) : RX(2 * high);
  if (over && !landed) s += `<path d="M380 ${y} C 398 ${y - 62}, 2 ${y - 62}, 20 ${y}" class="lp-l red dash"/>`;
  if (X < 400) s += `<circle cx="${r(X)}" cy="${y}" r="5" class="lp-dot ${over ? 'red' : 'teal'}"/>`;
  s += landed ? chip(20, y - 22, 'low + high', 'red') : !over ? chip(Math.min(RX(2 * high), 352), y - 22, 'low + high', 'teal') : '';
  if (half) { const m = mix(20, RX(proofs.mid), half); s += `<circle cx="${r(m)}" cy="${y}" r="5" class="lp-dot red"/>` + (half === 1 ? chip(m, y - 22 - 0, 'mid', 'red') : ''); }
  const sum = over ? (landed ? fmt(proofs.sum) : '...') : fmt(2 * high), mid = over ? (half === 1 ? fmt(proofs.mid) : '...') : fmt(high);
  s += rows(60, 128, 280, 'the last look, in a growing array', [['items', fmt(n)], ['low + high', sum, over ? 'red' : 'teal'], ['mid', mid, over ? 'red' : 'teal']]);
  return s + say([[0, 'The array grows. The sum grows twice as fast.', 'dim'], [4.6, `${fmt(proofs.fits)} items: it just fits.`, 'teal'], [5.8, 'One more item.'], [7.1, 'The sum comes back in at the other end.', 'red'], [8.8, `There is no item at ${fmt(proofs.mid)}.`, 'red']], t);
} };

// ---- one proof, two kinds of number ----
const SIZES = [[10, '10'], [1000, '1,000'], [1e6, '1 million'], [proofs.fits, '1,073,741,824'], [proofs.breaks, '1,073,741,825']];
const worlds = { len: 10.2, poster: 8.8, h: 252, draw(t) {
  const lane = (y, name, wall, verdict, cls) => {
    let s = box(8, y, 384, 88) + text(18, y + 17, name, 'b', 'start');
    s += line(20, y + 52, wall ? 300 : 380, y + 52) + (wall ? line(300, y + 42, 300, y + 62, 'thick') : `<path d="M374 ${y + 47} l7 5 l-7 5" class="lp-l"/>`);
    s += wall ? text(300, y + 78, 'ints end here', 'dim') : text(380, y + 78, 'no end', 'dim', 'end');
    const k = Math.min(4, Math.floor(t / 1.35)), u = t / 1.35 - k;
    for (let i = 0; i <= k; i++) { const at_ = [56, 112, 172, 276, 326][i], bad = wall && i === 4, o = i < k ? 1 : clamp(u * 3); s += `<g opacity="${r(o)}"><circle cx="${at_}" cy="${y + 52}" r="4.5" class="lp-dot ${bad ? 'red' : 'teal'}"/></g>`; }
    if (wall && k === 4 && u > 0.4) s += cross(326, y + 52);
    return s + stamp(330, y + 18, verdict, cls, seg(t, 7.4, 7.8));
  };
  const k = Math.min(4, Math.floor(t / 1.35));
  return text(12, 20, 'the same search, the same rules', 'dim', 'start') + text(388, 20, `${SIZES[k][1]} items`, '', 'end')
    + lane(32, 'numbers from school', false, 'Proved', 'teal') + lane(128, 'numbers in Java', true, 'Not proved', 'red')
    + say([[0, 'Where does low + high land?', 'dim'], [5.4, 'One item too many, for one of them.'], [7.4, 'Both verdicts are right about their own numbers.']], t);
} };

// ---- a search that never finds anything ----
const empty = { len: 12, poster: 10.4, h: 252, draw(t) {
  const asks = [40, 19, 7], k = Math.min(2, Math.floor(t / 1.7)), u = t - 1.7 * k, second = t > 7.2, hit = t > 8.8;
  let s = box(8, 12, 178, 62, 'solid') + text(18, 28, 'the whole search', 'dim', 'start') + text(97, 55, 'return -1;', 'b');
  VALUES.forEach((v, i) => { const hot = hit && v === 40; s += box(202 + 24 * i, 28, 22, 22, `chip ${hot ? 'red' : ''}`) + text(213 + 24 * i, 43, v, hot ? 'red b' : ''); });
  const ask = second ? 40 : asks[k];
  s += text(202, 20, 'the array', 'dim', 'start') + text(202, 68, `is ${ask} here?`, '', 'start') + (second || u > 0.7 ? text(388, 68, '"no"', 'b', 'end') : '');
  const rule = (y, a, b, mark, cls, o) => `<g opacity="${r(o)}">${box(8, y, 384, 44)}${text(18, y + 18, a, '', 'start')}${text(18, y + 34, b, '', 'start')}${text(382, y + 26, mark, `b ${cls}`, 'end')}</g>`;
  s += rule(88, 'If it says where the item is,', 'the item is there.', t > 0.7 ? 'holds' : '', 'teal', 1);
  s += rule(140, 'If it says the item is missing,', 'the item is missing.', hit ? 'broken' : '', 'red', second ? seg(t, 7.2, 7.8) : 0.001);
  s += hit ? stamp(200, 212, 'Not proved', 'red', seg(t, 9.2, 9.6)) : t > 5.2 && !second ? stamp(200, 212, 'Proved', 'teal', seg(t, 5.2, 5.6)) : '';
  return s + say([[0, 'It never says where, so it can never be wrong about it.', 'dim'], [5.2, 'One rule, one line of code, one proof.', 'teal'], [7.2, 'Add the rule that was missing.'], [8.8, '40 was there all along.', 'red']], t);
} };

// ---- old line against new line ----
const PAIRS = [[0, 7], [4, 7], [1000000, 2000000], [proofs.apart.low, proofs.apart.high]];
const against = { len: 9.4, poster: 8.6, h: 252, draw(t) {
  const k = Math.min(3, Math.floor(t / 1.9)), u = t - 1.9 * k, [lo, hi] = PAIRS[k], last = k === 3, shown = u > 1;
  const nw = lo + Math.trunc((hi - lo) / 2), ol = last ? proofs.apart.old : Math.trunc((lo + hi) / 2);
  const x = seg(u, 0, 0.8);
  let s = rows(92, 10, 216, 'any low, any high', [['low', fmt(lo)], ['high', fmt(hi)]]);
  s += line(150, 66, 100, 96, u < 1 ? 'teal' : '') + line(250, 66, 300, 96, u < 1 ? 'teal' : '');
  if (u < 0.85) s += `<circle cx="${r(mix(150, 100, x))}" cy="${r(mix(66, 96, x))}" r="4" class="lp-dot teal"/><circle cx="${r(mix(250, 300, x))}" cy="${r(mix(66, 96, x))}" r="4" class="lp-dot teal"/>`;
  s += box(8, 96, 184, 48, 'solid') + text(18, 113, 'before', 'dim', 'start') + text(100, 132, '(low + high) / 2') + box(208, 96, 184, 48, 'solid') + text(218, 113, 'after', 'dim', 'start') + text(300, 132, 'low + (high - low) / 2');
  if (shown) s += chip(100, 172, fmt(ol), last ? 'red' : 'teal') + chip(300, 172, fmt(nw), 'teal') + stamp(200, 207, last ? 'different' : 'same', last ? 'red' : 'teal');
  return s + say([[0, 'Same input to both. Do they agree?', 'dim'], [5.7, 'Now a pair the checker found.', 'dim'], [6.8, 'Nobody wrote down a rule, and here is the bug.', 'red']], t);
} };

// ---- every check on one line: how big an array did it think about? ----
const LANE = 46, TOP = 34, BITS = 31;
const coverage = { len: 10.2, poster: 9.4, w: 720, h: TOP + LANE * proofs.checks.length + 30, wide: true, draw(t, W = 720) {
  const small = W < 560, left = 8, right = W - (small ? 8 : 150), X = (n) => left + (Math.log2(n) / BITS) * (right - left), now = 2 ** (BITS * clamp(t / 7.8));
  const edge = X(proofs.breaks); let s = '';
  proofs.checks.forEach((c, k) => {
    const y = TOP + LANE * k, b = y + 26, end = c.to === 'every size' ? 2 ** BITS : c.to === 'stuck' ? 0 : c.to === 'breaks' ? proofs.breaks : c.to;
    const upto = Math.min(now, end || 1), past = now >= proofs.breaks, fail = c.to === 'breaks' && past, done = t > 7.8;
    s += (k ? line(left, y - 3, W - 8, y - 3, 'soft') : '') + line(left, b, right, b, 'ghost');
    if (end) s += line(left, b, Math.max(left + 2, X(Math.max(1, upto))), b, 'teal thick');
    if (c.to === 'stuck' && done) s += line(left, b, right, b, 'dash gone');
    if (fail) s += cross(edge, b);
    s += text(left, y + 13, small ? c.short : c.name, 'b', 'start');
    const cls = c.says === 'crash' || c.says === 'differs here' || c.says === 'Not proved' ? 'red' : 'teal', show = typeof c.to === 'number' ? now >= c.to : c.to === 'breaks' ? past : done;
    if (show) s += text(W - 8, small ? y + 13 : b + 4, c.says, `b ${cls}`, 'end');
    if (!small && c.seconds) s += text(left + 7.4 * c.name.length + 14, y + 13, `${c.seconds} s`, 'dim', 'start');
  });
  const foot = TOP + LANE * proofs.checks.length;
  s += proofs.checks.map((_, k) => line(edge, TOP + LANE * k + 18, edge, TOP + LANE * k + 40, 'dash red')).join('') + text(Math.min(edge, W - 8), 20, small ? 'it breaks here' : 'it breaks here: 1,073,741,825 items', 'red', 'end');
  if (t < 7.8) proofs.checks.forEach((_, k) => { s += line(X(now), TOP + LANE * k + 19, X(now), TOP + LANE * k + 33, 'head'); }); // beside the bars only, so it never runs through a name
  for (const [n, l] of [[1, '1 item'], [1024, '1 thousand'], [2 ** 20, small ? 'million' : '1 million'], [2 ** 30, small ? 'billion' : '1 billion']]) s += text(X(n), foot + 18, l, 'dim', n === 1 ? 'start' : small && n === 2 ** 30 ? 'end' : 'middle');
  return s;
} };

export const proofScenes = { search, wrap, worlds, empty, against, coverage };
