const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=['coast','tentacles','realms','battle'].map(id=>fs.readFileSync(path.join(__dirname,'../src',id+'.js'),'utf8'));
const {Battle,Coast,dist,along,localChart,themeAt,weaponInfo,terrainPalette}=vm.runInNewContext(src.join('\n')+';({Battle,Coast,dist,along,localChart,themeAt,weaponInfo,terrainPalette})');
function arena(w=1264,h=790,id=0){
  let seed=814;
  const b=new Battle(w,h,id,()=>{},()=>((seed=Math.imul(seed,16807)>>>0)/4294967296));
  for(const body of [b.player,...b.foes])assert.equal(b.reef.contact(body,body.r),null);
  b.foes=[];b.spawnIn=999;
  return b;
}
function step(b,count,input={}){
  for(let i=0;i<count;i++)b.step(1/120,input);
}
function plane(b){
  const p=b.player,o=b.reef.origin,scale=b.short*2**b.zoom;
  return {x:(p.x-o.x)/scale,y:(p.y-o.y)/scale};
}
test('the whole set fits at zero depth and the dive accelerates',()=>{
  for(const [w,h] of [[1264,790],[510,1104],[1093,510]]){
    const b=arena(w,h);
    assert.equal(b.depth,0);assert.equal(b.speed,15);
    const c=plane(b),x=Coast.x+c.x*Coast.span,y=Coast.y-c.y*Coast.span;
    const half=Coast.span/2;
    assert.ok(x-half<=-2&&x+half>=.5&&y-half<=-1.13&&y+half>=1.13);
    step(b,600);
    const depth=b.depth;
    step(b,600);assert.ok(b.depth-depth>depth);
    assert.ok(b.baseSpeed>15);
  }
});
test('100 m doubles the distance to the spiral and a gem about the stationary knight',()=>{
  const b=arena(),p=b.player,start=plane(b),gap=dist(p,b.reef.origin);
  const gem=along(p,1.1,180);
  b.drops.push(Object.assign(gem,{life:30,value:1}));
  while(b.depth<99.999999)b.step(Math.min(1/120,(100-b.depth)/b.speed));
  assert.ok(Math.abs(b.depth-100)<1e-8);
  assert.ok(Math.abs(dist(p,b.reef.origin)/gap-2)<1e-8);
  assert.ok(Math.abs(dist(p,gem)-360)<1e-8);
  assert.ok(dist(start,plane(b))<1e-12);
});
test('steering changes the target, then the new point stays centered through slow motion and resize',()=>{
  const b=arena(),start=plane(b);
  step(b,27,{y:1});step(b,180);
  const target=plane(b);
  assert.ok(dist(start,target)>.06);
  b.resize(510,1000);
  assert.ok(dist(target,plane(b))<1e-10);
  step(b,95,{attack:true,aim:1});
  b.resize(1264,790);step(b,740);
  assert.ok(dist(target,plane(b))<1e-10);
  assert.deepEqual(b.camera,b.player);
});
test('the boss fight and depth counter continue past the former 1,000 m ending',()=>{
  const b=arena();
  b.wave=4;b.zoom=9.99;
  const target=plane(b);
  step(b,240);
  assert.ok(b.depth>1050);
  assert.ok(b.zoom>10.04);
  assert.ok(dist(target,plane(b))<1e-10);
});
test('the Spiral King can close a distant gap against the fastest zoom',()=>{
  const b=arena(),p=b.player;
  b.zoom=8;b.scaleWorld(256);b.reef.update(b.short,800);b.wave=4;
  const king=b.spawn('king',along(p,Math.PI/2,420),0);
  king.cd=10;king.speed=62;
  assert.equal(b.speed,29);
  step(b,120,{boost:true});
  assert.equal(b.speed,87);assert.ok(b.zoom>8.84);
  assert.ok(dist(p,king)<402);
});
test('running into the bright wall takes two hearts, throws the knight back, then allows steering',()=>{
  for(const [w,h] of [[1264,790],[510,1104],[1093,510]]){
    const b=arena(w,h),p=b.player;
    for(let i=0;i<120&&!b.wallHits;i++)b.step(1/120,{y:-1});
    assert.equal(p.hp,4);
    assert.equal(b.wallHits,1);
    assert.ok(p.ky>0);
    const touch={x:p.x,y:p.y};
    step(b,48);
    const thrown=dist(touch,p);
    assert.ok(thrown>70&&thrown<105,thrown);
    assert.equal(b.reef.contact(p,p.r),null);
    step(b,15,{y:1});
    assert.ok(p.vy>100);
    console.log(w+'×'+h+' health '+p.hp+'/6, bounced '+thrown.toFixed(2));
  }
});
test('swept contacts stop a dash at the edge, bypass dash armor, and debounce repeated hits',()=>{
  const b=arena(),p=b.player;
  const from=p.y;
  b.dash(-Math.PI/2);
  step(b,16);
  assert.equal(p.hp,4);assert.equal(b.dashTime,0);
  assert.ok(p.y<from&&p.y>from-45);
  step(b,120,{y:-1});assert.equal(p.hp,4);
  step(b,230,{y:-1});assert.equal(p.hp,2);
  step(b,240,{y:-1});assert.equal(b.state,'lost');
  assert.equal(p.hp,0);
});
test('ordinary enemies, casters, rams, watchers and the boss take damage and reverse on a wall',()=>{
  for(const type of ['bat','mage','ram','watcher','king']){
    const b=arena();
    const f=b.spawn(type,{x:390,y:0},0);
    const crash=b.reef.sweep(f,{x:-15,y:0},f.r);
    assert.ok(crash);f.x=crash.clear.x-8;
    const start={x:crash.clear.x+3,y:0};
    b.rebound(f,start);
    assert.ok(f.hp>0&&f.hp<f.max);
    assert.ok(f.kx>0);
    assert.equal(b.breaks,1);
    const x=f.x;
    b.recoilStep(f,.16);assert.ok(f.x>x+20);
    console.log(type+' lost '+(f.max-f.hp)+' HP and rebounded '+(f.x-x).toFixed(1));
  }
});
test('an enemy knocked into a wall takes an extra hit through the actual movement loop',()=>{
  const b=arena();
  b.player.x=540;
  const f=b.spawn('ram',{x:320,y:0},0);
  b.hit(f,2,Math.PI,890);
  step(b,20);
  assert.equal(b.breaks,1);
  assert.equal(f.hp,2);assert.ok(f.kx>0);
  assert.equal(b.player.hp,6);
});
test('idle zoom holds the starting point until it recedes into tentacle range',()=>{
  for(const [w,h] of [[1264,790],[510,1104],[1093,510]]){
    const b=arena(w,h),start=plane(b),p=b.player;
    for(let i=0;i<1600&&!b.tentacles.grip;i++){
      b.foes=[];b.spawnIn=900;
      b.step(1/60);
      if(!b.tentacles.grip)assert.ok(dist(start,plane(b))<1e-10);
      assert.equal(b.camera,p);
      assert.equal(b.reef.contact(p,p.r),null);
    }
    assert.ok(b.tentacles.grip);assert.equal(p.hp,6);assert.equal(b.wallHits,0);
  }
});
test('numbers increase with distance, then a harmless grab and throw lead to a real rebound',()=>{
  for(const [w,h] of [[1264,790],[510,1104],[1093,510]]){
    const b=arena(w,h),p=b.player,hazard=b.tentacles;
    const stages=new Set();
    for(let i=0;i<650&&!hazard.grip;i++){
      b.step(1/120,{y:1});stages.add(hazard.count);
    }
    assert.deepEqual([...stages],[0,1,2,3,4,5]);
    assert.ok(hazard.grip);assert.equal(p.hp,6);assert.equal(b.wallHits,0);
    while(hazard.grip){b.hurt();step(b,1)}
    assert.ok(hazard.flight);
    assert.ok(b.reef.contains(hazard.flight.to));
    assert.equal(hazard.throws,1);assert.equal(p.hp,6);
    const gap=dist(p,hazard.flight.to);
    step(b,18);assert.ok(dist(p,hazard.flight.to)<gap);
    assert.equal(p.hp,6);assert.equal(b.wallHits,0);
    for(let i=0;i<200&&!b.wallHits;i++)step(b,1);
    assert.equal(b.wallHits,1);assert.equal(p.hp,4);
    assert.ok(p.recoil>0);assert.equal(hazard.flight,null);
    assert.equal(b.reef.contact(p,p.r),null);
  }
});
test('returning before the strike or dashing out of a throw avoids the wall',()=>{
  const a=arena();
  step(a,218,{y:1});assert.ok(a.tentacles.count);
  step(a,151,{y:-1});assert.equal(a.tentacles.count,0);
  assert.equal(a.wallHits,0);assert.equal(a.tentacles.throws,0);
  const b=arena();
  for(let i=0;i<700&&!b.tentacles.flight;i++)step(b,1,{y:1});
  assert.ok(b.tentacles.flight);
  step(b,15);b.dash(0);
  assert.equal(b.tentacles.flight,null);
  step(b,160);assert.equal(b.player.hp,6);assert.equal(b.wallHits,0);
});
test('an upgrade earned in flight waits until the knight has bounced clear',()=>{
  const b=arena();
  for(let i=0;i<720&&!b.tentacles.flight;i++)step(b,1,{y:1});
  assert.ok(b.tentacles.flight);
  b.drops.push({...b.player,life:8,value:b.goal});
  step(b,1);
  assert.equal(b.xp,b.goal);assert.equal(b.state,'play');
  for(let i=0;i<220&&b.state==='play';i++)step(b,1);
  assert.equal(b.wallHits,1);
  assert.equal(b.player.recoil,0);
  assert.equal(b.state,'draft');
});
test('the Watcher signals a ring of six shots in the third wave',()=>{
  const b=arena(),f=b.spawn('watcher',along(b.player,Math.PI/2,175),0);
  f.cd=0;step(b,1);assert.ok(f.wind>0);assert.equal(b.bullets.length,0);
  step(b,110);assert.equal(b.bullets.length,6);
});
test('each monster emerges from solid terrain and cannot hit or be hit until it arrives',()=>{
  const b=arena();
  for(const type of ['bat','mage','ram','watcher','king']){
    const f=b.spawn(type,b.gate(type),1.4);
    assert.ok(b.reef.contains(f.source));
    assert.equal(f.riseTime,1.4);
    assert.ok(!b.reef.contact(f,f.r));
    b.hit(f,500,0);
    assert.equal(f.hp,f.max);
    assert.equal(b.nearest(b.player,500),null);
  }
  step(b,183);assert.ok(b.nearest(b.player,500));
});
test('charging accelerates the dive and releasing unleashes each weapon’s finisher',()=>{
  for(let i=0;i<4;i++){
    const b=arena(1264,790,i);
    step(b,85,{attack:true,aim:0});
    assert.ok(b.depth>43&&b.depth<46);
    step(b,1);
    assert.equal(b.attack.charged,true);
    assert.equal(b.attack.id,i);
    if(i===2)assert.equal(b.discs.length,5);
    if(i===3)assert.equal(b.shots.length,7);
  }
});
test('Aegis stores shots, blocks enemy damage, then fires once and enforces its cooldown',()=>{
  const b=arena(),p=b.player;
  b.bullets.push({...along(p,0,70),vx:0,vy:0,life:2});
  b.activate();step(b,1);assert.equal(b.bullets.length,0);assert.equal(b.cast.stored,1);
  const cd=b.abilityCD;step(b,60);b.activate();assert.ok(b.abilityCD<cd);
  assert.equal(b.cast.stored,1);b.hurt();assert.equal(p.hp,6);b.hurt(true);assert.equal(p.hp,4);
  step(b,150);
  const f=b.spawn('ram',along(p,Math.PI/2,200),0);
  step(b,6);assert.equal(b.cast,null);assert.equal(f.hp,f.max-60);
  assert.ok(f.dy>0);
});
test('gems lead to distinct upgrades and the world freezes until a selection',()=>{
  const b=arena();
  b.drops.push({...b.player,life:2,value:b.goal});
  step(b,1);assert.equal(b.state,'draft');
  assert.equal(new Set(b.choices.map(u=>u.key)).size,3);
  const t=b.time;step(b,90);assert.equal(b.time,t);
  b.choose(0);assert.equal(b.stats[b.choices[0].key],1);
  assert.equal(b.state,'play');
});
test('holding Dive triples the instantaneous speed without moving the zoom target',()=>{
  const b=arena(),start=plane(b);
  b.step(.01,{boost:true});
  assert.ok(Math.abs(b.depth-.45)<1e-9);
  step(b,140,{boost:true});
  assert.ok(b.speed>47&&b.depth>53);
  const speed=b.speed;
  step(b,1);assert.ok(Math.abs(b.speed-speed/3)<.01);
  assert.ok(dist(start,plane(b))<1e-12);
  b.burst=1.25;step(b,1);assert.ok(b.boost);
  step(b,152);assert.ok(!b.boost);
});
test('all weapons can fire across the movement direction and the bow repeatedly hits at range',()=>{
  for(let id=0;id<4;id++){
    const b=arena(1264,790,id);
    const y=b.player.y;
    step(b,27,{fire:true,aim:0,y:1});
    assert.ok(b.player.y>y+30);
    assert.equal(b.player.dir,0);
    assert.ok(b.aiming);
    assert.equal((id===2?b.discs:b.shots)[0].angle,0);
  }
  const b=arena(1264,790,3);
  const f=b.spawn('king',along(b.player,Math.PI/2,335),0);f.open=2;
  step(b,115,{fire:true,aim:Math.PI/2});
  assert.ok(f.hp<=f.max-2*15);assert.ok(b.volley>=5);
});
test('nearby elite loot improves every slot without refilling potions',()=>{
  const b=arena(),p=b.player;
  b.goal=100;b.zoom=.82;b.wave=1;b.waveStep(0);
  assert.ok(b.foes[0].elite);
  for(let i=0;i<3;i++){
    const elite=b.foes.find(f=>f.elite&&f.hp>0);
    assert.ok(elite);
    elite.wake=0;elite.x=p.x;elite.y=p.y;
    b.hit(elite,elite.max,0,0,'charged');b.collect(.01);
    b.zoom+=2.161;b.waveStep(0);
  }
  assert.deepEqual([...b.gear],[1,1,1]);
  assert.equal(b.potions,1);assert.equal(b.power,1.12);
  b.potion();assert.equal(b.potions,1);
  b.hurt();assert.equal(p.hp,6);assert.ok(b.guardCD>0);
  b.hurt(true);assert.equal(p.hp,4);
  b.potion();assert.equal(b.potions,0);assert.equal(p.hp,6);
  for(let i=0;i<5;i++)b.volleyAt(0);
  assert.equal(b.shots.length,7);
});
test('boss volleys differ by region and intensify below half health',()=>{
  for(let i=0;i<3;i++){
    const b=arena();b.bosses=i;
    const f=b.spawn('king',along(b.player,Math.PI/2,206),0);
    f.wind=.002;b.think(f,.01);
    assert.equal(b.bullets.length,[11,14,18][i]);
    assert.ok(b.bullets.every(s=>s.style===['ember','ice','sun'][i]));
    if(i===1)assert.ok(b.bullets.some(s=>s.spin<0)&&b.bullets.some(s=>s.spin>0));
    b.bullets=[];f.hp=f.max*.4;f.wind=.002;b.think(f,.01);
    assert.ok(f.angry);assert.equal(b.bullets.length,[32,18,24][i]);
  }
});
test('a boss victory keeps the same point, terrain, enemies, projectiles, tentacles and progress',()=>{
  for(const [w,h] of [[1264,790],[510,1104]]){
    const b=arena(w,h,3);b.stats.rapid=2;
    b.goal=1e5;
    const site=plane(b),arms=b.tentacles;
    const ordinary=b.spawn('mage',along(b.player,1,95),5);
    b.shoot(ordinary,1,200);
    const projectile=b.bullets[0];
    for(let i=0;i<21;i++){
      b.stageStart=b.depth-801;
      b.waveStep(0);const k=b.boss;
      assert.equal(k.variant,i%3);
      b.player.hp=3;
      const z=b.zoom;
      k.wake=0;b.hit(k,k.hp+1,0,0,'charged');step(b,1);
      assert.equal(b.bosses,i+1);assert.equal(b.player.hp,4);
      assert.equal(b.boss,undefined);assert.ok(b.zoom>z&&b.zoom-z<.003);
      assert.equal(b.tentacles,arms);assert.ok(b.foes.includes(ordinary));
      assert.ok(b.bullets.includes(projectile));
      assert.equal(b.waveNumber,4+3*i);
      assert.equal(b.stats.rapid,2);assert.equal(b.weapon,3);
      for(let j=0;j<130;j++)b.collect(.01);
      assert.equal(b.gear.reduce((a,c)=>a+c),2*(i+1));
      assert.equal(b.tier,i+2);
      assert.ok(dist(site,plane(b))<1e-12);
      assert.equal(b.wallHits,0);
    }
    assert.equal(b.potions,2);
  }
});
test('the 2,600 m mark leaves a running fight and the point under the knight intact',()=>{
  const b=arena();b.zoom=25.99;b.scaleWorld(2**b.zoom);b.reef.update(b.short,b.depth,b.player);
  b.wave=4;
  const boss=b.spawn('king',along(b.player,0,325),2.2);
  boss.hp=555;
  const site=plane(b);
  step(b,160);
  assert.equal(b.bosses,0);assert.equal(b.boss,boss);
  assert.equal(boss.hp,555);assert.ok(b.depth>2630&&b.zoom>26);
  assert.equal(b.wave,4);assert.equal(b.state,'play');
  assert.ok(dist(site,plane(b))<1e-15);
  assert.equal(b.reef.contact(b.player,b.player.r),null);
});
test('ordinary casters change their shot pattern with the region',()=>{
  for(let i=0;i<3;i++){
    const b=arena();b.bosses=i;
    const f=b.spawn('mage',along(b.player,Math.PI/2,208),0);
    f.wind=.001;b.think(f,.01);
    assert.equal(b.bullets.length,[3,3,6][i]);
    assert.ok(b.bullets.every(s=>s.style===['ember','ice','sun'][i]));
    if(i===1)assert.ok(b.bullets.some(s=>s.spin<0));
  }
});
test('leveling after the last upgrade still rewards the player and keeps the dive running',()=>{
  const b=arena();
  for(const key of Object.keys(b.stats))b.stats[key]=5;
  b.player.hp=2;
  for(let i=0;i<32;i++){
    b.xp=b.goal;b.collect(.01);
    assert.equal(b.state,'play');assert.equal(b.stats.power,6+i);
  }
  assert.equal(b.player.hp,6);assert.equal(b.level,33);
});
test('guard, flank, charged break, wall impact and punish window have different outcomes',()=>{
  const b=arena(),p=b.player;
  const f=b.spawn('king',along(p,0,220),0);
  b.hit(f,100,0);assert.equal(f.max-f.hp,18);
  b.hit(f,100,Math.PI);assert.equal(f.max-f.hp,168);
  assert.ok(f.open>0);assert.equal(b.flanks,1);
  b.hit(f,100,0);assert.equal(f.max-f.hp,318);
  f.open=0;b.hit(f,100,0,0,'charged');assert.equal(f.max-f.hp,468);
  f.open=0;b.hit(f,100,0,0,'wall');assert.equal(f.max-f.hp,618);
  f.open=0;f.wind=.005;b.think(f,.01);
  assert.ok(f.open>0);assert.ok(b.bullets.length);
});
test('a timely dash returns fire and earns a counter, a late contact only dodges',()=>{
  for(const timely of [true,false]){
    const b=arena(),p=b.player;
    const f=b.spawn('king',along(p,Math.PI/2,280),0);
    f.cd=9;b.dash(Math.PI/2);
    b.shoot(f,-Math.PI/2,180);
    b.bullets[0].y=p.y+(timely?76:223);
    step(b,21);
    assert.equal(p.hp,6);assert.equal(b.parries,Number(timely));
    assert.equal(f.hp<f.max,timely);
    assert.equal(b.counter>0,timely);assert.equal(b.dashCD<1,timely);
  }
});
test('parrying a charging ram interrupts its rush',()=>{
  const b=arena(),f=b.spawn('ram',along(b.player,Math.PI/2,108),0);
  f.rush=.35;f.dir=-Math.PI/2;b.dash(Math.PI/2);step(b,8);
  assert.equal(f.rush,0);assert.equal(b.parries,1);assert.equal(b.player.hp,6);
});
test('unclaimed bags expire but each class ability can retrieve loot before it disappears',()=>{
  const b=arena(),f=along(b.player,0,240);
  b.dropTreasure(f,false);
  for(let j=0;j<710;j++)b.collect(.01);
  assert.equal(b.drops.length,0);assert.equal(Math.max(...b.gear),0);
  for(let id=0;id<4;id++){
    const run=arena(1264,790,id);
    run.dropTreasure(f,false);run.activate();step(run,80);
    assert.equal(run.tier,2);
  }
});
test('a hunter locks its aim and sends three needles down the telegraphed lane',()=>{
  const b=arena(),f=b.spawn('hunter',along(b.player,Math.PI/2,290),0);
  f.cd=0;b.think(f,.01);const a=f.dir;
  b.player.x+=90;for(let i=0;i<90;i++)b.think(f,.01);
  assert.equal(f.dir,a);assert.equal(b.bullets.length,3);
  assert.ok(b.bullets.every(s=>s.style==='needle'));
  assert.equal(new Set(b.bullets.map(s=>s.vy)).size,3);
});
test('depth controls the palette continuously across boss kills and color cycles',()=>{
  const b=arena();b.zoom=7.5;step(b,1);
  const first=b.theme.colors;
  b.bosses++;step(b,1);
  assert.ok(first.every((v,i)=>Math.abs(b.theme.colors[i]-v)<.1));
  assert.equal(b.theme.name,'Glass Reef');
  const names=new Set();
  for(let depth=0;depth<4200;depth++){
    const frame=themeAt(depth);
    const next=themeAt(depth+1);
    assert.ok(frame.colors.every((v,i)=>Math.abs(v-next.colors[i])<.6));
    names.add(frame.name);
  }
  assert.equal(names.size,5);
});
test('the same fine branches survive a change of numerical reference beyond double range',()=>{
  // The points near c = i have both open space and thin branches at every
  // scale. Evaluate the same samples from two independently built orbits.
  for(const z of [20,40,56,92,160,500,1100]){
    const q=1n<<BigInt(z),limit=Coast.budget(z*2);
    const u=7615740n*13n*q/37200000n,v=-10847596n*13n*q/37200000n;
    const a=localChart(z,u,v,limit);
    const b=localChart(z+4,u*16n+8n,v*16n-4n,limit);
    let filled=0,empty=0,error=0;
    for(let i=-30;i<=30;i++)for(let j=-28;j<=28;j++){
      const x=i*.045,y=j*.045;
      const d=Coast.distance(x,y,a,limit,3.72,null);
      const e=Coast.distance(16*x-3.72*8/13,16*y-3.72*4/13,b,limit,3.72*16,null);
      assert.equal(d<Coast.rim,e<Coast.rim);
      if(d<Coast.rim)filled++;else empty++;
      error=Math.max(error,Math.abs(d-e));
    }
    assert.ok(filled>20&&empty>3000&&error<1e-7);
    console.log(z+' doublings, '+(filled+empty)+' matching collision samples, max distance error '+error.toExponential(2));
  }
});
test('a moving camera keeps its exact bearing through a precision change',()=>{
  const b=arena(),p=b.player;
  b.zoom=19.9999;b.scaleWorld(2**b.zoom);
  b.reef.update(b.short,b.depth,p);b.wave=4;
  const before=plane(b);
  step(b,1);
  const c=b.reef.chart;
  assert.equal(c.z,20);
  const relative=plane(b);
  const after={x:Number(c.u)/13/2**c.z+relative.x,y:Number(c.v)/13/2**c.z+relative.y};
  assert.ok(dist(after,before)<1e-13);
  assert.equal(b.camera,p);
});
test('an aiming ring locks to the terrain, can be dodged and breaks enemy armor',()=>{
  const b=arena(),p=b.player;
  b.zoom=2.4;
  const f=b.spawn('king',along(p,0,80),0);
  p.vx=174;b.bombard(.59);
  assert.ok(b.mark.left<=.57);
  const spot={...b.mark};
  p.y+=140;b.bombard(.22);
  assert.equal(spot.x,b.mark.x);assert.equal(spot.y,b.mark.y);
  b.bombard(.36);
  assert.equal(b.mark,null);assert.equal(p.hp,6);
  assert.ok(f.open>0&&f.hp<f.max);assert.equal(b.baits,1);
  p.vx=0;b.markCD=0;b.bombard(.6);b.bombard(.56);assert.equal(p.hp,4);
});

test('each run locks class, base stats and the entire weapon upgrade path',()=>{
  const paths=[
    ['Knight',6,248,'Riftblade','Tideblade','Mirror Edge','Whirlwind'],
    ['Lancer',5,260,'Storm Lance','Sky Pike','Thunderfork','Tempest'],
    ['Dervish',5,282,'Sun Disc','Flare Disc','Twin Suns','Eclipse'],
    ['Ranger',4,268,'Starbow','Briar Bow','Gale Bow','Comet Bow']
  ];
  for(const [id,[role,hp,speed,...names]] of paths.entries()){
    const b=arena(1264,790,id);
    assert.equal(Reflect.set(b,'weapon',(id+1)%4),false);
    assert.deepEqual([b.arm.role,b.player.hpMax,b.arm.speed],[role,hp,speed]);
    const sounds=[];
    b.signal=event=>sounds.push(event);
    for(let tier=1;tier<=6;tier++){
      assert.equal(b.weapon,id);
      assert.equal(b.tier,tier);
      const info=weaponInfo(id,tier);
      assert.equal(info.name,names[Math.min(tier-1,3)]);
      assert.equal(info.next,names[Math.min(tier,3)]);
      assert.equal(b.power,1+.12*(tier-1));
      if(tier===1){
        b.zoom=.82;b.waveStep(0);
        const f=b.foes.find(f=>f.elite);
        Object.assign(f,{x:b.player.x,y:b.player.y,wake:0});
        b.hit(f,f.max,0,0,'charged');
      }else b.dropTreasure(b.player,true);
      b.collect(.01);
      assert.equal(b.gear[1]+b.gear[2],tier-1);
      assert.equal(sounds.filter(c=>c==='equip').length,tier);
    }
  }
});
test('Knight upgrades extend the sword, reflect enemy shots and spin every other swing',()=>{
  for(let tier=1;tier<=4;tier++){
    const b=arena(),p=b.player;
    b.gear[0]=tier-1;
    const f=b.spawn('mage',along(p,0,222),0);
    b.shoot(f,Math.PI,200);
    Object.assign(b.bullets[0],along(p,0,60));
    b.strike(0);
    assert.equal(b.attack.reach,tier===1?118:147.5);
    assert.equal(b.bullets.length,0);
    assert.equal(f.hp<f.max,tier>=3);
    b.strike(0);assert.equal(b.attack.special,tier>=4);
  }
});
test('Lancer upgrades speed up bolts, fork volleys and arc into a second enemy',()=>{
  for(let tier=1;tier<=4;tier++){
    const b=arena(1264,790,1),p=b.player;
    b.gear[0]=tier-1;b.volley=2;b.volleyAt(0);
    assert.equal(b.reach,tier===1?216:270);
    assert.equal(b.shots[0].speed,tier===1?940:1175);
    assert.equal(b.shots.length,tier>=3?3:1);
    const f=b.spawn('mage',along(p,0,70),0);
    const g=b.spawn('mage',along(f,Math.PI/2,110),0);
    b.projectiles(.05,.05);
    assert.ok(f.hp<f.max);assert.equal(g.hp<g.max,tier>=4);
  }
});
test('Dervish upgrades increase return damage, triple the second toss and shatter frontal guards',()=>{
  for(let tier=1;tier<=4;tier++){
    const b=arena(1264,790,2),p=b.player;
    b.gear[0]=tier-1;
    b.throwDiscs(0,2);assert.equal(b.discs.length,tier>=3?3:1);
    const f=b.spawn('ram',along(p,Math.PI,65),0);
    const g=b.spawn('king',along(p,0,65),0);
    g.face=0;
    b.discs=[];
    for(const at of [f,g]){
      b.throwDiscs(0,1);
      Object.assign(b.discs.at(-1),{x:at.x,y:at.y,back:true});
    }
    b.projectiles(.001,.001);
    assert.equal(f.max-f.hp,Math.round(16*b.power*(tier>=2?1.5:1)));
    assert.equal(g.open>0,tier>=4);
    assert.equal(b.flanks,0);
  }
});
test('Ranger upgrades pierce two targets and expand both normal and charged fans',()=>{
  for(let tier=1;tier<=4;tier++){
    const b=arena(1264,790,3),p=b.player;
    b.gear[0]=tier-1;
    const foes=[60,130,200].map(x=>b.spawn('ram',along(p,0,x),0));
    b.volleyAt(0);
    for(let i=0;i<28;i++)b.projectiles(.01,.01);
    assert.equal(foes.filter(f=>f.hp<f.max).length,tier>=2?2:1);
    b.volleyAt(0);assert.equal(b.shots.length,tier===4?5:tier===3?3:1);
    b.shots=[];b.strike(0,true);assert.equal(b.shots.length,tier===4?9:7);
  }
});
test('the first elite still drops a weapon after a boss, without covering a blast warning',()=>{
  const b=arena();
  b.dropTreasure(b.player,true);b.collect(.01);
  assert.equal(b.tier,2);
  b.mark={left:.45};b.announce('Dodge','Run');
  b.dropTreasure(b.player,false);b.collect(.01);
  assert.equal(b.tier,3);assert.equal(b.message,'Dodge');
  b.mark=null;b.dropTreasure(b.player,false);b.collect(.01);
  assert.deepEqual([...b.gear],[2,1,1]);
});
test('collecting an accessory during a weapon upgrade keeps the new perk visible',()=>{
  for(const order of [[0,2],[2,0]]){
    const b=arena(1264,790,3);
    for(const slot of order)b.drops.push({...b.player,life:7,slot,value:0});
    b.collect(.01);
    assert.deepEqual([...b.gear],[1,0,1]);
    assert.equal(b.lootSlot,0);assert.equal(b.lootTime,2.7);
    b.lootTime=0;
    b.drops.push({...b.player,life:7,slot:1,value:0});b.collect(.01);
    assert.equal(b.lootSlot,1);
  }
});

test('the Lancer can aim a continuous beam past a guard and sweep to another target',()=>{
  const b=arena(1264,790,1),p=b.player;
  const first=b.spawn('king',along(p,0,170),0);
  const second=b.spawn('mage',along(p,0,470),0);
  const side=b.spawn('ram',along(p,Math.PI/2,200),0);
  b.activate();b.abilityStep(.2,0);
  assert.ok(first.open>0&&first.hp<first.max);
  assert.equal(second.hp,second.max-15);assert.equal(side.hp,side.max);
  b.abilityStep(.2,Math.PI/2);
  assert.equal(side.hp,side.max-15);assert.equal(second.hp,second.max-15);
  b.abilityStep(.2,null);assert.equal(b.cast.angle,0);
});
test('Vortex pulls into the cutting ring and flings survivors outward',()=>{
  const b=arena(1264,790,2),p=b.player;
  const f=b.spawn('ram',along(p,Math.PI/2,300),0);
  f.hp=f.max=500;f.cd=20;b.attackCD=10;
  b.activate();step(b,115);
  assert.ok(dist(p,f)<190);assert.ok(f.hp<500);
  step(b,90);assert.equal(b.cast,null);
  const speed=(f.dx*(f.x-p.x)+f.dy*(f.y-p.y))/dist(p,f);
  assert.ok(speed>500);
});
test('Rain pins the five nearest enemies for four waves without stopping ranged attacks',()=>{
  const b=arena(1264,790,3),p=b.player;
  const targets=Array.from({length:6},(_,i)=>b.spawn('mage',along(p,Math.PI/2,125+i*65),0));
  for(const f of targets){f.hp=f.max=300;f.cd=0}
  b.activate();b.attackCD=10;step(b,90);
  assert.equal(b.cast.targets.length,5);
  assert.ok(b.bullets.length>0);
  assert.ok(Math.abs(targets[0].x-p.x)<1e-8);
  step(b,126);
  assert.equal(b.cast,null);
  assert.deepEqual(targets.map(f=>f.hp),[220,220,220,220,220,300]);
});
test('ability zoom is continuous, centered and stops with the effect, even during a slowdown',()=>{
  for(let id=0;id<4;id++){
    const b=arena(1264,790,id),start=plane(b),p=b.player;
    const span=dist(b.reef.origin,p);
    b.slow=.5;b.activate();
    step(b,60,{attack:true,boost:true});
    assert.equal(b.diveRate,4);
    assert.ok(b.depth>30&&b.depth<31);
    const z=b.zoom;
    step(b,30);assert.ok(b.zoom>z+.15);
    const left=Math.round(b.cast.left*120);
    step(b,left);
    assert.equal(b.cast,null);assert.equal(b.diveRate,1);
    const at=b.zoom;
    assert.ok(Math.abs(dist(b.reef.origin,p)/span-2**at)<1e-8);
    step(b,1);assert.ok(b.zoom>at&&b.zoom-at<.002);
    assert.ok(dist(start,plane(b))<1e-12);
    b.activate();assert.equal(b.cast,null);
    const cooldown=b.abilityDelay;
    b.stats.skill=1;assert.equal(b.abilityDelay,cooldown/1.25);
  }
});
test('releasing Charge while diving falls back to 3×, then to normal without losing depth',()=>{
  const b=arena(),start=plane(b);
  b.slow=.34;step(b,12,{boost:true});
  assert.equal(b.diveRate,3);assert.ok(b.depth>4.5);
  step(b,90,{attack:true,boost:true});
  const z=b.depth;
  assert.equal(b.diveRate,4);assert.ok(z>50&&z<53);
  step(b,1,{boost:true});
  assert.equal(b.diveRate,3);assert.ok(b.attack.charged);
  step(b,12);assert.ok(b.depth>z);assert.equal(b.diveRate,1);
  assert.ok(dist(start,plane(b))<1e-12);
});
test('a contour keeps its palette as it grows while finer details can have new colors',()=>{
  const n=terrainPalette.length,at=(d,level)=>Coast.colorIndex(d,level,Coast.rim,n);
  const old=Coast.rim*1.07;
  assert.equal(at(old,0),0);
  assert.equal(at(old,16),Math.floor((8-Math.log2(1.07))*20));
  for(const level of [0,9,16,30,60,400,2200]){
    for(const d of [.00317,.0123,.4,.00021]){
      const origin=at(d,level);
      for(const steps of [1,2,3,7,13,32])assert.equal(at(d*2**(steps/2),level+steps),origin);
    }
  }
  const oldBranch=at(old*256,16),newBranch=at(old,16);
  assert.ok(terrainPalette[oldBranch][6]>terrainPalette[oldBranch][7]);
  assert.ok(terrainPalette[newBranch][6]<terrainPalette[newBranch][7]);
});
test('Fractal energy names the current skill and preserves its fraction recharged',()=>{
  for(let id=0;id<4;id++){
    const b=arena(1264,790,id);
    b.abilityCD=b.abilityDelay/2;
    b.random=()=>.51;b.xp=b.goal;b.collect(.01);
    const item=b.choices.findIndex(u=>u.key==='skill');
    assert.ok(item>=0);
    assert.ok(b.choices[item].text.includes(b.ability.name));
    const before=b.abilityDelay;
    b.choose(item);
    assert.equal(b.abilityDelay,before/1.25);
    assert.equal(b.abilityCD,b.abilityDelay/2);
  }
});
