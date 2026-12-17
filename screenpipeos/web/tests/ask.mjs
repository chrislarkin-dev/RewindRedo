import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const port=Number(process.argv[2]);
assert.ok(port>1024&&port<=65535);
const browser=await chromium.launch({headless:true,executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+port+'/');
  await page.locator('#ask').check();
  const search=async text=>{
    await page.locator('#query').fill(text);
    await page.locator('#query').press('Enter');
  };
  await search('What did Robin say about blue cover?');
  await page.locator('.evidence').waitFor({timeout:6000});
  assert.match(await page.locator('.evidence').innerText(),/Casey.*Friday/);
  assert.match(await page.locator('.evidence').innerText(),/audio:\d+/);
  for(const area of ['.capture-text','.evidence','.record-text']){
    const words=(await page.locator(area+' mark').allTextContents()).join(' ').toLowerCase();
    assert.match(words,/blue cover/);
  }
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await search('madeupterm');
  await page.getByText(/No supporting evidence/).waitFor({timeout:5000});
  assert.equal(await page.locator('.evidence').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS headless browser against installed engine, evidence, 390px, unanswered question');
}finally{await browser.close();}
