// Paragraph rhythm check, run after `astro build` (npm run rhythm).
// The bar comes from Sharon Li's "Time in the Chaos", his reference for spacing and writing sense:
// median paragraph 14 words, 41% of paragraphs 12 words or fewer, 1 paragraph in 208 over 60 words.
// Main-read paragraphs only: fold-outs, figures, the TL;DR and code are skipped.
// Posts dated from RHYTHM_FROM on must pass; older posts are reported, not failed.
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const RHYTHM_FROM = '2026-12-06';
const BAR = { median: 20, beats: 0.3, beatWords: 12, long: 60 };

const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, ' ');

let failed = 0;
const rows = [];
for (const f of readdirSync('src/content/posts').filter((f) => /\.mdx?$/.test(f)).sort()) {
  const src = readFileSync(`src/content/posts/${f}`, 'utf8');
  if (/^draft:\s*true/m.test(src)) continue;
  const date = (src.match(/^date:\s*'?(\d{4}-\d{2}-\d{2})/m) ?? [])[1] ?? f.slice(0, 10);
  const slug = f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.mdx?$/, '');
  const page = `dist/posts/${slug}/index.html`;
  if (!existsSync(page)) continue;
  const html = readFileSync(page, 'utf8');
  const start = html.indexOf('class="prose');
  const body = html.slice(start)
    .replace(/<details[\s\S]*?<\/details>/g, '').replace(/<figure[\s\S]*?<\/figure>/g, '')
    .replace(/<aside[\s\S]*?<\/aside>/g, '').replace(/<section[^>]*footnotes[\s\S]*?<\/section>/g, '');
  const words = [...body.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1]).trim().split(/\s+/).filter(Boolean).length).filter((n) => n > 0);
  if (!words.length) continue;
  const med = median(words), beats = words.filter((n) => n <= BAR.beatWords).length / words.length, long = words.filter((n) => n > BAR.long).length;
  const ok = med <= BAR.median && beats >= BAR.beats && long === 0;
  const strict = date >= RHYTHM_FROM;
  if (strict && !ok) failed++;
  rows.push(`${ok ? 'ok  ' : strict ? 'FAIL' : 'old '} ${slug.padEnd(42).slice(0, 42)} median ${String(med).padStart(4)}  beats ${(beats * 100).toFixed(0).padStart(3)}%  >${BAR.long}w ${long}  paras ${words.length}`);
}
console.log(`rhythm bar: median <= ${BAR.median} words, >= ${BAR.beats * 100}% of paragraphs <= ${BAR.beatWords} words, none over ${BAR.long}\n` + rows.join('\n'));
if (failed) { console.error(`[rhythm] ${failed} post(s) from ${RHYTHM_FROM} on miss the bar`); process.exit(1); }
