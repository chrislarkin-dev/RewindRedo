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
 const ax=await page.context().newCDPSession(page);
 const tree=async()=> (await ax.send('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored);
 const checkDescriptions=async()=>{
   const buttons=(await tree()).filter(n=>n.role.value==='button');
   const tips=await page.locator('button').evaluateAll(nodes=>nodes.map(n=>n.dataset.tip));
   assert.equal(buttons.length,tips.length);
   for(const tip of tips)assert(buttons.some(n=>n.description?.value.includes(tip)),tip);
 };
 const choices=page.locator('.choices button');
 const snap=async name=>{if(dir)await page.screenshot({path:join(dir,name+'.png')})};
 await checkDescriptions();
 await snap('practice');
 await choices.nth(1).hover();
 await page.waitForSelector('#hint',{timeout:1500});
 await snap('help');
 await page.keyboard.press('Escape');
 assert(!await page.isVisible('#hint'));
 await page.click('#help');
 await choices.first().hover();
 await page.waitForTimeout(200);
 await checkDescriptions();
 assert(!await page.isVisible('#hint'));
 await page.click('#help');
 for(const [i,answer] of [1,2,0,1,2,1,1].entries()){
    await checkDescriptions();
    assert.equal(await page.isVisible('#warning'),i===5);
    assert.equal(await page.locator('button:not([data-tip]),button[data-tip=""]').count(),0);
    assert.equal(await page.isVisible('#preview'),i===6);
    if(i===6){
      await page.keyboard.press('Tab');await page.keyboard.press('Tab');
      assert(await choices.nth(1).evaluate(b=>b===document.activeElement));
      await page.waitForSelector('#hint',{timeout:1500});
      assert.match(await page.textContent('#hint'),/saved screenshot/);
      await snap('retry-help');
      await page.keyboard.press('Escape');
    }
    if(i===5)await snap('safety-stop');
    await choices.nth((answer+1)%await choices.count()).click();
    assert(await page.isVisible('.warn'));
    await choices.nth(answer).click();
    assert(await page.isVisible('.ok'));
    const nodes=await tree();
    assert.equal(nodes.filter(n=>n.role.value==='button' && n.name.value.includes(', correct.')).length,1);
    const completed=i===6?'All 7 lessons complete':'Lesson complete · '+(i+1)+' of 7 done';
    const forward=nodes.find(n=>n.role.value==='button' && /^(Continue|Review lessons)/.test(n.name.value));
    assert(forward.description.value.includes(completed));
    assert(forward.description.value.includes(await page.getAttribute('#next','data-tip')));
    assert(nodes.some(n=>n.role.value==='status' && n.properties.some(p=>p.name==='live' && p.value.value==='polite')));
    assert(nodes.some(n=>n.role.value==='button' && n.name.value.endsWith('lesson '+(i+1)+', completed')));
    if(i===2)await snap('storage');
    if(i<6)await page.click('#next');
 }
 assert.equal(await page.textContent('#score'),'7 / 7');
 assert.equal(await page.textContent('#preview mark'),'Glacier');
 await snap('complete');
 await page.click('#next');
 assert(!await page.isVisible('#preview'));
 await page.click('#reset');
 assert.equal(await page.textContent('#score'),'0 / 7');
 for(const width of [760,540]){
   await page.setViewportSize({width,height:520});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.setViewportSize({width:375,height:640});
 await page.reload();
 await page.mouse.move(1,1);
 const key=key=>page.keyboard.press(key);
 const focused=selector=>page.evaluate(s=>document.activeElement.matches(s),selector);
 await key('Tab');await key('Tab');await key('Tab');await key('Enter');
 for(const [index,answer] of [1,2,0,1,2,1,1].entries()){
   assert(await focused('h1'));
   for(let n=0;n<=answer;n++)await key('Tab');
   assert(await focused('.choices button'));
   if(index===6){
     await page.waitForSelector('#hint',{timeout:1500});
     const box=await page.locator('#hint').boundingBox();
     assert(box.x>=8 && box.x+box.width<=367 && box.y>=8 && box.y+box.height<=632);
     await snap('narrow-help');
     await key('Escape');assert(!await page.isVisible('#hint'));
   }
   await key('Enter');assert(await focused('#next'));
   await key('Enter');
 }
 assert.equal(await page.textContent('#score'),'7 / 7');
 assert(await focused('h1'));
 await key('Tab');await key('Enter');
 assert.match(await page.textContent('h1'),/both sides/);
 // 320 CSS pixels also exercises the reflow width of a 640px window at 200%.
 for(const width of [320,420,540,760]){
   await page.setViewportSize({width,height:480});
   await page.click('#reset');
   await page.locator('nav button').last().click();
   for(let n=0;n<3;n++){
     await key('Tab');assert(await focused('.choices button'));
     await page.waitForSelector('#hint',{timeout:1500});
     assert(await page.evaluate(()=>{
       const h=document.querySelector('#hint').getBoundingClientRect();
       return h.left>=0 && h.right<=innerWidth && h.top>=0 && h.bottom<=innerHeight &&
         document.documentElement.scrollWidth<=innerWidth &&
         [...document.querySelectorAll('.choices button')].every(b=>{
           const r=b.getBoundingClientRect();
           return r.bottom<=h.top || r.top>=h.bottom || r.right<=h.left || r.left>=h.right;
         });
     }), 'Help placement '+width+' choice '+n);
     if(width===420 && n===1)await snap('inline-help');
     await key('Escape');
   }
 }
 await page.setViewportSize({width:1040,height:860});
 await page.click('#size');
 assert.equal(await page.getAttribute('#size','aria-pressed'),'true');
 for(let i=0;i<7;i++){
   await page.locator('nav button').nth(i).click();
   const button=choices.first();
   await button.hover({position:{x:12,y:12}});
   await page.waitForSelector('#hint',{timeout:1500});
   const tip=await button.getAttribute('data-tip');
   assert((await page.textContent('#hint')).includes(tip));
   if(!i)await button.locator('svg').hover();
   await button.locator('small').hover();
   assert(await page.isVisible('#hint'),'Stable hint on label '+i);
   assert(await page.evaluate(()=>getComputedStyle(document.querySelector('#hint')).fontSize==='18px'));
   await key('Escape');
   if(i===1)await snap('larger-text');
   await page.setViewportSize({width:320,height:600});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Enlarged width '+i);
   await page.setViewportSize({width:1040,height:860});
 }
 await page.click('#size');
 assert.equal(await page.getAttribute('#size','aria-pressed'),'false');
 await page.setViewportSize({width:375,height:840});
 await page.click('#reset');
 await choices.nth(1).click();
 await page.click('#next');
 await choices.first().click();
 const feedback=await page.textContent('.warn');
 await page.click('#size');
 assert.equal(await page.textContent('.warn'),feedback);
 assert.equal(await page.textContent('#score'),'1 / 7');
 assert(await page.isDisabled('#next'));
 await choices.nth(2).click();
 await page.click('#size');
 assert.equal(await page.textContent('#score'),'2 / 7');
 assert(await page.isEnabled('#next'));
 const nav=page.locator('nav button');
 await nav.nth(1).focus();
 await key('End');assert(await focused('nav button:last-child'));
 await key('Home');assert(await focused('nav button:first-child'));
 await key('ArrowRight');await key('ArrowLeft');assert(await focused('nav button:first-child'));
 await key('End');await key('Enter');
 assert.equal(await page.textContent('#position'),'Lesson 7 of 7');
 const currentVisible=()=>page.evaluate(()=>{
   const r=document.querySelector('nav [aria-current=true]').getBoundingClientRect();
   const n=document.querySelector('nav').getBoundingClientRect();
   return r.left>=n.left-1 && r.right<=n.right+1;
 });
 await page.click('#size');
 assert(await currentVisible());
 await page.mouse.move(1,1);await key('Escape');
 await snap('progress');
 await page.setViewportSize({width:320,height:600});
 await page.waitForFunction(()=>innerWidth===320);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert(await currentVisible());
 assert.equal(await page.textContent('#score'),'2 / 7');
 await page.click('#reset');
 assert.equal(await page.textContent('#score'),'0 / 7');
 assert(await currentVisible());
 console.log('PASS compact progress, mid-lesson text resizing, navigation keys and reset');
 await page.setViewportSize({width:1000,height:735});
 await page.reload();
 await page.mouse.move(1,1);
 await key('Tab');await key('Tab');await key('Tab');await key('End');await key('Enter');
 const answers=[1,2,0,1,2,1,1];
 for(const [step,index] of [6,0,1,2,3,4,5].entries()){
   assert.equal(await page.textContent('#position'),'Lesson '+(index+1)+' of 7');
   const wrong=(answers[index]+1)%await choices.count();
   for(let n=0;n<=wrong;n++)await key('Tab');
   await key('Enter');
   assert(await choices.nth(wrong).evaluate(b=>b===document.activeElement));
   assert(await page.isDisabled('#next'));
   assert.equal(await page.textContent('#score'),step+' / 7');
   assert((await tree()).some(n=>n.role.value==='button'&&n.name.value.includes(', try again.')));
   assert.match(await page.textContent('.warn'),/^Try again/);
   if(!step){await key('Escape');await snap('retry-keyboard')}
   for(let n=0;n<Math.abs(answers[index]-wrong);n++)await key(wrong<answers[index]?'Tab':'Shift+Tab');
   await key('Enter');
   assert(await focused('#next'));
   if(step===6)assert.match(await page.textContent('#next'),/Review lessons/);
   await key('Enter');
 }
 assert.equal(await page.textContent('#score'),'7 / 7');
 assert.equal(await page.textContent('#position'),'Lesson 1 of 7');
 await page.click('#reset');
 await nav.nth(1).click();
 await choices.nth(2).click();
 await nav.first().click();
 await choices.nth(1).click();
 assert.match(await page.getAttribute('#next','data-tip'),/lesson 3 · Storage/);
 await page.click('#next');
 assert.equal(await page.textContent('#position'),'Lesson 3 of 7');
 assert.equal(await page.textContent('#score'),'2 / 7');
 console.log('PASS keyboard corrections, last lesson first, skip completed and review');
 assert.deepEqual(errors,[]);
 console.log('PASS seven practice lessons, hints, dismissal, retry, completion, reset and responsive widths');
}finally{await browser.close()}
