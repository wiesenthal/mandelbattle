const {webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_PATH});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.tap('#help');
    await page.getByText('Got it').tap();
    await page.getByRole('button',{name:'Lancer',exact:true}).tap();
    assert.equal(await page.locator('#weaponName').textContent(),'Storm Lance');
    await page.tap('#start');
    await page.tap('#charge');
    assert.equal(await page.evaluate(()=>battle.weapon),1);
    await page.tap('#dash');
    await page.waitForFunction(()=>battle.dashCD>0,null,{timeout:2000});
    await page.tap('#pause');
    await page.waitForFunction(()=>mode==='paused');
    const t=await page.evaluate(()=>battle.time);
    const shots=page.getByRole('button',{name:'Shots',exact:true});
    await shots.tap();
    assert.equal(await shots.getAttribute('aria-pressed'),'false');
    assert.equal(await page.getByRole('button',{name:'Enemies',exact:true}).getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.evaluate(()=>[...sound.off]),['fire']);
    await page.getByRole('button',{name:'Mute sound'}).tap();
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(()=>battle.time),t);
    await page.getByRole('button',{name:'Resume'}).tap();
    await page.tap('#ability');
    assert.ok(await page.evaluate(()=>battle.abilityCD>0&&battle.cast?.key==='beam'&&battle.diveRate===4));
    await page.waitForTimeout(160);
    await page.screenshot({path:path.join(root,'build/mandelbattle/portrait.png')});
    if(await page.evaluate(()=>mode==='draft')){
      await page.waitForTimeout(320);
      await page.locator('.card').first().tap();
    }
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>mode==='paused',null,{timeout:3000});
    await page.getByRole('button',{name:'Resume'}).tap();
    await page.waitForTimeout(290);
    await page.screenshot({path:path.join(root,'build/mandelbattle/landscape.png')});
    await page.reload();
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.evaluate(()=>[...sound.off]),['fire']);
    assert.equal(await page.locator('#weaponName').textContent(),'Storm Lance');
    assert.deepEqual(errors,[]);
    console.log('PASS WebKit touch Lancer lock, charge, dash, pause, Beam, rotation and saved mix');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
