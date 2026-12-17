import {readFileSync,statSync,lstatSync} from 'node:fs';
import {resolve,isAbsolute} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';

// A directory left under /Volumes after disconnection is not a mounted disk.
export function checkVolume(path, read=statSync, inspect=lstatSync){
  if (!path.startsWith('/Volumes/')) return;
  const root='/Volumes/'+path.split('/')[2];
  try {
    const mount=inspect(root);
    if (!mount.isDirectory() || mount.dev===read('/Volumes').dev) throw Error();
    let current=root;
    for(const part of path.split('/').slice(3)){
      current+='/'+part;
      let item;
      try {item=inspect(current);} catch(error){if(error.code==='ENOENT')break;throw error;}
      if(!item.isDirectory()||item.dev!==mount.dev)throw Error();
    }
  } catch {throw Error('Reconnect the selected drive and use a history folder on that volume.');}
}

export function recordingCapacity(stats){
  const bytes=stats.bavail*stats.bsize;
  if(!Number.isFinite(bytes)||bytes<1_000_000_000)
    throw Error('Recording needs at least 1 GB free on the history drive. Browse only remains available.');
  return bytes;
}

export function storagePath(){
  if(process.env.SCREENPIPEOS_DATA_DIR)return resolve(process.env.SCREENPIPEOS_DATA_DIR);
  const support=resolve(homedir(),'Library/Application Support/RewindRedo');
  let path, fallback;
  try{({path,fallback}=JSON.parse(readFileSync(resolve(support,'storage.json'),'utf8')));}
  catch(err){
    if(err.code!=='ENOENT')throw Error('Check the RewindRedo storage preference.');
    return resolve(support,'RewindHistory');
  }
  if(typeof path!=='string'||!isAbsolute(path)||path==='/')throw Error('Invalid RewindRedo storage preference.');
  const preferred=resolve(path);
  if(fallback===true && preferred.startsWith('/Volumes/')){
    const local=resolve(support,'RewindHistory');
    let running=false;
    try{
      const pid=Number(readFileSync(resolve(local,'engine.pid'),'utf8'));
      if(Number.isSafeInteger(pid)&&pid>1){process.kill(pid,0);running=true;}
    }catch{}
    return resolveStartup(preferred,local,running);
  }
  return preferred;
}

export function resolveStartup(preferred,local,running,read=lstatSync){
  if(running)return local;
  const root='/Volumes/'+preferred.split('/')[2];
  try{
    const mount=read(root);
    if(mount.isDirectory() && mount.dev===read('/Volumes').dev)return local;
  }catch(error){if(error.code==='ENOENT')return local;throw error;}
  return preferred;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const path=storagePath();
  checkVolume(path);
  process.stdout.write(path);
}
