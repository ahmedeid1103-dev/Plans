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

test('real-time tokens are subscribe-only and scoped to the verified Drive owner', async t => {
 const old = global.fetch;
 const envKey = process.env.PLANS_ABLY_API_KEY;
 t.after(() => { global.fetch = old; if(envKey===undefined)delete process.env.PLANS_ABLY_API_KEY;else process.env.PLANS_ABLY_API_KEY=envKey; });
 process.env.PLANS_ABLY_API_KEY='app123.key123:secret123';
 const origin = 'https://plans.example';
 const calls = [];
 global.fetch = async (url, options) => {
  if (url==='https://oauth2.googleapis.com/token') {
   const body=options.body;
   return new Response(JSON.stringify(body.get('grant_type')==='authorization_code'
    ?{ refresh_token:body.get('code'),scope:'https://www.googleapis.com/auth/drive.appdata' }
    :{access_token:body.get('refresh_token'),expires_in:3600}));
  }
  if(url.startsWith('https://www.googleapis.com/drive/v3/about')) {
   return new Response(JSON.stringify({user:{permissionId:options.headers.Authorization==='Bearer other-account'?'account-b':'account-a'}}));
  }
  assert.ok(url.startsWith('https://main.realtime.ably.net/'));
  assert.equal(options.headers.Authorization,'Basic '+Buffer.from(process.env.PLANS_ABLY_API_KEY).toString('base64'));
  const parsed=JSON.parse(options.body);
  calls.push({url,body:parsed});
  return new Response(JSON.stringify({token:'read-only-short-token',expires:Date.now()+600000}));
 };
 async function req(action,{method='POST',cookie='',from=origin,search=''}={}){
  const headers={};
  const res={headers,setHeader:(k,v)=>{headers[k]=v;},end(body){this.body=body;}};
  await handler({url:'/api/drive-auth?action='+action+search,method,headers:{host:'plans.example',origin:from,cookie}},res);
  return res;
 }
 async function connect(code){
  const start=await req('connect'), state=new URL(JSON.parse(start.body).url).searchParams.get('state');
  const res=await req('callback',{method:'GET',cookie:start.headers['Set-Cookie'].split(';')[0],search:'&code='+code+'&state='+state});
  return res.headers['Set-Cookie'][1].split(';')[0];
 }
 assert.equal((await req('live-subscribe')).statusCode,401);
 const a=await connect('account-a-first'), b=await connect('account-a-second'), c=await connect('other-account');
 assert.equal((await req('live-subscribe',{cookie:a,from:'https://wrong.example'})).statusCode,403);
 const first=await req('live-subscribe',{cookie:a,search:'&channel=not-the-owners-channel'});
 const channel=JSON.parse(first.body).channel;
 assert.match(channel,/^plans:[a-f0-9]{64}$/);
 assert.equal(JSON.parse((await req('live-subscribe',{cookie:b})).body).channel,channel);
 assert.notEqual(JSON.parse((await req('live-subscribe',{cookie:c})).body).channel,channel);
 assert.deepEqual(JSON.parse(calls[0].body.capability),{[channel]:['subscribe']});
 assert.ok(!first.body.includes('secret123')&&!first.body.includes('account-a'));
 const grant=first.headers['Set-Cookie'].split(';')[0];
 const sent=await req('live-publish',{cookie:a+'; '+grant,search:'&channel=untrusted'});
 assert.equal(sent.statusCode,200);
 assert.deepEqual(calls.at(-1),{url:'https://main.realtime.ably.net/channels/'+encodeURIComponent(channel)+'/messages',body:{name:'progress-changed',data:'changed'}});
 await req('live-publish',{cookie:c+'; '+grant});
 assert.notEqual(calls.at(-1).url,'https://main.realtime.ably.net/channels/'+encodeURIComponent(channel)+'/messages');
});
