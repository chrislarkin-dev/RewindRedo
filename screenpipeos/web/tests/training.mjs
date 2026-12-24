import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const dir=process.env.RR_TRAINING_SHOTS;
if(dir) await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try {
 const page=await browser.newPage({viewport:{width:1050,height:655},deviceScaleFactor:1.5});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('../../docs/Training.html',import.meta.url).href);
 const choices=page.locator('.choices button');
 const snap=async name=>{if(dir)await page.screenshot({path:join(dir,name+'.png')})};
 await snap('practice');
 await choices.nth(1).hover();
 await page.waitForSelector('#hint',{timeout:1500});
 await snap('help');
 await page.keyboard.press('Escape');
 assert(!await page.isVisible('#hint'));
 await page.click('#help');
 await choices.first().hover();
 await page.waitForTimeout(200);
 assert(!await page.isVisible('#hint'));
 await page.click('#help');
 for(const [i,answer] of [1,2,0,1,2,1].entries()){
    assert.equal(await page.isVisible('#warning'),i===5);
    if(i===5)await snap('safety-stop');
    await choices.nth((answer+1)%await choices.count()).click();
    assert(await page.isVisible('.warn'));
    await choices.nth(answer).click();
    assert(await page.isVisible('.ok'));
    if(i===2)await snap('storage');
    if(i<5)await page.click('#next');
 }
 assert.equal(await page.textContent('#score'),'6 / 6');
 await snap('complete');
 await page.click('#reset');
 assert.equal(await page.textContent('#score'),'0 / 6');
 for(const width of [760,540]){
   await page.setViewportSize({width,height:520});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS six practice lessons, hints, dismissal, retry, completion, reset and responsive widths');
}finally{await browser.close()}
