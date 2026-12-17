import assert from 'node:assert/strict';
import { classifyRequest as check } from '../access.mjs';
const host={host:'127.0.0.1:3035'};
const test=(method,path,extra={})=>check(method,path,{...host,...extra},3035);
assert.equal(test('GET','/api/history?limit=25&q=hello').apiPath,'/history');
assert.equal(test('GET','/api/history/audio/2').apiPath,'/history/audio/2');
assert.equal(test('HEAD','/api/frames/1').apiPath,'/frames/1');
for(const value of ['evil.test:3035','127.0.0.1.evil.test:3035','localhost:3036','127.0.0.1'])assert.equal(test('GET','/',{host:value}).status,403);
for(const value of ['https://evil.test','null','http://127.0.0.1:3036','http://localhost.evil.test:3035'])assert.equal(test('GET','/',{origin:value}).status,403);
assert.ok(!test('GET','/',{origin:'http://127.0.0.1:3035'})?.error);
assert.equal(test('GET','/',{'sec-fetch-site':'cross-site'}).status,403);
assert.equal(test('POST','/api/retention/run').status,405);
for(const path of ['/api/raw_sql','/api/frames/../../secrets','/api/history/audio/-1','/api/history/audio/2/extra','/api/%2f%2fevil.test'])assert.ok(test('GET',path).error||!test('GET',path).apiPath);
for(const path of ['/api/history?token=x','/api/history?limit=1&limit=2','/api/frames/1?path=/etc/passwd'])assert.equal(test('GET',path).status,400);
assert.equal(test('GET','//evil.test/').status,400);
assert.equal(test('GET','/'+ 'x'.repeat(16384)).status,400);
console.log('PASS actual web request classifier: exact Host/Origin, cross-site denial, read-only methods, endpoint allowlist, traversal, query validation');

for(const action of ['start','browse','stop']){
  assert.equal(test('POST','/control/'+action).status,403);
  assert.equal(test('POST','/control/'+action,{origin:'http://127.0.0.1:3035'}).status,403);
  assert.equal(test('POST','/control/'+action,{origin:'http://127.0.0.1:3035','x-screenpipeos-control':'1'}).control,action);
  assert.equal(test('POST','/control/'+action,{origin:'https://evil.test','x-screenpipeos-control':'1'}).status,403);
}
assert.equal(test('GET','/control/status').control,'status');
assert.equal(test('GET','/control/stop').control,undefined);
assert.ok(test('POST','/control/start?command=anything').error);
const {ownsCommand}=await import('../engine-control.mjs');
assert.equal(ownsCommand('/repo/target/debug/screenpipe record --data-dir /data --port 3040 --disable-telemetry','/repo/target/debug/screenpipe','/data',3040),true);
for(const command of ['/other record --data-dir /data --port 3040 --disable-telemetry','/repo/target/debug/screenpipe record --data-dir /data2 --port 3040 --disable-telemetry','/repo/target/debug/screenpipe record --data-dir /data --port 30401 --disable-telemetry'])assert.equal(ownsCommand(command,'/repo/target/debug/screenpipe','/data',3040),false);
console.log('PASS control boundary: explicit Origin/header, fixed actions, no GET mutation, PID command identity');

const labelHeaders={origin:'http://127.0.0.1:3035','x-screenpipeos-control':'1','content-type':'application/json'};
assert.equal(test('POST','/api/history/speakers/1/label',labelHeaders).write,true);
assert.equal(test('POST','/api/history/speakers/1/label').status,403);
assert.equal(test('POST','/api/history/speakers/1/label',{...labelHeaders,'content-type':'text/plain'}).status,415);
assert.ok(test('POST','/api/history/speakers/1/label?name=anything',labelHeaders).error);
assert.ok(test('POST','/api/history/speakers/1/delete',labelHeaders).error);

assert.equal(test('GET','/api/history/audio-policy').apiPath,'/history/audio-policy');
assert.equal(test('POST','/api/history/audio-policy',labelHeaders).write,true);
assert.equal(test('POST','/api/history/audio-policy').status,403);
assert.equal(test('POST','/api/history/audio-policy',{...labelHeaders,origin:'https://evil.test'}).status,403);
assert.ok(test('POST','/api/history/audio-policy?enabled=true',labelHeaders).error);
console.log('PASS optional audio policy: explicit same-origin change, no query mutation');

const {checkVolume,recordingCapacity}=await import('../storage.mjs');
const dir=dev=>({dev,isDirectory:()=>true});
const parent=()=>dir(1);
const volume='/Volumes/Fixture/RewindHistory';
checkVolume(volume,parent,()=>dir(2));
checkVolume('/tmp/history',()=>assert.fail());
assert.throws(()=>checkVolume(volume,parent,()=>dir(1)),/Reconnect/);
assert.throws(()=>checkVolume(volume,parent,()=>{throw Error();}),/Reconnect/);
assert.throws(()=>checkVolume(volume,parent,p=>p===volume?dir(3):dir(2)),/Reconnect/);
assert.throws(()=>checkVolume(volume,parent,()=>({isDirectory:()=>false})),/Reconnect/);
checkVolume(volume,parent,p=>{
  if(p===volume)throw Object.assign(Error(),{code:'ENOENT'});
  return dir(2);
});
assert.equal(recordingCapacity({bavail:1e6,bsize:1000}),1e9);
for(const bavail of [0,-1,999999,NaN])assert.throws(()=>recordingCapacity({bavail,bsize:1000}),/1 GB/);
console.log('PASS unmounted folder, volume crossing, missing directory, symlink and low-space checks');

const {resolveStartup}=await import('../storage.mjs');
const disk='/Volumes/Fixture/RewindHistory', local='local';
assert.equal(resolveStartup(disk,local,false,()=>{throw Object.assign(Error(),{code:'ENOENT'})}),local);
assert.equal(resolveStartup(disk,local,false,path=>({isDirectory:()=>true,dev:path==='/Volumes'?1:2})),disk);
assert.equal(resolveStartup(disk,local,true),local);
assert.throws(()=>resolveStartup(disk,local,false,()=>{throw Object.assign(Error(),{code:'EACCES'})}));
console.log('PASS preferred volume and local fallback at browser startup');
