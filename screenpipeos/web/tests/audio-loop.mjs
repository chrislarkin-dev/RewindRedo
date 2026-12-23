// Actual engine/proxy integration. Every mutation uses a new disposable capture store.
import assert from 'node:assert/strict';
import {createEngineControl} from '../engine-control.mjs';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtemp,mkdir,access,writeFile,copyFile,rename} from 'node:fs/promises';
const repo=fileURLToPath(new URL('../../../',import.meta.url));
await mkdir(repo+'.screenpipeos-test',{recursive:true});
const dataDir=await mkdtemp(repo+'.screenpipeos-test/audio-loop-');
const control=createEngineControl({repo,dataDir,port:3047,capture:false});let web;
async function ready(url){for(let n=0;n<60;n++){try{const r=await fetch(url,{signal:AbortSignal.timeout(1000)});if(r.status<500)return;}catch{}await new Promise(r=>setTimeout(r,250));}throw new Error('Local server did not become ready');}
async function until(check){for(let n=0;n<65;n++){if(await check())return;await new Promise(r=>setTimeout(r,250));}throw new Error('Timed out waiting for disposable audio expiry');}
const base='http://127.0.0.1:3048';
try{
 await control.action('start');await ready('http://127.0.0.1:3047/health');
 execFileSync('python3',[repo+'screenpipeos/tests/fixture.py','seed',dataDir]);
 const token=execFileSync(repo+'target/debug/screenpipe',['auth','token'],{env:{...process.env,SCREENPIPE_DATA_DIR:dataDir},encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
 const retention=body=>fetch('http://127.0.0.1:3047/retention/configure',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
 web=spawn(process.execPath,[repo+'screenpipeos/web/server.mjs','--dev'],{env:{...process.env,SCREENPIPEOS_DATA_DIR:dataDir,SCREENPIPEOS_PORT:'3047',SCREENPIPEOS_WEB_PORT:'3048',SCREENPIPEOS_CONTROLS:'0'},stdio:'ignore'});await ready(base+'/');
 const get=async()=>{const r=await fetch(base+'/api/history/audio-policy');assert.equal(r.status,200);return r.json();};
 const change=(body,extra={})=>fetch(base+'/api/history/audio-policy',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,'X-ScreenpipeOS-Control':'1',...extra},body:JSON.stringify(body)});
 assert.equal((await get()).enabled,false);
 assert.equal((await change({enabled:true},{Origin:'https://evil.test'})).status,403);
 assert.equal((await change({enabled:true,path:'/tmp/forbidden'})).status,422);
 assert.equal((await change({enabled:true})).status,200);
 assert.equal((await retention({enabled:true,mode:'all',retention_days:1})).status,404);
 const ids=JSON.parse(execFileSync('python3',['-c',`import sqlite3,json,sys,pathlib,shutil
p=pathlib.Path(sys.argv[1]);assert (p/'FIXTURE.json').exists()
c=sqlite3.connect(p/'db.sqlite');ids=[]
for name,status in [('buffer-old','transcribed'),('buffer-pending','pending')]:
 f=p/'data'/f'{name}.wav';shutil.copyfile(p/'data/fixtures/tone.wav',f)
 info=f.stat();identity=f"{info.st_dev}:{info.st_ino}:{info.st_size}:{info.st_mtime_ns}"
 chunk=c.execute("INSERT INTO audio_chunks(file_path,timestamp,audio_write_id,original_audio_path,media_duration_secs,audio_ring_managed,transcription_status,audio_file_fingerprint) VALUES(?,'2024-01-15T12:00:00Z',?,?,30,1,?,?)",(str(f),name,str(f),status,identity)).lastrowid
 if status=='transcribed':
  ids.append(c.execute("INSERT INTO audio_transcriptions(audio_chunk_id,offset_index,timestamp,transcription,device,start_time,end_time) VALUES(?,0,'2024-01-15T12:00:00Z','AUDIO-LOOP-YEAR-OLD-ANCHOR','fixture',0,2)",(chunk,)).lastrowid)
c.commit();print(json.dumps(ids))`,dataDir],{encoding:'utf8'}));
 await until(async()=>{const p=await get();return p.expired_chunks===2&&p.pending_file_deletions===0;});
 assert.equal((await get()).expired_before_transcription,1);
 const rows=await (await fetch(base+'/api/history?q=AUDIO-LOOP-YEAR-OLD-ANCHOR')).json();assert.equal(rows.items.length,1);assert.equal(rows.items[0].record_id,ids[0]);assert.match(rows.items[0].timestamp,/2024/);
 await assert.rejects(access(dataDir+'/data/buffer-old.wav'));await access(dataDir+'/data/fixtures/tone.wav');
 assert.equal((await fetch(base+'/api/history/audio/'+ids[0])).status,410);
 const all=await (await fetch(base+'/api/history?limit=100')).json();assert.equal(all.items.length,43);
 await control.action('stop');await control.action('start');await ready('http://127.0.0.1:3047/health');assert.equal((await get()).enabled,true);
 assert.equal((await change({enabled:false})).status,200);
 if(process.argv.includes('--check-warning')){
  // Use the real browse-only engine, proxy and unmodified status polling.
  const {chromium}=await import('playwright');
  const executablePath=execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim();
  const browser=await chromium.launch({headless:true,executablePath});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844}});
   await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   const blocked=async()=>{
    const response=await fetch(base+'/api/history/status');
    assert.equal(response.status,200);
    const state=await response.json();
    assert.equal(typeof state.audio_cleanup_blocked,'boolean');
    assert(!JSON.stringify(state).includes('private-fixture-name'));
    return state.audio_cleanup_blocked;
   };
   assert.equal(await blocked(),false);
   await page.goto(base+'/');
   const warning=page.locator('#permissions').filter({hasText:'Some files may remain on disk'});
   const directory=dataDir+'/data/audio-write-intents';
   const file=dataDir+'/data/private-fixture-name.wav';
   await mkdir(directory,{recursive:true,mode:0o700});
   const journal=directory+'/91-1.json';
   await writeFile(journal+'.tmp',JSON.stringify({id:'91-1',instance:'fixture',file_path:file,
    timestamp:new Date().toISOString(),duration_secs:2,ready:true}),{flag:'wx',mode:0o600});
   await rename(journal+'.tmp',journal);
   await until(blocked);
   await warning.waitFor({state:'visible',timeout:18000});
   assert.equal((await get()).blocked_journals,1);
   assert(!(await page.locator('#permissions').innerText()).includes('private-fixture-name'));
   await copyFile(dataDir+'/data/fixtures/tone.wav',file+'.tmp');
   await rename(file+'.tmp',file);
   await until(async()=>!(await blocked()));
   await warning.waitFor({state:'detached',timeout:18000});
   assert.equal((await get()).blocked_journals,0);
   await assert.rejects(access(journal),{code:'ENOENT'});
   assert.equal((await get()).enabled,false);
   console.log('PASS browse-only warning appeared and cleared after synthetic media recovery');
  }finally{await browser.close();}
 }
 // The local edition deliberately excludes /retention/configure. Seed
 // the disposable store while stopped to exercise the reverse conflict.
 await control.action('stop');
 await writeFile(dataDir+'/screenpipeos-retention.json',JSON.stringify({enabled:true,mode:'all',retention_days:3650}),{flag:'wx',mode:0o600});
 await control.action('start');await ready('http://127.0.0.1:3047/health');
 assert.equal((await get()).text_retention.enabled,false);
 assert.equal((await change({enabled:true})).status,409);
 assert.equal((await get()).enabled,false);
 assert.equal((await retention({enabled:false})).status,404);
 console.log('PASS disposable engine/proxy: default off, strict same-origin changes, restricted retention endpoint, saved text retention conflict, year-old transcript after raw expiry, pending gap, archive preservation, persisted policy after restart');
}finally{web?.kill('SIGTERM');await control.action('stop');}
