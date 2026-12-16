// Real web proxy + real engine only. Never installs fixture routes.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try {
  const page=await browser.newPage();
  await page.goto(process.env.SCREENPIPEOS_WEB_URL||'http://127.0.0.1:3035');
  await page.locator('#earliest').click();
  await page.waitForFunction(()=>document.querySelector('.record-id')?.dataset.recordId==='audio:1');
  await page.locator('#query').fill('YEAR-OLD-ANCHOR');await page.locator('#query').press('Enter');
  await page.locator('[data-id="screen:1"]').waitFor();
  await page.locator('[data-id="screen:1"]').click();
  await page.waitForFunction(()=>document.querySelector('.record-id')?.dataset.recordId==='screen:1');
  await page.waitForFunction(()=>document.querySelector('.capture-image')?.naturalWidth>0);
  console.log('Web year-old acceptance ID: screen:1');
  const expected=process.env.SCREENPIPEOS_EXPECT_FRESH_ID;
  if(expected)assert.match(expected,/^screen:[1-9]\d*$/);
  await page.locator('#query').fill(expected?'':'FRESH-SHARED-CAPTURE');
  await page.locator('#query').press('Enter');
  await page.locator('#order').selectOption('false');
  await page.waitForFunction(()=>document.querySelector('#timeline')?.getAttribute('aria-busy')==='false' && document.querySelectorAll('.record').length>0);
  if(expected){
    while(!await page.locator(`[data-id="${expected}"]`).count()){
      assert.ok(await page.locator('#load-more').isVisible(),'Expected capture was not found');
      await page.locator('#load-more').click();
      await page.waitForFunction(()=>document.querySelector('#timeline')?.getAttribute('aria-busy')==='false');
    }
    await page.locator(`[data-id="${expected}"]`).click();
  }
  await page.waitForFunction(()=>document.querySelector('.capture-image')?.naturalWidth>0);
  const id=await page.locator('.record-id').getAttribute('data-record-id');
  assert.notEqual(id,'screen:1');if(expected)assert.equal(id,expected);
  const timestamp=await page.locator('.detail-top time').getAttribute('datetime');
  assert.ok(+new Date(timestamp)>Date.now()-86400000,'Fresh capture is older than 24 hours');
  console.log(`Web fresh acceptance ID: ${id}${expected?' (provided capture ID)':' (synthetic test capture)'}`);
} finally { await browser.close(); }
