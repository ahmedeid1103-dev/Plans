const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const handler = require('../api/drive-auth.js');

test('Google consent, protected session restore, expiry and disconnect', async t => {
  const old=global.fetch;
  t.after(()=>{ global.fetch=old; });
  const origin='https://plans.example';
  Object.assign(process.env,{PLANS_DRIVE_ORIGIN:origin,PLANS_DRIVE_SESSION_KEY:Buffer.alloc(32,1).toString('base64url'),
    GOOGLE_DRIVE_CLIENT_ID:'test-client',GOOGLE_DRIVE_CLIENT_SECRET:'test-only'});
  const calls=[];
  let response={refresh_token:'test-refresh',scope:'https://www.googleapis.com/auth/drive.appdata'};
  let responseStatus=200;
  global.fetch=async(url,options)=>{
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
  assert.equal((await request('connect',{from:'https://other.example'})).statusCode,403);
  const start=await request('connect');
  const link=new URL(JSON.parse(start.body).url);
  assert.equal(link.searchParams.get('access_type'),'offline');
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
  response={access_token:'test-access',expires_in:3600};
  const restored=await request('token',{cookie:stored});
  assert.equal(restored.headers['Cache-Control'],'no-store');
  assert.deepEqual(JSON.parse(restored.body),{accessToken:'test-access',expiresIn:3600});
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
  assert.match((await request('disconnect',{cookie:stored})).headers['Set-Cookie'][1],/Max-Age=0/);
});
