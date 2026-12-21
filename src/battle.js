const arms=[
  {role:'Knight',name:'Riftblade',color:'#50ffdc',hearts:6,speed:248,reach:118,delay:.44,damage:26,
    info:'Cut through shots. Charge for a spinning slash.',
    ability:{key:'aegis',name:'Aegis',cooldown:10,duration:1.8,
      hint:'Store shots, then blast foes away.',
      info:'Block monster hits and absorb shots. Each shot powers the final blast. Walls still hurt.'},
    tiers:[['Tideblade','25% longer swings and waves'],['Mirror Edge','Swats reflect enemy shots'],['Whirlwind','Spin every second swing']]},
  {role:'Lancer',name:'Storm Lance',color:'#cc9aff',hearts:5,speed:260,reach:216,delay:.59,damage:36,
    info:'Pierce a line. Charge for a lightning fan.',
    ability:{key:'beam',name:'Beam',cooldown:8,duration:1.6,
      hint:'Steer lightning through shields.',
      info:'Sweep a beam through enemies and break their guards. Aim to steer, or let it track the nearest enemy.'},
    tiers:[['Sky Pike','25% more reach and bolt speed'],['Thunderfork','Fire three bolts every third volley'],['Tempest','Hits arc to a nearby enemy']]},
  {role:'Dervish',name:'Sun Disc',color:'#ff9753',hearts:5,speed:282,reach:318,delay:.83,damage:16,
    info:'Hit again on return. Charge to throw five.',
    ability:{key:'vortex',name:'Vortex',cooldown:9,duration:1.7,
      hint:'Pull foes in and fling them out.',
      info:'Draw enemies into spinning blades, then hurl them outward. Line up a wall for a smash.'},
    tiers:[['Flare Disc','50% more damage on return'],['Twin Suns','Triple throw every second toss'],['Eclipse','Returning blades break guards']]},
  {role:'Ranger',name:'Starbow',color:'#ffe267',hearts:4,speed:268,reach:492,delay:.29,damage:15,
    info:'Snipe from afar. Charge for a storm of arrows.',
    ability:{key:'rain',name:'Rain',cooldown:9,duration:1.8,
      hint:'Pin targets under falling arrows.',
      info:'Pin up to five enemies under four waves of arrows. They can still fire. Bosses slow down instead.'},
    tiers:[['Briar Bow','Arrows pierce a second target'],['Gale Bow','Fire a fan every second volley'],['Comet Bow','Five-arrow fans, nine on charge']]}
];
function weaponInfo(id,tier){
  const arm=arms[id],next=arm.tiers[tier-1];
  const name=tier===1?arm.name:arm.tiers[Math.min(tier-2,arm.tiers.length-1)][0];
  const bonus=arm.tiers[tier-2]?.[1]||'12% more weapon damage';
  return {name,tier,bonus,next:next?.[0]||name,perk:next?.[1]||'12% more weapon damage'};
}
const upgrades=[
  {key:'orbit',name:'Moon blades',art:'orbit',max:4,text:'Add a blade that circles you and cuts nearby foes.'},
  {key:'power',name:'Honed edge',art:'blade',max:5,text:'Deal 20% more damage.'},
  {key:'rapid',name:'Quick hands',art:'bolt',max:4,text:'Attack 24% faster.'},
  {key:'dash',name:'Aftershock',art:'dash',max:3,text:'Dash more often and throw enemies farther into walls.'},
  {key:'skill',name:'Fractal energy',art:'energy',max:3},
  {key:'heart',name:'Second wind',art:'heart',max:3,text:'Add one heart to your maximum and recover one heart.'},
  {key:'arc',name:'Chain spark',art:'bolt',max:3,text:'Each kill shocks another nearby foe for 16 damage.'},
  {key:'ward',name:'Ice armor',art:'shield',max:2,text:'Slow enemies for longer after taking a hit.'}
];
const creatures={
  bat:{hp:24,r:14,speed:105},
  ram:{hp:73,r:21,speed:86},
  mage:{hp:45,r:17,speed:82},
  hunter:{hp:55,r:17,speed:114},
  watcher:{hp:60,r:19,speed:95},
  king:{hp:1220,r:42,speed:96}
};
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const towards=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const tau=Math.PI*2;
const along=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
const copy=p=>({x:p.x,y:p.y});

// Project the terrain and every object attached to it about the player.
// Player motion is in arena units and is independent of magnification.
function magnify(point,pivot,scale){
  point.x=pivot.x+(point.x-pivot.x)*scale;
  point.y=pivot.y+(point.y-pivot.y)*scale;
}
class Battle {
  #weapon;
  constructor(w,h,weapon=0,signal=()=>{},random=Math.random){
    this.w=w;this.h=h;this.#weapon=weapon;this.signal=signal;this.random=random;
    this.state='play';
    this.time=0;this.zoom=0;this.wave=1;this.spawnIn=1.4;
    this.stageStart=0;this.bosses=0;this.theme=themeAt(0);
    this.counter=0;this.parries=0;this.flanks=0;this.parried=false;this.boost=false;this.burst=0;
    this.shots=[];this.volley=0;this.aiming=false;
    this.gear=[0,0,0];this.potions=1;this.guardCD=0;this.lootTime=0;
    this.nextElite=82;this.elites=0;
    this.kills=0;this.breaks=0;this.level=1;this.xp=0;this.goal=4;
    this.stats=Object.fromEntries(upgrades.map(u=>[u.key,0]));
    this.reef=new Reef();this.reef.update(this.short,0);
    this.wallHits=0;
    this.player={x:(Coast.start.x-Coast.x)*this.short/Coast.span,
      y:(Coast.y-Coast.start.y)*this.short/Coast.span,
      r:15,wallCD:0,recoil:0,hp:this.arm.hearts,hpMax:this.arm.hearts,immune:0,face:1,dir:Math.PI/2,vx:0,vy:0};
    this.tentacles=new Tentacles();
    this.mark=null;this.markCD=0;this.baits=0;this.firstMark=true;
    this.foes=[];this.drops=[];this.firstBag=true;this.bullets=[];this.discs=[];this.effects=[];
    this.streak=0;this.attackCD=0;this.dashCD=0;this.abilityCD=0;this.cast=null;
    this.dashTime=0;this.slow=0;this.freeze=0;this.shake=0;this.flash=0;
    this.attack=null;this.message='';this.messageTime=0;
    this.focus=0;this.focusAngle=0;this.waitRelease=false;
    for(let i=0;i<6;i++){
      const angle=.63+i*tau/6;
      const pos=this.gate('bat',angle,202);
      this.spawn('bat',pos,1.05+i*.17);
    }
    this.announce(this.arm.role+'  ·  '+this.arm.name,'Stay near the edge. Walls cost 2 hearts.',3.2);
  }
  get weapon(){return this.#weapon}
  get arm(){return arms[this.weapon]}
  get tier(){return this.gear[0]+1}
  get reach(){return this.arm.reach*(this.weapon<2&&this.tier>=2?1.25:1)}
  get short(){return Math.min(this.w,this.h)}
  get depth(){return this.zoom*100}
  get stageDepth(){return this.depth-this.stageStart}
  get waveNumber(){return 3*this.bosses+Math.min(3,this.wave)}
  get variant(){return this.bosses%regions.length}
  get region(){return regions[this.variant]}
  get baseSpeed(){return 15+14*Math.min(1,this.depth/800)}
  zoomRate(charging){return this.cast||charging?4:this.boost?3:1}
  get diveRate(){return this.zoomRate(this.focus>0)}
  zoomSpeed(rate){return this.baseSpeed*(rate===1&&this.slow>0?.19:rate)}
  get speed(){return this.zoomSpeed(this.diveRate)}
  get camera(){return this.player}
  resize(w,h){
    const ratio=Math.min(w,h)/this.short;
    this.w=w;this.h=h;
    this.scaleWorld(ratio);
    this.reef.update(this.short,this.depth,this.player);
    this.tentacles.scan=0;
  }
  // The reef, hazards and ground loot stay in the same complex plane.
  // Flying objects keep their combat pace while energy accelerates the terrain.
  scaleWorld(factor,air=factor){
    const p=this.player;
    magnify(this.reef.origin,p,factor);
    this.tentacles.scale(p,factor);
    if(this.mark)magnify(this.mark,p,factor);
    for(const group of [this.drops,this.foes,this.bullets,this.discs,this.effects,this.shots]){
      for(const obj of group){
        magnify(obj,p,group===this.drops&&!obj.pulled?factor:air);
        if(obj.to)magnify(obj.to,p,air);
        if(obj.source)magnify(obj.source,p,factor);
      }
    }
  }
  get dashDelay(){return 1.65/(1+this.stats.dash*.25)}
  get ability(){return this.arm.ability}
  recharge(rank){return this.ability.cooldown/(1+rank*.25)}
  get abilityDelay(){return this.recharge(this.stats.skill)}
  get power(){return (1+this.stats.power*.20)*(1+.12*this.gear[0])}
  get boss(){return this.foes.find(e=>e.type==='king')}
  announce(head,sub,duration=2.3){
    this.message=head;this.subtitle=sub;this.messageTime=duration;
  }
  emit(kind,at,life,extra={}){
    this.effects.push({kind,x:at.x,y:at.y,left:life,life,...extra});
  }
  enemySound(event,f){
    const dx=f.x-this.player.x,dy=f.y-this.player.y;
    const far=Math.hypot(dx,dy)/this.short;
    if(far>1.15&&f.type!=='king')return;
    this.signal(event,{type:f.type,variant:f.variant,elite:f.elite,
      pan:clamp(dx/(this.short*.6),-.78,.78),volume:clamp(1.25-far,.32,1)});
  }
  spawn(type,at,delay=.58){
    const stats=creatures[type],factor=type==='king'?1:1+Math.min(2,this.depth/300)*.21;
    const hp=Math.round(stats.hp*factor*(1+this.bosses*(type==='king'?.44:.31)));
    const enemy={...copy(at),type,hp,max:hp,r:stats.r,speed:stats.speed*(.9+.2*this.random())*(1+Math.min(.6,this.depth/2600)),
      wake:delay,blink:0,hitCD:0,wind:0,rush:0,cd:.45+.8*this.random(),phase:this.random()*tau,
      dx:0,dy:0,dir:0,wallCD:0,recoil:0,pattern:0,angry:false,face:towards(at,this.player),open:0,guardHint:0};
    if(type==='king')enemy.variant=this.variant;
    if(delay>0)this.emerge(enemy,delay);
    this.foes.push(enemy);
    return enemy;
  }
  emerge(enemy,delay){
    enemy.wake=enemy.riseTime=delay;
    enemy.source=this.reef.nearestWall(enemy,this.tentacles.edge);
  }
  // Prefer unobstructed spawn lanes, especially for the opening formation.
  gate(type,angle=this.random()*tau,min=228){
    const p=this.player,c=this.camera,r=creatures[type].r;
    let best=null,score=-Infinity;
    for(let i=0;i<64;i++){
      const a=angle+i*2.39996;
      const v=along(p,a,min+this.random()*143-i*1.4);
      v.x=clamp(v.x,c.x-this.w*.45,c.x+this.w*.45);
      v.y=clamp(v.y,c.y-this.h*.37,c.y+this.h*.37);
      const d=dist(p,v);
      if(d<140||this.reef.contact(v,r+7))continue;
      const crowd=this.foes.some(f=>dist(f,v)<r+f.r+18);
      let open=true;
      for(let j=1;j<10;j++){
        const q=along(p,towards(p,v),d*j/10);
        if(this.reef.contains(q)){open=false;break}
      }
      if(open&&!crowd&&d>min-38)return v;
      const weight=(open?200:0)+(crowd?0:85)-Math.abs(min-d);
      if(weight>score){best=v;score=weight}
    }
    return best||this.freePoint(c,r+4);
  }
  freePoint(at,r){
    for(let d=0;d<this.w+this.h;d+=d<50?5:18){
      const count=d?Math.min(80,Math.ceil(d*.8)+8):1;
      for(let j=0;j<count;j++){
        const pos=along(at,j*tau/count,d);
        if(!this.reef.contact(pos,r+3))return pos;
      }
    }
    return copy(at);
  }
  rebound(body,from){
    const hero=body===this.player,r=body.r;
    if(hero&&body.x===from.x&&body.y===from.y)return;
    const impact=this.reef.sweep(from,body,r);
    if(!impact)return;
    const {point,clear}=impact;
    const speed=Math.hypot(body.dx||0,body.dy||0);
    const slammed=body.rush>0||speed>155;
    const direction=towards(point,clear);
    const safe=along(clear,direction,2);
    if(!this.reef.contact(safe,r))Object.assign(body,safe);
    else if(!this.reef.contact(clear,r))Object.assign(body,clear);
    else Object.assign(body,this.freePoint(clear,r));
    const impulse=hero?570:body.type==='king'?320:430;
    body.kx=Math.cos(direction)*impulse;body.ky=Math.sin(direction)*impulse;
    body.recoil=.30;
    if(hero){
      body.vx=body.vy=0;
      this.tentacles.flight=null;
      this.dashTime=0;this.focus=0;
    }else{
      body.dx=body.dy=body.wind=body.rush=0;
      body.cd=Math.max(.76,body.cd);
    }
    if(body.wallCD>0||body.wake>0)return;
    body.wallCD=hero?1.55:1.05;
    this.emit('burst',point,.36,{color:'#ff6d40'});
    this.emit('pulse',point,.28,{color:'#ff8d43',radius:hero?88:51});
    if(hero){
      this.wallHits++;
      this.hurt(true);
      this.emit('label',body,.88,{text:'−2 HP',color:'#ff8864'});
      this.signal('crash');
      this.freeze=.068;
    }else{
      const damage=body.type==='king'?(slammed?155:65):Math.ceil(body.max*.55)+(slammed?28:0);
      this.hit(body,damage,direction,0,'wall');
      this.breaks++;
      if(slammed){
        this.emit('label',body,.6,{text:'Smash!',color:'#ffcb62'});
        this.signal('break');
      }
    }
  }
  recoilStep(body,dt){
    if(body===this.player&&body.recoil>.08)this.emit('echo',body,.135,{face:body.face,hot:true});
    const decay=Math.exp(-dt*5);
    body.x+=body.kx*(1-decay)/5;body.y+=body.ky*(1-decay)/5;
    body.kx*=decay;body.ky*=decay;body.recoil=Math.max(0,body.recoil-dt);
  }
  clearBoss(king){
    const name=this.region.boss;
    this.bosses++;
    this.stageStart=this.depth;this.wave=1;this.spawnIn=2;this.nextElite=82;
    const p=this.player;
    p.hp=Math.min(p.hpMax,p.hp+1);p.immune=Math.max(p.immune,1.2);
    this.dropTreasure(king,true);
    this.announce(name+' defeated','Wave '+this.waveNumber+'  •  Keep diving',2.3);
    this.emit('burst',king,.74,{color:'#ffe267'});this.signal('won');
  }
  waveStep(dt){
    const depth=this.stageDepth;
    const n=depth>=800?4:depth>=550?3:depth>=260?2:1;
    if(n!==this.wave){
      this.wave=n;
      this.spawnIn=.7;
      if(n===4){
        this.spawn('king',this.gate('king',this.random()*tau,238),2.25);
        this.announce(this.region.boss,this.region.hint,2.7);
        this.signal('boss');
      }else{
        this.announce('Wave '+this.waveNumber,n===2?'Dash into a shot or charge to parry':'Break shields with a charged attack');
        this.signal('wave');
      }
      for(const gem of this.drops)if(gem.slot==null&&!gem.heal)gem.pulled=true;
    }
    if(depth>=this.nextElite&&n!==4){
      const type=['mage','watcher','ram'][this.elites++%3];
      const elite=this.spawn(type,this.gate(type,undefined,196),1.25);
      elite.elite=true;
      elite.hp=elite.max=Math.round(elite.max*1.9);
      elite.cd=.48;
      this.nextElite+=216;
      if(this.elites===1)this.announce('Flank the blue shield','Defeat the elite for a weapon upgrade',3.1);
    }
    this.spawnIn-=dt;
    if(this.spawnIn<=0){
      const count=n===4?2:2+Number(this.random()<(.12+n*.17))+(n===3?1:0);
      for(let j=0;j<count&&this.foes.length<(n===4?10:26);j++){
        const r=this.random();
        const type=n>=3&&r<.095?'watcher':this.depth>140&&r<.2?'hunter':
          r<.37&&this.depth>48?'mage':r<.55&&this.depth>196?'ram':'bat';
        const pos=this.gate(type);
        this.spawn(type,pos,.98+j*.13);
      }
      this.spawnIn=n===4?3.5:Math.max(.71,1.32-depth*.00098-Math.min(.32,this.bosses*.085));
    }
  }
  nearest(p,range,exclude=null){
    let target=null;
    for(const f of this.foes){
      if(f===exclude||f.hp<=0||f.wake>0)continue;
      const d=dist(p,f)-f.r;
      if(d<range){target=f;range=d}
    }
    return target;
  }
  parry(source){
    if(this.parried||this.dashTime<.045)return;
    this.parried=true;this.parries++;this.counter=1.65;
    this.dashCD=Math.min(this.dashCD,.58);
    const p=this.player;
    p.immune=Math.max(p.immune,.42);
    this.emit('pulse',p,.36,{color:'#63ffeb',radius:119});
    this.emit('label',p,.78,{text:'Parry!',color:'#66ffec'});
    this.signal('parry');
    if(source&&source.hp>0){
      this.emit('bolt',p,.23,{to:copy(source)});
      source.rush=0;source.wind=0;source.cd=1.15;
      this.hit(source,74*this.power,towards(p,source),460,'counter');
    }
  }
  hit(f,damage,a,push=0,kind='normal'){
    if(f.hp<=0||f.wake>0)return;
    if(this.counter>0&&kind==='normal')damage*=1.7;
    let cue='enemyHit';
    if(f.type==='king'||f.elite){
      const guarded=f.open<=0;
      const front=Math.cos(f.face-a)<.1;
      if(kind==='wall'||kind==='blast'||kind==='charged'||kind==='counter')f.open=Math.max(f.open,kind==='counter'?1.65:1.1);
      else if(f.open<=0&&!front){
        f.open=.94;this.flanks++;
        this.emit('label',f,.58,{text:'Flank!',color:'#ffda56'});
      }
      if(f.open>0){
        if(guarded)cue='enemyBreak';
        damage*=1.5;
      }
      else{
        cue='enemyGuard';
        damage*=.18;push*=.28;
        if(f.guardHint<=0){
          this.emit('label',f,.5,{text:'Guard',color:'#73dfff'});f.guardHint=.7;
        }
      }
    }
    f.hp-=Math.round(damage);f.blink=.12;
    this.enemySound(f.hp<=0?'enemyDeath':cue,f);
    if(f.type!=='king'||push>550){
      if(f.type==='king')push*=.52;
      f.dx+=Math.cos(a)*push;f.dy+=Math.sin(a)*push;
    }
    this.emit('sparks',f,.23,{color:arms[this.weapon].color,angle:a});
    this.emit('number',f,.44,{text:Math.round(damage),color:damage>=44?'#ffe268':'#fff'});
    if(f.hp<=0){
      this.kills++;
      this.emit('burst',f,.45,{color:f.type==='mage'?'#cd81ff':'#ff4476'});
      this.drops.push({...copy(f),life:13,value:f.type==='bat'?1:2,heal:this.kills%23===0});
      if(f.elite)this.dropTreasure(f,false);
      if(this.stats.arc){
        const next=this.nearest(f,192);
        if(next){
          this.emit('bolt',f,.22,{to:copy(next)});
          this.hit(next,this.stats.arc*16,towards(f,next),50);
        }
      }
    }
  }
  hurt(wall=false,heavy=false){
    const p=this.player;
    if(this.state!=='play'||(!wall&&(this.cast?.key==='aegis'||p.immune>0||this.dashTime>0||this.tentacles.grip||this.tentacles.flight)))return;
    if(!wall&&this.gear[1]&&this.guardCD<=0){
      this.guardCD=guardTime(this.gear[1]);p.immune=.68;
      this.emit('pulse',p,.32,{radius:65,color:'#87eeff'});
      this.emit('label',p,.57,{text:'Blocked',color:'#87eeff'});
      this.signal('block');return;
    }
    p.hp=Math.max(0,p.hp-(wall||heavy?2:1));p.immune=wall?1.55:.92;this.shake=wall?15:9;this.flash=.45;
    this.slow=Math.max(this.slow,.26+this.stats.ward*.44);
    this.emit('pulse',p,.29,{radius:110,color:'#ff3865'});
    for(const f of this.foes){
      if(dist(f,p)<93 && f.type!=='king'){
        const a=towards(p,f);f.dx+=Math.cos(a)*410;f.dy+=Math.sin(a)*410;
      }
    }
    this.signal('hurt');
    if(p.hp<=0){this.state='lost';this.signal('lost')}
  }
  dropTreasure(f,boss){
    // First elite and every boss guarantee an upgrade for the chosen class.
    const [weapon,shield,ring]=this.gear;
    const accessory=shield===ring?(this.random()<.5?1:2):shield<ring?1:2;
    const slot=boss||this.firstBag||weapon<=Math.min(shield,ring)?0:accessory;
    this.drops.push({...copy(f),life:boss?14:7,value:0,slot,extra:boss?accessory:null,boss,pulled:boss});
    if(!boss&&this.firstBag){
      this.firstBag=false;
      if(!this.mark)this.announce('Weapon upgrade','Move close or use '+this.ability.name+' to pull it in',2.5);
    }
  }
  potion(){
    const p=this.player;
    if(this.state!=='play'||!this.potions||p.hp>=p.hpMax)return;
    this.potions--;
    const heal=Math.min(2,p.hpMax-p.hp);p.hp+=heal;
    this.emit('label',p,.8,{text:'+'+heal+' HP',color:'#ff98b4'});
    this.emit('pulse',p,.38,{radius:81,color:'#ff79ac'});this.signal('heal');
  }
  volleyAt(a,charged=false){
    const p=this.player,id=this.weapon;
    const damage=[14,28,16,15][id]*this.power;
    const speed=[725,this.tier>=2?1175:940,690,886][id];
    const shot=(angle,scale)=>{
      this.shots.push({...along(p,angle,20),angle,speed,id,damage:damage*scale,
        pierce:id===1||charged?4:id===3&&this.tier>=2?2:1,
        life:id===0?(this.tier>=2?.675:.54):.74,hits:new Set(),charged});
    };
    this.volley++;
    if(charged){
      const span=this.tier>=4?4:3;
      for(let i=-span;i<=span;i++)shot(a+i*.135,1.5);
    }else{
      if(id===2)this.throwDiscs(a,this.volley);
      else shot(a,1);
      if(id===3&&this.volley%(this.tier>=3?2:3)===0){
        shot(a-.13,.8);shot(a+.13,.8);
        if(this.tier>=4){shot(a-.26,.75);shot(a+.26,.75)}
      }
      if(id===1&&this.tier>=3&&this.volley%3===0){shot(a-.23,.75);shot(a+.23,.75)}
    }
    if(this.gear[2]&&this.volley%ringInterval(this.gear[2])===0){
      const scale=.75+.08*Math.max(0,this.gear[2]-4);
      shot(a-.29,scale);shot(a+.29,scale);
    }
    this.signal('fire',id);
  }
  throwDiscs(a,count,charged=false){
    const spread=charged?2:count%(this.tier>=3?2:3)===0?1:0;
    for(let i=-spread;i<=spread;i++){
      this.discs.push({...copy(this.player),angle:a+i*.34,age:0,charged,hits:new Set(),back:false});
    }
  }
  lanceArc(f){
    if(this.tier<4)return;
    const next=this.nearest(f,164,f);
    if(!next)return;
    this.emit('bolt',f,.17,{to:copy(next),color:this.arm.color});
    this.hit(next,12*this.power,towards(f,next),60);
  }
  strike(a,charged=false){
    const p=this.player,w=this.arm;
    const special=++this.streak%(this.weapon===0&&this.tier>=4?2:3)===0||charged;
    const multi=charged?[-.68,-.34,0,.34,.68]:special?[-.39,0,.39]:[0];
    const reach=this.reach*(charged?1.48:1);
    p.dir=a;p.face=Math.cos(a)<0?-1:1;
    this.attackCD=w.delay/(1+this.stats.rapid*.24);
    const duration=Math.min(.28,this.attackCD*.94);
    this.attack={id:this.weapon,a,special,left:duration,duration,side:this.streak%2?1:-1,reach,multi,charged};
    if(charged){
      this.emit('burst',p,.34,{color:w.color});
      this.signal('charged');
    }
    let landed=false;
    if(this.weapon===3){
      this.volleyAt(a,charged);return;
    }else if(this.weapon===2){
      this.throwDiscs(a,this.streak,charged);
    }else{
      const sword=this.weapon===0;
      const within=(f,r)=>{
        const dir=towards(p,f)-a,d=dist(p,f);
        if(sword)return d<reach+r&&(special||d<r+18||Math.cos(dir)>-.04);
        return multi.some(offset=>{
          const u=dir-offset,dx=Math.cos(u)*d;
          return dx>=-r&&dx<reach+r&&Math.abs(Math.sin(u)*d)<18+r;
        });
      };
      for(const f of this.foes)if(f.wake<=0&&f.hp>0&&within(f,f.r)){
        this.hit(f,w.damage*this.power*(charged?2.5:special?1.6:1),towards(p,f),charged?820:sword?365:160,charged?'charged':'normal');landed=true;
        if(!sword)this.lanceArc(f);
      }
      if(sword)this.bullets=this.bullets.filter(b=>{
        if(!within(b,6))return true;
        const source=b.sourceEnemy;
        if(this.tier>=3&&source?.hp>0&&source.wake<=0){
          this.emit('bolt',b,.18,{to:copy(source),color:w.color});
          this.hit(source,16*this.power,towards(b,source),80);
        }
        this.emit('sparks',b,.28,{angle:a,color:w.color});return false;
      });
    }
    if(landed){this.freeze=special?.051:.024;this.shake=special?5:2.4}
    this.signal(this.weapon===2?'throw':landed?'strike':'swing',this.weapon);
  }
  dash(a){
    if(this.state!=='play'||this.dashCD>0||this.player.recoil>0||this.tentacles.grip)return;
    const p=this.player;
    this.tentacles.flight=null;
    this.dashCD=this.dashDelay;this.dashTime=.175;this.dashAngle=a;
    this.dashHits=new Set();this.parried=false;
    p.immune=Math.max(p.immune,.22);p.face=Math.cos(a)<0?-1:1;p.dir=a;
    this.signal('dash');
  }
  dashStep(dt){
    const p=this.player,a=this.dashAngle;
    this.emit('echo',p,.22,{face:p.face});
    const length=Math.min(dt,this.dashTime)*1060;
    Object.assign(p,along(p,a,length));
    for(const f of this.foes)if(!this.dashHits.has(f)&&dist(f,p)<f.r+33){
      if(f.rush>0)this.parry(f);
      this.hit(f,28*this.power,a,860+this.stats.dash*175);this.dashHits.add(f);
    }
    this.dashTime=Math.max(0,this.dashTime-dt);
  }
  activate(){
    if(this.state!=='play'||this.cast||this.abilityCD>0)return;
    const p=this.player,{key,duration}=this.ability;
    this.abilityCD=this.abilityDelay;
    this.cast={key,left:duration,duration,angle:p.dir,stored:0,targets:[],next:0};
    this.emit('pulse',p,.32,{radius:120,color:this.arm.color});
    p.immune=Math.max(p.immune,.22);
    this.signal(key);
  }
  abilityStep(dt,aim){
    const c=this.cast,p=this.player;
    if(!c)return;
    const tick=c.next<1e-8;
    if(c.key==='aegis'){
      this.bullets=this.bullets.filter(b=>{
        if(dist(p,b)>83)return true;
        this.emit('sparks',b,.24,{color:this.arm.color,angle:towards(p,b)});
        if(c.stored<8)c.stored++;
        this.signal('absorb');
        return false;
      });
    }else if(c.key==='beam'){
      const nearest=this.nearest(p,680);
      c.angle=aim??(nearest?towards(p,nearest):c.angle);
      if(tick){
        c.next+=.2;
        for(const f of this.foes){
          const a=towards(p,f)-c.angle,d=dist(p,f),alongRay=Math.cos(a)*d;
          if(alongRay>=-f.r&&alongRay<=680+f.r&&Math.abs(d*Math.sin(a))<=f.r+19){
            this.hit(f,15*this.power,c.angle,22,'charged');
          }
        }
      }
    }else if(c.key==='vortex'){
      if(tick)c.next+=.25;
      for(const f of this.foes){
        const d=dist(p,f);
        if(d>335+f.r||f.wake>0||f.hp<=0||f.recoil>0)continue;
        const a=towards(p,f),pull=clamp((133-d)*6,-395,395)*(f.type==='king'?.32:1);
        // Velocities flow through the usual movement and swept wall collision.
        f.dx=Math.cos(a)*pull-Math.sin(a)*95;
        f.dy=Math.sin(a)*pull+Math.cos(a)*95;
        if(tick&&Math.abs(d-133)<f.r+48)this.hit(f,11*this.power,a);
      }
    }else if(c.key==='rain'){
      c.targets=c.targets.filter(f=>f.hp>0&&f.wake<=0&&dist(p,f)<680);
      if(c.targets.length<5){
        const candidates=this.foes.filter(f=>f.hp>0&&f.wake<=0&&dist(p,f)<570&&!c.targets.includes(f));
        candidates.sort((a,b)=>dist(a,p)-dist(b,p));
        c.targets.push(...candidates.slice(0,5-c.targets.length));
      }
      if(tick){
        c.next+=.45;
        for(const f of c.targets)this.hit(f,20*this.power,Math.PI/2,0,'rain');
        if(c.targets.length)this.signal('arrows');
      }
    }
    c.next-=dt;c.left-=dt;
    if(c.left<1e-8&&(c.key==='aegis'||c.key==='vortex')){
      const shield=c.key==='aegis',radius=shield?286:232;
      const damage=shield?48+12*c.stored:36;
      for(const f of this.foes)if(dist(p,f)<radius+f.r){
        this.hit(f,damage*this.power,towards(p,f),shield?630:1060,'blast');
      }
      this.emit('pulse',p,.43,{radius,color:this.arm.color});
      this.emit('burst',p,.33,{color:this.arm.color});
      this.shake=5;this.signal('release');
    }
    // Include loot from the final hit.
    for(const g of this.drops)if(dist(p,g)<430)g.pulled=true;
    if(c.left<1e-8)this.cast=null;
  }
  orbits(){
    const n=this.stats.orbit;
    return Array.from({length:n},(_,i)=>along(this.player,this.time*3.75+tau*i/n,93));
  }
  move(dt,input){
    const p=this.player;
    const {x=0,y=0,attack=false,aim}=input, length=Math.max(1,Math.hypot(x,y));
    this.dashCD=Math.max(0,this.dashCD-dt);
    this.abilityCD=Math.max(0,this.abilityCD-dt);
    this.attackCD=Math.max(0,this.attackCD-dt);
    this.guardCD=Math.max(0,this.guardCD-dt);
    this.aiming=false;
    if(this.attack&&(this.attack.left-=dt)<=0)this.attack=null;
    p.immune=Math.max(0,p.immune-dt);
    p.wallCD-=dt;
    if(p.recoil>0){this.recoilStep(p,dt);return}
    if(this.tentacles.grip||this.tentacles.flight){this.tentacles.carry(this,dt);return}
    if(this.dashTime>0){this.dashStep(dt);return}
    p.vx+=(x/length*this.arm.speed-p.vx)*Math.min(1,dt*20);
    p.vy+=(y/length*this.arm.speed-p.vy)*Math.min(1,dt*20);
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    const target=this.nearest(p,this.reach*(attack?1.48:1)-3);
    const dir=aim??(target&&attack?towards(p,target):x||y?Math.atan2(y,x):target?towards(p,target):p.dir);
    if(!attack)this.waitRelease=false;
    if(attack&&!this.waitRelease){
      this.focusAngle=dir;
      p.face=Math.cos(dir)<0?-1:1;
      if(this.focus<.62&&this.focus+dt>=.62)this.signal('ready');
      this.focus+=dt;
      if(this.focus<1.45)return;
      this.waitRelease=true;
    }
    if(this.focus){
      if(this.attackCD<=.1||this.focus>=.62)this.strike(this.focus?this.focusAngle:dir,this.focus>=.62);
      this.focus=0;
    }else if(input.fire){
      this.aiming=true;p.dir=dir;p.face=Math.cos(dir)<0?-1:1;
      if(this.attackCD<=0){
        if(this.weapon<2&&target&&Math.cos(dir-towards(p,target))>.5)this.strike(dir);
        else{
          this.volleyAt(dir);
          this.attackCD=[.19,.32,.36,.21][this.weapon]/(1+this.stats.rapid*.24);
        }
      }
    }else if(target&&this.attackCD<=0){
      this.strike(towards(p,target));
    }else if(!this.attack&&Math.abs(x)>.1)p.face=x<0?-1:1;
    for(const orb of this.orbits())for(const f of this.foes){
      if(f.hitCD<=0&&dist(orb,f)<f.r+15){
        this.hit(f,16*this.power,towards(orb,f),70);f.hitCD=.28;
      }
    }
  }
  shoot(f,a,speed,spin=0,style='ember'){
    this.bullets.push({sourceEnemy:f,...along(f,a,f.r*.67),vx:speed*Math.cos(a),vy:speed*Math.sin(a),life:4.4,spin,style});
  }
  think(f,dt){
    const p=this.player,d=dist(f,p),a=towards(f,p),king=f.type==='king';
    if(f.hp<=0)return;
    if(f.wake>0){
      f.wake-=dt;
      if(f.wake<=0)this.enemySound('enemyRise',f);
      return;
    }
    f.open=Math.max(0,f.open-dt);f.guardHint-=dt;
    if(f.recoil>0){this.recoilStep(f,dt);return}
    const hunter=f.type==='hunter';
    if(f.wind<=0&&f.rush<=0&&f.open===0){
      const delta=Math.atan2(Math.sin(a-f.face),Math.cos(a-f.face));
      f.face+=clamp(delta,-1.82*dt,1.82*dt);
    }
    // Far from the player, swim against the radial motion of the dive.
    // Keep the usual attack speed and knockback once within striking range.
    const expansion=Math.LN2*this.baseSpeed/100;
    const range=Math.min(190,.64*f.speed/expansion);
    if(d>range&&f.rush<=0&&Math.hypot(f.dx,f.dy)<100){
      const drift=(d-range)*expansion;
      Object.assign(f,along(f,a,dt*drift));
    }
    if(king&&f.hp<=f.max*.48&&!f.angry){
      f.angry=true;f.cd=.5;
      this.announce(this.region.boss+' enraged','Watch for the next volley',1.8);
      this.signal('boss');
    }
    f.cd-=dt;
    if(f.rush>0){
      f.rush-=dt;
      Object.assign(f,along(f,f.dir,dt*(king?590:535)));
      if(f.rush<=0){f.cd=king?1.15:1.9;f.open=1.02}
    }else if(f.wind>0){
      if(f.wind>.37&&!f.charge&&!hunter)f.dir=a;
      f.wind-=dt;
      if(f.wind<=0){
        this.enemySound(f.charge?'enemyRush':'enemyCast',f);
        if(f.charge){
          f.rush=king?.49:.42;
        }else if(hunter){
          for(const speed of [425,305,226])this.shoot(f,f.dir,speed,0,'needle');
          f.cd=1.66;
        }else if(king){
          bossVolley(this,f);
        }else{
          const watcher=f.type==='watcher',n=watcher?6:3;
          for(let j=0;j<n;j++){
            const dir=f.dir+(watcher?j*tau/6:(j-1)*.25);
            const speed=watcher?181:219;
            if(this.variant===1)this.shoot(f,dir,speed,(j%2?1:-1)*.39,'ice');
            else if(this.variant===2){
              this.shoot(f,dir,speed,0,'sun');this.shoot(f,dir,104,0,'sun');
            }else this.shoot(f,dir,speed);
          }
          f.cd=watcher?2.18:1.84;
        }
        if(!f.charge)f.open=king?.72:.84;
        if(f.elite){
          for(let j=0;j<8;j++)this.shoot(f,f.dir+(j+.5)*tau/8,125,.36,'sun');
        }
      }
    }else{
      const mage=f.type==='mage',watcher=f.type==='watcher';
      if(f.type==='bat'){
        const sway=.38*Math.sin(f.phase+this.time*3.4);
        Object.assign(f,along(f,a+sway,dt*f.speed));
      }else if(f.cd<=0&&d<(hunter?550:mage?470:king?455:345)){
        f.wind=hunter?.86:king||watcher?.75:.63;
        f.charge=f.type==='ram'||(king&&f.variant!==1&&++f.pattern%3===0);
        f.dir=hunter?Math.atan2(p.y+.22*p.vy-f.y,p.x+.22*p.vx-f.x):a;
        if(f.charge||hunter||king)this.enemySound(f.charge?'enemyRoar':'enemyAim',f);
      }else{
        const gap=hunter?294:mage?201:king?134:watcher?167:0;
        Object.assign(f,along(f,a,f.speed*dt*clamp((d-gap)/65,-.85,1)));
        if(mage||king||watcher||hunter)Object.assign(f,along(f,a+Math.PI/2,dt*(hunter?-73:watcher?92:36)));
      }
    }
    f.x+=dt*f.dx; f.y+=dt*f.dy;
    const drag=Math.exp(-6*dt);
    f.dx*=drag;f.dy*=drag;
  }
  // A targeting ring tracks the player's course, then locks onto the
  // terrain. Its explosion hurts both sides, even through a guard.
  bombard(dt){
    const p=this.player;
    if(!this.mark){
      this.markCD-=dt;
      if(this.markCD>0||this.depth<235||this.tentacles.grip||this.tentacles.flight)return;
      const caster=this.foes.find(f=>f.hp>0&&f.wake<=0&&(f.elite||f.type==='hunter'||f.type==='king')&&dist(p,f)<500);
      if(!caster)return;
      this.mark={...copy(p),left:1.14,r:74};
      if(this.firstMark){
        this.firstMark=false;
        this.announce('Red rings hit both sides','Bait the blast, then dodge out',2.55);
      }
    }
    const m=this.mark;
    if(m.left>.57){
      const lead=.46;
      m.x=p.x+lead*p.vx;m.y=p.y+lead*p.vy;
      if(m.left-dt<=.57)this.signal('lock');
    }
    m.left-=dt;
    if(m.left>0)return;
    this.mark=null;this.markCD=this.boss?4.25:7.3;
    this.emit('pulse',m,.37,{color:'#ff476c',radius:m.r});
    this.emit('burst',m,.43,{color:'#ff9657'});
    this.signal('break');
    if(dist(p,m)<m.r+p.r)this.hurt(false,true);
    let caught=false;
    for(const f of this.foes){
      if(f.hp<=0||f.wake>0||dist(m,f)>=m.r+f.r)continue;
      this.hit(f,f.max*(f.type==='king'?.105:.65),towards(m,f),540,'blast');
      caught=true;
    }
    if(caught){
      this.baits++;
      this.emit('label',m,.68,{text:'Crossfire!',color:'#ffd768'});
    }
  }
  projectiles(dt,hostileDT){
    const p=this.player;
    for(const s of this.shots){
      s.life-=dt;
      Object.assign(s,along(s,s.angle,s.speed*dt));
      for(const f of this.foes){
        if(f.wake>0||f.hp<=0||s.hits.has(f)||dist(s,f)>f.r+8)continue;
        this.hit(f,s.damage,s.angle,s.id===0?116:32,s.charged?'charged':'normal');s.hits.add(f);
        if(s.id===1)this.lanceArc(f);
        if(--s.pierce<=0){s.life=0;break}
      }
    }
    this.shots=this.shots.filter(s=>s.life>0);
    for(const b of this.bullets){
      if(b.spin){
        const c=Math.cos(b.spin*hostileDT),s=Math.sin(b.spin*hostileDT);
        [b.vx,b.vy]=[b.vx*c-b.vy*s,b.vx*s+b.vy*c];
      }
      b.x+=b.vx*hostileDT;b.y+=b.vy*hostileDT;b.life-=hostileDT;
      if(this.dashTime>.045&&dist(p,b)<32){this.parry(b.sourceEnemy);b.life=0}
      else if(dist(p,b)<19){this.hurt();b.life=0}
    }
    this.bullets=this.bullets.filter(b=>b.life>0);
    for(const b of this.discs){
      b.age+=dt;
      if(b.age>=(b.charged?.66:.46)&&!b.back){b.back=true;b.hits.clear()}
      if(b.back)b.angle=towards(b,p);
      Object.assign(b,along(b,b.angle,(b.back?815:685)*dt));
      for(const f of this.foes){
        if(f.wake<=0&&!b.hits.has(f)&&dist(b,f)<f.r+19){
          const scale=b.back&&this.tier>=2?1.5:1;
          this.hit(f,arms[2].damage*this.power*scale,b.angle,35,b.charged||(b.back&&this.tier>=4)?'charged':'normal');
          b.hits.add(f);
        }
      }
    }
    this.discs=this.discs.filter(b=>b.age<2&&(!b.back||dist(p,b)>15));
  }
  collect(dt){
    const p=this.player;
    for(const g of this.drops){
      const d=dist(p,g);
      if(d<103||(g.slot==null&&!g.heal&&(g.life<8||d>this.short*.68)))g.pulled=true;
      if(g.pulled){
        Object.assign(g,along(g,towards(g,p),Math.min(d,dt*Math.max(575,1.3*d))));
      }
      g.life-=dt;
      if(d<25){
        this.xp+=g.value;g.life=0;
        if(g.slot!=null){
          this.gear[g.slot]++;
          if(g.boss){
            this.gear[g.extra]++;
            this.potions=Math.min(2,this.potions+1);
          }
          // A simultaneous accessory still appears in the HUD. Keep the weapon perk readable.
          if(g.slot===0||this.lootSlot!==0||this.lootTime<=0){
            this.lootSlot=g.slot;this.lootTime=2.7;
          }
          this.emit('burst',p,.42,{color:g.slot===0?this.arm.color:treasures[g.slot].color});
          this.signal(g.slot===0?'equip':'loot');
          continue;
        }
        if(g.heal&&p.hp<p.hpMax){
          p.hp++;this.emit('label',p,.85,{text:'+1 HP',color:'#ff98b4'});
          this.signal('heal');
        }else this.signal('gem');
      }
    }
    this.drops=this.drops.filter(g=>g.life>0);
    // Give the player the full window to dodge. Bank any earned upgrade
    // until the strike, throw and subsequent rebound have resolved.
    const hazard=this.tentacles;
    if(hazard.grip||hazard.flight||p.recoil>0||p.wallCD>1||this.dashTime>0)return;
    if(this.cast||this.mark||hazard.arms.some(a=>a.aim&&!a.retreat))return;
    if(this.xp>=this.goal&&this.state==='play'){
      this.xp-=this.goal;
      this.level++;this.goal=Math.min(55,4+3*(this.level-1));
      const pool=upgrades.filter(u=>this.stats[u.key]<u.max);
      this.choices=[];
      while(pool.length&&this.choices.length<3){
        const [item]=pool.splice(Math.floor(this.random()*pool.length),1);
        if(item.key==='skill'){
          const before=Number(this.abilityDelay.toFixed(1)),after=Number(this.recharge(this.stats.skill+1).toFixed(1));
          this.choices.push({...item,text:'Reduce the cooldown of '+this.ability.name+' from '+before+'s to '+after+'s.'});
        }else this.choices.push(item);
      }
      if(this.choices.length){
        this.state='draft';this.signal('level');
      }else{
        this.stats.power++;p.hp=Math.min(p.hp+1,p.hpMax);
        this.emit('label',p,.85,{text:'Level '+this.level+'  +20% power',color:'#ffdc64'});
        this.signal('level');
      }
    }
  }
  choose(i){
    if(this.state!=='draft'||!this.choices[i])return;
    const key=this.choices[i].key,p=this.player;
    const delay=this.abilityDelay;
    this.stats[key]++;
    if(key==='skill')this.abilityCD*=this.abilityDelay/delay;
    if(key==='heart'){p.hpMax++;p.hp++}
    p.immune=Math.max(p.immune,1);
    this.state='play';
    this.signal('select');
  }
  step(dt,input={}){
    if(this.state!=='play')return;
    if(this.freeze>0){this.freeze-=dt;return}
    this.time+=dt;
    this.messageTime-=dt;
    this.lootTime-=dt;
    this.burst=Math.max(0,this.burst-dt);
    this.boost=!!input.boost||this.burst>0;
    this.counter=Math.max(0,this.counter-dt);
    this.shake=Math.max(0,this.shake-dt*28);
    this.flash=Math.max(0,this.flash-dt);
    this.slow=Math.max(0,this.slow-dt);
    const enemyDT=dt*(this.slow>0?.19:this.focus>.12?.34:1);
    // Charging slows the monsters only. A dive or a class ability always
    // advances real terrain depth, even during the slowdown after a hit.
    const charging=input.attack&&!this.waitRelease&&this.player.recoil<=0&&this.dashTime<=0&&
      !this.tentacles.grip&&!this.tentacles.flight;
    const rate=this.zoomRate(charging);
    const advance=dt*this.zoomSpeed(rate)/100;
    const air=enemyDT*this.baseSpeed/100;
    this.zoom+=advance;
    this.theme=themeAt(this.depth);
    this.scaleWorld(2**advance,2**air);
    for(const fx of this.effects)fx.left-=dt;
    this.effects=this.effects.filter(fx=>fx.left>0);
    this.reef.update(this.short,this.depth,this.player);
    this.waveStep(enemyDT);
    const p=this.player,before=copy(p);
    this.tentacles.step(this,enemyDT);
    this.move(dt,input);
    this.rebound(p,before);
    this.abilityStep(dt,input.aim);
    for(let i=0;i<this.foes.length;i++){
      const f=this.foes[i];
      f.blink-=dt;f.hitCD-=dt;f.wallCD-=enemyDT;f.start=copy(f);
      this.think(f,enemyDT);
      for(let j=0;j<i;j++){
        const other=this.foes[j],d=dist(f,other),r=f.r+other.r;
        if(d>=r||!d)continue;
        const dx=(f.x-other.x)*(r-d)*.24/d,dy=(f.y-other.y)*(r-d)*.24/d;
        f.x+=dx;f.y+=dy;other.x-=dx;other.y-=dy;
      }
    }
    for(const f of this.foes){
      if(f.hp<=0)continue;
      if(this.cast?.key==='rain'&&this.cast.targets.includes(f)&&f.recoil<=0){
        const hold=f.type==='king'?.6:1;
        f.x+=(f.start.x-f.x)*hold;f.y+=(f.start.y-f.y)*hold;
      }
      this.rebound(f,f.start);
      if(f.wake<=0&&f.hp>0&&dist(f,p)<f.r+13)this.hurt(false,f.rush>0);
    }
    this.projectiles(dt,enemyDT);
    this.bombard(enemyDT);
    if(this.state==='play'&&this.boss?.hp<=0)this.clearBoss(this.boss);
    this.foes=this.foes.filter(f=>f.hp>0);
    for(const f of this.foes){
      if(dist(f,p)>Math.max(this.w,this.h)*1.2||
         (f.type==='king'&&(Math.abs(p.x-f.x)>.73*this.w||Math.abs(p.y-f.y)>.73*this.h))){
        Object.assign(f,this.gate(f.type));this.emerge(f,.98);
      }
    }
    this.collect(dt);
  }
}
