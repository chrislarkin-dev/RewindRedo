import {readFileSync} from 'node:fs';
import {resolve,isAbsolute} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';

export function storagePath(){
  if(process.env.SCREENPIPEOS_DATA_DIR)return resolve(process.env.SCREENPIPEOS_DATA_DIR);
  const support=resolve(homedir(),'Library/Application Support/RewindRedo');
  let path;
  try{path=JSON.parse(readFileSync(resolve(support,'storage.json'),'utf8')).path;}
  catch(err){
    if(err.code!=='ENOENT')throw Error('Check the RewindRedo storage preference.');
    return resolve(support,'RewindHistory');
  }
  if(typeof path!=='string'||!isAbsolute(path)||path==='/')throw Error('Invalid RewindRedo storage preference.');
  return resolve(path);
}

if(process.argv[1]===fileURLToPath(import.meta.url))process.stdout.write(storagePath());
