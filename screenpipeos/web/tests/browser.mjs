import { chromium, webkit } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { offlineUI } from './offline-ui.mjs';
const base=process.env.SCREENPIPEOS_WEB_URL || 'http://127.0.0.1:3035';
const output=process.env.SCREENPIPEOS_TEST_SHOTS||fileURLToPath(new URL('../../docs/screenshots/',import.meta.url));await mkdir(output,{recursive:true});
for(const name of (process.env.SCREENPIPEOS_TEST_BROWSERS||'chromium,webkit').split(',')){
  const browser=await (name==='chromium'?chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()}):webkit.launch({headless:true}));
  const context=await browser.newContext({viewport:{width:1440,height:1100},timezoneId:'America/Toronto'});
  const page=await context.newPage();if(process.env.SCREENPIPEOS_OFFLINE_UI==='1')await offlineUI(page);const errors=[];page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('503')&&!message.text().includes('404'))errors.push(message.text());});
  try{
    await page.goto(base,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelectorAll('.record').length===25);
    const before=await page.locator('.record').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
    await page.locator('#timeline-scroll').evaluate(node=>node.scrollTop=node.scrollHeight);
    await page.locator('#load-more').click();
    await page.waitForFunction(()=>document.querySelectorAll('.record').length>=42);
    const after=await page.locator('.record').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));assert.equal(new Set(after).size,after.length);assert.deepEqual(after.slice(0,25),before);
    await page.locator('#earliest').click();await page.waitForFunction(()=>document.querySelector('.record-id')?.textContent.startsWith('audio:1'));
    await page.locator('audio').waitFor();await page.waitForFunction(()=>document.querySelector('audio')?.duration>1);
    await page.locator('audio').evaluate(audio=>{audio.muted=true;return audio.play();});
    await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
    await page.locator('audio').evaluate(audio=>audio.pause());
    await page.keyboard.press('Meta+k');assert.equal(await page.locator('#query').evaluate(n=>n===document.activeElement),true);
    await page.locator('#query').fill('YEAR-OLD-ANCHOR');await page.locator('#query').press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.record').length===7);
    assert.equal(await page.locator('.record-id').getAttribute('data-record-id'),'screen:1');
    await page.waitForFunction(()=>document.querySelector('.capture-image')?.naturalWidth>0);
    // Playwright 1.55 injects an inline `body {}` style before WebKit screenshots,
    // which our CSP correctly blocks. Keep WebKit checks strict; use Chromium
    // for visual artifacts so test instrumentation cannot create false CSP errors.
    if(name==='chromium')await page.screenshot({path:`${output}/web-${name}${process.env.SCREENPIPEOS_OFFLINE_UI ? "-offline-ui" : ""}-year-old.png`,fullPage:true});
    await page.locator('.record').first().focus();await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.record-id').getAttribute('data-record-id'),'screen:2');
    await page.locator('#query').fill('');await page.locator('#query').press('Enter');
    await page.locator('#all-time').uncheck();await page.locator('#start').fill('2024-01-15');await page.locator('#end').fill('2024-01-15');await page.locator('#apply-dates').click();
    await page.waitForFunction(()=>document.querySelectorAll('.record').length===14);
    await page.locator('#query').fill('NO-SUCH-FIXTURE-6789');await page.locator('#query').press('Enter');await page.locator('#empty').waitFor({state:'visible'});
    await page.locator('#earliest').click();await page.locator('#query').fill('YEAR-OLD-ANCHOR');await page.locator('#query').press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.record').length===7);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(name==='chromium')await page.screenshot({path:`${output}/web-${name}${process.env.SCREENPIPEOS_OFFLINE_UI ? "-offline-ui" : ""}-mobile.png`,fullPage:true});
    await page.route('**/api/**',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Engine offline. Start the engine and reconnect its capture drive, then retry.'})}));
    await page.locator('#refresh').click();await page.locator('#error').waitFor({state:'visible'});assert.match(await page.locator('#error').textContent(),/offline/);
    assert.deepEqual(errors,[]);
    console.log(`PASS ${name}${process.env.SCREENPIPEOS_OFFLINE_UI ? " OFFLINE UI FIXTURES ONLY" : " LIVE ENGINE"}: pagination, old search/screenshot, audio playback, earliest, date filter, empty/offline, keyboard, 390px layout, no JS/CSP errors; anchor screen:1`);
  }finally{await context.close();await browser.close();}
}
