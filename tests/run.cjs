// Exercise the offline bundle with real browser keyboard and mouse input.
// The pilot can read the arena but has no control over time, spawns or damage.
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'build/mandelbattle',process.env.OUT||'endless');
const goal=Number(process.env.BOSSES||1);
const choice=Number(process.env.CLASS||4)-1;
const viewport={width:1280,height:800};
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=process.env.WK?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page=await browser.newPage({viewport,recordVideo:process.env.RECORD?{dir:out,size:viewport}:undefined});
  const errors=[],shots=new Set();
  page.on('pageerror',e=>errors.push(e.message));
  const pilotLog=[];
  let started=Date.now();
  function log(text){
    const s=(Date.now()-started)/1000;
    pilotLog.push({s,text});console.log(s.toFixed(2),text);
  }
  async function shot(name){
    if(shots.has(name))return;
    shots.add(name);
    await page.screenshot({path:path.join(out,name+'.png')});
    log('screenshot '+name);
  }
  try{
    await page.goto(process.env.SITE||pathToFileURL(process.env.GAME||path.join(root,'output/Mandelbattle/Mandelbattle.html')).href);
    await page.waitForFunction(()=>field.ready);
    await page.mouse.move(1220,750);
    await page.keyboard.press('Digit'+(choice+1));
    await page.waitForTimeout(400);
    await shot('title');
    await page.waitForTimeout(800);
    await page.keyboard.press('Enter');
    log('start');
    let keys=[],aiming=false,charging=false,prev=0,time=-10,lastDash=-4,lastCast=-7,home=Math.PI;
    const until=Date.now()+160000*goal;
    while(Date.now()<until){
      const v=await page.evaluate(()=>{
        const b=battle,p=b.player,closest=b.nearest(p,2e3),boss=b.boss;
        const d=closest?dist(p,closest):Infinity;
        const dir=closest?towards(p,closest):0;
        const open=[];
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          const path=b.reef.sweep(p,along(p,a,450),p.r+4);
          open.push(path?dist(p,path.clear):450);
        }
        const offscreen=b.foes.some(f=>(f.elite||f===boss)&&f.wake<=0&&(Math.abs(f.x-p.x)>b.w/2+24||Math.abs(f.y-p.y)>b.h/2+24));
        const danger=b.bullets.find(s=>dist(s,p)<145&&Math.cos(towards(s,p)-Math.atan2(s.vy,s.vx))>.78);
        return {open,offscreen,baits:b.baits,marked:b.mark?.left,away:b.mark?towards(b.mark,p):null,danger:danger?towards(p,danger):null,led:b.foes.some(f=>f.type==='hunter'&&f.wind>0),stage:b.stageDepth,gear:b.gear,theme:b.theme.name,bosses:b.bosses,parries:b.parries,flanks:b.flanks,wave:b.waveNumber,guard:boss?.open===0&&boss.wake<=0,focus:b.focus,potions:b.potions,loot:b.lootTime,arrows:b.shots.length,boost:b.boost,wallHits:b.wallHits,mode,seconds:b.time,z:b.depth,hp:p.hp,maxHP:p.hpMax,level:b.level,breaks:b.breaks,kills:b.kills,
          cards:b.choices?.map(u=>u.key),weapon:b.weapon,x:p.x,y:p.y,d,dir,
          dash:b.dashCD,ability:b.abilityCD,boss:boss?.hp,bossDir:boss?towards(p,boss):null,
          bossGap:boss?dist(p,boss):null,flight:b.dashTime>0,blade:b.attack?.id,
          wind:b.foes.some(f=>f.charge&&f.wind>0),enemies:b.foes.length,shots:b.bullets.length};
      });
      const t=v.seconds;
      assert.equal(v.weapon,choice,'class changed during the dive');
      if(v.mode==='play'&&v.bosses===goal&&v.z>1100&&v.stage>180&&v.enemies>=3){
        log('continued '+JSON.stringify(v));await shot('region');break;
      }
      if(v.mode==='results'){
        log('finished '+JSON.stringify(v));
        await page.waitForFunction(()=>pullback?.progress===1&&field.ready);
        await shot('result');await page.waitForTimeout(1400);
        throw new Error('Pilot died at '+Math.floor(v.z)+' m before the requested boss count');
      }
      if(v.mode==='draft'){
        if(aiming){await page.mouse.up();aiming=false}
        if(charging){await page.keyboard.up('j');charging=false}
        log('level '+v.level+' at '+Math.floor(v.z)+' m, HP '+v.hp+', kills '+v.kills);
        for(const k of keys)await page.keyboard.up(k);keys=[];
        if(v.level===2){await page.waitForTimeout(340);await shot('upgrade')}
        const pref=v.hp<4?['heart','orbit','power','rapid']:['power','rapid','heart','orbit','arc'];
        const take=pref.map(x=>v.cards.indexOf(x)).find(i=>i>=0)??0;
        await page.waitForTimeout(v.level===2?1200:440);
        await page.keyboard.press('Digit'+(take+1));continue;
      }
      if(v.mode!=='play'){throw new Error(v.mode)}
      if(t>time+10){time=t;log('time '+t.toFixed(2)+' depth '+Math.floor(v.z)+' hp '+v.hp+' breaks '+v.breaks+(v.boss?' boss '+v.boss:''))}
      if(v.hp<=v.maxHP-2&&v.potions)await page.keyboard.press('r');
      if(!shots.has('focus')&&t>.3){
        await page.mouse.move(865,471);await page.keyboard.down('j');await page.waitForTimeout(800);
        await shot('focus');await page.keyboard.up('j');await page.waitForTimeout(90);await shot('cut');
      }
      if(v.loot>0)await shot('loot');
      if(v.gear[0])await shot('tier'+(v.gear[0]+1));
      if(v.z<prev)throw new Error('lost depth');
      prev=v.z;
      if(v.parries)await shot('parry');
      if(v.led)await shot('hunter');
      if(v.marked>.64)await shot('mark');
      if(v.baits>0)await shot('bait');
      if(v.guard&&v.bossGap<280)await shot('guard'+v.bosses);
      if(v.bosses&&v.stage<32)await shot('defeat'+v.bosses);
      if(v.z>1980&&v.z<2050)await shot('chart');
      if(v.z>2600)await shot('deep');
      if(v.bosses&&v.stage>92)await shot('arrival'+v.bosses);
      if(v.bosses&&v.stage>265&&v.enemies>=4&&v.arrows>=2)await shot('battle'+v.bosses);
      if(v.boost&&v.arrows>=3)await shot('boost');
      if(v.z>86&&v.arrows>=3&&v.enemies>3)await shot('bow');
      if(v.wind)await shot('charge');
      if(v.offscreen)await shot(v.boss?'bossBearing':'eliteBearing');
      if(v.boss&&v.bossGap<350&&v.stage>857&&v.shots>=5)await shot('boss'+v.bosses);
      if(v.boss&&v.boss<720*(1+v.bosses*.38)&&v.shots>=6)await shot('enraged'+v.bosses);
      if(v.z>260&&v.enemies>4&&v.blade===0)await shot('slash');
      if(v.z>105&&v.blade===1)await shot('lance');
      if(v.z>316&&v.blade===2)await shot('disc');
      if(v.z>325&&v.enemies>=6)await shot('swarm');
      // Follow the receding coastline. Remember the last bearing if a dash
      // takes the nearest wall beyond the pilot's sight.
      const edge=Math.min(...v.open);
      if(edge<450)home=v.open.indexOf(edge)*Math.PI/4;
      let wanted=edge>215?home:edge<56?home+Math.PI:v.boss&&v.bossGap>125?v.bossDir:v.d<270?v.dir:t*.98;
      const dodge=v.marked<=.57;
      if(dodge){
        const safe=v.open.map((room,i)=>room<138?-5:Math.cos(i*Math.PI/4-v.away)+Math.min(1,room/400)*.45);
        wanted=safe.indexOf(Math.max(...safe))*Math.PI/4;
      }
      const towardShot=v.danger===null?-1:(Math.round(v.danger*4/Math.PI)+8)%8;
      const parry=!dodge&&towardShot>=0&&!v.dash&&v.open[towardShot]>250;
      const direction=parry?towardShot:(Math.round(wanted*4/Math.PI)+8)%8;
      const angle=direction*Math.PI/4;
      const desired=[];
      if(t>1.5&&v.open[direction]>102&&(dodge||v.d>90||v.shots>1||edge>215||edge<56||t-lastDash>1.8)){
        if(Math.abs(Math.cos(angle))>.41)desired.push(Math.cos(angle)<0?'a':'d');
        if(Math.abs(Math.sin(angle))>.41)desired.push(Math.sin(angle)<0?'w':'s');
      }
      if(v.z<170||v.z>515&&!v.boss)desired.push('z');
      if(v.d<(choice===0?370:500)){
        const aim=v.d<70?v.dir:v.bossDir??v.dir;
        await page.mouse.move(640+Math.cos(aim)*174,400+Math.sin(aim)*174);
        if(!aiming){await page.mouse.down();aiming=true}
      }else if(aiming){await page.mouse.up();aiming=false}
      if(!charging&&v.guard&&v.bossGap<410&&v.d>72&&!parry){
        await page.keyboard.down('j');charging=true;
      }else if(charging&&(v.focus>.64||!v.boss||parry)){
        await page.keyboard.up('j');charging=false;
      }
      for(const k of keys)if(!desired.includes(k))await page.keyboard.up(k);
      for(const k of desired)if(!keys.includes(k))await page.keyboard.down(k);
      keys=desired;
      if(parry||!v.marked&&t-lastDash>2.2&&!v.dash&&t>2.2&&v.d<270&&keys.length&&v.open[direction]>255&&v.open[direction]<450){
        await page.keyboard.press('Space');lastDash=t;
        if(v.z>60&&v.breaks>1&&!shots.has('dash')){await page.waitForTimeout(132);await shot('dash')}
      }else if(!v.ability&&t>5&&t-lastCast>7&&(v.enemies>=3||v.shots>3||v.boss)){
        await page.keyboard.press('e');lastCast=t;
        if(!shots.has('ability')){await page.waitForTimeout(155);await shot('ability')}
      }
      await page.waitForTimeout(83);
    }
    assert.deepEqual(errors,[]);
    if(aiming)await page.mouse.up();
    for(const k of keys)await page.keyboard.up(k);
    await page.keyboard.press('Escape');
    const final=await page.evaluate(()=>({state:battle.state,bosses:battle.bosses,theme:battle.theme.name,wave:battle.waveNumber,gear:battle.gear,meters:Math.floor(battle.depth)}));
    assert.equal(final.state,'play');assert.equal(final.bosses,goal);
    assert.ok(final.meters>1100&&Math.max(...final.gear)>=2);
    assert.ok(final.wave>=goal*3+1);
    await page.waitForTimeout(360);await shot('pause');
    await page.getByRole('button',{name:'End run'}).click();
    await page.waitForFunction(()=>pullback?.progress===1&&field.ready);
    await shot('result');
    if(process.env.RECORD)await page.waitForTimeout(1400);
    assert.equal(await page.evaluate(()=>best),final.meters);
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>mode==='play'&&battle.kills===0&&battle.bosses===0&&battle.gear.every(v=>v===0));
    assert.equal(await page.evaluate(()=>battle.weapon),choice);
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'End run'}).click();
    await page.getByRole('button',{name:'Change class'}).click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>battle.weapon),(choice+1)%4);
    await page.reload();
    await page.waitForFunction(m=>document.querySelector('#best').textContent===m,final.meters.toLocaleString('en-US')+' m');
    assert.deepEqual(errors,[]);
    log('PASS: '+goal+' bosses, still playing at '+final.meters+' m, class and gear kept through wave '+final.wave+', replay, best persists');
  }finally{
    const video=page.video();await page.close();
    fs.writeFileSync(path.join(out,'run.json'),JSON.stringify(pilotLog,null,2));
    try{if(video)await video.saveAs(path.join(out,'run.webm'))}finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
