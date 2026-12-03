// YouTube Wrapped lookup server (Cloudflare Worker).
// Holds your YouTube Data API key so visitors don't need one. Visitors' browsers send only video IDs
// and channel IDs, never their history, dates or searches. Nothing is logged or stored.
//
// Settings (Cloudflare dashboard → your Worker → Settings → Variables and Secrets):
//   YT_KEY           (secret)  your YouTube Data API v3 key
//   ALLOWED_ORIGINS  (text)    where your site lives, e.g. https://yourname.github.io  (comma-separated; * allows any)

const API = 'https://www.googleapis.com/youtube/v3/';
// Cloudflare's free plan allows 50 outside requests and 10 ms of CPU per call, so each call stays small:
// 50 videos = 1 YouTube request; 25 channels = 1 YouTube request + 25 picture downloads.
const MAX_VIDEO_IDS = 50;
const MAX_CHANNEL_IDS = 25;
const ID_RE = /^[\w-]{11}$/, CH_RE = /^UC[\w-]{22}$/;

class QuotaError extends Error {}

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes('*') || allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (allowed.includes('*') ? '*' : origin) : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), {status, headers: {...headers, 'Content-Type': 'application/json'}});

async function google(endpoint, params, env) {
  const url = API + endpoint + '?' + new URLSearchParams({...params, key: env.YT_KEY});
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    const text = await r.text();
    if (r.status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(text)) throw new QuotaError('quota');
    if (r.status >= 500) { await new Promise(s => setTimeout(s, 400 * 2 ** attempt)); continue; }
    let msg = '';
    try { msg = JSON.parse(text).error.message; } catch { msg = text.slice(0, 200); }
    throw new Error('YouTube said (' + r.status + '): ' + msg);
  }
  throw new Error('google unavailable');
}

const isoSeconds = s => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || '');
  return m ? (+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0)) : null;
};
// Keep only what the Wrapped uses, in short keys.
function slim(v) {
  const sn = v.snippet || {}, cd = v.contentDetails || {}, td = v.topicDetails || {};
  return {
    d: isoSeconds(cd.duration),
    c: sn.categoryId || null,
    t: (sn.tags || []).slice(0, 15),
    tp: (td.topicCategories || []).map(u => decodeURIComponent(u.split('/').pop())),
    l: sn.defaultAudioLanguage || sn.defaultLanguage || null,
    p: sn.publishedAt || null,
    ch: sn.channelId || null,
  };
}

async function videos(ids, env) {
  const out = {};
  try {
    const data = await google('videos', {part: 'snippet,contentDetails,topicDetails', id: ids.join(','), maxResults: 50,
      fields: 'items(id,snippet(channelId,categoryId,publishedAt,tags,defaultAudioLanguage,defaultLanguage),contentDetails(duration),topicDetails(topicCategories))'}, env);
    for (const v of data.items || []) out[v.id] = slim(v);
  } catch (e) {
    if (e instanceof QuotaError) return {videos: out, quota: true};
    throw e;
  }
  for (const id of ids) if (!(id in out)) out[id] = null;   // deleted or private
  return {videos: out, quota: false};
}

async function toDataUrl(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const type = r.headers.get('Content-Type') || 'image/jpeg';
  if (!type.startsWith('image/')) return null;
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > 60000) return null;
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return 'data:' + type.split(';')[0] + ';base64,' + btoa(bin);
}

// Channel pictures come back as data: URLs so the page can draw them into its shareable images.
async function channels(ids, env) {
  const out = {};
  let data;
  try { data = await google('channels', {part: 'snippet', id: ids.join(','), maxResults: 50, fields: 'items(id,snippet(thumbnails(default(url))))'}, env); }
  catch (e) { if (e instanceof QuotaError) return {channels: out, quota: true}; throw e; }
  await Promise.all((data.items || []).map(async c => {
    const url = c.snippet && c.snippet.thumbnails && c.snippet.thumbnails.default && c.snippet.thumbnails.default.url;
    out[c.id] = url ? await toDataUrl(url).catch(() => null) : null;
  }));
  for (const id of ids) if (!(id in out)) out[id] = null;
  return {channels: out, quota: false};
}

export default {
  async fetch(req, env, ctx) {
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/') return json({ok: true, service: 'youtube-wrapped-lookup'}, 200, h);
    if (req.method !== 'POST') return json({error: 'not_found'}, 404, h);
    if (h['Access-Control-Allow-Origin'] === 'null') return json({error: 'origin_not_allowed'}, 403, h);
    if (!env.YT_KEY) return json({error: 'server_not_configured'}, 500, h);
    let body;
    try { body = await req.json(); } catch { return json({error: 'bad_json'}, 400, h); }
    const ids = Array.isArray(body && body.ids) ? [...new Set(body.ids.map(String))] : [];
    try {
      if (path === '/v1/videos') {
        const ok = ids.filter(id => ID_RE.test(id));
        if (!ok.length || ok.length > MAX_VIDEO_IDS) return json({error: 'bad_ids', max: MAX_VIDEO_IDS}, 400, h);
        const r = await videos(ok, env);
        return json(r, r.quota && !Object.keys(r.videos).length ? 429 : 200, h);
      }
      if (path === '/v1/channels') {
        const ok = ids.filter(id => CH_RE.test(id));
        if (!ok.length || ok.length > MAX_CHANNEL_IDS) return json({error: 'bad_ids', max: MAX_CHANNEL_IDS}, 400, h);
        const r = await channels(ok, env);
        return json(r, r.quota && !Object.keys(r.channels).length ? 429 : 200, h);
      }
    } catch (e) {
      return json({error: 'lookup_failed', detail: String(e.message || e).replace(/key=[\w-]+/g, 'key=…').slice(0, 300)}, 502, h);
    }
    return json({error: 'not_found'}, 404, h);
  },
};
