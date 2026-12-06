// An X post URL alone on its own line becomes a static card, drawn from the cache
// that scripts/fetch-x.mjs writes (src/data/x/<id>.json, images in public/x/<id>/).
// No widgets.js: nothing loads from X, the card follows the theme, and the page never jumps.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const X_URL = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d+)\S*$/;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// X returns some text already entity-encoded (&amp;); decode first so we don't double-escape
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtNum = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n));

// Entity indices count code points, so slice an array of code points, not the UTF-16 string.
function body(t) {
  const cps = Array.from(t.text);
  const [from, to] = t.range ?? [0, cps.length];
  const ents = [
    ...t.entities.urls.map((e) => ({ i: e.indices, html: `<a href="${esc(e.expanded_url)}" rel="noopener">${esc(e.display_url)}</a>` })),
    ...t.entities.mentions.map((e) => ({ i: e.indices, html: `<a href="https://x.com/${esc(e.screen_name)}" rel="noopener">@${esc(e.screen_name)}</a>` })),
    ...t.entities.hashtags.map((e) => ({ i: e.indices, html: `<a href="https://x.com/hashtag/${esc(e.text)}" rel="noopener">#${esc(e.text)}</a>` })),
  ].filter((e) => e.i[0] >= from && e.i[1] <= to).sort((a, b) => a.i[0] - b.i[0]);
  let out = '', at = from;
  for (const e of ents) {
    out += esc(decode(cps.slice(at, e.i[0]).join(''))) + e.html;
    at = e.i[1];
  }
  out += esc(decode(cps.slice(at, to).join('')));
  return out.trim().replace(/\n/g, '<br>');
}

function card(t, id, url, quoted = false) {
  const u = t.user;
  const href = url ?? `https://x.com/${u.handle}/status/${t.id}`;
  const avatar = u.avatar ? `<img class="xp-av" src="/x/${id}/${esc(u.avatar)}" alt="" width="40" height="40" loading="lazy">` : `<span class="xp-av xp-av-none" aria-hidden="true">${esc(u.name[0] ?? '?')}</span>`;
  const media = t.media.length
    ? `<div class="xp-media xp-n${t.media.length}">${t.media.map((m) => `<a href="${esc(href)}" rel="noopener" class="xp-m${m.type !== 'photo' ? ' xp-video' : ''}"><img src="/x/${id}/${esc(m.file)}" alt="${esc(m.alt || (m.type === 'photo' ? 'Image attached to the post' : 'Video preview, plays on X'))}" loading="lazy"${m.w ? ` width="${m.w}" height="${m.h}"` : ''}></a>`).join('')}</div>`
    : '';
  const stats = !quoted && t.likes != null ? `<span class="xp-stat">${fmtNum(t.likes)} likes</span>` : '';
  return `<${quoted ? 'div class="xp xp-quoted"' : 'figure class="xp"'} data-pagefind-ignore>
<header class="xp-head">${avatar}<span class="xp-who"><b>${esc(u.name)}</b><span>@${esc(u.handle)}</span></span>${quoted ? '' : `<a class="xp-logo" href="${esc(href)}" rel="noopener" aria-label="View on X">𝕏</a>`}</header>
<blockquote class="xp-text" cite="${esc(href)}">${body(t)}${t.truncated ? `… <a class="xp-more" href="${esc(href)}" rel="noopener">Show more on X</a>` : ''}</blockquote>${media}${t.quoted ? card(t.quoted, id, null, true) : ''}
<footer class="xp-foot"><a href="${esc(href)}" rel="noopener"><time datetime="${esc(t.created_at)}">${fmtDate(t.created_at)}</time></a>${stats}${quoted ? '' : `<a class="xp-open" href="${esc(href)}" rel="noopener">View on X →</a>`}</footer>
</${quoted ? 'div' : 'figure'}>`;
}

function fallback(handle, url) {
  return `<figure class="xp xp-missing" data-pagefind-ignore><header class="xp-head"><span class="xp-av xp-av-none" aria-hidden="true">𝕏</span><span class="xp-who"><b>Post by @${esc(handle)}</b><span>couldn't be loaded at build time</span></span></header><footer class="xp-foot"><a class="xp-open" href="${esc(url)}" rel="noopener">View on X →</a></footer></figure>`;
}

export function remarkXpost() {
  return (tree) => {
    tree.children = tree.children.map((n) => {
      if (n.type !== 'paragraph' || n.children.length !== 1) return n;
      const c = n.children[0];
      const raw = c.type === 'link' ? c.url : c.type === 'text' ? c.value.trim() : '';
      const m = raw.match(X_URL);
      if (!m) return n;
      const file = join(process.cwd(), 'src/data/x', `${m[2]}.json`);
      if (!existsSync(file)) return { type: 'html', value: fallback(m[1], raw) };
      return { type: 'html', value: card(JSON.parse(readFileSync(file, 'utf8')), m[2], raw) };
    });
  };
}
