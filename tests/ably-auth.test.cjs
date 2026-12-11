'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const driveAuth = require('../api/drive-auth');
const ablyToken = require('../api/ably-token');
const ablyPublish = require('../api/ably-publish');

const API_KEY = 'app123.key456:secret-value';
const ORIGIN = 'https://plans.example';
const DRIVE_KEY = Buffer.alloc(32, 7);
const SESSION = { refresh: 'opaque-google-refresh-token', clientId: 'plans-0123456789abcdef0123456789abcdef' };
const CHANNEL = 'plans:' + 'a'.repeat(64);

function stubDriveSession(t) {
  const originalSession = driveAuth.getAuthorizedDriveSession;
  const originalRealtime = driveAuth.getRealtimeContext;
  const valid = req => req.headers.host === 'plans.example' && req.headers.cookie === 'session=valid';
  driveAuth.getAuthorizedDriveSession = req => valid(req)
    ? { config: { origin: ORIGIN, key: DRIVE_KEY }, session: SESSION }
    : null;
  driveAuth.getRealtimeContext = async req => valid(req)
    ? { config: { origin: ORIGIN, key: DRIVE_KEY }, session: SESSION, channel: CHANNEL }
    : null;
  t.after(() => {
    driveAuth.getAuthorizedDriveSession = originalSession;
    driveAuth.getRealtimeContext = originalRealtime;
  });
}
function makeResponse() {
  const headers = {};
  return {
    headers,
    statusCode: 200,
    body: undefined,
    setHeader(name, value) { headers[name] = value; },
    end(body) { this.body = body; },
  };
}

async function invoke(handler, { method = 'POST', host = 'plans.example', origin = ORIGIN, cookie = 'session=valid' } = {}) {
  const req = { method, headers: { host, origin, cookie }, url: '/api/test' };
  const res = makeResponse();
  await handler(req, res);
  return res;
}

test('Ably auth endpoint issues a short-lived subscribe-only JWT for the exact sync channel', async t => {
  stubDriveSession(t);
  const previous = process.env.ABLY_API_KEY;
  process.env.ABLY_API_KEY = API_KEY;
  t.after(() => { if (previous === undefined) delete process.env.ABLY_API_KEY; else process.env.ABLY_API_KEY = previous; });

  const response = await invoke(ablyToken);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['Content-Type'], 'application/json');
  assert.match(response.headers['Cache-Control'], /no-store/);
  const payload = JSON.parse(response.body);
  assert.equal(payload.channel, CHANNEL);

  const [encodedHeader, encodedClaims, signature] = payload.token.split('.');
  const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString());
  const claims = JSON.parse(Buffer.from(encodedClaims, 'base64url').toString());
  assert.deepEqual(header, { typ: 'JWT', alg: 'HS256', kid: 'app123.key456' });
  assert.deepEqual(JSON.parse(claims['x-ably-capability']), { [CHANNEL]: ['subscribe'] });
  assert.equal(claims['x-ably-clientId'], SESSION.clientId);
  assert.equal(claims.exp - claims.iat, 900);
  assert.equal(
    claims['x-ably-revocation-key'],
    createHmac('sha256', DRIVE_KEY).update('plans-ably:' + SESSION.refresh).digest('hex'),
  );
  assert.equal(
    signature,
    createHmac('sha256', 'secret-value').update(encodedHeader + '.' + encodedClaims).digest('base64url'),
  );
});

test('Ably auth endpoint rejects unauthenticated, cross-origin, and misconfigured requests', async t => {
  stubDriveSession(t);
  const previous = process.env.ABLY_API_KEY;
  t.after(() => { if (previous === undefined) delete process.env.ABLY_API_KEY; else process.env.ABLY_API_KEY = previous; });

  assert.equal((await invoke(ablyToken, { method: 'GET' })).statusCode, 405);
  assert.equal((await invoke(ablyToken, { cookie: '' })).statusCode, 401);
  assert.equal((await invoke(ablyToken, { origin: 'https://attacker.example' })).statusCode, 403);

  delete process.env.ABLY_API_KEY;
  assert.equal((await invoke(ablyToken)).statusCode, 503);
  process.env.ABLY_API_KEY = 'not-a-valid-key';
  assert.equal((await invoke(ablyToken)).statusCode, 503);
});

test('Ably publish endpoint sends only a content-free notification after Drive authorization', async t => {
  stubDriveSession(t);
  const previousKey = process.env.ABLY_API_KEY;
  const previousFetch = global.fetch;
  process.env.ABLY_API_KEY = API_KEY;
  let captured;
  global.fetch = async (url, options) => {
    captured = { url, options };
    return { ok: true, status: 201 };
  };
  t.after(() => {
    if (previousKey === undefined) delete process.env.ABLY_API_KEY; else process.env.ABLY_API_KEY = previousKey;
    global.fetch = previousFetch;
  });

  const response = await invoke(ablyPublish);
  assert.equal(response.statusCode, 204);
  assert.equal(
    captured.url,
    'https://main.realtime.ably.net/channels/' + encodeURIComponent(CHANNEL) + '/messages',
  );
  assert.equal(captured.options.method, 'POST');
  assert.equal(captured.options.headers.Authorization, 'Basic ' + Buffer.from(API_KEY).toString('base64'));
  assert.deepEqual(JSON.parse(captured.options.body), { name: 'progress-changed', data: 'changed' });
  assert.equal(JSON.stringify(captured.options.body).includes('plans-app-v1'), false);
});

test('Ably publish endpoint does not publish without a valid session or when Ably is unavailable', async t => {
  stubDriveSession(t);
  const previousKey = process.env.ABLY_API_KEY;
  const previousFetch = global.fetch;
  process.env.ABLY_API_KEY = API_KEY;
  let calls = 0;
  global.fetch = async () => { calls++; return { ok: false, status: 403 }; };
  t.after(() => {
    if (previousKey === undefined) delete process.env.ABLY_API_KEY; else process.env.ABLY_API_KEY = previousKey;
    global.fetch = previousFetch;
  });

  assert.equal((await invoke(ablyPublish, { cookie: '' })).statusCode, 401);
  assert.equal(calls, 0);
  assert.equal((await invoke(ablyPublish)).statusCode, 502);
  assert.equal(calls, 1);
});
