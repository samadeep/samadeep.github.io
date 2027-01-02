// ```chart fences -> one inline SVG chart in the site's mono font, numbered with the figures.
//
//   ```chart title="<the conclusion, with its number>" sub="units, scope" note="caveats" alt="every value in words"
//   bar                     # or: line
//   unit ms                 # optional, printed after each value
//   accent "Fixed"          # the one bar or point the reader should look at (teal); the rest stay grey
//   "Standard softmax" 0
//   "Fixed" 1.523e-8
//   ```
//
// `curves` compares several lines on a log x axis, and marks each line's best point:
//
//   curves
//   x connections in the pool
//   accent "slow storage"
//   curve "local SSD" 1:20 5:63 16:100 100:80        # x:y pairs, y on a 0 to max scale
//
// Bars run sideways, so long labels and phones both fit. A line chart takes "x label" value rows in order.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;
const PAD = 20;
const F = { label: 14, value: 13, tick: 12 };
const textW = (s, size) => String(s).length * size * 0.6 * 1.04; // mono: every glyph is 0.6em wide

function parse(src) {
  const c = { kind: 'bar', unit: '', accent: null, rows: [], x: '', curves: [] };
  for (const raw of src.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    if (!line || line.startsWith('#')) continue;
    let m;
    if (line === 'bar' || line === 'line' || line === 'curves') c.kind = line;
    else if ((m = line.match(/^x\s+(.+)$/))) c.x = m[1];
    else if ((m = line.match(/^curve\s+"([^"]*)"\s+(.+)$/))) c.curves.push({ label: m[1], pts: m[2].trim().split(/\s+/).map((p) => p.split(':').map(Number)) });
    else if ((m = line.match(/^unit\s+(.+)$/))) c.unit = m[1].replace(/^"|"$/g, '');
    else if ((m = line.match(/^accent\s+"([^"]*)"$/))) c.accent = m[1];
    else if ((m = line.match(/^"([^"]*)"\s+(-?[\d.]+(?:e-?\d+)?)$/i))) c.rows.push({ label: m[1], v: Number(m[2]) });
    else throw new Error(`chart: can't read line: ${line}`);
  }
  if (c.kind === 'curves') {
    if (!c.curves.length || c.curves.some((k) => k.pts.some((p) => p.length !== 2 || p.some(Number.isNaN) || p[0] <= 0))) throw new Error('chart: curves need x:y pairs with x > 0');
    if (c.accent && !c.curves.some((k) => k.label === c.accent)) throw new Error(`chart: accent "${c.accent}" is not a curve label`);
    return c;
  }
  if (!c.rows.length) throw new Error('chart: no rows');
  if (c.accent && !c.rows.some((r) => r.label === c.accent)) throw new Error(`chart: accent "${c.accent}" is not a row label`);
  return c;
}

const fmt = (v) => (v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(2) : String(+v.toPrecision(4)));
const unitOf = (c) => (!c.unit ? '' : c.unit === '%' ? '%' : ' ' + c.unit);
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function bars(c, W) {
  const labelW = Math.max(...c.rows.map((r) => textW(r.label, F.label))) + 14;
  const valW = Math.max(...c.rows.map((r) => textW(fmt(r.v) + unitOf(c), F.value))) + 10;
  const x0 = PAD + labelW, span = W - PAD - valW - x0, max = Math.max(...c.rows.map((r) => r.v), 0) || 1;
  const RH = 34, BH = 20;
  let s = '';
  c.rows.forEach((r, i) => {
    const y = PAD + i * RH, len = Math.max(r.v > 0 ? 2 : 0, (r.v / max) * span), hot = r.label === c.accent;
    s += `<text class="cl${hot ? ' hot' : ''}" x="${r1(x0 - 14)}" y="${r1(y + BH / 2)}" text-anchor="end" dominant-baseline="central" font-size="${F.label}">${esc(r.label)}</text>`;
    s += `<rect class="cb${hot ? ' hot' : ''}" x="${r1(x0)}" y="${r1(y)}" width="${r1(len)}" height="${BH}" rx="3"/>`;
    s += `<text class="cv${hot ? ' hot' : ''}" x="${r1(x0 + len + 8)}" y="${r1(y + BH / 2)}" dominant-baseline="central" font-size="${F.value}">${esc(fmt(r.v) + unitOf(c))}</text>`;
  });
  s += `<path class="caxis" d="M${r1(x0)} ${PAD - 6}V${r1(PAD + c.rows.length * RH - RH + BH + 6)}"/>`;
  return { w: W, h: Math.ceil(PAD * 2 + (c.rows.length - 1) * RH + BH), body: s };
}

function line(c, W) {
  const H = W < 500 ? 240 : 300, left = PAD + 56, right = W - PAD - 10, topY = PAD + 10, base = H - PAD - 30;
  const max = niceMax(Math.max(...c.rows.map((r) => r.v))), n = c.rows.length;
  const X = (i) => (n === 1 ? (left + right) / 2 : left + (i * (right - left)) / (n - 1));
  const Y = (v) => base - (v / max) * (base - topY);
  let s = '';
  for (let k = 0; k <= 4; k++) {
    const v = (max * k) / 4, y = Y(v);
    s += `<path class="cgrid" d="M${r1(left)} ${r1(y)}H${r1(right)}"/>`;
    s += `<text class="ct" x="${r1(left - 8)}" y="${r1(y)}" text-anchor="end" dominant-baseline="central" font-size="${F.tick}">${esc(fmt(v))}</text>`;
  }
  // x labels: first, last and the accent always; the rest only where they cannot touch a neighbour
  const gap = Math.max(...c.rows.map((r) => textW(r.label, F.tick))) + 10;
  const keep = [0, n - 1, c.rows.findIndex((r) => r.label === c.accent)].filter((i) => i >= 0);
  for (let i = 0; i < n; i++) if (keep.every((k) => Math.abs(X(k) - X(i)) >= gap)) keep.push(i);
  for (const i of new Set(keep))
    s += `<text class="ct" x="${r1(X(i))}" y="${r1(base + 18)}" text-anchor="middle" dominant-baseline="central" font-size="${F.tick}">${esc(c.rows[i].label)}</text>`;
  s += `<polyline class="cline" points="${c.rows.map((r, i) => `${r1(X(i))},${r1(Y(r.v))}`).join(' ')}"/>`;
  c.rows.forEach((r, i) => {
    const hot = r.label === c.accent;
    s += `<circle class="cpt${hot ? ' hot' : ''}" cx="${r1(X(i))}" cy="${r1(Y(r.v))}" r="${hot ? 6 : 3.5}"/>`;
    if (hot) s += `<text class="cv hot" x="${r1(X(i))}" y="${r1(Y(r.v) - 16)}" text-anchor="middle" font-size="${F.value}">${esc(fmt(r.v) + unitOf(c))}</text>`;
  });
  if (c.unit) s += `<text class="ct" x="${r1(left - 8)}" y="${r1(topY - 14)}" text-anchor="end" font-size="${F.tick}">${esc(c.unit)}</text>`;
  return { w: W, h: H, body: s };
}

// several lines on one log x axis; each gets a dash pattern, a key above the plot and its best x written on the peak
const DASH = ['', '7 5', '2 5', '12 4 2 4'];
function curves(c, W) {
  const keyH = 22 * c.curves.length, left = PAD + 44, right = W - PAD - 14, topY = PAD + keyH + 26, base = topY + (W < 500 ? 190 : 230), H = base + 52;
  const xs = c.curves.flatMap((k) => k.pts.map((p) => p[0])), lo = Math.log(Math.min(...xs)), hi = Math.log(Math.max(...xs));
  const max = niceMax(Math.max(...c.curves.flatMap((k) => k.pts.map((p) => p[1]))));
  const X = (v) => left + ((Math.log(v) - lo) / (hi - lo)) * (right - left), Y = (v) => base - (v / max) * (base - topY);
  let s = '';
  for (let k = 0; k <= 4; k++) {
    const v = (max * k) / 4;
    s += `<path class="cgrid" d="M${r1(left)} ${r1(Y(v))}H${r1(right)}"/><text class="ct" x="${r1(left - 8)}" y="${r1(Y(v))}" text-anchor="end" dominant-baseline="central" font-size="${F.tick}">${esc(fmt(v) + (c.unit === '%' ? '%' : ''))}</text>`;
  }
  for (const v of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((v) => Math.log(v) >= lo - 1e-9 && Math.log(v) <= hi + 1e-9))
    s += `<text class="ct" x="${r1(X(v))}" y="${r1(base + 18)}" text-anchor="middle" dominant-baseline="central" font-size="${F.tick}">${v}</text>`;
  if (c.x) s += `<text class="ct" x="${r1((left + right) / 2)}" y="${r1(base + 40)}" text-anchor="middle" dominant-baseline="central" font-size="${F.tick}">${esc(c.x)}</text>`;
  c.curves.forEach((k, i) => {
    const hot = k.label === c.accent, y = PAD + i * 22, dash = hot ? '' : ` stroke-dasharray="${DASH[(i % 3) + 1]}"`;
    s += `<path class="cline${hot ? ' hot' : ''}"${dash} d="M${PAD} ${y}h34"/><text class="cl${hot ? ' hot' : ''}" x="${PAD + 44}" y="${y}" dominant-baseline="central" font-size="${F.value}">${esc(k.label)}</text>`;
    s += `<polyline class="cline${hot ? ' hot' : ''}"${dash} points="${k.pts.map((p) => `${r1(X(p[0]))},${r1(Y(p[1]))}`).join(' ')}"/>`;
    const best = k.pts.reduce((a, b) => (b[1] > a[1] ? b : a));
    s += `<circle class="cpt${hot ? ' hot' : ''}" cx="${r1(X(best[0]))}" cy="${r1(Y(best[1]))}" r="5"/><text class="cv${hot ? ' hot' : ''}" x="${r1(X(best[0]))}" y="${r1(Y(best[1]) - 14)}" text-anchor="middle" font-size="${F.value}">${best[0]}</text>`;
  });
  return { w: W, h: H, body: s };
}

function draw(c, W, alt, cls) {
  const { w, h, body } = c.kind === 'curves' ? curves(c, W) : c.kind === 'line' ? line(c, W) : bars(c, W);
  return { w, h, svg: `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(alt)}">${body}</svg>` };
}

// two widths, so text stays at its real size: 640 for the column, 360 for phones (CSS swaps them under 720px)
export function renderChart(src, alt) {
  const c = parse(src);
  const wide = draw(c, 640, alt, 'fig-svg chart-svg');
  return { ...wide, narrow: draw(c, 360, alt, 'fig-svg chart-svg') };
}
