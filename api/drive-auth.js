const { randomBytes, createHash, createHmac, createCipheriv, createDecipheriv, timingSafeEqual } = require('node:crypto');
const TOKEN = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const FLOW = '__Host-plans-drive-flow';
const SESSION = '__Host-plans-drive-session';
const LIVE = '__Host-plans-drive-live';
const ABLY = 'https://main.realtime.ably.net';
const LIVE_TTL = 600;
const ENDPOINT = '/api/drive-auth';
const DAY = 86400;
const nonce = () => randomBytes(32).toString('base64url');

function configuration() {
  const { GOOGLE_DRIVE_CLIENT_ID: id, GOOGLE_DRIVE_CLIENT_SECRET: secret,
    PLANS_DRIVE_SESSION_KEY: encoded, PLANS_DRIVE_ORIGIN: origin } = process.env;
  const key = Buffer.from(encoded || '', 'base64url');
  if (!id || !secret || key.length !== 32 || !/^https:\/\/[a-z0-9.-]+$/i.test(origin || '')) return null;
  return { id, secret, key, origin, redirect: origin + ENDPOINT + '?action=callback' };
}
function seal(config, name, data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', config.key, iv);
  cipher.setAAD(Buffer.from(config.origin + ':' + name));
  return Buffer.concat([iv, cipher.update(JSON.stringify(data)), cipher.final(), cipher.getAuthTag()]).toString('base64url');
}
function read(config, req, name) {
  const part = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  if (!part || part.length > 4000) return null;
  try {
    const packed = Buffer.from(part.slice(name.length + 1), 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', config.key, packed.subarray(0, 12));
    decipher.setAAD(Buffer.from(config.origin + ':' + name));
    decipher.setAuthTag(packed.subarray(-16));
    const value = JSON.parse(Buffer.concat([decipher.update(packed.subarray(12, -16)), decipher.final()]).toString());
    return value.exp > Date.now() ? value : null;
  } catch { return null; }
}
function cookie(name, value, ttl) {
  return name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + ttl;
}
function issue(config, name, data, ttl) {
  return cookie(name, seal(config, name, { ...data, exp: Date.now() + ttl * 1000 }), ttl);
}
async function token(config, params) {
  const result = await fetch(TOKEN, {
    method: 'POST', body: new URLSearchParams({ client_id: config.id, client_secret: config.secret, ...params }),
    signal: AbortSignal.timeout(10000)
  });
  return { ok: result.ok, data: await result.json() };
}
function equal(a, b) {
  const left = Buffer.from(a || ''), right = Buffer.from(b || '');
  return left.length === right.length && timingSafeEqual(left, right);
}
async function liveChannel(config, req, res, session) {
  const binding = createHash('sha256').update(session.refresh).digest('base64url');
  const cached = read(config, req, LIVE);
  if (cached?.binding === binding && /^plans:[a-f0-9]{64}$/.test(cached.channel)) return cached.channel;
  const refreshed = await token(config, { grant_type: 'refresh_token', refresh_token: session.refresh });
  if (!refreshed.ok || typeof refreshed.data.access_token !== 'string') return null;
  const account = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)', {
    headers: { Authorization: 'Bearer ' + refreshed.data.access_token },
    signal: AbortSignal.timeout(7000),
  });
  if (!account.ok) return null;
  const id = (await account.json()).user?.permissionId;
  if (!id || typeof id !== 'string') return null;
  const channel = 'plans:' + createHmac('sha256', config.key).update(config.origin + ':' + id).digest('hex');
  res.setHeader('Set-Cookie', issue(config, LIVE, { binding, channel }, LIVE_TTL));
  return channel;
}
async function ablyCall(key, path, body) {
  return fetch(ABLY + path, {
    method: 'POST', headers: {
      Authorization: 'Basic ' + Buffer.from(key).toString('base64'),
      'Content-Type': 'application/json', 'X-Ably-Version': '1.2',
    }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000),
  });
}
module.exports = async function driveAuth(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const send = (code, data) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
  };
  const redirect = (target, cookies = []) => {
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.statusCode = 303;
    res.setHeader('Location', target);
    res.end();
  };
  const config = configuration();
  const query = new URL(req.url, 'https://local.invalid').searchParams;
  const action = query.get('action');
  if (!config) return send(503, { error: 'not_configured' });
  if (req.headers.host !== new URL(config.origin).host) return send(403, { error: 'wrong_host' });
  const expiredFlow = cookie(FLOW, '', 0), expiredSession = cookie(SESSION, '', 0);

  if (action === 'callback' && req.method === 'GET') {
    const flow = read(config, req, FLOW);
    if (!flow || !query.get('code') || !equal(query.get('state'), flow.state)) {
      return redirect('/?drive=not-connected', [expiredFlow]);
    }
    try {
      const result = await token(config, { grant_type: 'authorization_code', code: query.get('code'),
        redirect_uri: config.redirect, code_verifier: flow.verifier });
      if (!result.ok || !result.data.refresh_token || !result.data.scope?.split(' ').includes(SCOPE)) {
        return redirect('/?drive=not-connected', [expiredFlow]);
      }
      const ttl = Math.min(90 * DAY, Number(result.data.refresh_token_expires_in) || 90 * DAY);
      return redirect('/?drive=connected', [expiredFlow, issue(config, SESSION, { refresh: result.data.refresh_token }, ttl)]);
    } catch { return redirect('/?drive=unavailable', [expiredFlow]); }
  }

  if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' });
  if (req.headers.origin !== config.origin) return send(403, { error: 'wrong_origin' });
  if (action === 'connect') {
    const state = nonce(), verifier = nonce();
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: config.id, redirect_uri: config.redirect, response_type: 'code',
      scope: SCOPE, access_type: 'offline', prompt: 'consent', state, code_challenge: challenge, code_challenge_method: 'S256' });
    res.setHeader('Set-Cookie', issue(config, FLOW, { state, verifier }, 600));
    return send(200, { url: url.toString() });
  }
  if (action === 'disconnect') {
    res.setHeader('Set-Cookie', [expiredFlow, expiredSession, cookie(LIVE, '', 0)]);
    return send(200, { connected: false });
  }
  const liveAction = action === 'live-subscribe' || action === 'live-publish';
  if (action !== 'token' && !liveAction) return send(404, { error: 'unknown_action' });
  const session = read(config, req, SESSION);
  if (!session) return send(401, { error: 'not_connected' });
  if (liveAction) {
    const key = process.env.PLANS_ABLY_API_KEY || '';
    const name = key.split(':')[0];
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/.test(key)) return send(503, { error: 'live_not_configured' });
    try {
      const channel = await liveChannel(config, req, res, session);
      if (!channel) return send(401, { error: 'not_connected' });
      if (action === 'live-publish') {
        const result = await ablyCall(key, '/channels/' + encodeURIComponent(channel) + '/messages', { name: 'progress-changed', data: 'changed' });
        return result.ok ? send(200, { sent: true }) : send(502, { error: 'live_unavailable' });
      }
      const result = await ablyCall(key, '/keys/' + encodeURIComponent(name) + '/requestToken',
        { keyName: name, timestamp: Date.now(), ttl: LIVE_TTL * 1000, capability: JSON.stringify({ [channel]: ['subscribe'] }) });
      if (!result.ok) return send(502, { error: 'live_unavailable' });
      const lease = await result.json();
      if (typeof lease.token !== 'string' || !Number.isFinite(lease.expires)) return send(502, { error: 'live_unavailable' });
      const expires = lease.expires < 1e12 ? lease.expires * 1000 : lease.expires;
      return send(200, { token: lease.token, channel, expiresAt: Math.min(expires, Date.now() + LIVE_TTL * 1000) });
    } catch { return send(502, { error: 'live_unavailable' }); }
  }
  try {
    const result = await token(config, { grant_type: 'refresh_token', refresh_token: session.refresh });
    if (!result.ok && result.data.error === 'invalid_grant') {
      res.setHeader('Set-Cookie', expiredSession);
      return send(401, { error: 'not_connected' });
    }
    if (!result.ok || typeof result.data.access_token !== 'string' || !Number.isFinite(result.data.expires_in)) {
      return send(502, { error: 'temporarily_unavailable' });
    }
    if (result.data.refresh_token) {
      const ttl = Math.max(1, Math.floor((session.exp - Date.now()) / 1000));
      res.setHeader('Set-Cookie', issue(config, SESSION, { refresh: result.data.refresh_token }, ttl));
    }
    return send(200, { accessToken: result.data.access_token, expiresIn: result.data.expires_in });
  } catch { return send(502, { error: 'temporarily_unavailable' }); }
};
