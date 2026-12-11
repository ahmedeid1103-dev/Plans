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
const SESSION = { refresh: 'opaque-google-refresh-token' };

function stubDriveSession(t) {
  const original = driveAuth.getAuthorizedDriveSession;
  driveAuth.getAuthorizedDriveSession = req => {
    if (req.headers.host !== 'plans.example' || req.headers.cookie !== 'session=valid') return null;
    return { config: { origin: ORIGIN, key: DRIVE_KEY }, session: SESSION };
  };
  t.after(() => { driveAuth.getAuthorizedDriveSession = original; });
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

async function invoke(handler, { method = 'POST', host = 'plans.example', origin = ORIGIN, cookie = 'session=valid', clientId = 'plans-123e4567-e89b-42d3-a456-426614174000' } = {}) {
  const url = '/api/test' + (clientId ? '?clientId=' + encodeURIComponent(clientId) : '');
  const req = { method, headers: { host, origin, cookie }, url };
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
  assert.equal(response.headers['Content-Type'], 'application/jwt');
  assert.match(response.headers['Cache-Control'], /no-store/);

  const [encodedHeader, encodedClaims, signature] = response.body.split('.');
  const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString());
  const claims = JSON.parse(Buffer.from(encodedClaims, 'base64url').toString());
  assert.deepEqual(header, { typ: 'JWT', alg: 'HS256', kid: 'app123.key456' });
  assert.deepEqual(JSON.parse(claims['x-ably-capability']), { 'plans:sync': ['subscribe'] });
  assert.equal(claims['x-ably-clientId'], 'plans-123e4567-e89b-42d3-a456-426614174000');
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
  assert.equal((await invoke(ablyToken, { clientId: '' })).statusCode, 400);
  assert.equal((await invoke(ablyToken, { clientId: 'attacker-controlled-id' })).statusCode, 400);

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
    'https://main.realtime.ably.net/channels/plans%3Async/messages',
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
