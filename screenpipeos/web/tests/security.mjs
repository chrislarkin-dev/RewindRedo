import assert from 'node:assert/strict';
import http from 'node:http';
const base = process.env.SCREENPIPEOS_WEB_URL || 'http://127.0.0.1:3035';
async function request(path, options={}) {
  return new Promise((resolve,reject)=>{
    const req=http.request(new URL(path,base),{timeout:5000,...options},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,data}));});
    req.on('timeout',()=>req.destroy(new Error('Local web connection timed out')));req.on('error',reject);req.end();
  });
}
assert.equal((await request('/')).status,200);
assert.equal((await request('/',{headers:{Host:'localhost.evil.test:3035'}})).status,403);
assert.equal((await request('/api/history',{headers:{Origin:'https://evil.test'}})).status,403);
assert.equal((await request('/api/history',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
assert.equal((await request('/api/retention/run',{method:'POST'})).status,405);
assert.equal((await request('/api/raw_sql')).status,404);
assert.equal((await request('/api/history?token=secret')).status,400);
assert.equal((await request('/api/history?limit=1&limit=2')).status,400);
assert.equal((await request('/package.json')).status,404);
const response=await request('/api/history?limit=1');assert.equal(response.status,200);
assert.equal(response.headers['cache-control'],'no-store');assert.equal(response.headers['access-control-allow-origin'],undefined);
assert.ok(response.headers['content-security-policy'].includes("frame-ancestors 'none'"));
assert.equal(response.headers['set-cookie'],undefined);
assert.ok(JSON.parse(response.data).items.length);
console.log('PASS web Host/Origin/fetch-site guards; read-only route allowlist; query validation; no-store/CSP; shared API proxy');
