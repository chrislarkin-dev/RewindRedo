// Integrated browser workflows on synthetic UI fixtures. Does not touch the host clipboard.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { offlineUI } from './offline-ui.mjs';
const browser = await chromium.launch({headless:true, executablePath:execFileSync('chrome-headless',['--path'],{encoding:'utf8'}).trim()});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}}));
  const {rows}=await offlineUI(page);
  const button=name=>page.getByRole('button',{name,exact:true});
  await page.goto('http://127.0.0.1:3035/');
  for(const [key,count] of [['mic',11],['playback',10]]){
    await page.locator('#media-type').selectOption(key);
    await page.waitForFunction(n=>document.querySelectorAll('.record').length===n,count);
  }
  await page.locator('#media-type').selectOption('audio');
  await page.waitForFunction(()=>document.querySelectorAll('.record').length===21);
  await page.locator('audio').evaluate(el=>{el.muted=true;});
  await button('Replay excerpt').click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0.1);
  await page.getByLabel('Speaker label').fill('Morgan');
  await button('Save label').click();
  await page.getByText('Speaker 1 · Morgan',{exact:true}).or(page.getByLabel('Speaker label')).first().waitFor();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Speaker label"]')?.value==='Morgan' && document.querySelector('[aria-busy]')?.getAttribute('aria-busy')==='false');
  assert.equal(rows.find(r=>r.kind==='audio').speaker_name,'Morgan');
  await button('Find speaker').click();
  await button('Speaker 1 ×').waitFor();
  await page.waitForFunction(()=>document.querySelector('#timeline').getAttribute('aria-busy')==='false');
  await button('Copy evidence').click();
  assert.match(await page.evaluate(()=>window.copied),/audio:\d+.*Morgan/);
  await button('Add step').click();
  await page.locator('#media-type').selectOption('screen');
  await page.locator('#query').fill('YEAR-OLD-ANCHOR');
  await page.locator('#query').press('Enter');
  await page.locator('mark').waitFor();
  await button('Add step').click();
  await button('Review steps (2)').click();
  const text=page.getByLabel('Editable task steps');
  const original=await text.inputValue();
  assert.match(original,/audio:\d+[\s\S]*screen:\d+/);
  await text.fill('My edited plan\n'+original);
  await button('Done').click();
  await button('Review steps (2)').click();
  const download=page.waitForEvent('download');
  await page.locator('#draft').getByText('Save text',{exact:true}).click();
  assert.equal(await readFile(await (await download).path(),'utf8'),'My edited plan\n'+original);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log('PASS synthetic browser workflow: replay, group name/filter, evidence, highlighted search, two sources, editing, download, 390px');
} finally {await browser.close();}
