import assert from 'node:assert/strict';
import {createEngineControl} from '../engine-control.mjs';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
const repo=fileURLToPath(new URL('../../../',import.meta.url));
const dataDir=repo+'.screenpipeos-test/speakers';
const control=createEngineControl({repo,dataDir,port:3047,capture:false});let web;
async function ready(url){for(let n=0;n<40;n++){try{const r=await fetch(url,{signal:AbortSignal.timeout(1000)});if(r.status<500)return;}catch{}await new Promise(r=>setTimeout(r,250));}throw new Error('Local server did not become ready');}
try{
 await control.action('start');await ready('http://127.0.0.1:3047/health');
 if(!existsSync(dataDir+'/FIXTURE.json'))execFileSync('python3',[repo+'screenpipeos/tests/fixture.py','seed',dataDir]);
 const ids=JSON.parse(execFileSync('python3',['-c',`import sqlite3,json,sys,pathlib
p=pathlib.Path(sys.argv[1]);assert (p/'FIXTURE.json').exists()
c=sqlite3.connect(p/'db.sqlite')
a=c.execute("INSERT INTO speakers(name,metadata) VALUES('', '{}')").lastrowid
b=c.execute("INSERT INTO speakers(name,metadata) VALUES('', '{}')").lastrowid
c.execute('UPDATE audio_transcriptions SET speaker_id=? WHERE id<=7',(a,));c.execute('UPDATE audio_transcriptions SET speaker_id=? WHERE id>7',(b,));c.commit();print(json.dumps([a,b]))`,dataDir],{encoding:'utf8'}));
 web=spawn(process.execPath,[repo+'screenpipeos/web/server.mjs'],{env:{...process.env,SCREENPIPEOS_DATA_DIR:dataDir,SCREENPIPEOS_PORT:'3047',SCREENPIPEOS_WEB_PORT:'3048',SCREENPIPEOS_CONTROLS:'0'},stdio:'ignore'});await ready('http://127.0.0.1:3048/');
 const base='http://127.0.0.1:3048';
 const label=(id,body,headers={})=>fetch(base+'/api/history/speakers/'+id+'/label',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,'X-ScreenpipeOS-Control':'1',...headers},body:JSON.stringify(body)});
 assert.equal((await label(ids[0],{name:'Synthetic reviewer'})).status,200);
 assert.equal((await label(ids[1],{name:'Synthetic reviewer'})).status,200);
 let rows=await (await fetch(base+'/api/history?speaker_id='+ids[0]+'&limit=100')).json();assert.equal(rows.items.length,7);assert.ok(rows.items.every(r=>r.speaker_id===ids[0]&&r.speaker_name==='Synthetic reviewer'));
 assert.equal((await label(ids[0],{name:'Corrected label'})).status,200);
 assert.equal((await label(ids[0],{name:'Wrong',metadata:'forbidden'})).status,422);
 assert.equal((await label(ids[0],{name:'Wrong'},{Origin:'https://evil.test'})).status,403);
 assert.equal((await label(ids[0],{name:'x'.repeat(81)})).status,400);
 assert.equal((await label(ids[0],{name:''})).status,200);
 rows=await (await fetch(base+'/api/history?speaker_id='+ids[0]+'&limit=100')).json();assert.ok(rows.items.every(r=>r.speaker_name===''));
 const other=await (await fetch(base+'/api/history?speaker_id='+ids[1]+'&limit=100')).json();assert.ok(other.items.every(r=>r.speaker_id===ids[1]&&r.speaker_name==='Synthetic reviewer'));
 console.log('PASS disposable shared API: speaker filter, label, correction, removal, separate same-name groups, rejected metadata/oversize/cross-origin writes');
}finally{web?.kill('SIGTERM');await control.action('stop');}
