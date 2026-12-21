// Exercise simultaneous touch contacts in a mobile Chromium viewport.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const session=await page.context().newCDPSession(page);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    const button=async id=>{
      const r=await page.locator('#'+id).boundingBox();
      assert.ok(r&&r.x>=0&&r.x+r.width<=390);
      return {id:1,x:r.x+r.width/2,y:r.y+r.height/2};
    };
    const wait=fn=>page.waitForFunction(fn,null,{timeout:2500});
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.getByRole('button',{name:'Ranger',exact:true}).tap();await page.tap('#start');
    await wait(()=>battle.weapon===3);
    await send('touchStart',await button('boost'));
    await wait(()=>battle.boost&&battle.speed>=45&&battle.diveRate===3);
    await send('touchEnd');await wait(()=>!battle.boost);
    const finger={id:1,x:85,y:590},aim={id:2,x:350,y:422};
    await send('touchStart',finger);
    finger.y+=50;
    await send('touchMove',finger);
    await send('touchStart',finger,aim);
    await wait(()=>battle.aiming&&battle.volley>=2&&battle.player.vy>100&&Math.abs(battle.player.dir)<.02);
    await send('touchEnd');await wait(()=>!battle.aiming);
    await send('touchStart',await button('charge'));
    await wait(()=>battle.focus>=.62&&battle.diveRate===4);
    await send('touchEnd');
    await wait(()=>battle.weapon===3&&battle.attack?.charged);
    await page.tap('#charge');
    assert.equal(await page.evaluate(()=>battle.weapon),3);
    assert.deepEqual(errors,[]);
    console.log('PASS Chromium touch Dive, simultaneous strafe and fire, long press for a finisher, tap keeps Ranger');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
