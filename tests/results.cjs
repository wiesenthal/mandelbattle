// Check what the camera renders while combat and scoring stay frozen.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const game=process.env.SITE||pathToFileURL(process.env.GAME||path.resolve(__dirname,'../../output/Mandelbattle/Mandelbattle.html')).href;
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:700}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const button=name=>page.getByRole('button',{name,exact:true}).click();
    async function open(){
      await page.goto(game);
      await page.evaluate(()=>{
        window.views=[];
        const render=field.draw.bind(field);
        field.draw=(ctx,z,x,y,unit,menu,chart,reverse)=>{
          if(mode==='results')views.push({z,x,y,unit,chart:chart.z});
          render(ctx,z,x,y,unit,menu,chart,reverse);
        };
      });
      await page.keyboard.press('Enter');
    }
    async function finish(){
      await page.waitForFunction(()=>mode==='results'&&pullback.progress===1&&field.ready);
      const frames=await page.evaluate(()=>views);
      assert.ok(frames.at(-1).z<=0);
      assert.equal(frames.at(-1).chart,0);
      for(let i=1;i<frames.length;i++)assert.ok(frames[i].z<=frames[i-1].z,'zoom must never reverse direction');
      return frames;
    }
    async function checkMap(re,im,depth,side){
      const map=await page.evaluate(({re,im})=>{
        const {x,y,unit,z}=views.at(-1),scale=unit*2**z/Coast.span;
        const project=(a,b)=>[x+(a-Coast.x)*scale,y+(Coast.y-b)*scale];
        const panel=$('panel').getBoundingClientRect();
        const [left,top]=project(-2,1.13),[right,bottom]=project(.5,-1.13);
        const [px,py]=project(re,im);
        // Look for the gold ring at the independently projected final point.
        const pixels=ctx.getImageData(px-18,py-18,36,36).data;
        let goldPixels=0;
        for(let i=0;i<pixels.length;i+=4)
          if(pixels[i]>245&&Math.abs(pixels[i+1]-204)<10&&Math.abs(pixels[i+2]-82)<10)goldPixels++;
        return {visible:left>0&&top>0&&right<W&&bottom<H,beside:right<panel.left,above:bottom<panel.top,
          goldPixels,depth:battle.depth,best:storage.get('depth'),score:document.querySelector('.score b').textContent};
      },{re,im});
      assert.ok(map.visible&&(side?map.beside:map.above),'the entire set should clear the results panel');
      assert.ok(map.goldPixels>15,'marker should remain on the last point');
      assert.equal(map.depth,depth);assert.equal(map.best,depth);
      assert.equal(map.score,depth.toLocaleString('en-US')+' m');
    }
    await open();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      const b=battle;
      b.scaleWorld(2**(8.25-b.zoom));b.zoom=8.25;
      b.reef.update(b.short,b.depth,b.player);
    });
    await button('End run');
    const manual=await finish();
    assert.equal(await page.locator('#heading').textContent(),'Run ended');
    assert.ok(manual[0].z>8.24&&manual.some(f=>f.z>2&&f.z<5));
    await checkMap(-.90,-.535,825,true);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>views.at(-1).unit===390&&field.ready);
    await checkMap(-.90,-.535,825,false);
    await button('Retry Knight');
    // Place the camera at c = i, crossing the chart boundaries at 24 and 20.
    await page.evaluate(()=>{
      views.length=0;
      const b=battle,p=b.player;
      p.x=-Coast.x*b.short/Coast.span;p.y=(Coast.y-1)*b.short/Coast.span;
      b.reef.origin={x:0,y:0};b.zoom=25.5;b.scaleWorld(2**b.zoom);
      b.reef.update(b.short,b.depth,p);
      p.hp=1;b.hurt(true);
    });
    await page.waitForFunction(()=>mode==='results'&&pullback.progress<1);
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>mode),'results','a late dash should not skip the pullback');
    const death=await finish();
    assert.equal(await page.locator('#heading').textContent(),'You fell');
    assert.deepEqual([...new Set(death.map(f=>f.chart))],[24,20,0]);
    await checkMap(0,1,2550,false);
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>mode),'play');
    await page.keyboard.press('Escape');
    await button('End run');
    await page.waitForFunction(()=>pullback?.progress>0&&pullback.progress<1);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>mode==='play'&&!pullback&&battle.depth<50&&best===2550),true);
    await page.keyboard.press('Escape');await button('End run');await button('Change class');
    assert.equal(await page.evaluate(()=>mode==='menu'&&!pullback&&!battle),true);
    await page.emulateMedia({reducedMotion:'reduce'});
    await open();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      const b=battle,q=1n<<1100n;
      b.zoom=1100;
      b.reef.chart=localChart(1100,7615740n*13n*q/37200000n,-10847596n*13n*q/37200000n,Coast.budget(2200));
    });
    await button('End run');
    const instant=await finish();
    assert.ok(instant.every(f=>f.z===instant[0].z));
    await checkMap(0,1,110000,false);
    assert.deepEqual(errors,[]);
    console.log('PASS '+browser.browserType().name()+' End run at 825 m, death at 2,550 m, full set and final marker, portrait resize, score, retry, class change, reduced motion at 110,000 m');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
