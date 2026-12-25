/* Xl7 — Cloudflare Pages Function: sends a Web Push to the other seat when a
   message arrives. Needs these environment variables on the Pages project:
     SUPABASE_URL, SUPABASE_SERVICE_KEY, VAPID_PUBLIC, VAPID_PRIVATE,
     VAPID_SUBJECT (mailto:...), PUSH_TOKEN (shared secret with the DB webhook) */

const enc = new TextEncoder();

function b64urlToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
function bytesToB64url(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function concat() {
  const parts = Array.prototype.slice.call(arguments);
  let len = 0;
  parts.forEach(function (p) { len += p.length; });
  const out = new Uint8Array(len);
  let off = 0;
  parts.forEach(function (p) { out.set(p, off); off += p.length; });
  return out;
}

async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt, info: info }, key, len * 8);
  return new Uint8Array(bits);
}

async function vapidAuth(endpoint, env) {
  const aud = new URL(endpoint).origin;
  const header = { typ: 'JWT', alg: 'ES256' };
  const payload = {
    aud: aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT || 'mailto:xl7@example.com'
  };
  const unsigned = bytesToB64url(enc.encode(JSON.stringify(header))) + '.' +
    bytesToB64url(enc.encode(JSON.stringify(payload)));
  const pub = b64urlToBytes(env.VAPID_PUBLIC);
  const jwk = {
    kty: 'EC', crv: 'P-256',
    x: bytesToB64url(pub.slice(1, 33)),
    y: bytesToB64url(pub.slice(33, 65)),
    d: bytesToB64url(b64urlToBytes(env.VAPID_PRIVATE)),
    ext: true
  };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  return 'vapid t=' + unsigned + '.' + bytesToB64url(sig) + ', k=' + env.VAPID_PUBLIC;
}

async function encryptPayload(sub, data) {
  const uaPub = b64urlToBytes(sub.p256dh);
  const authSecret = b64urlToBytes(sub.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const info = concat(enc.encode('WebPush: info\u0000'), uaPub, asPub);
  const prk = await hkdf(authSecret, ecdh, info, 32);
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\u0000'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\u0000'), 12);

  const plain = enc.encode(JSON.stringify(data));
  const padded = new Uint8Array(plain.length + 1);
  padded.set(plain);
  padded[plain.length] = 2;

  const key = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, padded));

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

function kindLabel(kind) {
  return ({ image: 'صورة', video: 'فيديو', voice: 'رسالة صوتية', sticker: 'ستيكر', file: 'ملف' })[kind] || 'رسالة جديدة';
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY || !env.VAPID_PUBLIC || !env.VAPID_PRIVATE) {
    return new Response(JSON.stringify({ ok: false, error: 'not_configured' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
  if (env.PUSH_TOKEN && request.headers.get('x-xl7-token') !== env.PUSH_TOKEN) {
    return new Response(JSON.stringify({ ok: false, error: 'forbidden' }), { status: 403, headers: { 'content-type': 'application/json' } });
  }
  let hook = {};
  try { hook = await request.json(); } catch (e) { hook = {}; }
  const rec = hook.record || hook;
  if (!rec || !rec.seat) {
    return new Response(JSON.stringify({ ok: false, error: 'no_record' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }
  const body = rec.body && String(rec.body).trim() ? String(rec.body).slice(0, 140) : kindLabel(rec.kind);
  const payload = {
    title: (rec.author_name || 'Xl7'),
    body: body,
    tag: 'xl7-' + (rec.id || Date.now()),
    url: '/'
  };

  const headers = {
    apikey: env.SUPABASE_SERVICE_KEY,
    Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY,
    'content-type': 'application/json'
  };
  const url = env.SUPABASE_URL + '/rest/v1/push_subs?select=endpoint,p256dh,auth,seat&seat=neq.' + encodeURIComponent(rec.seat);
  const res = await fetch(url, { headers: headers });
  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false, error: 'subs_read_failed', status: res.status }), { status: 502, headers: { 'content-type': 'application/json' } });
  }
  const subs = await res.json();
  const results = [];
  for (const sub of subs) {
    try {
      const auth = await vapidAuth(sub.endpoint, env);
      const encBody = await encryptPayload(sub, payload);
      const r = await fetch(sub.endpoint, {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: '86400',
          Urgency: 'high'
        },
        body: encBody
      });
      results.push({ seat: sub.seat, status: r.status });
      if (r.status === 404 || r.status === 410) {
        await fetch(env.SUPABASE_URL + '/rest/v1/push_subs?endpoint=eq.' + encodeURIComponent(sub.endpoint), {
          method: 'DELETE', headers: headers
        });
      }
    } catch (e) {
      results.push({ seat: sub.seat, error: String(e).slice(0, 120) });
    }
  }
  return new Response(JSON.stringify({ ok: true, sent: results }), { headers: { 'content-type': 'application/json' } });
}
