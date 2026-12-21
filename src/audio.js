// Coalesce dense sounds by action. A ring of bullets is a single cast.
const cueGap={fire:.125,gem:.19,enemyRise:.38,enemyHit:.095,enemyGuard:.18,
  enemyDeath:.15,enemyCast:.22,enemyBreak:.18,enemyAim:.4,enemyRoar:.38,enemyRush:.25};
const masterVolume=.28;
const soundGroups={fire:'Shots',gem:'Gems',enemy:'Enemies',music:'Music'};

class Sound {
  constructor(muted){
    this.muted=muted;this.off=new Set();
    this.beat=0;this.next=0;this.last=new Map();
    this.chime=0;this.shot=0;this.call=0;
    this.burstAt=-1;this.burstSize=0;
  }
  start(){
    if(this.muted)return;
    try{
      if(!this.ctx){
        const ctx=this.ctx=new AudioContext();
        this.master=ctx.createGain();
        this.master.gain.value=masterVolume;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-18;limiter.knee.value=14;limiter.ratio.value=6;
        limiter.attack.value=.002;limiter.release.value=.24;
        // Soften high-frequency transients when several impacts land together.
        const soften=ctx.createBiquadFilter();
        soften.type='lowpass';soften.frequency.value=3200;soften.Q.value=-4;
        this.master.connect(soften);soften.connect(limiter);limiter.connect(ctx.destination);
        const noise=this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.4),ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{this.muted=true}
  }
  toggle(){
    this.muted=!this.muted;
    this.start();
    if(this.ctx)this.master.gain.setTargetAtTime(this.muted?0:masterVolume,this.ctx.currentTime,.018);
    this.play('select');
  }
  note(f,hz,duration,volume,type='sine',delay=0,pan=0){
    if(!volume)return;
    const ctx=this.ctx,now=ctx.currentTime+delay+.004,amp=ctx.createGain();
    const tone=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
    // Keep single cues clear and control peaks when many voices start together.
    if(ctx.currentTime-this.burstAt>.04){this.burstAt=ctx.currentTime;this.burstSize=0}
    volume*=Math.min(1,Math.sqrt(3/++this.burstSize));
    if(type==='noise'){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.Q.value=-2;
      filter.frequency.setValueAtTime(f,now);
      filter.frequency.exponentialRampToValueAtTime(hz,now+duration);
      tone.buffer=this.noise;tone.connect(filter);filter.connect(amp);
    }else{
      tone.type=type;
      tone.frequency.setValueAtTime(f,now);
      tone.frequency.exponentialRampToValueAtTime(hz,now+duration);
      tone.connect(amp);
    }
    // Smooth both ends, including the short repeating notes.
    const attack=duration>=1?duration*.08:Math.min(.036,Math.max(.013,duration*.105));
    amp.gain.setValueAtTime(0,now);
    amp.gain.linearRampToValueAtTime(volume,now+attack);
    amp.gain.exponentialRampToValueAtTime(volume*.38,now+duration*.32);
    amp.gain.exponentialRampToValueAtTime(.00005,now+duration-.012);
    amp.gain.linearRampToValueAtTime(0,now+duration);
    if(pan&&ctx.createStereoPanner){
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=pan;amp.connect(stereo);stereo.connect(this.master);
    }else amp.connect(this.master);
    // Give overlapping bursts different noise so they don't stack in phase.
    if(type==='noise')tone.start(now,Math.random()*.65);
    else tone.start(now);
    tone.stop(now+duration+.01);
  }
  music(wave,theme){
    if(!this.ctx||this.muted||this.off.has('music'))return;
    const now=this.ctx.currentTime;
    if(now<this.next-.12)return;
    if(now>this.next+.1)this.next=now;
    const i=this.beat++,delay=Math.max(0,this.next-now);
    const root=[73.42,58.27,87.31,65.41][(i>>3)%4];
    const rate=wave===4?.32:.44;
    if(i%4===0){
      this.note(root,root,2.7,.115,'sine',delay);
      this.note(root*1.5,root*1.5,2.2,.06,'sine',delay);
    }
    const n=root*[3,4,6,8,6,4,5,4][i%8];
    this.note(n,n,1.3,.064,'triangle',delay);
    if(i%2===0)this.note(n*2,n*2,1.75,.048*theme.ice,'sine',delay+.16);
    if(i%2===1)this.note(n/2,n/2,1.25,.046*theme.gold,'triangle',delay+.12);
    this.next+=rate;
  }
  enemy(event,{type,variant,elite,pan,volume}){
    const base={bat:520,ram:122,mage:338,hunter:425,watcher:242,king:[100,298,154][variant]??100}[type];
    const pitch=base*(elite?.82:1)*[1,.91,1.065,.965][this.call++%4];
    const n=(f,h,d,v,t='triangle',delay=0)=>this.note(f,h,d,v*volume,t,delay,pan);
    switch(event){
      case 'enemyRise':
        if(type==='bat'){
          n(2600,460,.24,.18,'noise');n(2100,380,.23,.17,'noise',.093);
          n(pitch*1.36,pitch*2.2,.21,.116,'sine',.06);
        }else{
          n(pitch*.58,pitch*1.34,.45,.145);n(360,2100,.39,.15,'noise');
          if(elite||type==='king')n(pitch*.8,pitch*1.8,.57,.16,'triangle',.08);
        }
        break;
      case 'enemyRoar':
        n(85,228,.58,.205);n(138,311,.51,.115,'triangle',.044);n(510,1490,.54,.28,'noise');break;
      case 'enemyRush':
        n(2450,290,.36,.29,'noise');n(265,69,.43,.2);break;
      case 'enemyAim':
        n(pitch,pitch*2,.55,.135,'sine');n(pitch*1.5,pitch*3,.41,.116,'sine',.14);break;
      case 'enemyCast':
        if(type==='hunter'){
          for(let i=0;i<3;i++)n(2800,550,.21,.16,'noise',i*.056);
          n(965,368,.29,.13);
        }else if(type==='watcher'){
          n(440,220,.41,.145);n(660,330,.38,.09,'sine',.06);
        }else if(type==='king'){
          n(pitch*2,pitch*.55,.64,.22);n(pitch*3,pitch,.48,.14,'triangle',.07);
          n(2500,290,.44,.3,'noise');
        }else{
          n(pitch*1.6,pitch*.72,.33,.13,'sine');n(1500,340,.29,.13,'noise');
        }
        break;
      case 'enemyGuard':
        n(781,736,.25,.13,'sine');n(1173,1104,.25,.07,'sine');break;
      case 'enemyBreak':
        n(3100,420,.38,.25,'noise');n(880,660,.38,.155,'sine');n(1320,990,.4,.09,'sine',.045);break;
      case 'enemyHit':
        n(1810,345,.16,.19,'noise');n(pitch,pitch*.52,.205,.145);break;
      case 'enemyDeath':
        n(pitch*1.23,pitch*.24,.39,.175);n(pitch*.92,pitch*.29,.32,.11,'sine',.056);
        n(1430,175,.38,.19,'noise');break;
    }
  }
  play(event,source){
    if(!this.ctx||this.muted)return;
    const enemy=event.startsWith('enemy');
    if(this.off.has(enemy?'enemy':event))return;
    const now=this.ctx.currentTime;
    const key=enemy&&source.type==='king'?'boss'+event:event;
    if(now-(this.last.get(key)??-1)<(cueGap[event]??.16))return;
    this.last.set(key,now);
    if(enemy)return this.enemy(event,source);
    const n=this.note.bind(this);
    switch(event){
      case 'fire':{
        const pitch=[532,742,393,440][source??0]*[1,1.055,.943][this.shot++%3];
        if(source===3){
          n(pitch,pitch*.92,.2,.055,'triangle');
          n(pitch*2,pitch*1.91,.15,.031);
          n(3400,660,.21,.124,'noise');
        }else{
          n(pitch,pitch*.62,.17,.076,'triangle');
          n(2700,420,.18,.14,'noise');
        }
        break;
      }
      case 'gem':{
        const f=[784,988,1175,988][this.chime++%4];
        n(f,f*1.046,.245,.08);n(f*1.5,f*1.5,.225,.035,'sine',.035);break;
      }
      case 'lock':n(392,392,.22,.14);n(784,784,.24,.13,'triangle',.1);break;
      case 'parry':n(659,659,.38,.19);n(988,988,.48,.13,'sine',.045);break;
      case 'block':n(560,260,.32,.19,'triangle');n(1318,1175,.34,.085);break;
      case 'heal':n(440,880,.33,.19);n(660,1320,.36,.11,'triangle',.09);break;
      case 'equip':case 'loot':
        if(event==='equip'){n(3500,400,.37,.27,'noise');n(220,440,.36,.15,'triangle')}
        [659,988,1318,1661].forEach((f,i)=>n(f,f,.36,.108,'triangle',i*.079));break;
      case 'abyss':
        n(92,39,1.25,.26,'triangle');n(211,63,1.1,.22,'triangle',.12);
        n(315,82,.45,.36,'noise');break;
      case 'lash':n(1100,225,.32,.25,'noise');n(220,640,.22,.11,'triangle');break;
      case 'snare':
        n(130,41,.56,.33,'triangle');n(860,80,.36,.31,'noise');
        [280,220,120].forEach((hz,i)=>n(hz,hz*.48,.18,.12,'sine',i*.075));break;
      case 'fling':n(115,820,.36,.22,'triangle');n(330,4900,.4,.33,'noise');break;
      case 'ready':n(660,1320,.29,.14);break;
      case 'charged':n(170,42,.4,.32,'triangle');n(1200,400,.28,.11);break;
      case 'throw':n(490,207,.4,.13,'triangle');n(2410,330,.36,.19,'noise');break;
      case 'swing':case 'strike':
        n(4750,310,.19,.24,'noise');n(source===1?870:695,152,.18,.12,'triangle');
        if(event==='strike'){n(200,49,.26,.26,'triangle');n(1550,1200,.22,.057)}
        break;
      case 'dash':n(370,1660,.26,.29,'noise');n(110,680,.23,.128,'triangle');break;
      case 'break':n(250,55,.45,.25,'triangle');n(3060,252,.36,.23,'noise');break;
      case 'aegis':
        [330,494,660].forEach((f,i)=>n(f*.8,f,.82,.115,'sine',i*.06));
        n(180,180,1.8,.12,'triangle');break;
      case 'absorb':n(520,880,.22,.096,'sine');break;
      case 'beam':
        n(110,440,1.6,.14,'triangle');n(440,660,1.55,.1);
        for(let i=0;i<4;i++)n(2600,720,.44,.185,'noise',i*.37);break;
      case 'vortex':
        for(let i=0;i<4;i++){
          n(400,1600,.46,.2,'noise',i*.37);n(155+i*36,365+i*36,.52,.11,'triangle',i*.37);
        }
        break;
      case 'rain':
        [880,1108,1318].forEach((f,i)=>n(f,f*.97,.6,.087,'sine',i*.079));break;
      case 'arrows':n(2750,440,.32,.18,'noise');n(1180,590,.35,.068);break;
      case 'release':
        n(320,33,.68,.36,'triangle');n(3200,225,.43,.31,'noise');
        [294,440,587,880].forEach((f,i)=>n(f,f*.99,.64,.14,'triangle',i*.05));
        break;
      case 'crash':n(250,45,.44,.32,'triangle');n(4400,120,.36,.3,'noise');break;
      case 'hurt':n(185,51,.36,.22,'triangle');n(780,60,.31,.4,'noise');break;
      case 'level':case 'won':case 'start':case 'wave':
        (event==='won'?[294,370,440,587,740,880,1175]:[440,587,880,1175]).forEach((f,i)=>n(f,f,.44,.126,'triangle',i*.086));
        break;
      case 'lost':case 'boss':
        [220,196,165,110,55].forEach((f,i)=>n(f,f*.84,.78,.15,'triangle',i*.17));
        break;
      case 'select':n(587,880,.17,.105,'triangle');
    }
  }
}
