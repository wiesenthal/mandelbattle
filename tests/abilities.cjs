// Use each class action through its real controls. No arena state is injected.
const {chromium,webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const viewport={width:1280,height:800};
  const page=await browser.newPage({viewport});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const wait=fn=>page.waitForFunction(fn,null,{timeout:7500});
  try{
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.waitForFunction(()=>field.ready);
    const skills=['Aegis','Beam','Vortex','Rain'];
    for(const [id,name] of skills.entries()){
      await page.mouse.move(1240,760);
      await page.keyboard.press('Digit'+(id+1));
      assert.equal(await page.locator('#talent strong').textContent(),name);
      await page.keyboard.press('Enter');
      await wait(()=>battle.time>.15);
      assert.equal(await page.locator('#ability').getAttribute('aria-label'),name);
      assert.equal(await page.evaluate(()=>battle.abilityCD),0);
      if(id===0){
        await page.keyboard.down('z');
        await wait(()=>battle.depth>29&&battle.diveRate===3);
        await page.keyboard.up('z');
      }
      if(id===2){
        await page.keyboard.down('q');
        await wait(()=>battle.focus>=.62&&battle.diveRate===4);
        await page.keyboard.up('q');
      }
      await wait(()=>battle.time>=1.94&&battle.diveRate===1);
      const from=await page.evaluate(()=>battle.depth);
      if(id===1)await page.mouse.click(975,565,{button:'right'});
      else if(id===3)await page.click('#ability');
      else await page.keyboard.press('e');
      await wait(()=>!!battle.cast&&battle.diveRate===4&&document.querySelector('#ability').classList.contains('casting'));
      assert.equal(await page.evaluate(()=>battle.cast.key),name.toLowerCase());
      if(id===1){
        await wait(()=>battle.cast.angle>.4&&battle.cast.angle<.5);
        await page.mouse.move(765,684,{steps:5});
        await wait(()=>battle.cast.angle>1.1);
      }
      await wait(()=>battle.cast&&battle.cast.left<battle.cast.duration-.5);
      const now=await page.evaluate(()=>({depth:battle.depth,cd:battle.abilityCD,zoom:battle.diveRate}));
      assert.ok(now.depth>from+30&&now.zoom===4);
      await page.keyboard.press('e');
      await wait(()=>!battle.cast);
      const after=await page.evaluate(()=>({d:battle.depth,cd:battle.abilityCD,rate:battle.diveRate}));
      assert.ok(after.d>from+95&&after.cd<now.cd&&after.cd>0);
      assert.equal(after.rate,1);
      if(await page.evaluate(()=>mode==='draft')){
        await page.waitForTimeout(350);await page.keyboard.press('Digit1');
      }
      await page.keyboard.press('Escape');
      await wait(()=>mode==='paused');
      assert.ok((await page.locator('#content').textContent()).includes(name+' · '));
      await page.getByRole('button',{name:'End run'}).click();
      await page.getByRole('button',{name:'Change class'}).click();
      console.log('PASS',name,Math.round(after.d-from)+' m during cast, back to 1×, cooldown enforced');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
