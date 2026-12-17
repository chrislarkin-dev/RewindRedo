import assert from 'node:assert/strict';
import {createEngineControl} from '../engine-control.mjs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {mkdir, mkdtemp, writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

const repo=fileURLToPath(new URL('../../../',import.meta.url));
const testRoot=resolve(repo,'.screenpipeos-test');
await mkdir(testRoot,{recursive:true,mode:0o700});
const dataDir=await mkdtemp(resolve(testRoot,'controls-'));
const port=3047;
const control=createEngineControl({repo,dataDir,port,capture:false});

async function checkBrowse(){
  let lastError;
  for(let attempt=0;attempt<30;attempt++){
    try{
      const token=execFileSync(resolve(repo,'target/debug/screenpipe'),['auth','token'],{
        encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000,
        env:{...process.env,SCREENPIPE_DATA_DIR:dataDir,SCREENPIPE_NO_UPDATE_CHECK:'1',SCREENPIPE_NO_REMINDERS:'1'}
      }).trim();
      const response=await fetch('http://127.0.0.1:'+port+'/history/status',{
        signal:AbortSignal.timeout(1500),headers:{Authorization:'Bearer '+token},redirect:'error'
      });
      if(!response.ok)throw Error('Engine returned '+response.status);
      const status=await response.json();
      assert.equal(status.data_dir,dataDir);
      assert.equal(status.health.frame_status,'disabled');
      assert.equal(status.health.audio_status,'disabled');
      return;
    }catch(error){
      if(error instanceof assert.AssertionError)throw error;
      lastError=error;
      await delay(500);
    }
  }
  throw lastError;
}

try{
  assert.equal((await control.status()).running,false);
  const started=await control.action('browse');
  assert.equal(started.mode,'browse');
  // Interrupted after the child started and its PID was saved.
  if (process.platform==='darwin')
    await writeFile(resolve(dataDir,'engine-control.lock'),'',{flag:'wx',mode:0o600});
  assert.equal((await control.action('browse')).pid,started.pid);
  await checkBrowse();
  assert.equal((await control.action('stop')).running,false);
  assert.equal((await control.action('stop')).running,false);
  // The legacy test harness requests start with capture explicitly disabled.
  assert.equal((await control.action('start')).mode,'browse');
  await checkBrowse();
  console.log('PASS real engine on a fresh disposable store, browse, duplicate browse, stop twice, restart with screen and audio disabled');
}finally{
  if((await control.status()).managed)await control.action('stop');
}
