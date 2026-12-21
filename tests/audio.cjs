// Exercise the game's actual event routing, then listen to the rendered mix in
// an isolated stereo Web Audio context. No output is sent to the speakers.
const {chromium,webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage();
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    const out=await page.evaluate(async ({sample,seed})=>{
      // Reproduce a mix exactly, including its filtered noise.
      Math.random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
      const rate=24000;
      let clock=0;
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(2,rate*20,rate)}
        get currentTime(){return clock}
        resume(){return Promise.resolve()}
      };
      const s=new Sound(false);
      s.start();
      const counts={},events={};
      let current='';
      const note=s.note.bind(s);
      s.note=(...args)=>{
        counts[current]=(counts[current]||0)+1;note(...args);
      };
      const signal=(event,source)=>{
        current=event;events[event]=(events[event]||0)+1;s.play(event,source);
      };
      const b=new Battle(1264,790,0,signal,()=>.42),p=b.player;
      b.foes=[];
      const bat=b.spawn('bat',along(p,Math.PI,380),.1);
      b.think(bat,.11);
      clock=.5;
      const mage=b.spawn('mage',along(p,0,380),.1);
      b.think(mage,.11);
      clock=1.1;mage.wind=.01;b.think(mage,.02);
      clock=1.56;b.hit(mage,8,0);
      clock=1.9;b.hit(mage,90,0);
      clock=2.45;
      const ram=b.spawn('ram',along(p,Math.PI,210),0);ram.cd=0;b.think(ram,.01);
      clock=3.08;b.think(ram,.64);
      clock=3.5;b.parried=false;b.dashTime=.16;b.parry(ram);
      clock=4.1;
      const hunter=b.spawn('hunter',along(p,0,280),0);
      hunter.cd=0;b.think(hunter,.01);
      clock=4.96;b.think(hunter,.87);
      clock=5.4;signal('dash');
      clock=5.75;
      const king=b.spawn('king',along(p,0,210),0);
      b.hit(king,16,0);
      clock=6.12;b.hit(king,32,0,0,'charged');
      clock=6.65;
      for(let i=0;i<25;i++){signal('gem');signal('fire',3)}
      const burstCounts=[counts.gem,counts.fire];
      const before=JSON.stringify(counts);
      clock=7;s.muted=true;signal('hurt');s.muted=false;
      for(const group of Object.keys(soundGroups))s.off.add(group);
      signal('gem');signal('fire',3);b.hit(king,20,0);s.music(1,themeAt(0));
      const muteWorks=before===JSON.stringify(counts);
      s.off.clear();
      for(let i=0;i<18;i++){
        clock=7.33+i*.095;
        current='music';s.music(3,themeAt(420));
        signal('fire',3);b.hit(king,11,0);
        if(i%4===0)signal('gem');
        if(i===3){king.wind=.01;b.think(king,.02)}
        if(i===6){signal('strike',0);signal('charged');signal('release');signal('break');signal('hurt');signal('lock')}
        if(i===13)signal('equip');
      }
      for(let id=0;id<4;id++){
        clock=10+id*2.5;
        const run=new Battle(1264,790,id,signal,()=>.42);
        run.foes=[];
        if(id===0)run.bullets.push(along(run.player,0,70));
        if(id===3)run.spawn('ram',along(run.player,0,230),0);
        run.activate();
        while(run.cast){clock+=.01;run.abilityStep(.01,0)}
      }
      const audio=await s.ctx.startRendering();
      const left=audio.getChannelData(0),right=audio.getChannelData(1);
      const rms=(data,a,b)=>Math.sqrt(data.slice(Math.round(a*rate),Math.round(b*rate)).reduce((t,v)=>t+v*v,0)/((b-a)*rate));
      const sides=[rms(left,0,.45),rms(right,0,.45),rms(left,.5,1),rms(right,.5,1)];
      let peak=0,jump=0,quiet=0;
      for(const wave of [left,right]){
        for(let i=1;i<wave.length;i++){
          peak=Math.max(peak,Math.abs(wave[i]));
          jump=Math.max(jump,Math.abs(wave[i]-wave[i-1]));
          if(i>wave.length-rate*.08)quiet=Math.max(quiet,Math.abs(wave[i]));
        }
      }
      const pcm=[];
      if(sample)for(let i=0;i<left.length;i++)pcm.push(Math.round(left[i]*32767),Math.round(right[i]*32767));
      return {counts,events,burstCounts,muteWorks,peak,jump,quiet,sides,pcm};
    },{sample:!!process.env.SAMPLE,seed:Number(process.env.SEED||814)});
    const {pcm,...metrics}=out;
    console.log(metrics);
    if(process.env.SAMPLE)fs.writeFileSync(process.env.SAMPLE,Buffer.from(Int16Array.from(pcm).buffer));
    assert.deepEqual(out.burstCounts,[2,3]);
    assert.ok(out.muteWorks);
    assert.equal(out.events.enemyCast,3);
    for(const key of ['enemyRise','enemyHit','enemyDeath','enemyGuard','enemyBreak','enemyRoar','enemyRush','enemyAim','enemyCast','equip','fire','gem','music','aegis','absorb','beam','vortex','release','rain','arrows']){
      assert.ok(out.counts[key]>0,key);
    }
    const [a,b,c,d]=out.sides;
    assert.ok(a>.001&&d>.001&&a>b*2&&d>c*2);
    assert.ok(out.peak>.01&&out.peak<.85);
    assert.ok(out.jump<.08&&out.quiet<.0001);
    console.log('PASS all class skills, positional enemy sounds, one cast per volley, shots, gems, independent mutes and clean release');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
