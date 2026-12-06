// Caches every X post linked on its own line in a post, so cards render at build
// with no X script, no tracking and no layout jump (src/lib/remark-xpost.mjs).
//   src/data/x/<id>.json   trimmed post data (committed)
//   public/x/<id>/*        avatar and photos (committed, served from our origin)
// Uses the public syndication endpoint that X's own embeds call. Never fails the build:
// a post that can't be fetched renders as a plain "view on X" card.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const POSTS = 'src/content/posts', DATA = 'src/data/x', PUB = 'public/x';
export const X_URL = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d+)\S*$/;

const ids = new Set();
for (const f of readdirSync(POSTS).filter((f) => f.endsWith('.md') || f.endsWith('.mdx')))
  for (const line of readFileSync(join(POSTS, f), 'utf8').split('\n')) {
    const m = line.trim().match(X_URL);
    if (m) ids.add(m[2]);
  }

// same token X's embed computes from the id
const token = (id) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');

async function save(url, dir, name) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), Buffer.from(await r.arrayBuffer()));
    return name;
  } catch { return null; }
}

async function trim(t, dir) {
  const u = t.user;
  const avatar = await save(u.profile_image_url_https.replace('_normal', '_bigger'), dir, `${u.screen_name}.jpg`);
  const media = [];
  for (const [i, m] of (t.mediaDetails ?? []).slice(0, 4).entries()) {
    const ext = (m.media_url_https.match(/\.(\w+)$/) ?? [, 'jpg'])[1];
    const file = await save(`${m.media_url_https}?name=medium`, dir, `m${i}.${ext}`) ?? await save(m.media_url_https, dir, `m${i}.${ext}`);
    if (file) media.push({ file, type: m.type, w: m.original_info?.width, h: m.original_info?.height, alt: m.ext_alt_text ?? '' });
  }
  return {
    id: t.id_str, created_at: t.created_at, text: t.text, range: t.display_text_range,
    entities: { urls: t.entities?.urls ?? [], mentions: t.entities?.user_mentions ?? [], hashtags: t.entities?.hashtags ?? [], media: t.entities?.media ?? [] },
    user: { name: u.name, handle: u.screen_name, verified: !!(u.is_blue_verified || u.verified), avatar },
    media, truncated: !!t.note_tweet, // long posts: the endpoint returns only the first ~280 characters
    likes: t.favorite_count ?? null, replies: t.conversation_count ?? null,
  };
}

let fetched = 0, failed = 0;
for (const id of ids) {
  const out = join(DATA, `${id}.json`);
  if (existsSync(out)) continue;
  try {
    const r = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${token(id)}&lang=en`);
    const t = r.ok ? await r.json() : null;
    if (!t || t.__typename !== 'Tweet') throw new Error(`status ${r.status}${t ? ' ' + t.__typename : ''}`);
    const dir = join(PUB, id);
    const data = await trim(t, dir);
    if (t.quoted_tweet) data.quoted = await trim(t.quoted_tweet, dir);
    mkdirSync(DATA, { recursive: true });
    writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
    fetched++;
  } catch (e) {
    failed++;
    console.warn(`[fetch-x] ${id}: ${e.message} (renders as a link card)`);
  }
}
console.log(`[fetch-x] ${ids.size} linked, ${fetched} fetched, ${failed} failed, ${ids.size - fetched - failed} cached`);
