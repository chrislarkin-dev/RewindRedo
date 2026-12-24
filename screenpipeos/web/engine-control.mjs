// Local process lifecycle only. Never accepts an executable, path, port or shell command from HTTP.
import {startSupervised,emergency} from './watchdog.mjs';
const recordingHold=true;
import {checkVolume,recordingCapacity} from './storage.mjs';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir, open, unlink, access, statfs, lstat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { createConnection } from 'node:net';
const exec = promisify(execFile);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const busy = 'Another engine action is in progress. Wait for it to finish and retry.';

// The kernel drops the advisory lock when the controller exits, even on a crash.
// Keep the exclusive-create marker for compatibility with older Dev versions.
export async function acquireControl(dataDir, action) {
  const marker = resolve(dataDir,'engine-control.lock');
  let guard;
  let handle;
  try {
    if (process.platform === 'darwin') {
      guard = await open(resolve(dataDir,'engine-control.guard'),
        constants.O_RDWR | constants.O_CREAT | constants.O_NOFOLLOW,0o600);
      const info = await guard.stat();
      if (!info.isFile() || info.nlink !== 1) throw Error('Invalid engine control guard.');
      // lockf acts on a duplicate of our open file description. The child exits
      // immediately and this handle retains the lock for the full operation.
      await new Promise((accept,reject)=>{
        const child=spawn('/usr/bin/lockf',['-s','-t',action==='stop'?'3':'0','3'],{stdio:['ignore','ignore','ignore',guard.fd]});
        child.once('error',reject);
        child.once('exit',code=>code===0 ? accept() : reject(Error(code===75 ? busy : 'Could not lock the history folder.')));
      });
    }
    try { handle = await open(marker,'wx',0o600); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (!guard) throw Error(busy);
      const before = await lstat(marker);
      if (!before.isFile() || before.nlink !== 1 || before.size !== 0 || before.uid !== process.getuid())
        throw Error('Unrecognized engine control file. Check the history folder.');
      // A pre-upgrade controller may still hold the empty marker open.
      let idle=false;
      try { await exec('/usr/sbin/lsof',['-t',marker],{timeout:4000}); }
      catch (e) { idle=e.code===1 && !e.stdout && !e.stderr; }
      if (!idle) throw Error(busy);
      const now=await lstat(marker);
      if (now.dev!==before.dev || now.ino!==before.ino || now.size!==0) throw Error(busy);
      await unlink(marker);
      handle=await open(marker,'wx',0o600);
    }
    return async () => {
      try {
        const original=await handle.stat();
        const current=await lstat(marker);
        if (original.dev===current.dev && original.ino===current.ino) await unlink(marker);
      } finally {
        try { await handle.close(); } finally { await guard?.close(); }
      }
    };
  } catch (error) {
    await guard?.close();
    throw error;
  }
}
// Consume timed resume only while holding the same guard as Stop.
export async function consumePause(token, folder) {
  const path = resolve(folder, 'pending-pause.id');
  const revoked = Error('Timed resume was cancelled. Recording remains stopped.');
  if (!/^[A-F0-9]{8}-(?:[A-F0-9]{4}-){3}[A-F0-9]{12}$/.test(token)) throw revoked;
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.size !== 36 || info.uid !== process.getuid() ||
        info.nlink !== 1 || await readFile(path, 'utf8') !== token) throw revoked;
    await unlink(path);
  } catch { throw revoked; }
}

export function ownsCommand(command, binary, dataDir, port) {
  return command.trim().startsWith(`${binary} record --data-dir ${dataDir} --port ${port} `);
}
// Never return raw journal text. Only inspect private, bounded journal files.
const safetyReasons = new Map([
  ['WindowFailed','Repeated window capture errors'],
  ['MemoryPressure','Sustained memory pressure'],
  ['RuntimeStalled','Engine heartbeat stalled'],
  ['MonitorFailed','Health monitor stopped'],
  ['AudioOverloaded','Audio processing overloaded'],
  ['AudioStalled','Audio stopped responding'],
  ['AudioFailed','Audio source failed'],
  ['RetryLimit','Too many audio restarts'],
  ['TeardownTimeout','Audio shutdown timed out'],
  ['ShutdownTimeout','Engine shutdown timed out'],
  ['AudioShutdownFailed','Audio cleanup failed. Some audio may be missing'],
]);
const audioWriteReasons = new Map([
  ['AudioWriteQueued','Audio remained queued.'],
  ['AudioWriteActive','An audio write was still active.'],
  ['AudioWriteUnconfirmed','An earlier audio write was unconfirmed.'],
]);
async function lastSafetyStop(dataDir) {
  // Read backwards through one session. A later cleanup fault must not
  // replace the original reason for stopping.
  let first,timeout;
  const writes=new Set();
  const notice=()=>{
    // A process can exit after a write marker and before AudioShutdownFailed.
    if(!first && writes.size)first='AudioShutdownFailed';
    if(!first)return;
    const pending=Array.from(audioWriteReasons,([event,text])=>writes.has(event)?' '+text:'').join('');
    const detail=timeout && timeout!==first ? ' '+safetyReasons.get(timeout)+'.' : '';
    return safetyReasons.get(first)+'. Recording stopped.'+detail+pending+' Review Health before a manual restart.';
  };
  for (const name of ['rewind-health.log','rewind-health.previous.log']) {
    let file;
    try {
      file=await open(resolve(dataDir,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      const info=await file.stat();
      if(!info.isFile() || info.nlink!==1 || info.uid!==process.getuid() || (info.mode&0o077) || info.size>65536) return notice();
      const bytes=Buffer.alloc(info.size);
      const read=await file.read(bytes,0,bytes.length,0);
      if(read.bytesRead!==bytes.length) return notice();
      for(const line of bytes.toString('utf8').split('\n').reverse()){
        const event=/^\d{13} [A-F0-9]{8}\.\d{3,} ([A-Za-z]+)$/.exec(line)?.[1];
        if(event==='CaptureStart'||event==='BrowseStart') return notice();
        if(audioWriteReasons.has(event))writes.add(event);
        if(safetyReasons.has(event))first=event;
        if(['ShutdownTimeout','TeardownTimeout','AudioShutdownFailed'].includes(event))timeout=event;
      }
    } catch { return notice(); }
    finally { await file?.close(); }
  }
  return notice();
}
export function createEngineControl({repo, dataDir, port, enabled=true, capture=true}) {
  const binary=resolve(repo,'target/debug/screenpipe');
  const pidFile=resolve(dataDir,'engine.pid');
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
    checkVolume(dataDir);
    await mkdir(dataDir,{recursive:true,mode:0o700});
  }
  async function portBusy(){return new Promise(resolveBusy=>{
    const socket=createConnection({host:'127.0.0.1',port});
    const done=value=>{socket.destroy();resolveBusy(value);};
    socket.once('connect',()=>done(true));socket.once('error',()=>done(false));socket.setTimeout(1000,()=>done(true));
  });}
  async function status(){const current=await inspect();const safetyStop=current.running?undefined:await lastSafetyStop(dataDir);
    return {...current,enabled,data_dir:dataDir,port,...(safetyStop?{safetyStop}:{})};}
  async function action(action, token){
    if(!enabled)throw new Error('Process controls are disabled for this engine URL.');
    if(action==='emergency'){await emergency(port);return {running:true,managed:true,mode:'record',data_dir:dataDir,port};}
    if(action==='start'&&capture&&recordingHold)throw Error('Recording is on hold. Use Browse only.');
    if(!['start','browse','stop'].includes(action))throw new Error('Unsupported engine action.');
    await writableStorage();
    const release=await acquireControl(dataDir,action);
    try{
      if (action === 'start' && token !== undefined)
        await consumePause(token, resolve(homedir(), 'Library/Application Support/RewindRedo'));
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
        recordingCapacity(await statfs(dataDir));
        const rules=resolve(dataDir,'rewindredo-rules.json');
        try { await access(rules); } catch {
          throw Error('Open Capture settings in RewindRedo and save your rules before recording.');
        }
        await access(resolve(repo,'target/debug/libRewindRules.dylib'));
      }
      // Child libraries can print decoded speech to stderr. The engine writes only typed lifecycle events.
      let child;
      {
        checkVolume(dataDir);
        const args=['record','--data-dir',dataDir,'--port',String(port),'--disable-telemetry','--audio-transcription-engine','whisper-tiny','--transcription-mode','realtime','--disable-keyboard-capture','--disable-clipboard-capture',...(browse?['--browse-only']:[])];
        const options={
          detached:true,stdio:'ignore',env:{...process.env,REWINDREDO_REQUIRE_RULES:'1',SCREENPIPE_DATA_DIR:dataDir,RUST_LOG:'error',SCREENPIPE_LOG:'error',SCREENPIPE_NO_REMINDERS:'1',SCREENPIPE_NO_UPDATE_CHECK:'1'}
        };
        let pid;
        if(browse){
          child=spawn(binary,args,options);
          await new Promise((ok,bad)=>{child.once('spawn',ok);child.once('error',bad);});
          pid=child.pid;child.unref();
        }else{
          pid=await startSupervised(args,options.env);
        }
        try{await writeFile(pidFile,String(pid)+'\n',{mode:0o600});}
        catch(error){if(!browse)await emergency(port);throw error;}
      }
      await sleep(500);
      if(!(await inspect()).running)throw new Error('Engine exited during startup. Check rewind-health.log in the history folder and verify the drive.');
      return status();
    }finally{await release();}
  }
  async function storage(){
    checkVolume(dataDir);
    const fs=await statfs(dataDir);return {free_bytes:fs.bavail*fs.bsize,total_bytes:fs.blocks*fs.bsize,checked_at:new Date().toISOString(),data_dir:dataDir};
  }
  return {status,action,storage};
}
