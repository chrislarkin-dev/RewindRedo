import {storagePath} from '../web/storage.mjs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createEngineControl } from '../web/engine-control.mjs';
const repo=fileURLToPath(new URL('../../',import.meta.url));
const port=Number(process.env.SCREENPIPEOS_PORT||3030);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid engine port');

const action=process.argv[2]||'status';
const pauseToken=process.env.RR_PAUSE_TOKEN;
delete process.env.RR_PAUSE_TOKEN;
const control=createEngineControl({repo,dataDir:action==='emergency'?repo:storagePath(),port});
try{console.log(JSON.stringify(action==='status'?await control.status():await control.action(action,pauseToken),null,2));}catch(error){console.error(error.message);process.exitCode=1;}
