// Film only the local web application populated with synthetic, intercepted data.
// Every request is fulfilled or aborted here. No capture service or listener needed.
import { chromium } from '../web/node_modules/playwright/index.mjs';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { securityHeaders } from '../web/access.mjs';

const out = file => path.join(process.argv[2], file);
const origin = 'http://127.0.0.1:3035';
const browser = await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try {
  const page = await browser.newPage({viewport:{width:1200,height:1020},deviceScaleFactor:2,timezoneId:'America/Chicago',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const rows=[
    ['screen','Preview','Studio board','In the works • Monday'],
    ['screen','Notes','Print run','Check the proofs by Friday.'],
    ['screen','Calendar','Studio','Team lunch on the terrace'],
    ['audio','Design review','Studio call','Use the blue from the first Glacier cover.'],
    ['screen','Preview','Cover 01','Glacier   /   Cover 01   /   #245BFF'],
    ['screen','Notes','Outline','Glacier artwork concepts'],
  ].map(([kind,app_name,window_name,text],i)=>({
    kind,app_name,window_name,text,id:kind+':'+(6-i),record_id:6-i,start_time:0,end_time:4,
    speaker_id:kind==='audio'?1:null,timestamp:new Date(Date.UTC(2026,11,14-i,18,12-i)).toISOString()
  }));
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin || route.request().method()!=='GET') return route.abort();
    const p=u.pathname;
    const types={'/':'text/html','/app.js':'text/javascript','/features.js':'text/javascript','/style.css':'text/css'};
    if(types[p]) return route.fulfill({contentType:types[p],headers:securityHeaders,body:await readFile(new URL('../web/public'+(p==='/'?'/index.html':p),import.meta.url))});
    if(p==='/api/history') return route.fulfill({json:{items:rows.filter(r=>r.text.includes(u.searchParams.get('q')||'')),next_cursor:null}});
    if(p==='/api/history/status') return route.fulfill({json:{health:{status:'healthy',message:'Demo data',frame_status:'disabled',audio_status:'disabled'},storage_available:true,data_dir:'Local example',retention:{enabled:false}}});
    if(p==='/control/status') return route.fulfill({json:{enabled:true,managed:true,running:true,mode:'browse'}});
    if(p.startsWith('/api/frames/')) return route.fulfill({contentType:'image/png',body:await readFile(out(p.endsWith('/2')?'cover.png':'monday.png'))});
    if(p.startsWith('/api/history/audio/')) return route.fulfill({contentType:'audio/wav',body:await readFile(out('silent.wav'))});
    if(p==='/review-catalog') return route.fulfill({json:[]});
    return route.fulfill({status:404,body:''});
  });
  const box=locator=>locator.boundingBox();
  const loc=selector=>page.locator(selector);
  const positions={};
  async function shoot(i){
    await page.evaluate(()=>Promise.all([...document.images].map(a=>a.decode())));
    await page.screenshot({path:out(i+'.png'),animations:'disabled'});
  }
  const point=async(key,el)=>positions[key]=await box(loc(el));
  await page.goto(origin);
  await page.waitForSelector('.capture-image');
  await point('search','#query');
  await shoot(10);
  await loc('#query').click();await shoot(11);
  for (const [i,c] of [...'Glacier'].entries()){
    await page.keyboard.type(c);
    await shoot(12+i);
  }
  await page.keyboard.press('Enter');
  await page.waitForSelector('audio');
  await page.waitForFunction(()=>document.querySelector('audio').readyState>=1);
  await point('audio','.capture-text');
  await point('addAudio','#add-step');
  await point('row','[data-id="screen:2"]');
  await shoot(19);
  await loc('#add-step').click();await shoot(20);
  await loc('[data-id="screen:2"]').click();
  await loc('.capture-image').evaluate(img=>img.decode());
  await point('art','.capture-image');
  await point('addImage','#add-step');
  await shoot(21);
  await loc('#add-step').click();await shoot(22);
  const review=page.getByRole('button',{name:'Review steps (2)'});
  positions.review=await box(review);
  await review.click();
  await point('dialog','#draft');await shoot(23);
  const steps=await loc('#draft textarea').inputValue();
  assert(steps.includes('Glacier') && steps.includes('#245BFF'));
  assert.deepEqual(errors,[]);
  await writeFile(out('positions.json'),JSON.stringify(positions,null,2));
  console.log(positions);
} finally {await browser.close();}
