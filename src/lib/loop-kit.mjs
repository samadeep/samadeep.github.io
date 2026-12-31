// The drawing kit every ```loop scene shares (src/lib/loops.mjs, src/lib/loops-proof.mjs).
export const r = (n) => Math.round(n * 10) / 10;
export const clamp = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
export const text = (x, y, s, cls = '', anchor = 'middle') => `<text x="${r(x)}" y="${r(y)}" class="lp-t ${cls}" text-anchor="${anchor}">${s}</text>`;
export const box = (x, y, w, h, cls = '') => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" class="lp-b ${cls}"/>`;
export const chip = (at, y, s, cls = '', o = 1) => { const w = 9 + 6.7 * String(s).length, x = Math.max(w / 2 + 1, Math.min(399 - w / 2, at)); return `<g opacity="${r(o)}">${box(x - w / 2, y - 9, w, 18, `chip ${cls}`)}${text(x, y + 4, s, `chip ${cls}`)}</g>`; };
export const line = (x1, y1, x2, y2, cls = '') => `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" class="lp-l ${cls}"/>`;
export const status = (s, cls = '') => text(200, 247, s, cls);
export const at = (steps, t) => { let s = steps[0]; for (const x of steps) if (t >= x[0]) s = x; return s; };
export const cross = (x, y) => `<path d="M${r(x - 6)} ${r(y - 6)}l12 12m0 -12l-12 12" class="lp-l red thick"/>`;
