// Measure the bright edge of the set on the game canvas, after steering away
// from the spawn point. A doubling should project them through screen center.
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'build/mandelbattle/zoom');
const viewport={width:1280,height:800};
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context=await browser.newContext({viewport,recordVideo:process.env.RECORD?{dir:out,size:viewport}:undefined});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  async function sample(min,name,previous){
    for(;;){
      // Sample in the first rendered frame that crosses the target. A trip
      // back to Node between crossing and capture can miss several meters.
      const result=await page.evaluate(async ({min,previous})=>{
        const deadline=performance.now()+18000;
        while(mode==='play'&&(battle.depth<min||battle.shake)){
          if(performance.now()>deadline)throw new Error('No stable terrain sample at '+min);
          await new Promise(requestAnimationFrame);
        }
        if(mode==='draft')return 'upgrade';
        if(mode!=='play')return 'ended';
        if(battle.depth<min||battle.shake)return null;
        const {data}=ctx.getImageData(0,0,1280,800);
        // Detect a luminous point next to the solid interior, regardless of
        // its reveal palette. A color-only test also counts enemies and shots.
        const light=i=>data[i]+data[i+1]+data[i+2];
        function edge(x,y){
          const i=4*(y*1280+x),row=4*1280;
          return light(i)>230&&Math.min(light(i-8),light(i+8),light(i-2*row),light(i+2*row))<70;
        }
        const z=battle.zoom;
        if(!previous){
          const points=[];
          for(let y=251;y<=441;y+=2)for(let x=381;x<900;x+=2){
            if(Math.hypot(x-640,y-400)>80&&edge(x,y))points.push([x-640,y-400]);
          }
          return {points,z,y:battle.player.y};
        }
        const scale=2**(z-previous.z);
        function match(dx){
          let count=0;
          for(const [u,v] of previous.points){
            const x=Math.round(640+u*scale)+dx,y=Math.round(400+v*scale);
            search:for(let j=y-3;j<=y+3;j++)for(let i=x-3;i<=x+3;i++){
              if(edge(i,j)){count++;break search}
            }
          }
          return count/previous.points.length;
        }
        return {scale,aligned:match(0),shifted:match(140),z,y:battle.player.y};
      },{min,previous});
      if(!result)continue;
      assert.notEqual(result,'ended');
      if(result==='upgrade'){
        await page.waitForTimeout(380);await page.keyboard.press('Digit1');continue;
      }
      await page.screenshot({path:path.join(out,name+'.png')});
      return result;
    }
  }
  try{
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.waitForFunction(()=>field.ready);
    console.log('Start at',await page.evaluate(()=>performance.now()));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(475);await page.keyboard.down('s');
    await page.waitForTimeout(145);await page.keyboard.up('s');
    const a=await sample(27,'before');
    console.log('First frame',a.z*100,'m,',a.points.length,'pixels, moved',a.y);
    assert.ok(a.y>112&&a.points.length>80);
    await page.keyboard.down('z');
    const b=await sample(a.z*100+100,'after',a);
    await page.keyboard.up('z');
    console.log('Second frame',b);
    assert.ok(Math.abs(a.y-b.y)<.01);
    assert.ok(b.scale>=2&&b.scale<2.08);
    assert.ok(b.aligned>.82&&b.aligned>b.shifted+.45);
    assert.deepEqual(errors,[]);
    console.log('PASS visible coastline doubles around the player during Dive after steering');
  }finally{
    const video=page.video();
    await context.close();
    try{if(video)await video.saveAs(path.join(out,'zoom.webm'))}
    finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
