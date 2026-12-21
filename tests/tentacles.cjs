// Swim into deep space using real keys, watch a grab and trace the damage.
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'build/mandelbattle/tentacles');
const viewport={width:1280,height:800};
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context=await browser.newContext({viewport,recordVideo:process.env.RECORD?{dir:out,size:viewport}:undefined});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:94});
  async function until(test){
    await page.waitForFunction(test,null,{timeout:6000});
  }
  async function log(name){
    const v=await page.evaluate(()=>({s:+battle.time.toFixed(2),hp:battle.player.hp,arms:battle.tentacles.arms.length,
      caught:!!battle.tentacles.grip,thrown:!!battle.tentacles.flight,walls:battle.wallHits}));
    console.log(name,JSON.stringify(v));return v;
  }
  try{
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.waitForFunction(()=>field.ready);
    console.log('Start at',await page.evaluate(()=>performance.now()));
    await page.keyboard.press('Enter');
    await until(()=>battle.time>.63);
    await shot('start');
    await page.keyboard.down('s');
    await until(()=>battle.tentacles.count===1);
    await log('warning');
    await until(()=>battle.tentacles.arms.length===5);
    await page.waitForTimeout(260);
    await shot('approach');
    await until(()=>battle.tentacles.grip);
    await page.keyboard.up('s');
    const grab=await log('grab');
    await page.waitForTimeout(96);await shot('grab');
    assert.ok(grab.arms>=4);
    await until(()=>battle.tentacles.flight);
    assert.equal((await log('release')).hp,grab.hp);
    await page.waitForTimeout(480);await shot('flight');
    await until(()=>battle.wallHits>0);
    const wall=await log('impact');
    assert.equal(wall.hp,grab.hp-2);
    assert.equal(wall.walls,1);
    await page.waitForTimeout(124);await shot('crash');
    await page.waitForTimeout(730);await shot('back');
    assert.deepEqual(errors,[]);
    console.log('PASS escalating arms, harmless grab, throw, real wall impact');
  }finally{
    const video=page.video();
    await context.close();
    try{if(video)await video.saveAs(path.join(out,'dive.webm'))}
    finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
