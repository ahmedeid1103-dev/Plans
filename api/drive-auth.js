const { randomBytes, createHash, createHmac, createCipheriv, createDecipheriv, timingSafeEqual } = require('node:crypto');
const TOKEN = 'https://oauth2.googleapis.com/token';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const SCOPES = ['openid', DRIVE_SCOPE];
const FLOW = '__Host-plans-drive-flow';
const SESSION = '__Host-plans-drive-session';
const LIVE = '__Host-plans-drive-live';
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
function channelFor(config, permissionId) {
  return 'plans:' + createHmac('sha256', config.key).update(config.origin + ':' + permissionId).digest('hex');
}
async function googleSubject(accessToken) {
  if (typeof accessToken !== 'string' || !accessToken) return null;
  const result = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: 'Bearer ' + accessToken },
    signal: AbortSignal.timeout(7000),
  });
  if (!result.ok) return null;
  const subject = (await result.json()).sub;
  return typeof subject === 'string' && subject.length > 0 && subject.length <= 255
    && /^[A-Za-z0-9._-]+$/.test(subject) ? subject : null;
}
async function drivePermissionId(accessToken) {
  if (typeof accessToken !== 'string' || !accessToken) return null;
  const result = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)', {
    headers: { Authorization: 'Bearer ' + accessToken },
    signal: AbortSignal.timeout(7000),
  });
  if (!result.ok) return null;
  const id = (await result.json()).user?.permissionId;
  return typeof id === 'string' && id ? id : null;
}
function equal(a, b) {
  const left = Buffer.from(a || ''), right = Buffer.from(b || '');
  return left.length === right.length && timingSafeEqual(left, right);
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
  const expiredFlow = cookie(FLOW, '', 0), expiredSession = cookie(SESSION, '', 0), expiredLive = cookie(LIVE, '', 0);

  if (action === 'callback' && req.method === 'GET') {
    const flow = read(config, req, FLOW);
    if (!flow || !query.get('code') || !equal(query.get('state'), flow.state)) {
      return redirect('/?drive=not-connected', [expiredFlow]);
    }
    try {
      const result = await token(config, { grant_type: 'authorization_code', code: query.get('code'),
        redirect_uri: config.redirect, code_verifier: flow.verifier });
      const grantedScopes = new Set((result.data.scope || '').split(/\s+/).filter(Boolean));
      if (!result.ok || !result.data.refresh_token || typeof result.data.access_token !== 'string'
        || !SCOPES.every(scope => grantedScopes.has(scope))) {
        return redirect('/?drive=not-connected', [expiredFlow]);
      }
      const subject = await googleSubject(result.data.access_token);
      if (!subject) return redirect('/?drive=not-connected', [expiredFlow]);
      const permissionId = await drivePermissionId(result.data.access_token);
      if (!permissionId) return redirect('/?drive=not-connected', [expiredFlow]);
      const accountKey = createHmac('sha256', config.key).update('plans-account:' + config.origin + ':' + subject).digest('hex');
      const ttl = Math.min(90 * DAY, Number(result.data.refresh_token_expires_in) || 90 * DAY);
      return redirect('/?drive=connected', [expiredFlow, issue(config, SESSION, { refresh: result.data.refresh_token, accountKey, realtimeChannel: channelFor(config, permissionId), realtimeUntil: Date.now() + LIVE_TTL * 1000, clientId: 'plans-' + randomBytes(16).toString('hex') }, ttl)]);
    } catch { return redirect('/?drive=unavailable', [expiredFlow]); }
  }

  if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' });
  if (req.headers.origin !== config.origin) return send(403, { error: 'wrong_origin' });
  if (action === 'connect') {
    const state = nonce(), verifier = nonce();
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: config.id, redirect_uri: config.redirect, response_type: 'code',
      scope: SCOPES.join(' '), access_type: 'offline', prompt: 'select_account consent', state, code_challenge: challenge, code_challenge_method: 'S256' });
    res.setHeader('Set-Cookie', issue(config, FLOW, { state, verifier }, 600));
    return send(200, { url: url.toString() });
  }
  if (action === 'disconnect') {
    res.setHeader('Set-Cookie', [expiredFlow, expiredSession, expiredLive]);
    return send(200, { connected: false });
  }
  if (action === 'session') {
    const current = read(config, req, SESSION);
    if (typeof current?.accountKey !== 'string' || !/^[a-f0-9]{64}$/.test(current.accountKey)) return send(401, { error: 'not_connected' });
    return send(200, { accountKey: current.accountKey });
  }
  if (action !== 'token') return send(404, { error: 'unknown_action' });
  const session = read(config, req, SESSION);
  if (!session) return send(401, { error: 'not_connected' });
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
      const clientId = session.clientId || ('plans-' + createHash('sha256').update('plans-device:' + session.refresh).digest('hex').slice(0, 32));
      res.setHeader('Set-Cookie', issue(config, SESSION, { refresh: result.data.refresh_token, accountKey: session.accountKey, realtimeChannel: session.realtimeChannel, realtimeUntil: session.realtimeUntil, clientId }, ttl));
    }
    return send(200, { accessToken: result.data.access_token, expiresIn: result.data.expires_in, accountKey: session.accountKey });
  } catch { return send(502, { error: 'temporarily_unavailable' }); }
};


module.exports.getAuthorizedDriveSession = function (req) {
  const config = configuration();
  if (!config) return null;
  let expectedHost;
  try { expectedHost = new URL(config.origin).host; } catch { return null; }
  if (req.headers.host !== expectedHost) return null;
  const session = read(config, req, SESSION);
  if (!session || typeof session.refresh !== 'string' || !session.refresh) return null;
  const clientId = typeof session.clientId === 'string' && /^plans-[a-f0-9]{32}$/i.test(session.clientId)
    ? session.clientId
    : 'plans-' + createHash('sha256').update('plans-device:' + session.refresh).digest('hex').slice(0, 32);
  return { config, session: { ...session, clientId } };
};


module.exports.getRealtimeContext = async function (req, res) {
  const auth = module.exports.getAuthorizedDriveSession(req);
  if (!auth) return null;

  // The encrypted session pins the channel to the Google account verified at sign-in.
  if (auth.session.realtimeUntil > Date.now() && /^plans:[a-f0-9]{64}$/.test(auth.session.realtimeChannel || '')) {
    return { ...auth, channel: auth.session.realtimeChannel };
  }

  const bindingFor = refresh => createHash('sha256').update(refresh).digest('hex');
  const cached = read(auth.config, req, LIVE);
  if (cached?.binding === bindingFor(auth.session.refresh) && /^plans:[a-f0-9]{64}$/.test(cached.channel)) {
    return { ...auth, channel: cached.channel };
  }

  try {
    const refreshed = await token(auth.config, {
      grant_type: 'refresh_token',
      refresh_token: auth.session.refresh,
    });
    if (!refreshed.ok || typeof refreshed.data.access_token !== 'string') return null;

    let refresh = auth.session.refresh;
    const cookies = [];
    if (typeof refreshed.data.refresh_token === 'string' && refreshed.data.refresh_token) {
      refresh = refreshed.data.refresh_token;
      const ttl = Math.max(1, Math.floor((auth.session.exp - Date.now()) / 1000));
      cookies.push(issue(auth.config, SESSION, {
        refresh,
        accountKey: auth.session.accountKey,
        clientId: auth.session.clientId,
      }, ttl));
    }

    const accountResponse = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',
      {
        headers: { Authorization: 'Bearer ' + refreshed.data.access_token },
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!accountResponse.ok) {
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
      return null;
    }

    const permissionId = (await accountResponse.json()).user?.permissionId;
    if (typeof permissionId !== 'string' || !permissionId) {
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
      return null;
    }

    const channel = channelFor(auth.config, permissionId);
    cookies.push(issue(auth.config, LIVE, {
      binding: bindingFor(refresh),
      channel,
    }, LIVE_TTL));
    res.setHeader('Set-Cookie', cookies);

    return {
      ...auth,
      session: { ...auth.session, refresh },
      channel,
    };
  } catch {
    return null;
  }
};
