import {existsSync} from 'node:fs';
import {storagePath} from './storage.mjs';
import http from 'node:http';
import { createEngineControl } from './engine-control.mjs';
import { classifyRequest, securityHeaders } from './access.mjs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Readable } from 'node:stream';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const port = Number(process.env.SCREENPIPEOS_WEB_PORT || 3035);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a local port from 1024 to 65535');
const origin = new URL(process.env.SCREENPIPEOS_API_URL || `http://127.0.0.1:${process.env.SCREENPIPEOS_PORT || 3030}`);
if (origin.protocol !== 'http:' || !['127.0.0.1','localhost','[::1]'].includes(origin.hostname) || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/') throw new Error('Engine URL must be an HTTP loopback origin');
const dataDir=storagePath();
const control=createEngineControl({repo,dataDir,port:Number(origin.port||80),enabled:origin.hostname==='127.0.0.1'&&process.env.SCREENPIPEOS_CONTROLS!=='0'});
let token = process.env.SCREENPIPEOS_API_KEY || '';
function refreshToken() {
if (!token) {
  if(dataDir.startsWith('/Volumes/')&&!existsSync('/Volumes/'+dataDir.split('/')[2]))return;
  try {
    token = execFileSync(resolve(repo,'target/debug/screenpipe'), ['auth','token'], {encoding:'utf8', timeout:10000, stdio:['ignore','pipe','ignore'], env:{...process.env, SCREENPIPE_DATA_DIR:dataDir}}).trim();
  } catch { console.error('Engine credential unavailable. Start the engine, then restart this web server.'); }
}
}
refreshToken();
const directory = process.env.SCREENPIPEOS_WEB_ASSETS || resolve(here, process.argv.includes('--dev') ? 'public' : 'dist');
const featureCatalog=JSON.parse(await readFile(resolve(repo,'screenpipeos/docs/features.json'),'utf8'));
const featureNames=new Set(featureCatalog.map(f=>f.slug));
const staticFiles = new Map([['/',['index.html','text/html; charset=utf-8']],['/app.js',['app.js','text/javascript; charset=utf-8']],['/features.js',['features.js','text/javascript; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']]]);
const server = http.createServer(async (req,res) => {
  for (const [k,v] of Object.entries(securityHeaders)) res.setHeader(k,v);
  const fail=(code,message)=>{if(!res.headersSent){res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify({error:message}));}else res.destroy();};
  const decision=classifyRequest(req.method,req.url,req.headers,port);
  if(decision.error)return fail(decision.status,decision.error);
  const url=decision.url;
  if(decision.control){
    try{
      if(req.headers['transfer-encoding'] || Number(req.headers['content-length']||0)>0)return fail(400,'Control requests take no body');
      const result=decision.control==='status'?await control.status():decision.control==='storage'?await control.storage():await control.action(decision.control);
      if(decision.control==='start'||decision.control==='browse')refreshToken();
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result));
    }catch(error){fail(409,error.message);}
    return;
  }
  if(decision.apiPath){
    if(!token)refreshToken();
    const path=decision.apiPath;
    let body;
    if(decision.write){
      try{const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>1024)return fail(413,'Change request too large');chunks.push(chunk);}body=Buffer.concat(chunks);}
      catch{return fail(400,'Change request body unavailable');}
    }
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),20000);
    res.on('close',()=>controller.abort());
    try {
      const headers = token ? {Authorization:`Bearer ${token}`} : {};
      if(decision.write)headers['Content-Type']='application/json';
      if (req.headers.range) headers.Range=req.headers.range;
      const upstream = await fetch(new URL(path+url.search,origin),{method:decision.write?'POST':'GET',body,headers,signal:controller.signal,redirect:'error'});
      res.statusCode=upstream.status;
      for (const name of ['content-type','content-length','content-range','accept-ranges']) if(upstream.headers.has(name))res.setHeader(name,upstream.headers.get(name));
      // Browser receives data only; no credentials, cookies, CORS, or upstream redirects.
      if(req.method==='HEAD'||!upstream.body){await upstream.body?.cancel();res.end();return;}
      Readable.fromWeb(upstream.body).on('error',()=>res.destroy()).pipe(res);
    } catch { fail(503,'Engine offline. Start the engine and reconnect its capture drive, then retry.'); }
    finally { clearTimeout(timer); }
    return;
  }
  if(url.pathname==='/review-catalog'&&!url.search){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(featureCatalog.map(({slug,title,benefit})=>({slug,title,benefit}))));return;}
  const feature=url.searchParams.get('feature');
  if(url.search && (!['/','/app.js','/features.js'].includes(url.pathname)||!featureNames.has(feature)||[...url.searchParams.keys()].length!==1))return fail(404,'Feature preview unavailable');
  const asset=staticFiles.get(url.pathname);
  if(!asset) return fail(404,'Page not found');
  try {
    let data=await readFile(resolve(directory,asset[0]));
    if(feature){
      if(url.pathname==='/')data=Buffer.from(data.toString().replace('src="/app.js"',`src="/app.js?feature=${feature}"`));
      if(url.pathname==='/app.js')data=Buffer.from(data.toString().replace("'./features.js'",`'./features.js?feature=${feature}'`));
      if(url.pathname==='/features.js')data=execFileSync('git',['show',`refs/heads/codex/feature/${feature}:screenpipeos/web/public/features.js`],{cwd:repo,timeout:5000,maxBuffer:1024*1024,stdio:['ignore','pipe','ignore']});
    }
    res.writeHead(200,{'Content-Type':asset[1]});res.end(req.method==='HEAD'?undefined:data);
  } catch { fail(503,'Web build unavailable. Run npm run build.'); }
});
server.requestTimeout=25000;server.headersTimeout=10000;
server.on('error',()=>{console.error('Cannot bind local web port. Check for another instance.');process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(`RewindRedo: http://127.0.0.1:${port} · loopback only`));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>process.exit(0)));
// The optional bundled web companion belongs to the app session. Capture is independent.
const parent=Number(process.env.SCREENPIPEOS_APP_PID);
if(Number.isSafeInteger(parent)&&parent>1)setInterval(()=>{
  if(process.ppid!==parent)server.close(()=>process.exit(0));
},2000).unref();
