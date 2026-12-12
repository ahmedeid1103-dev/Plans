'use strict';

const driveAuth = require('./drive-auth');

const ABLY = 'https://main.realtime.ably.net';

function send(res, status, body = null) {
  res.statusCode = status;
  if (body === null) return res.end();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function ablyPublish(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const auth = driveAuth.getAuthorizedDriveSession(req);
  if (!auth) return send(res, 401, { error: 'not_connected' });
  if (req.headers.origin !== auth.config.origin) return send(res, 403, { error: 'wrong_origin' });

  const apiKey = process.env.ABLY_API_KEY || '';
  const separator = apiKey.indexOf(':');
  const keyName = apiKey.slice(0, separator);
  const keyParts = keyName.split('.');
  if (separator <= 0 || keyParts.length !== 2 || !keyParts.every(part => /^[A-Za-z0-9_-]+$/.test(part)) || !apiKey.slice(separator + 1)) {
    return send(res, 503, { error: 'realtime_not_configured' });
  }

  const realtime = await driveAuth.getRealtimeContext(req, res);
  if (!realtime) return send(res, 503, { error: 'realtime_identity_unavailable' });

  try {
    const response = await fetch(
      ABLY + '/channels/' + encodeURIComponent(realtime.channel) + '/messages',
      {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(apiKey).toString('base64'),
          'Content-Type': 'application/json',
          'X-Ably-Version': '1.2',
        },
        body: JSON.stringify({ name: 'progress-changed', data: 'changed' }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) return send(res, 502, { error: 'realtime_unavailable' });
    return send(res, 204);
  } catch {
    return send(res, 502, { error: 'realtime_unavailable' });
  }
};
