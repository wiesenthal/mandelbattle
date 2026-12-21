// A keyboard-only collision, followed by a pointer finisher, dash and class abilities.
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'build/mandelbattle/impact');
const viewport={width:1280,height:800};
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context=await browser.newContext({viewport,recordVideo:process.env.RECORD?{dir:out,size:viewport}:undefined});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  const log=async name=>console.log(name,await page.evaluate(()=>({now:performance.now(),mode,
    hp:battle?.player.hp,y:battle?.player.y,hits:battle?.wallHits,kills:battle?.kills})));
  try{
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.waitForFunction(()=>field.ready);
    await page.mouse.move(1222,742);
    await shot('title');
    await page.waitForTimeout(800);
    await log('start');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(465);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>battle.wallHits===1,null,{timeout:2000});
    await page.keyboard.up('w');
    await log('wall');
    const contact=await page.evaluate(()=>battle.player.y);
    await page.waitForTimeout(136);await shot('impact');
    await page.waitForTimeout(250);
    const after=await page.evaluate(()=>({hp:battle.player.hp,y:battle.player.y}));
    await log('rebound');
    assert.equal(after.hp,4);
    assert.ok(after.y>contact+45);
    await page.keyboard.press('r');
    assert.equal(await page.evaluate(()=>battle.player.hp),6);
    await page.mouse.move(855,395);
    await page.keyboard.down('j');await page.waitForTimeout(750);
    await page.keyboard.up('j');await page.waitForTimeout(115);await shot('cut');
    await page.waitForTimeout(340);
    if(await page.evaluate(()=>mode==='play'))await page.keyboard.press('e');
    await page.waitForSelector('.card',{timeout:14000});
    await page.waitForTimeout(820);await page.keyboard.press('Digit1');
    await page.waitForTimeout(710);await log('upgrade');
    assert.equal(await page.evaluate(()=>battle.weapon),0);await page.waitForTimeout(610);
    await page.keyboard.down('s');await page.keyboard.press('Space');await page.waitForTimeout(175);
    await page.keyboard.up('s');await page.waitForTimeout(520);
    await page.keyboard.press('e');
    await page.waitForTimeout(145);await shot('ability');
    await page.waitForTimeout(1320);await log('end');
    assert.deepEqual(errors,[]);
    console.log('PASS real keyboard wall hit, rebound and upgrade');
  }finally{
    const video=page.video();
    await context.close();
    try{if(video)await video.saveAs(path.join(out,'impact.webm'))}
    finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
