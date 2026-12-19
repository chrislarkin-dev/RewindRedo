import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try{
 const page=await browser.newPage({viewport:{width:960,height:830}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('request',r=>{if(!r.url().startsWith('file://'))errors.push(r.url())});
 await page.goto(new URL('../../docs/Guide.html',import.meta.url).href);
 assert.equal(await page.locator('h1').count(),1);
 assert.equal(await page.locator('nav a').evaluateAll(links=>links.every(a=>document.getElementById(a.hash.slice(1)))),true);
 const active=()=>page.locator('.monitor.on').count();
 assert.equal(await active(),1);
 await page.locator('#mail').check();assert.equal(await active(),0);
 await page.locator('[data-mode=selected]').click();assert.equal(await active(),0);
 await page.locator('[data-mode=all]').click();assert.equal(await active(),0);
 await page.locator('#isolated').uncheck();assert.equal(await active(),2);
 await page.locator('#outside').check();assert.equal(await active(),0);
 await page.locator('#outside').uncheck();await page.locator('#mail').uncheck();
 await page.locator('[data-mode=selected]').click();assert.equal(await active(),1);
 await page.locator('#isolated').check();assert.equal(await active(),1);
 assert.equal(await page.locator('.monitor.on output').innerText(),'Keynote window only');
 for(const width of [960,760,390]){
   await page.setViewportSize({width,height:790});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS guide offline, anchors, app blocks, schedule, three widths, no external requests');
} finally {await browser.close()}
