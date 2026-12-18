import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try {
 const p=await browser.newPage({viewport:{width:1380,height:990}});
 p.setDefaultTimeout(3000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
 await p.goto(new URL('../../docs/Concepts.html',import.meta.url).href);
 const click=t=>p.getByText(t,{exact:true}).first().click();
 assert.equal(await p.locator('.hybrid').count(),1);
 const openWidth=(await p.locator('.viewer').boundingBox()).width;
 await p.getByLabel('Close Intelligence').click();
 assert((await p.locator('.viewer').boundingBox()).width>openWidth);
 assert(await p.locator('#inspector').isHidden());
 await p.locator('input[type=range]').fill('2');
 await p.locator('#assistant').click();
 assert.match(await p.locator('.context').innerText(),/Print specifications/);
 await click('Which cover did Robin choose?');
 assert.match(await p.locator('.detail h2').innerText(),/Design review/);
 await p.locator('#inspector .list button').nth(1).click();
 assert.equal(await p.locator('input[type=range]').inputValue(),'3');
 await p.locator('input[type=range]').fill('4');
 assert.match(await p.locator('.context').innerText(),/alternate/);
 await click('01 Native Mac');
 await p.fill('#search','blue');
 assert.equal(await p.locator('.list button').count(),4);
 await p.locator('.viewer').dispatchEvent('wheel',{ctrlKey:true,deltaY:-40});
 assert.equal(await p.locator('.tools span').innerText(),'182%');
 await click('Fit');
 await click('＋ Add step');
 await click('02 Timeline');
 await p.locator('input[type=range]').fill('5');
 assert.match(await p.locator('blockquote').innerText(),/Robin/);
 await click('▶ Play');await click('Pause');
 await click('03 Intelligence');
 await click('Which cover did Robin choose?');
 assert.match(await p.locator('.answer p').innerText(),/blue/);
 await click('Steps (1)');await click('Done');
 await click('Compare & rate');
 await p.getByLabel('Notes for Hybrid').fill('Keep the sidebar');
 await p.getByLabel('Rating for Hybrid').selectOption('5');
 await p.locator('textarea').first().fill('Keep');
 await Promise.all([p.waitForEvent('download'),click('Download notes')]);
 await click('Done');
 await click('01 Native Mac');await click('Mail');
 assert.equal(await p.locator('.list button').count(),2);
 await click('Today');
 await p.fill("#search","first cover");
 for(const width of [1380,1024,390]){
  await p.setViewportSize({width,height:990});
  for(let n=0;n<4;n++){
   await p.locator('nav button').nth(n).click();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth+1));
   if(width===1380&&process.env.RR_PREVIEW)await p.screenshot({path:process.env.RR_PREVIEW+n+'.png',fullPage:true});
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS offline concepts, zoom, search, scrubbing, playback, evidence, shared steps, notes and layout');
}finally{await browser.close()}
