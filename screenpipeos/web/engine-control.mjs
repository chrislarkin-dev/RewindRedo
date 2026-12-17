// Local process lifecycle only. Never accepts an executable, path, port or shell command from HTTP.
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir, open, unlink, access, statfs } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createConnection } from 'node:net';
const exec = promisify(execFile);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
export function ownsCommand(command, binary, dataDir, port) {
  return command.trim().startsWith(`${binary} record --data-dir ${dataDir} --port ${port} `);
}
export function createEngineControl({repo, dataDir, port, enabled=true, capture=true}) {
  const binary=resolve(repo,'target/debug/screenpipe');
  const pidFile=resolve(dataDir,'engine.pid');
  const lockFile=resolve(dataDir,'engine-control.lock');
  async function inspect(){
    let pid;try{pid=Number((await readFile(pidFile,'utf8')).trim());}catch{}
    if(!Number.isSafeInteger(pid)||pid<=1)return {running:false,managed:false};
    try{
      const {stdout}=await exec('/bin/ps',['-p',String(pid),'-o','command=']);
      if(!ownsCommand(stdout,binary,dataDir,port))return {running:false,managed:false};
      return {running:true,managed:true,pid,mode:stdout.trim().endsWith(' --browse-only')?'browse':'record'};
    }catch{return {running:false,managed:false};}
  }
  async function writableStorage(){
    if(dataDir.startsWith('/Volumes/'))await access('/'+dataDir.split('/').slice(1,3).join('/'));
    await mkdir(dataDir,{recursive:true,mode:0o700});
  }
  async function portBusy(){return new Promise(resolveBusy=>{
    const socket=createConnection({host:'127.0.0.1',port});
    const done=value=>{socket.destroy();resolveBusy(value);};
    socket.once('connect',()=>done(true));socket.once('error',()=>done(false));socket.setTimeout(1000,()=>done(true));
  });}
  async function status(){const current=await inspect();return {...current,enabled,data_dir:dataDir,port};}
  async function action(action){
    if(!enabled)throw new Error('Process controls are disabled for this engine URL.');
    if(!['start','browse','stop'].includes(action))throw new Error('Unsupported engine action.');
    await writableStorage();
    let lock;
    try{lock=await open(lockFile,'wx',0o600);}catch{throw new Error('Another engine action is in progress. If interrupted, check running processes before removing engine-control.lock.');}
    try{
      const current=await inspect();
      if(action==='stop'){
        if(!current.managed){if(await portBusy())throw new Error('This listener was not started by RewindRedo controls. Use its terminal to stop it.');return status();}
        // Revalidate immediately before signaling; never trust a PID file alone.
        if((await inspect()).pid!==current.pid)throw new Error('Engine identity changed; retry.');
        process.kill(current.pid,'SIGINT');
        for(let attempt=0;attempt<50;attempt++){if(!(await inspect()).running){await unlink(pidFile).catch(()=>{});return status();}await sleep(200);}
        throw new Error('Engine is still shutting down. Retry status; no forced termination was sent.');
      }
      const browse=action==='browse'||!capture;
      if(current.running){
        if(current.mode!==(browse?'browse':'record'))throw new Error('Stop the engine before changing recording modes.');
        return status();
      }
      if(await portBusy())throw new Error('Engine port is already in use. No second engine was started.');
      await access(binary);
      if (!browse) {
        const rules=resolve(dataDir,'rewindredo-rules.json');
        try { await access(rules); } catch {
          throw Error('Open Capture settings in RewindRedo and save your rules before recording.');
        }
        await access(resolve(repo,'target/debug/libRewindRules.dylib'));
      }
      await mkdir(resolve(dataDir,'logs'),{recursive:true,mode:0o700});
      const log=await open(resolve(dataDir,'logs/engine-launch.log'),'a',0o600);
      let child;
      try{
        child=spawn(binary,['record','--data-dir',dataDir,'--port',String(port),'--disable-telemetry','--audio-transcription-engine','whisper-tiny','--transcription-mode','realtime','--disable-keyboard-capture','--disable-clipboard-capture',...(browse?['--browse-only']:[])],{
          detached:true,stdio:['ignore',log.fd,log.fd],env:{...process.env,REWINDREDO_REQUIRE_RULES:'1',SCREENPIPE_DATA_DIR:dataDir,RUST_LOG:'error',SCREENPIPE_LOG:'error',SCREENPIPE_NO_REMINDERS:'1',SCREENPIPE_NO_UPDATE_CHECK:'1'}
        });
        await new Promise((ok,bad)=>{child.once('spawn',ok);child.once('error',bad);});
        await writeFile(pidFile,String(child.pid)+'\n',{mode:0o600});child.unref();
      }finally{await log.close();}
      await sleep(500);
      if(!(await inspect()).running)throw new Error('Engine exited during startup. Check its local log and capture drive.');
      return status();
    }finally{await lock.close();await unlink(lockFile).catch(()=>{});}
  }
  async function storage(){
    if(dataDir.startsWith('/Volumes/'))await access('/'+dataDir.split('/').slice(1,3).join('/'));
    const fs=await statfs(dataDir);return {free_bytes:fs.bavail*fs.bsize,total_bytes:fs.blocks*fs.bsize,checked_at:new Date().toISOString(),data_dir:dataDir};
  }
  return {status,action,storage};
}
