const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash, createHmac } = require('node:crypto');
const handler = require('../api/drive-auth.js');

test('Google consent, protected session restore, expiry and disconnect', async t => {
  const old=global.fetch;
  t.after(()=>{ global.fetch=old; });
  const origin='https://plans.example';
  Object.assign(process.env,{PLANS_DRIVE_ORIGIN:origin,PLANS_DRIVE_SESSION_KEY:Buffer.alloc(32,1).toString('base64url'),
    GOOGLE_DRIVE_CLIENT_ID:'test-client',GOOGLE_DRIVE_CLIENT_SECRET:'test-only'});
  const calls=[];
  let response={access_token:'initial-access',refresh_token:'test-refresh',scope:'openid https://www.googleapis.com/auth/drive.appdata'};
  let responseStatus=200;
  global.fetch=async(url,options)=>{
    if(url==='https://openidconnect.googleapis.com/v1/userinfo')return new Response(JSON.stringify({sub:'test-subject'}));
    if(url.includes('/drive/v3/about'))return new Response(JSON.stringify({user:{permissionId:'test-account'}}));
    assert.equal(url,'https://oauth2.googleapis.com/token');
    calls.push(options.body);
    return new Response(JSON.stringify(response),{status:responseStatus});
  };
  async function request(action,{method='POST',cookie='',from=origin,search=''}={}){
    const headers={};
    const res={headers,setHeader:(k,v)=>{headers[k]=v;},end(body){this.body=body;}};
    await handler({url:'/api/drive-auth?action='+action+search,method,headers:{host:'plans.example',origin:from,cookie}},res);
    return res;
  }
  assert.equal((await request('token')).statusCode,401);
  assert.equal((await request('session')).statusCode,401);
  assert.equal((await request('connect',{from:'https://other.example'})).statusCode,403);
  const start=await request('connect');
  const link=new URL(JSON.parse(start.body).url);
  assert.equal(link.searchParams.get('access_type'),'offline');
  assert.ok(link.searchParams.get('scope').split(' ').includes('openid'));
  assert.match(link.searchParams.get('prompt'),/select_account/);
  assert.equal(link.searchParams.get('redirect_uri'),origin+'/api/drive-auth?action=callback');
  const flow=start.headers['Set-Cookie'].split(';')[0];
  const state=link.searchParams.get('state');
  assert.equal((await request('callback',{method:'GET',cookie:flow,search:'&code=demo&state=wrong'})).headers.Location,'/?drive=not-connected');
  assert.equal(calls.length,0);
  const cb=await request('callback',{method:'GET',cookie:flow,search:'&code=demo&state='+state});
  assert.equal(cb.headers.Location,'/?drive=connected');
  assert.equal(createHash('sha256').update(calls[0].get('code_verifier')).digest('base64url'),link.searchParams.get('code_challenge'));
  const session=cb.headers['Set-Cookie'][1];
  for(const flag of ['HttpOnly','Secure','SameSite=Lax','Max-Age='])assert.ok(session.includes(flag));
  assert.ok(!session.includes('test-refresh'));
  const stored=session.split(';')[0];
  const authorized=handler.getAuthorizedDriveSession({headers:{host:'plans.example',cookie:stored}});
  assert.equal(authorized.config.origin,origin);
  assert.equal(authorized.session.refresh,'test-refresh');
  assert.match(authorized.session.clientId,/^plans-[a-f0-9]{32}$/);
  assert.equal(handler.getAuthorizedDriveSession({headers:{host:'attacker.example',cookie:stored}}),null);
  assert.equal(handler.getAuthorizedDriveSession({headers:{host:'plans.example',cookie:'__Host-plans-drive-session=corrupt'}}),null);
  const identity=JSON.parse((await request('session',{cookie:stored})).body);
  assert.match(identity.accountKey,/^[a-f0-9]{64}$/);
  assert.equal(identity.accountKey,createHmac('sha256',Buffer.alloc(32,1)).update('plans-account:'+origin+':test-subject').digest('hex'));
  response={access_token:'test-access',expires_in:3600};
  const restored=await request('token',{cookie:stored});
  assert.equal(restored.headers['Cache-Control'],'no-store');
  assert.deepEqual(JSON.parse(restored.body),{accessToken:'test-access',expiresIn:3600,accountKey:identity.accountKey});
  assert.equal(calls[1].get('refresh_token'),'test-refresh');
  assert.equal((await request('token',{cookie:'__Host-plans-drive-session=corrupt'})).statusCode,401);
  responseStatus=503;response={error:'temporarily_unavailable'};
  const outage=await request('token',{cookie:stored});
  assert.equal(outage.statusCode,502);
  assert.equal(outage.headers['Set-Cookie'],undefined);
  responseStatus=400;response={error:'invalid_grant'};
  const revoked=await request('token',{cookie:stored});
  assert.equal(revoked.statusCode,401);
  assert.match(revoked.headers['Set-Cookie'],/Max-Age=0/);
  const disconnected = await request('disconnect',{cookie:stored});
  assert.match(disconnected.headers['Set-Cookie'][1],/Max-Age=0/);
  assert.match(disconnected.headers['Set-Cookie'][2],/Max-Age=0/);
});


test('realtime channels are stable per Google Drive owner and reuse the verified session', async t => {
  const oldFetch = global.fetch;
  const envKeys = ['PLANS_DRIVE_ORIGIN','PLANS_DRIVE_SESSION_KEY','GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET'];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  Object.assign(process.env, {
    PLANS_DRIVE_ORIGIN: 'https://plans.example',
    PLANS_DRIVE_SESSION_KEY: Buffer.alloc(32, 9).toString('base64url'),
    GOOGLE_DRIVE_CLIENT_ID: 'test-client',
    GOOGLE_DRIVE_CLIENT_SECRET: 'test-only',
  });
  t.after(() => {
    global.fetch = oldFetch;
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });

  let tokenCalls = 0, accountCalls = 0;
  global.fetch = async (url, options) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      const grant = options.body.get('grant_type');
      if (grant === 'authorization_code') {
        return new Response(JSON.stringify({
          access_token: 'access-' + options.body.get('code'),
          refresh_token: options.body.get('code'),
          scope: 'openid https://www.googleapis.com/auth/drive.appdata',
        }));
      }
      tokenCalls++;
      return new Response(JSON.stringify({
        access_token: 'access-' + options.body.get('refresh_token'),
        expires_in: 3600,
      }));
    }
    if (url === 'https://openidconnect.googleapis.com/v1/userinfo') {
      const access = options.headers.Authorization.slice('Bearer '.length);
      const subject = access.includes('account-a') ? 'stable-subject-a' : 'stable-subject-b';
      return new Response(JSON.stringify({ sub: subject }));
    }
    if (url === 'https://www.googleapis.com/drive/v3/about?fields=user(permissionId)') {
      accountCalls++;
      const refresh = options.headers.Authorization.slice('Bearer access-'.length);
      const permissionId = refresh.startsWith('account-a') ? 'stable-account-a' : 'stable-account-b';
      return new Response(JSON.stringify({ user: { permissionId } }));
    }
    throw new Error('Unexpected request: ' + url);
  };

  async function request(action, { method = 'POST', cookie = '', search = '' } = {}) {
    const headers = {};
    const res = { headers, setHeader: (key, value) => { headers[key] = value; }, end(body) { this.body = body; } };
    await handler({
      url: '/api/drive-auth?action=' + action + search,
      method,
      headers: { host: 'plans.example', origin: 'https://plans.example', cookie },
    }, res);
    return res;
  }

  async function connect(refreshToken) {
    const start = await request('connect');
    const authUrl = new URL(JSON.parse(start.body).url);
    const flow = start.headers['Set-Cookie'].split(';')[0];
    const callback = await request('callback', {
      method: 'GET',
      cookie: flow,
      search: '&code=' + encodeURIComponent(refreshToken) + '&state=' + encodeURIComponent(authUrl.searchParams.get('state')),
    });
    return callback.headers['Set-Cookie'][1].split(';')[0];
  }

  function response() {
    const headers = {};
    return { headers, setHeader: (key, value) => { headers[key] = value; } };
  }

  const firstDevice = await connect('account-a-device-1');
  const secondDevice = await connect('account-a-device-2');
  const otherAccount = await connect('account-b-device-1');

  const firstResponse = response();
  const first = await handler.getRealtimeContext({
    headers: { host: 'plans.example', cookie: firstDevice },
  }, firstResponse);
  assert.ok(first);
  assert.match(first.channel, /^plans:[a-f0-9]{64}$/);
  assert.equal(first.channel, 'plans:' + createHmac('sha256', Buffer.alloc(32, 9))
    .update('https://plans.example:stable-account-a').digest('hex'));

  assert.equal(firstResponse.headers['Set-Cookie'],undefined,'no extra cookie or upstream calls for a verified session');
  const beforeCachedLookup = accountCalls;
  const cached = await handler.getRealtimeContext({
    headers: { host: 'plans.example', cookie: firstDevice },
  }, response());
  assert.equal(cached.channel, first.channel);
  assert.equal(accountCalls, beforeCachedLookup, 'the encrypted owner-channel cache avoids repeated Google lookups');

  const second = await handler.getRealtimeContext({
    headers: { host: 'plans.example', cookie: secondDevice },
  }, response());
  const other = await handler.getRealtimeContext({
    headers: { host: 'plans.example', cookie: otherAccount },
  }, response());
  assert.equal(second.channel, first.channel, 'separate devices using the same Google account share one channel');
  assert.notEqual(other.channel, first.channel, 'a different Google account receives a different channel');
  assert.equal(tokenCalls, 0, 'Ably does not refresh Google tokens for a verified session');
  assert.equal(accountCalls, 3, 'one identity lookup per login, not per realtime request');
  const sessionKey=async cookie=>JSON.parse((await request('session',{cookie})).body).accountKey;
  assert.equal(await sessionKey(firstDevice),await sessionKey(secondDevice));
  assert.notEqual(await sessionKey(firstDevice),await sessionKey(otherAccount));
});
