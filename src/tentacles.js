// Arms reach in from the open side of the dive. Their tips, targets and
// the point on the reef all share the camera's moving complex plane.
class Tentacles {
  constructor(){
    this.arms=[];
    this.edge=null;
    this.grip=null;
    this.flight=null;
    this.scan=0;this.rest=0;this.exposure=0;this.next=0;
    this.count=0;this.throws=0;this.tint=0;
  }
  scale(p,factor){
    if(this.edge)magnify(this.edge,p,factor);
    for(const arm of this.arms){
      if(arm.tip)magnify(arm.tip,p,factor);
      if(arm.aim)magnify(arm.aim,p,factor);
      if(arm.miss)magnify(arm.miss,p,factor);
    }
    if(this.flight)magnify(this.flight.to,p,factor);
  }
  retire(){
    for(const arm of this.arms)if(arm!==this.grip)arm.retreat=true;
  }
  catchKnight(b,arm){
    const p=b.player;
    this.grip=arm;this.hold=.64;
    this.retire();
    this.count=0;this.exposure=0;
    p.vx=p.vy=b.focus=0;b.attack=null;
    b.emit('burst',p,.34,{color:'#eb65ff'});
    b.signal('snare');
  }
  release(b){
    const p=b.player;
    this.edge=b.reef.nearestWall(p,this.edge);
    this.flight={to:copy(this.edge),left:clamp(dist(this.edge,p)/970,.5,1.18)};
    this.throws++;this.rest=1.2;
    p.dir=towards(p,this.edge);p.face=Math.cos(p.dir)<0?-1:1;
    this.grip=null;this.retire();
    b.signal('fling');
    b.emit('pulse',p,.32,{color:'#ff90ed',radius:107});
  }
  // The regular movement sweep handles the impact. No damage originates here.
  carry(b,dt){
    const p=b.player;
    if(this.grip){
      this.hold-=dt;
      const pull=Math.sin(Math.PI*clamp(1-this.hold/.64,0,1));
      Object.assign(p,along(p,towards(this.edge,p),145*pull*dt));
      this.grip.tip=copy(p);
      if(this.hold<=0)this.release(b);
    }else if(this.flight){
      const f=this.flight,k=Math.min(dt/f.left,1);
      b.emit('echo',p,.18,{face:p.face,thrown:true});
      p.x+=(f.to.x-p.x)*k;p.y+=(f.to.y-p.y)*k;
      f.left-=dt;
      if(f.left<=0)this.flight=null;
    }
  }
  step(b,dt){
    const p=b.player;
    this.scan-=dt;this.rest-=dt;this.next-=dt;
    if(this.scan<=0){
      this.edge=b.reef.nearestWall(p,this.edge);
      this.scan=.135;
    }
    const distance=dist(p,this.edge)/b.short;
    const deep=!this.grip&&!this.flight&&this.rest<=0&&p.recoil<=0&&distance>(this.count?.375:.415);
    if(deep){
      if(!this.count){
        b.signal('abyss');
        this.bearing=towards(this.edge,p)+.29;
      }
      this.exposure+=dt;
      // Distance brings in more arms quickly. Circling just outside the
      // boundary also becomes dangerous if the player lingers.
      this.count=clamp(1+Math.floor((distance-.415)/.145+this.exposure/3.2),1,5);
      const active=this.arms.filter(a=>!a.retreat);
      if(active.length<this.count&&this.next<=0){
        const index=active.length;
        const a=this.bearing+[0,1.26,-1.26,2.49,-2.49][index];
        this.arms.push({a,index,age:0,reach:1.74-index*.15,
          side:index%2?-1:1,fade:1,tip:copy(p)});
        this.next=.21;
      }
      for(let i=this.count;i<active.length;i++)active[i].retreat=true;
    }else{
      this.exposure=this.count=0;
      this.retire();
    }
    this.tint=clamp(this.tint+dt*(deep||this.grip?2:-2.8),0,1);
    for(const arm of this.arms){
      if(arm===this.grip)continue;
      if(arm.retreat){
        arm.fade-=dt*2.8;
        arm.tip=along(arm.tip,arm.a,dt*870);
        continue;
      }
      arm.age+=dt;
      const a=arm.a,wind=arm.age-arm.reach;
      if(wind<0){
        const f=1-(1-arm.age/arm.reach)**2;
        const outer=.52*Math.min(b.w/Math.abs(Math.cos(a)),b.h/Math.abs(Math.sin(a)))+130;
        const reach=(arm.miss?b.short*.34:outer)*(1-f)+f*b.short*(.22+.027*Math.sin(b.time*4+arm.index));
        arm.tip=along(p,a+Math.sin(b.time*3+arm.index)*.14,reach);
        if(arm.miss){
          const k=clamp(arm.age/.34,0,1);
          arm.tip.x+=(arm.miss.x-arm.tip.x)*(1-k);
          arm.tip.y+=(arm.miss.y-arm.tip.y)*(1-k);
        }
      }else{
        if(!arm.aim){
          arm.aim={x:p.x+p.vx*.34,y:p.y+p.vy*.34};
          b.signal('lash');
        }
        if(wind>=.17&&wind<.48){
          const k=clamp(dt/Math.max(.001,.38-wind),0,1);
          arm.tip.x+=(arm.aim.x-arm.tip.x)*k;
          arm.tip.y+=(arm.aim.y-arm.tip.y)*k;
          if(b.dashTime<=0&&dist(arm.tip,p)<p.r+23)this.catchKnight(b,arm);
        }else if(wind>=.48){
          arm.age=0;arm.aim=null;arm.reach=.99;arm.miss=copy(arm.tip);
        }
      }
    }
    this.arms=this.arms.filter(a=>a.fade>0);
  }
}

// Draw a tapered, twisting ribbon. The ridges and suckers follow the local
// tangent, so the arm can straighten for a strike and curl around the knight.
function drawArm(b,arm){
  const p=b.player,t=b.time,side=arm.side,tip=arm.tip;
  const held=b.tentacles.grip===arm;
  const a=arm.a,edge=.5*Math.min(b.w/Math.abs(Math.cos(a)),b.h/Math.abs(Math.sin(a)));
  const root=along(p,a,Math.max(edge+150,dist(tip,p)+65));
  const d=dist(root,tip),dir=towards(root,tip);
  const curl=side*Math.min(84,d*.23)*(held?.42:arm.aim?.67:1);
  const scale=Math.min(1,b.short/710);
  const spine=[];
  for(let i=0;i<=64;i++){
    const u=i/64,phase=arm.index*5+t*2.1;
    const v=curl*Math.sin(Math.PI*u)*(.42+Math.sin(u*7.3-phase));
    const q=along(along(root,dir,d*u),dir+Math.PI/2,v);
    const w=(5+52*(1-u)**.78+6*Math.exp(-((u-.73)**2)*380))*scale;
    spine.push({x:q.x,y:q.y,w});
  }
  for(let j=0;j<=64;j++){
    const q=spine[j],angle=towards(spine[Math.max(0,j-1)],spine[Math.min(64,j+1)]);
    q.a=angle;q.n=angle+side*Math.PI/2;
  }
  function at(i,f,extra=0){
    const q=spine[i];
    return along(q,q.n,f*(q.w+extra));
  }
  function fill(color,points){
    ctx.beginPath();
    for(const v of points)ctx.lineTo(v.x,v.y);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function band(from,to,color,gap=0){
    const strip=[];
    for(let i=0;i<=64;i++)strip.push(at(i,from,gap));
    for(let i=64;i>=0;i--)strip.push(at(i,to,gap));
    fill(color,strip);
  }
  ctx.save();ctx.globalAlpha=Math.min(arm.fade,arm.miss?1:arm.age*5,1);
  for(let i=5;i<56;i+=5){
    const q=spine[i],barb=along(at(i,-1.51),q.a,-q.w*.44);
    fill(ink,[at(i-3,-.61),barb,at(i+2,-.64)]);
    fill('#ab43bf',[at(i-2,-.8),barb,at(i+1,-.96)]);
  }
  band(-1,1,'#08051b',4);
  band(-1,1,'#65276d');
  band(-1,-.87,'#ee70fc');
  band(-.83,.64,'#2c124e');
  band(-.73,-.48,'#552889');
  band(-.62,-.53,'#9650db');
  band(-.36,.43,'#180f38');
  band(.28,.93,'#a22c72');
  band(.37,.63,'#fa528a');
  for(let i=6;i<61;i+=4){
    fill('#2a164d',[at(i-1,-.86),at(i,-.84),at(i+2,-.09),at(i+1,.12)]);
    fill('#d982ee',[at(i-1,-.83),at(i,-.79),at(i+1,-.55)]);
  }
  // Equally spaced suckers on the underside, tapering towards the hook.
  let gap=0;
  for(let i=3;i<64;i++){
    gap+=dist(spine[i-1],spine[i]);
    const q=spine[i];
    if(gap<q.w*.64+4)continue;
    gap=0;
    const s=q.w*.286+1.5,c=at(i,.80);
    ctx.save();ctx.translate(c.x,c.y);ctx.rotate(q.a);ctx.scale(1,.75);
    for(const [f,color] of [[1.19,'#360e47'],[1,'#ff789e'],[.69,'#ffccaf'],[.52,'#90235c'],[.33,'#351137']]){
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,s*f,0,turn);ctx.fill();
    }
    ctx.restore();
  }
  const eye=spine[47],radius=eye.w*.99;
  glow(eye.x,eye.y,radius*2.9,'#ff3462',arm.aim?.8:.36);
  ctx.save();ctx.translate(eye.x,eye.y);ctx.rotate(eye.a);
  ctx.scale(radius,radius*(arm.aim?1:.8+.15*Math.sin(t*4+arm.index)));
  for(const [f,color] of [[1.23,ink],[1.08,'#bd3373'],[.91,'#ff652f'],[.71,gold]]){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-1.35*f,0);
    ctx.quadraticCurveTo(0,-1.82*f,1.35*f,0);ctx.quadraticCurveTo(0,1.82*f,-1.35*f,0);ctx.fill();
  }
  ctx.fillStyle=ink;ctx.beginPath();ctx.ellipse(0,0,.25,.75,0,0,turn);ctx.fill();
  ctx.fillStyle='#fff';ctx.fillRect(-.37,-.46,.3,.25);
  ctx.restore();
  if(arm.aim&&!arm.retreat&&!held){
    const q=arm.aim,f=clamp((arm.age-arm.reach)/.36,0,1);
    ctx.setLineDash([5,7]);
    ctx.strokeStyle='#ff86e5c0';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.lineTo(q.x,q.y);ctx.stroke();
    ctx.setLineDash([]);
    ring(q.x,q.y,38+(1-f)*19,'#ff77c9',2.5);
    glow(q.x,q.y,70,'#fa3586',.29);
  }
  ctx.restore();
}
function drawGrip(b){
  const p=b.player,t=b.tentacles;
  ctx.save();ctx.translate(p.x,p.y+9);
  ctx.scale(t.grip.side,1);
  ctx.rotate(.18+.07*Math.sin(t.hold*19));
  ctx.lineCap='round';
  for(const [w,color] of [[18,ink],[13,'#922979'],[9,'#f85f9b']]){
    ctx.strokeStyle=color;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(-25,-9);ctx.bezierCurveTo(-20,10,24,11,26,-14);ctx.stroke();
  }
  for(let i=-2;i<=2;i++)ring(i*9,6-1.8*i*i,3.1,'#ffdfb0',2.2);
  ctx.restore();
}
function drawBearing(b){
  const hazard=b.tentacles,p=b.player;
  const angle=towards(p,hazard.flight?.to||hazard.edge);
  const s=clamp(b.short/730,.8,1);
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.scale(s,s);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const x=78+i*13+Math.sin(6*b.time)*4;
    ctx.beginPath();ctx.moveTo(x,-8);ctx.lineTo(x+8,0);ctx.lineTo(x,8);
    ctx.lineWidth=7;ctx.strokeStyle=ink;ctx.stroke();
    ctx.lineWidth=3.5;ctx.strokeStyle=i===2?cream:gold;ctx.stroke();
  }
  ctx.restore();
}
