// Verify aimed fire while strafing and all three ways to accelerate the dive.
const {chromium,webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const wait=fn=>page.waitForFunction(fn,null,{timeout:4500});
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.keyboard.press('Digit4');
    assert.equal(await page.locator('#weaponName').textContent(),'Starbow');
    await page.keyboard.press('Enter');
    await page.keyboard.down('z');
    await wait(()=>battle.boost&&battle.speed>=30);
    await page.keyboard.up('z');
    await wait(()=>!battle.boost);
    await page.mouse.move(910,400);
    await page.mouse.wheel(0,-150);
    await wait(()=>battle.burst>0&&battle.boost);
    await page.mouse.wheel(0,100);
    await wait(()=>!battle.boost);
    await page.hover('#boost');
    await page.mouse.down();
    await wait(()=>battle.boost&&document.getElementById('boost').classList.contains('active'));
    await page.mouse.move(910,400);await page.mouse.up();
    await wait(()=>!battle.boost);
    await page.mouse.down();
    await page.keyboard.down('s');
    await wait(()=>battle.aiming&&battle.volley>=2&&battle.player.vy>100&&Math.abs(battle.player.dir)<.02);
    await page.keyboard.up('s');await page.mouse.up();
    await wait(()=>!battle.aiming);
    await page.keyboard.down('j');
    await wait(()=>battle.focus>=.62);
    await page.keyboard.up('j');
    await wait(()=>battle.attack?.charged&&battle.shots.length>=7);
    await page.keyboard.press('Escape');
    await wait(()=>mode==='paused');
    assert.deepEqual(errors,[]);
    console.log('PASS Starbow selection, Z, wheel up/down, Dive hold/release, mouse fire while strafing, charged arrow fan');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
