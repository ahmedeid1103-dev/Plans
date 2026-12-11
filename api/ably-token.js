'use strict';

const { createHmac } = require('node:crypto');
const driveAuth = require('./drive-auth');

const CHANNEL = 'plans:sync';
const TOKEN_TTL_SECONDS = 15 * 60;

function send(res, status, body, contentType = 'application/json') {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType);
  if (body === null) return res.end();
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

module.exports = async function ablyToken(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const auth = driveAuth.getAuthorizedDriveSession(req);
  if (!auth) return send(res, 401, { error: 'not_connected' });
  if (req.headers.origin !== auth.config.origin) return send(res, 403, { error: 'wrong_origin' });

  const query = new URL(req.url, 'https://local.invalid').searchParams;
  const clientId = query.get('clientId') || '';
  if (!/^plans-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientId)) {
    return send(res, 400, { error: 'invalid_client_id' });
  }

  const apiKey = process.env.ABLY_API_KEY || '';
  const separator = apiKey.indexOf(':');
  if (separator <= 0) return send(res, 503, { error: 'realtime_not_configured' });

  const keyName = apiKey.slice(0, separator);
  const keySecret = apiKey.slice(separator + 1);
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(keyName) || !keySecret) {
    return send(res, 503, { error: 'realtime_not_configured' });
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const revocationKey = createHmac('sha256', auth.config.key)
    .update('plans-ably:' + auth.session.refresh)
    .digest('hex');
  const header = { typ: 'JWT', alg: 'HS256', kid: keyName };
  const claims = {
    iat: issuedAt,
    exp: issuedAt + TOKEN_TTL_SECONDS,
    'x-ably-capability': JSON.stringify({ [CHANNEL]: ['subscribe'] }),
    'x-ably-clientId': clientId,
    'x-ably-revocation-key': revocationKey,
  };
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedClaims = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const unsigned = encodedHeader + '.' + encodedClaims;
  const signature = createHmac('sha256', keySecret).update(unsigned).digest('base64url');

  return send(res, 200, unsigned + '.' + signature, 'application/jwt');
};
