// Sustained voices and a slow score leave room for the combat cues.
class Sound {
  constructor(muted){
    this.muted=muted;
    this.beat=0;this.next=0;this.last=new Map();
  }
  start(){
    if(this.muted)return;
    try{
      if(!this.ctx){
        const ctx=this.ctx=new AudioContext();
        this.master=ctx.createGain();
        this.master.gain.value=.26;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-16;limiter.knee.value=14;limiter.ratio.value=6;
        limiter.attack.value=.004;limiter.release.value=.24;
        this.master.connect(limiter);limiter.connect(ctx.destination);
        const noise=this.noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.65),ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{this.muted=true}
  }
  toggle(){
    this.muted=!this.muted;
    this.start();
    if(this.ctx)this.master.gain.setTargetAtTime(this.muted?0:.26,this.ctx.currentTime,.025);
    this.play('select');
  }
  note(f,hz,duration,volume,type='sine',delay=0){
    const ctx=this.ctx,now=ctx.currentTime+delay+.004,amp=ctx.createGain();
    const tone=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
    if(type==='noise'){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.Q.value=-4;
      filter.frequency.setValueAtTime(f,now);
      filter.frequency.exponentialRampToValueAtTime(hz,now+duration);
      tone.buffer=this.noise;tone.connect(filter);filter.connect(amp);
    }else{
      tone.type=type;
      tone.frequency.setValueAtTime(f,now);
      tone.frequency.exponentialRampToValueAtTime(hz,now+duration);
      tone.connect(amp);
    }
    const attack=Math.min(.22,duration*.21);
    amp.gain.setValueAtTime(0,now);
    amp.gain.linearRampToValueAtTime(volume,now+attack);
    amp.gain.exponentialRampToValueAtTime(.00005,now+duration-.02);
    amp.gain.linearRampToValueAtTime(0,now+duration);
    amp.connect(this.master);tone.start(now);tone.stop(now+duration+.01);
  }
  music(wave,theme){
    if(!this.ctx||this.muted)return;
    const now=this.ctx.currentTime;
    if(now<this.next-.12)return;
    if(now>this.next+.1)this.next=now;
    const i=this.beat++,delay=Math.max(0,this.next-now);
    const root=[73.42,58.27,87.31,65.41][(i>>3)%4];
    const rate=wave===4?.32:.44;
    if(i%4===0){
      this.note(root,root,2.7,.17,'sine',delay);
      this.note(root*1.5,root*1.5,2.2,.08,'sine',delay);
    }
    const n=root*[3,4,6,8,6,4,5,4][i%8];
    this.note(n,n,1.3,.075,'sine',delay);
    if(i%2===0)this.note(n*2,n*2,1.75,.053*theme.ice,'sine',delay+.16);
    if(i%2===1)this.note(n/2,n/2,1.25,.055*theme.gold,'triangle',delay+.12);
    this.next+=rate;
  }
  play(event){
    if(!this.ctx||this.muted||event==='gem'||event==='fire')return;
    const now=this.ctx.currentTime;
    if(now-(this.last.get(event)??-1)<.20)return;
    this.last.set(event,now);
    const n=this.note.bind(this);
    switch(event){
      case 'parry':n(659,659,.4,.19);n(988,988,.52,.13,'sine',.045);break;
      case 'block':n(560,420,.36,.12);break;
      case 'heal':n(440,660,.5,.15);n(660,880,.5,.09,'sine',.12);break;
      case 'loot':[494,659,988].forEach((f,i)=>n(f,f,.5,.10,'sine',i*.085));break;
      case 'abyss':n(103,56,1.45,.26,'triangle');n(211,82,1.3,.13,'sine',.12);break;
      case 'lash':n(1030,370,.34,.2,'noise');break;
      case 'snare':n(196,98,.65,.22,'triangle');n(860,150,.4,.2,'noise');break;
      case 'fling':n(160,620,.45,.16);n(320,2450,.5,.23,'noise');break;
      case 'ready':n(494,660,.32,.12);break;
      case 'charged':n(280,130,.45,.18);n(1600,450,.36,.19,'noise');break;
      case 'swing':case 'throw':case 'strike':
        n(2200,400,.22,.12,'noise');
        if(event==='strike')n(295,245,.21,.065);
        break;
      case 'dash':n(360,1700,.28,.21,'noise');break;
      case 'break':n(320,125,.45,.14,'triangle');break;
      case 'nova':
        n(1430,225,.52,.24,'noise');
        [294,440,587].forEach((f,i)=>n(f,f*.99,.68,.14,'sine',i*.055));
        break;
      case 'crash':n(189,66,.44,.24,'triangle');n(1540,110,.41,.25,'noise');break;
      case 'hurt':n(185,74,.34,.19,'triangle');n(830,150,.31,.2,'noise');break;
      case 'level':case 'won':case 'start':case 'wave':
        (event==='won'?[294,370,440,587,740,880]:[440,587,880]).forEach((f,i)=>n(f,f,.59,.12,'sine',i*.092));
        break;
      case 'lost':case 'boss':
        [220,196,165,110].forEach((f,i)=>n(f,f*.91,.86,.12,'triangle',i*.19));
        break;
      case 'select':case 'swap':n(550,660,.22,.09);
    }
  }
}
