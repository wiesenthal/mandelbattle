// Render in an isolated Web Audio context. Nothing is sent to the speakers.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage();
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    const out=await page.evaluate(async()=>{
      const rate=24000;
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(1,rate*6.25,rate)}
        resume(){return Promise.resolve()}
      };
      const s=new Sound(false);
      s.start();
      let when=0,count=0;
      const note=s.note.bind(s);
      s.note=(a,b,c,d,e,f=0)=>{count++;note(a,b,c,d,e,when+f)};
      for(let k=0;k<25;k++){s.play('fire');s.play('gem')}
      const repeats=count;
      s.play('start');
      when=.9;s.play('dash');
      when=1.25;s.play('parry');
      when=1.85;s.play('charged');
      when=2.2;s.play('nova');s.play('break');s.play('crash');s.play('hurt');s.play('loot');
      when=3.05;s.music(2,themeAt(500));s.play('boss');
      const wave=(await s.ctx.startRendering()).getChannelData(0);
      let peak=0,jump=0,quiet=0;
      for(let i=1;i<wave.length;i++){
        peak=Math.max(peak,Math.abs(wave[i]));
        jump=Math.max(jump,Math.abs(wave[i]-wave[i-1]));
        if(i>wave.length-rate*.08)quiet=Math.max(quiet,Math.abs(wave[i]));
      }
      return {repeats,peak,jump,quiet,samples:Array.from(wave,x=>Math.round(x*32767))};
    });
    const {samples,...metrics}=out;
    console.log(metrics);
    assert.equal(out.repeats,0);assert.ok(out.peak>.001&&out.peak<.85);
    assert.ok(out.jump<.05&&out.quiet<.0001);
    if(process.env.SAMPLE)fs.writeFileSync(process.env.SAMPLE,Buffer.from(Int16Array.from(samples).buffer));
    console.log('PASS rapid fire and gem events silent, no clipped samples in the combat mix, smooth release');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
