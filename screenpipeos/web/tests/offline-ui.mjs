// UI-only fixtures. These never stand in for a passing shared-engine integration test.
import { readFile } from 'node:fs/promises';
import { securityHeaders } from '../access.mjs';
export async function offlineUI(page) {
  const root=new URL('../public/',import.meta.url);
  const media=new URL('../../../.screenpipeos-test/shared/data/fixtures/',import.meta.url);
  const rows=[];let id=1;
  const audioPolicy={enabled:false,retained_buffer_chunks:0,expired_chunks:0,pending_file_deletions:0,expired_before_transcription:0,last_error:null,text_retention:{enabled:false}};
  for(const timestamp of ['2024-01-15T12:00:00+00:00','2026-06-01T12:00:00+00:00','2026-12-02T17:00:00+00:00']) {
    for(let n=0;n<7;n++,id++)for(const kind of ['screen','audio'])rows.push({id:`${kind}:${id}`,kind,record_id:id,speaker_id:kind==='audio'?1:null,speaker_name:null,timestamp,text:kind==='screen'&&id<=7?`YEAR-OLD-ANCHOR shared history synthetic screen ${n}`:`SHARED-HISTORY synthetic ${kind==='audio'?'transcript':'screen'} ${n}`,app_name:kind==='screen'?'Fixture':'Synthetic tone',window_name:'Shared history',media_url:kind==='screen'?`/frames/${id}`:`/history/audio/${id}`,start_time:0,end_time:2});
  }
  await page.route('http://127.0.0.1:3035/**',async route=>{
    const url=new URL(route.request().url());
    const assets={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/features.js':['features.js','text/javascript'],'/style.css':['style.css','text/css']};
    if(assets[url.pathname]) { const [file,contentType]=assets[url.pathname];return route.fulfill({contentType,headers:securityHeaders,body:await readFile(new URL(file,root))}); }
    if(url.pathname==='/api/history/audio-policy'){if(route.request().method()==='POST')audioPolicy.enabled=route.request().postDataJSON().enabled;return route.fulfill({json:audioPolicy});}
    if(url.pathname==='/control/storage')return route.fulfill({json:{free_bytes:100*1024**3,total_bytes:1000*1024**3,checked_at:new Date().toISOString()}});
    if(url.pathname==='/api/history/bounds')return route.fulfill({json:{earliest:rows[0],latest:rows[rows.length-1]}});
    if(url.pathname==='/control/status')return route.fulfill({json:{running:true,managed:true,enabled:true}});
    if(url.pathname==='/api/history/status')return route.fulfill({json:{data_dir:'Disposable UI fixture (offline test)',storage_available:true,health:{last_frame_timestamp:'2026-12-02T17:00:00Z',last_audio_timestamp:'2026-12-02T17:00:00Z',status:'healthy',frame_status:'disabled',audio_status:'disabled',message:'Synthetic UI test response.'},retention:{enabled:false}}});
    if(/^\/api\/history\/speakers\/\d+\/label$/.test(url.pathname)&&route.request().method()==='POST'){
      const id=Number(url.pathname.split('/')[4]);const body=route.request().postDataJSON();for(const row of rows)if(row.speaker_id===id)row.speaker_name=body.name;
      return route.fulfill({json:{speaker_id:id,name:body.name}});
    }
    if(url.pathname==='/api/history'){
      const p=url.searchParams;const sign=p.get('ascending')==='true'?1:-1;
      const filtered=rows.filter(r=>(!p.get('speaker_id')||String(r.speaker_id)===p.get('speaker_id'))&&(!p.get('kind')||r.kind===p.get('kind'))&&(!p.get('q')||r.text.includes(p.get('q')))&&(!p.get('start')||+new Date(r.timestamp)>=+new Date(p.get('start')))&&(!p.get('end')||+new Date(r.timestamp)<+new Date(p.get('end')))).sort((a,b)=>sign*(+new Date(a.timestamp)-+new Date(b.timestamp)||a.kind.localeCompare(b.kind)||a.record_id-b.record_id));
      const offset=Number(p.get('cursor')||0);const limit=Number(p.get('limit')||25);const items=filtered.slice(offset,offset+limit);
      return route.fulfill({json:{items,next_cursor:offset+limit<filtered.length?String(offset+limit):null}});
    }
    if(url.pathname.startsWith('/api/frames/'))return route.fulfill({contentType:'image/jpeg',body:await readFile(new URL('year-old.jpg',media))});
    if(url.pathname.startsWith('/api/history/audio/'))return route.fulfill({contentType:'audio/wav',body:await readFile(new URL('tone.wav',media))});
    return route.fulfill({status:404,body:'Not found'});
  });
  return {rows};
}
