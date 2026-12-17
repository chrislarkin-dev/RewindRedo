// Shared by the actual HTTP handler and offline boundary regression tests.
export const securityHeaders = {
  'Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
};
export function classifyRequest(method, target, headers, port) {
  const reject=(status,error)=>({status,error});
  const hosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
  if(!hosts.has(headers.host)||(headers.origin&&headers.origin!==`http://${headers.host}`)||(headers['sec-fetch-site']&&!['same-origin','none'].includes(headers['sec-fetch-site'])))return reject(403,'Only same-origin loopback requests are permitted');
  if(typeof target!=='string'||target.length>16384||!target.startsWith('/')||target.startsWith('//')||/[\\\u0000]/.test(target))return reject(400,'Invalid request');
  let url;try{url=new URL(target,`http://${headers.host}`);}catch{return reject(400,'Invalid URL');}
  if(url.pathname==='/control/storage' && !url.search && method==='GET')return {url,control:'storage'};
  if(url.pathname==='/control/status' && !url.search && method==='GET')return {url,control:'status'};
  if(/^\/control\/(start|browse|stop)$/.test(url.pathname) && !url.search && method==='POST'){
    if(headers.origin!==`http://${headers.host}` || headers['x-screenpipeos-control']!=='1')return reject(403,'Explicit same-origin control request required');
    return {url,control:url.pathname.split('/').pop()};
  }
  if((/^\/api\/history\/speakers\/[1-9]\d*\/label$/.test(url.pathname)||url.pathname==='/api/history/audio-policy') && !url.search && method==='POST'){
    if(headers.origin!==`http://${headers.host}` || headers['x-screenpipeos-control']!=='1')return reject(403,'Explicit same-origin change required');
    if((headers['content-type']||'').split(';')[0]!=='application/json')return reject(415,'JSON required');
    return {url,apiPath:url.pathname.slice(4),write:true};
  }
  if(!['GET','HEAD'].includes(method))return reject(405,'Method unavailable');
  if(url.pathname.startsWith('/api/')){
    const path=url.pathname.slice(4);
    if(!/^\/(?:history(?:\/(?:bounds|status|audio-policy|audio\/[1-9]\d*))?|frames\/[1-9]\d*)$/.test(path))return reject(404,'API endpoint unavailable');
    const allowed=path==='/history'?new Set(['q','start','end','ascending','limit','cursor','kind','speaker_id','ask']):new Set();const seen=new Set();
    for(const key of url.searchParams.keys()){if(!allowed.has(key)||seen.has(key))return reject(400,'Unsupported query parameter');seen.add(key);}
    return {url,apiPath:path};
  }
  return {url,apiPath:null};
}
