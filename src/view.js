const $=id=>document.getElementById(id);
const screenCanvas=$('game'), ctx=screenCanvas.getContext('2d',{alpha:false});
const field=new Field();
const turn=Math.PI*2;
let W,H,U,dpr,portrait,gScale;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function size(){
  W=innerWidth;H=innerHeight;U=Math.min(W,H);portrait=W/H<.9;
  dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(4900000/(W*H)));
  screenCanvas.width=Math.round(W*dpr);screenCanvas.height=Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  gScale=Math.max(U/790,Math.min(1,U/510));
  field.resize(W,H,U);
}
function stamp(im,x,y,s,angle=0,flip=false){
  ctx.save();
  ctx.translate(Math.round(x*dpr)/dpr,Math.round(y*dpr)/dpr);
  ctx.rotate(angle);ctx.scale(flip?-s:s,s);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(im,-im.width/2,-im.height/2);
  ctx.restore();
}
const glows=new Map();
function glow(x,y,r,color,alpha=1){
  if(!glows.has(color)){
    const c=document.createElement('canvas'); c.width=c.height=128;
    const g=c.getContext('2d'), gradient=g.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,color);
    gradient.addColorStop(.3,color+'77');
    gradient.addColorStop(1,color+'00');
    g.fillStyle=gradient;g.fillRect(0,0,128,128);glows.set(color,c);
  }
  ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='lighter';
  ctx.drawImage(glows.get(color),x-r,y-r,2*r,2*r);ctx.restore();
}
function glint(x,y,r,color){
  ctx.fillStyle=color;
  const k=Math.ceil(r/8);
  ctx.fillRect(x-k,y-r,2*k,2*r);
  ctx.fillRect(x-r*.68,y-k,1.36*r,2*k);
  ctx.fillRect(x-2*k,y-2*k,k*4,k*4);
  ctx.fillStyle='#fff';ctx.fillRect(x-k,y-2*k,2*k,4*k);
}
function stars(t,z,x,y){
  ctx.save();
  for(let i=1;i<=Math.min(1200,W*H/1450);i++){
    const phase=(i*.75487766+z*.079)%1;
    const a=i*2.399963;
    const dist=phase*phase*Math.hypot(W,H)*.83;
    const u=Math.round(x+dist*Math.cos(a)),v=Math.round(y+dist*Math.sin(a));
    const bright=i%17===3;
    if(u<0||v<0||u>W||v>H)continue;
    const pulse=.65+.34*Math.sin(t*1.6+i*99);
    ctx.globalAlpha=Math.min(1,phase*3,(1-phase)*7)*pulse;
    if(bright){
      glint(u,v,Math.ceil((5+i%6)*pulse*U/780),i%2?cream:lilac);
    }else{
      ctx.fillStyle=i%4===0?sky:i%3===0?cream:lilac;
      const s=i%5===0?2:1.3;
      ctx.fillRect(u,v,s,s);
    }
  }
  ctx.restore();
}
// Anchor stars to the same coordinates as the walls. Blend in smaller
// stars as the distance between the previous ones doubles, even in open water.
function diveStars(t,z,x,y,chart,theme){
  ctx.save();
  const level=Math.floor(z),f=z-level;
  for(let k=level;k<=level+1;k++){
    const pitch=U/13*2**(z-k);
    const alpha=.67*(k===level?1-f:f);
    const shift=BigInt(k-chart.z);
    const ix=Number(BigInt.asIntN(32,chart.u<<shift)),iy=Number(BigInt.asIntN(32,chart.v<<shift));
    if(!alpha)continue;
    for(let j=Math.floor(-y/pitch);y+j*pitch<H;j++){
      for(let i=Math.floor(-x/pitch);x+i*pitch<W;i++){
        let seed=Math.imul(i+ix,73856093)^Math.imul(j+iy,19349663)^Math.imul(k,83492791);
        seed=Math.imul(seed^(seed>>>16),0x45d9f3b);
        seed^=seed>>>16;
        const u=Math.round(x+(i+(seed&1023)/1024)*pitch);
        const v=Math.round(y+(j+((seed>>>10)&1023)/1024)*pitch);
        const pulse=.67+.32*Math.sin(t*1.6+(seed>>>20));
        const s=clamp(pitch/38,.95,2.4);
        ctx.globalAlpha=alpha*pulse;
        if((seed>>>27)===1)glint(u,v,Math.ceil(s*4*pulse),theme.color);
        else if((seed>>>27)===3){
          const drift=reduced?0:Math.sin(t*.9+(seed>>>18))*4;
          ctx.save();ctx.translate(u+drift,v);ctx.rotate(.55+theme.gold);
          ctx.fillStyle=theme.color;ctx.globalAlpha*=.7;
          rect(-s,-s*2,s*2,s*(4+theme.ice*3));
          if(theme.ice>.04){ctx.globalAlpha*=theme.ice;rect(-s*3,0,s*6,s)}
          ctx.restore();
        }
        else{
          ctx.fillStyle=seed&1?sky:seed&2?cream:lilac;
          ctx.fillRect(u,v,s,s);
        }
      }
    }
  }
  ctx.restore();
}
function shadeEdges(alpha){
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#06031ad9');bg.addColorStop(.22,'#09062400');
  bg.addColorStop(.73,'#09062400');bg.addColorStop(1,'#050219ea');
  ctx.globalAlpha=alpha;ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
}
function menuScene(t,id){
  const short=H<=550;
  const top=portrait?document.querySelector('h1').getBoundingClientRect().bottom:0;
  const bottom=portrait?document.querySelector('.picker').getBoundingClientRect().top:H;
  const x=W*(portrait?.5:short?.75:.71),y=portrait?(top+bottom)/2:H*.48;
  const z=Coast.previewZoom+3.05+.29*Math.sin(t*.23);
  ctx.fillStyle='#070625';ctx.fillRect(0,0,W,H);
  field.draw(ctx,z,x,y,U,true);
  ctx.fillStyle='#10063533';ctx.fillRect(0,0,W,H);
  if(!portrait){
    const wash=ctx.createLinearGradient(W*.16,0,W*.7,0);
    wash.addColorStop(0,'#070623f5');wash.addColorStop(.35,'#120a36eb');wash.addColorStop(.86,'#160a3611');
    ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
  }
  shadeEdges(1);
  stars(t,1+t*.09,x,y);
  const s=portrait?Math.min(W/110,(bottom-top)/87):Math.min(W/(short?238:216),H/154);
  const by=y+s*(1+1.7*Math.sin(t*2.6)),bx=x+s*2;
  function foe(type,rx,ry,scale,index){
    const u=x+s*(rx+1.5*Math.sin(t*1.4+rx)),v=y+s*(ry+2*Math.cos(t*2+ry));
    glow(u,v,17*s,'#fe367d',.22);
    stamp(monster(type,(Math.floor(t*13)+index)%8),u,v,s*scale,Math.sin(index+t*2)*.13,rx>0);
  }
  foe('bat',portrait?-35:-42,-29,.69,0);
  foe('bat',portrait?34:44,28,.79,3);
  foe('mage',portrait?-34:-38,27,.70,5);
  const color=arms[id].color;
  glow(bx,by,42*s,'#2e95ff',.37);
  for(let i=0;i<40;i++){
    const a=(i*.618+t*.18)%1;
    const u=bx-s*(5+44*a),v=by+s*(i*13.46%20-8+Math.sin(t*4+7*a)*2);
    ctx.globalAlpha=1-a;ctx.fillStyle=i%3?color:ice;ctx.fillRect(u,v,s*.8,s*.8);ctx.globalAlpha=1;
  }
  const ang=(id===3?-.32:-.89)+.075*Math.sin(t*2.6-.7);
  const wx=bx+[14,14,20,22][id]*s,wy=by+(id===2?5:3)*s;
  const scale=s*[1,1,.74,.80][id],r=[38,44,17,32][id]*scale;
  const tx=wx+r*Math.cos(ang),ty=wy+r*Math.sin(ang);
  glow(tx,ty,22*s,color,.5);
  stamp(hero(Math.floor(t*8)%8,id),bx,by,s,0);
  stamp(weaponArt(id),wx,wy,scale,id===2?t*2:ang);
  glint(tx,ty,(1+Math.pow(.5+.5*Math.sin(t*3),4)*4.8)*s,ice);
  for(const [u,v] of [[-29,-23],[40,6],[13,29],[-27,16],[5,-35]]){
    glint(x+u*s,y+v*s,(1.6+Math.sin(t*2+u))*s,gold);
  }
}
function setIcon(c,im,angle=0,res=24){
  c.width=c.height=res;
  const g=c.getContext('2d');g.translate(res/2,res/2);g.rotate(angle);g.drawImage(im,-im.width/2,-im.height/2);
}
function weaponIcon(c,id,tier=1){
  c.width=c.height=48;
  const g=c.getContext('2d');g.translate(24,24);
  if(id===3){g.rotate(-Math.PI/4);g.scale(.9,.9);g.translate(-2,0)}
  else if(id!==2){g.rotate(-Math.PI/4);g.scale(id===1?.84:1.14,id===1?1.18:1.22);g.translate(id===1?-10:-14,0)}
  else g.scale(1.13,1.13);
  g.imageSmoothingEnabled=false;
  g.drawImage(weaponArt(id,tier),-50,-50);
}

function rect(x,y,w,h,color){
  ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function label(str,x,y,size,color=cream,align='center',mono=false){
  ctx.font=(mono?'bold ':'800 ')+Math.round(size)+'px '+(mono?'Menlo, Consolas, monospace':'"Avenir Next", system-ui, sans-serif');
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=Math.max(3,size*.23);ctx.strokeStyle='#0b0720';ctx.fillStyle=color;
  ctx.strokeText(str,x,y);ctx.fillText(str,x,y);
}
function ring(x,y,r,color,width=2){
  ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.beginPath();ctx.arc(x,y,r,0,turn);ctx.stroke();
}
function bolt(a,b,r,color){
  ctx.beginPath();ctx.moveTo(a.x,a.y);
  for(let i=1;i<=8;i++){
    ctx.lineTo(a.x+(b.x-a.x)*i/8+(i===8?0:Math.sin(i*5)*7),a.y+(b.y-a.y)*i/8+(i===8?0:Math.cos(i*4)*7));
  }
  ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=r;ctx.stroke();
  ctx.lineWidth=r*.4;ctx.strokeStyle='#fff';ctx.stroke();
}
function drawEffects(b,behind){
  for(const fx of b.effects){
    const {kind,x,y,color}=fx;
    if(behind!==['echo','pulse','bolt'].includes(kind))continue;
    const f=fx.left/fx.life,k=1-f;
    ctx.save();
    ctx.globalAlpha=Math.min(f*2.3,1);
    if(kind==='echo'){
      ctx.globalAlpha=.52*f;stamp(hero(0,b.weapon),x,y,1.35,0,fx.face<0);
      glow(x,y,48,fx.thrown?'#ee68fc':fx.hot?flame:mint,.9);
    }else if(kind==='pulse'){
      const r=fx.radius*(1-f**3);
      ring(x,y,r,color,12*f+1);ring(x,y,r*.96,ice,3*f);
      ctx.globalAlpha*=.3;
      ring(x,y,r*.87,color,r*.22);
      glow(x,y,r,color,.87);
    }else if(kind==='bolt'){
      bolt(fx,fx.to,7,color||gold);
    }else if(kind==='number'){
      label(fx.text,x+11*k,y-26-34*k,16+6*f,color);
    }else if(kind==='label'){
      label(fx.text,x,y-48-27*k,19,color);
    }else{
      const burst=kind==='burst',n=burst?21:10;
      for(let j=0;j<n;j++){
        const a=burst?j*2.4:fx.angle+Math.sin(j*2.4)*1.3;
        const d=(1-f*f)*((burst?75:54)*(.39+j%7*.11));
        const px=x+d*Math.cos(a),py=y+d*Math.sin(a)+k*k*18;
        const size=(burst?8:5)*f+1;
        rect(px,py,size,size,j%4===0?ice:j%5===0?gold:color);
      }
    }
    ctx.restore();
  }
}

// Perspective projection from a small opening on the fractal to the
// fighting plane. The monster traverses the last part of the gap fastest.
function drawEmergence(e,t,frame,scale){
  const from=e.source,age=clamp(1-e.wake/e.riseTime,0,1);
  const f=1-(1-age)**1.75,z=1/(3.8-2.8*f),k=(3.8*z-1)/2.8;
  const a=towards(from,e),r=e.r,phase=e.phase+t*6;
  const lift=Math.sin(k*Math.PI);
  const pos=along(from,a,dist(from,e)*k);
  pos.y-=r*2*lift;
  ctx.save();
  ctx.translate(from.x,from.y);ctx.rotate(a);
  ctx.globalAlpha=clamp(Math.min(age*7,(1-age)*3),0,1);
  const open=r*(1.04+.12*Math.sin(phase));
  glow(0,0,open*3,'#ff3376',.65);
  ctx.scale(.56,1);
  ctx.beginPath();ctx.arc(0,0,open,0,turn);ctx.fillStyle='#170625';ctx.fill();
  ring(0,0,open,'#ff415f',4);ring(0,0,open*.78,'#ffcb91',2);
  for(let j=0;j<7;j++){
    const h=phase+j*turn/7,d=open*(1.3+.23*Math.sin(j*9+phase));
    rect(Math.cos(h)*d,Math.sin(h)*d,3,3,cream);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha=clamp(age*5,0,1)*(.58+.42*k);
  for(let i=1;i<9;i++){
    const h=(i*2.4+e.phase),u=(i*.618+age*1.34)%1;
    const offset=r*1.3*(.36+u);
    const x=from.x+(pos.x-from.x)*u+Math.cos(h)*offset;
    const y=from.y+(pos.y-from.y)*u+Math.sin(h)*offset;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x-(pos.x-from.x)*.12*lift,y-(pos.y-from.y)*.12*lift);
    ctx.lineWidth=(1+u)*z;ctx.strokeStyle=i%2?'#ff499e9d':'#ffbd7780';ctx.stroke();
    rect(x,y,1+2*u,1+2*u,i%2?hotPink:gold);
  }
  glow(pos.x,pos.y,r*3.6*z,hotPink,.58);
  stamp(monster(e.type==='king'?regions[e.variant].sprite:e.type,frame),pos.x,pos.y,scale*z,lift*Math.sin(e.phase)*.57);
  ctx.restore();
}
function drawEnemy(e,t){
  const {x,y,r,type,wind,wake}=e;
  const king=type==='king';
  const scale={bat:1.51,mage:1.78,ram:1.86,watcher:1.85,hunter:1.65,king:2.2}[type]*(e.elite?1.24:1);
  const bob=Math.sin(t*4+e.phase)*3, frame=Math.floor(t*12+e.phase)%8;
  ctx.save();
  if(wake>0){
    drawEmergence(e,t,frame,scale);
  }else{
    if(wind>0){
      if(type==='hunter'){
        ctx.save();ctx.translate(x,y);ctx.rotate(e.dir);
        const width=wind>.3?2:4;
        rect(0,-6,690,12,'#ff294934');
        ctx.setLineDash([14,6]);ctx.strokeStyle=wind>.3?'#ff467b':'#ffb572';
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(690,0);ctx.lineWidth=width;ctx.stroke();
        ctx.restore();
      }else if(e.charge){
        ctx.save();ctx.translate(x,y);ctx.rotate(e.dir);
        const len=king?290:224;
        rect(0,-r,len,2*r,'#ff2c523a');
        rect(0,-r,len,2,hotPink);rect(0,r-2,len,2,hotPink);
        const run=Math.floor(t*85)%32;
        for(let j=run;j<len;j+=32){
          ctx.beginPath();ctx.moveTo(j,-6);ctx.lineTo(j+7,0);ctx.lineTo(j,6);
          ctx.lineWidth=3;ctx.strokeStyle='#ff9c8d';ctx.stroke();
        }
        ctx.restore();
      }else{
        const count=king?(e.variant===2?(e.angry?8:6):e.variant===1?(e.angry?9:7):e.angry?16:11):type==='watcher'?6:3;
        for(let i=0;i<count;i++){
          const a=e.dir+(count>3?i*turn/count:(i-1)*.25);
          const d=along(e,a,r+18+wind*18);
          glint(d.x,d.y,5,flame);
        }
      }
      glow(x,y,r*3.6,hotPink,.66);
      ring(x,y,r+6+wind*r,flame,3);
    }
    if(king){
      glow(x,y,147,e.angry?flame:regions[e.variant].color,.44);
      ctx.save();ctx.translate(x,y);ctx.rotate(t*.51);
      for(let i=0;i<12;i++){ctx.rotate(turn/12);rect(-2,-79,5,i%3===0?15:6,gold)}
      ctx.restore();
    }
    if(e.elite){
      glow(x,y,86,gold,.44);
      stamp(icon('crown'),x,y-r-38+bob,1.46);
    }
    stamp(monster(king?regions[e.variant].sprite:type,frame),x,y+bob,scale,e.rush>0?Math.sin(t*30)*.24:Math.sin(t*4+e.phase)*.065);
    if(king||e.elite){
      ctx.save();ctx.translate(x,y+bob);
      const radius=r+(king?26:20);
      if(e.open>0){
        ctx.setLineDash([5,8]);ring(0,0,radius,gold,2.5);
        if(e.elite)label('OPEN',0,radius+12,12,gold,'center',true);
      }else{
        ctx.rotate(e.face);ctx.lineCap='round';
        for(const [width,tone] of [[11,ink],[7,'#408eea'],[3,'#96f9ff']]){
          ctx.beginPath();ctx.arc(0,0,radius,-1.67,1.67);
          ctx.lineWidth=width;ctx.strokeStyle=tone;ctx.stroke();
        }
        for(const side of [-1,1])glint(-.1*radius,side*radius,7,ice);
      }
      ctx.restore();
    }
    if(e.blink>0)glow(x,y,r*2.9,'#ffedcc',e.blink*10);
    if(e.hp<e.max&&!king){
      rect(x-18,y-r-19,36,6,ink);rect(x-17,y-r-18,34*e.hp/e.max,4,hotPink);
    }
  }
  ctx.restore();
}
function slash(a,r,k,side,special){
  ctx.save();ctx.rotate(a);ctx.scale(1,side);
  const arc=special?turn:3.28;
  const end=arc*(1-(1-k)**3)-arc*.5;
  const start=Math.max(-arc*.5,end-arc*(1-k*k));
  function blade(offset,color,thickness){
    ctx.beginPath();
    for(let i=0;i<=44;i++){
      const theta=start+(end-start)*i/44;
      ctx.lineTo(Math.cos(theta)*(r-offset),Math.sin(theta)*(r-offset));
    }
    for(let i=44;i>=0;i--){
      const theta=start+(end-start)*i/44;
      const d=r-offset-thickness*Math.sin(Math.PI*.95*i/44);
      ctx.lineTo(Math.cos(theta)*d,Math.sin(theta)*d);
    }
    ctx.fillStyle=color;ctx.fill();
  }
  blade(1,'#2cffd344',r*.86);
  blade(1,'#01ecce9e',r*.49);
  blade(0,mint,r*.21);blade(-1,'#f1fff8',r*.084);
  blade(33,'#a7ffed',2.6);
  ctx.restore();
  return a+end*side;
}
function drawHero(b){
  const p=b.player,t=b.time,a=b.attack;
  const beam=b.cast?.key==='beam'&&!a&&!b.focus?b.cast:null;
  const bob=2.5*Math.sin(t*6),s=1.46,flip=beam?Math.cos(beam.angle)<0:p.face<0;
  ctx.save();ctx.translate(p.x,p.y);
  glow(0,0,76,b.arm.color,.23);
  if(b.dashTime>0)glow(0,0,82,sky,.7);
  if(p.recoil>0){
    glow(0,0,73,flame,.92);
  }else if(p.wallCD<=0&&Math.hypot(p.vx,p.vy)>85){
    const obstacle=b.reef.sweep(p,along(p,Math.atan2(p.vy,p.vx),56),p.r);
    if(obstacle){
      const ix=obstacle.point.x-p.x,iy=obstacle.point.y-p.y;
      glow(ix,iy,38,hotPink,.72);
      ctx.beginPath();
      const a=Math.atan2(iy,ix);
      ctx.arc(0,0,22,a-.72,a+.72);
      ctx.lineWidth=3;ctx.strokeStyle='#ff704c';ctx.stroke();
    }
  }
  if(b.counter>0){
    glow(0,0,99,gold,.46);
    ctx.beginPath();ctx.arc(0,0,45,-Math.PI/2,-Math.PI/2+turn*b.counter/1.65);
    ctx.lineWidth=3;ctx.strokeStyle=gold;ctx.stroke();
    if(!b.focus)label('COUNTER',0,60,13,gold,'center',true);
  }
  if(p.immune>0){
    ring(0,0,37+Math.sin(t*15)*2,mint,1.7);
    if(Math.floor(t*14)%2)ctx.globalAlpha=.67;
  }
  const idle=b.weapon===3?-.32:-.88;
  let angle=beam?beam.angle:b.aiming?p.dir:flip?-Math.PI-idle:idle;
  const id=a?a.id:b.weapon, w=arms[id],k=a?1-a.left/a.duration:0;
  let reach=id===3?26:19,extend=id===3?.82:1;
  if(a){
    if(id===0){
      angle=slash(a.a,a.reach,k,a.side,a.special);
      reach=32;extend=a.charged?1.95:1.46;
    }else if(id===1){
      angle=a.a;
      const f=Math.sin(k**.75*Math.PI);
      for(const off of a.multi){
        ctx.save();ctx.rotate(angle+off);
        ctx.globalAlpha=f*.5;
        rect(0,-13,a.reach,26,'#cd71ff80');ctx.globalAlpha=f;
        bolt({x:18,y:0},{x:a.reach,y:0},7,lilac);
        glint(a.reach,0,11,ice);
        ctx.restore();
      }
      reach=21+63*f;extend=1+.82*f;
    }else if(id===3){
      angle=a.a;reach=23+Math.sin(k*Math.PI)*6;
    }
  }
  if(b.focus>.08){
    const ready=b.focus>=.62, progress=Math.min(1,b.focus/.62);
    const tone=ready?gold:arms[b.weapon].color;
    angle=b.focusAngle;
    ctx.save();ctx.rotate(angle);
    for(let i=64;i<b.reach;i+=16)rect(i,-2,7,3,tone);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0,0,44,-Math.PI/2,progress*turn-Math.PI/2);
    ctx.strokeStyle=tone;ctx.lineWidth=4;ctx.stroke();
    if(ready){
      glow(0,0,96,gold,.34);
      label('RELEASE',0,-60,14,cream,'center',true);
    }
  }
  const active=beam||a||b.focus>.08||b.aiming;
  const wx=active?Math.cos(angle)*reach:p.face*(id===3?32:20),wy=active?Math.sin(angle)*reach:4+bob;
  const running=Math.hypot(p.vx,p.vy)>45;
  stamp(hero(Math.floor(t*(running?15:8))%8,id),0,bob,s,p.vx*.00052,flip);
  if(id!==2||!b.discs.length){
    glow(wx+Math.cos(angle)*31,wy+Math.sin(angle)*31,47,w.color,.19);
    stamp(weaponArt(id,b.tier),wx,wy,id===2?.98:s*extend,id===2?t*2:angle);
  }
  ctx.restore();
  for(const o of b.orbits()){
    glow(o.x,o.y,29,mint,.5);
    stamp(icon('blade'),o.x,o.y,1.2,t*3.75);
  }
  for(const disc of b.discs){
    glow(disc.x,disc.y,54,flame,.51);
    stamp(weaponArt(2,b.tier),disc.x,disc.y,1.19,t*16);
  }
}
// At high dive speeds a charge can carry the boss outside the viewport.
// Show one bearing at a time and keep it clear of the action buttons.
function targetMarker(b){
  const p=b.player;
  let target=b.boss;
  if(!target){
    for(const f of b.foes){
      if(f.elite&&(!target||dist(f,p)<dist(target,p)))target=f;
    }
  }
  if(!target||target.wake>0)return;
  const dx=(target.x-p.x)*gScale,dy=(target.y-p.y)*gScale;
  const s=clamp(U/790,.72,1.34),outside=Math.max(Math.abs(dx)-W/2,Math.abs(dy)-H/2);
  if(outside<=0)return;
  const inset=H<530?94:138;
  const k=Math.min((W/2-40*s)/Math.abs(dx),Math.max(50,H/2-inset*s)/Math.abs(dy));
  const boss=target.type==='king',color=boss?b.region.color:gold;
  ctx.save();
  ctx.translate(W/2+dx*k,H/2+dy*k);ctx.scale(s,s);
  ctx.globalAlpha=Math.min(1,outside/(23*s));
  ctx.beginPath();ctx.arc(0,0,19,0,turn);ctx.fillStyle=ink;ctx.fill();
  ring(0,0,19,color,2);
  if(boss)stamp(monster(b.region.sprite,1),0,0,.48);
  else stamp(icon('crown'),0,0,1.27);
  ctx.rotate(Math.atan2(dy,dx));
  ctx.beginPath();ctx.moveTo(23,-8);ctx.lineTo(35,0);ctx.lineTo(23,8);
  ctx.closePath();ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.stroke();
  ctx.fillStyle=color;ctx.fill();ctx.restore();
}
function hud(b){
  const compact=W<650,small=H<530, scale=small?.8:clamp(U/735,.86,1.38);
  const left=parseFloat(getComputedStyle($('tools')).right)||20;
  const top=$('tools').offsetTop;
  const p=b.player,t=b.time;
  ctx.save();ctx.translate(left,top);ctx.scale(scale,scale);
  const bar=compact?143:203;
  const step=Math.min(compact?24:32,bar/p.hpMax);
  for(let i=0;i<p.hpMax;i++)stamp(icon(i<p.hp?'heart':'empty'),step*(i+.48),13,step/21.5);
  label('LV '+b.level,0,43,compact?13:15,cream,'left',true);
  rect(47,37,bar-47,12,'#080619');rect(49,39,bar-51,8,'#37305f');
  const xp=(bar-51)*Math.min(1,b.xp/b.goal);
  rect(49,39,xp,8,'#22c793');rect(49,39,xp,3,mint);
  if(!compact){
    stamp(icon('skull'),11,73,1);
    label(b.kills,29,74,17,cream,'left',true);
    stamp(icon('crown'),100,73,1);
    label(b.bosses,119,74,17,cream,'left',true);
  }
  for(let i=1;i<3;i++)if(b.gear[i]){
    const px=15+(i-1)*51,py=compact?74:110,item=treasures[i];
    rect(px-15,py-14,30,29,ink);rect(px-14,py-13,28,27,'#292244');
    stamp(icon(item.art),px,py,1.1);
    label(b.gear[i],px+14,py+7,13,item.color,'center',true);
    if(i===1&&b.guardCD>0)label(Math.ceil(b.guardCD)+'s',px,py+23,11,sky,'center',true);
  }
  ctx.restore();
  ctx.save();
  const cx=compact?W*.55:W/2;
  ctx.translate(cx,top+scale*4);ctx.scale(scale,scale);
  const heading=b.boss?b.region.boss.toUpperCase():(compact?'':b.theme.name.toUpperCase()+' · ')+'WAVE '+b.waveNumber;
  label(heading,0,6,compact?12:15,b.theme.color,'center',true);
  label(Math.floor(b.depth).toLocaleString('en-US')+' m',0,33,compact?20:26);
  if(b.diveRate>1){
    const x=b.boss?(compact?62:128):0,y=b.boss?32:compact?54:63;
    const s=b.cast||b.focus?b.arm.color:mint;
    const text='×'+b.diveRate+(b.boss&&compact?'':'  '+Math.round(b.speed)+' m/s');
    const width=b.boss&&compact?34:compact?94:114;
    rect(x-width/2,y-10,width,21,'#100a27df');
    label(text,x,y,compact?12:15,s,'center',true);
  }else if(!b.boss)label(Math.round(b.speed)+' m/s',0,compact?54:61,compact?11:13,sky,'center',true);
  if(b.boss){
    const k=b.boss, w=compact?Math.min(W*.46,200):308;
    ctx.translate(compact?-W*.05/scale:0,small?51:68);
    rect(-w/2-3,-3,w+6,14,ink);rect(-w/2,0,w,8,wine);
    rect(-w/2,0,w*k.hp/k.max,8,hotPink);
    rect(-w/2,0,w*k.hp/k.max,3,'#ffb6a5');
    stamp(icon('skull'),-w/2,4,1);
    if(k.wake<=0)label(k.open>0?'OPEN':'GUARDED',0,23,11,k.open>0?gold:sky,'center',true);
  }
  ctx.restore();
  const danger=b.tentacles;
  if(danger.count||danger.grip||danger.flight){
    const y=small?H*.70:Math.max(H*.173,top+scale*(b.boss?120:90));
    const heading=danger.grip?'Caught!':danger.flight?'Dash!':'Deep space';
    const hint=danger.grip?'Dash when it lets go':danger.flight?'Escape the throw':'Follow the arrows to the fractal';
    label(heading,W/2,y,scale*24,'#ff99e5');
    label(hint,W/2,y+scale*26,Math.min(scale*16,W/24));
  }else if(b.messageTime>0&&b.player.wallCD<.75){
    ctx.save();ctx.globalAlpha=Math.min(b.messageTime*2,1);
    const y=small?H*.72:Math.max(H*.168,top+scale*(b.boss?120:92));
    label(b.message,W/2,y,scale*24,gold);
    const hint=b.message==='Flank the blue shield'
      ?(touch?'Hold Charge to break it · Win a weapon upgrade':'Hold Q to break it · Win a weapon upgrade'):b.subtitle;
    label(hint,W/2,y+scale*27,Math.min(scale*16,W/27),cream);
    ctx.restore();
  }
  if(b.lootTime>0){
    const weapon=b.lootSlot===0,item=weapon?weaponInfo(b.weapon,b.tier):treasures[b.lootSlot],tier=b.gear[b.lootSlot];
    const color=weapon?b.arm.color:item.color;
    const y=H-(small?88:Math.max(128,142*scale));
    ctx.save();ctx.translate(W/2,y);ctx.scale(scale,scale);
    ctx.globalAlpha=Math.min(1,b.lootTime*3);
    rect(-149,-24,298,50,'#130d2def');rect(-149,-24,3,50,color);
    if(weapon)stamp(weaponArt(b.weapon,b.tier),-125,4,.64,-.78);
    else stamp(icon(item.art),-120,0,1.8);
    label(item.name+' T'+(weapon?b.tier:tier),-92,-8,16,color,'left');
    label(weapon?item.bonus:item.info(tier),-92,11,12,cream,'left');
    ctx.restore();
  }else if(b.slow>.55&&b.messageTime<=0&&b.diveRate===1){
    const y=H-(small?82:135)*scale;
    label('TIME SLOW',W/2,y,13*scale,sky,'center',true);
  }
}
function drawMark(m){
  const locked=m.left<=.57,progress=1-m.left/1.14;
  ctx.save();ctx.translate(m.x,m.y);
  ctx.beginPath();ctx.arc(0,0,m.r,0,turn);
  ctx.fillStyle=locked?'#ff2b5847':'#ff306024';ctx.fill();
  if(!locked)ctx.setLineDash([10,7]);
  ring(0,0,m.r,ink,6);ring(0,0,m.r,hotPink,3);
  ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(0,0,m.r-6,-turn/4,turn*(progress-.25));
  ctx.strokeStyle=locked?'#ffedb6':'#ff8690';ctx.lineWidth=4;ctx.stroke();
  for(let i=0;i<4;i++){
    ctx.rotate(turn/4);rect(m.r-15,-2,21,4,cream);
    rect(6,-1.5,10,3,hotPink);
  }
  if(locked)ring(0,0,m.r*m.left/.57,'#ff878b',2);
  ctx.restore();
}
// Distant stars stream past the player while sparks curl in toward the weapon.
function drawEnergy(b){
  const p=b.player,t=b.time,tone=b.cast||b.focus?b.arm.color:sky;
  if(b.diveRate===1)return;
  ctx.save();ctx.translate(p.x,p.y);
  glow(0,0,112,tone,.35);
  if(!reduced){
    const outer=Math.hypot(b.w,b.h)*.54;
    for(let i=0;i<100;i++){
      const k=(i*.619+b.zoom*.51+t*.37)%1,a=i*2.4;
      const r=(.16+.84*k*k)*outer;
      ctx.globalAlpha=Math.sin(k*Math.PI)*.47;
      ctx.save();ctx.rotate(a);
      rect(r,0,4+54*k*k,i%4===0?2:1,i%3?tone:ice);
      ctx.restore();
    }
    for(let i=0;i<60;i++){
      const k=(i*.38197+t*1.6)%1,r=30+205*(1-k)**2;
      const a=(i%3)*turn/3+k*2.6+t*1.8;
      const x=r*Math.cos(a),y=r*Math.sin(a);
      ctx.globalAlpha=.8*Math.sin(k*Math.PI);
      if(i%13===0)glint(x,y,6,tone);
      else rect(x,y,2+k*3,2+k*3,i%3?tone:ice);
    }
  }
  ctx.restore();
}
function drawAbility(b){
  const c=b.cast;
  if(!c)return;
  const p=b.player,t=c.duration-c.left,color=b.arm.color;
  const spin=reduced?0:t;
  ctx.save();ctx.translate(p.x,p.y);
  ctx.globalAlpha=Math.min(1,.35+t*6,.35+c.left*6);
  if(c.key==='aegis'){
    const r=83;
    glow(0,0,r*1.48,mint,.4);
    ctx.rotate(spin*.6);
    ctx.beginPath();
    for(let i=0;i<8;i++)ctx.lineTo(r*Math.cos(i*turn/8),r*Math.sin(i*turn/8));
    ctx.closePath();ctx.fillStyle='#50ffdc18';ctx.fill();
    ctx.strokeStyle=teal;ctx.lineWidth=7;ctx.stroke();
    ctx.strokeStyle=ice;ctx.lineWidth=2;ctx.stroke();
    ring(0,0,r-13,mint,1.5);
    for(let i=0;i<8;i++){
      ctx.rotate(turn/8);
      const full=c.stored>i;
      ctx.save();ctx.translate(r,0);ctx.rotate(turn/8);
      if(full)glow(0,0,31,gold,.85);
      rect(-7,-7,14,14,ink);rect(-5,-5,10,10,full?gold:mint);rect(-3,-3,6,6,full?cream:deep);
      ctx.restore();
    }
  }else if(c.key==='beam'){
    ctx.rotate(c.angle);
    const fill=ctx.createLinearGradient(0,-25,0,25);
    fill.addColorStop(0,'#9a4dff00');fill.addColorStop(.5,'#c89affdf');fill.addColorStop(1,'#9a4dff00');
    ctx.fillStyle=fill;ctx.fillRect(0,-25,680,50);
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(0,0);
      for(let i=1;i<=32;i++){
        const x=680*i/32;
        ctx.lineTo(x,side*(7+10*Math.sin(3.72*i+spin*27+side)));
      }
      ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
    }
    rect(0,-2,680,4,ice);
    for(let i=0;i<6;i++)glint(30+(i*111+spin*522)%648,0,10,lilac);
    glow(59,0,67,lilac,.75);
  }else if(c.key==='vortex'){
    ctx.rotate(spin*5);
    for(let i=0;i<5;i++){
      ctx.rotate(turn/5);
      for(let j=0;j<23;j++){
        const k=j/23,r=133+158*k*k,a=-k*1.04;
        rect(r*Math.cos(a),r*Math.sin(a),7-5*k,5-3*k,j<6?cream:color);
      }
      ctx.beginPath();ctx.arc(0,0,133,-1,0);ctx.lineWidth=17;ctx.strokeStyle='#ff86394b';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle=gold;ctx.stroke();
      glow(133,0,56,flame,.66);
      stamp(weaponArt(2,b.tier),133,0,1.08,spin*9);
    }
  }else if(c.key==='rain'){
    ctx.save();ctx.rotate(-.64);
    for(let i=0;i<5;i++){
      const r=64+3*Math.sin(spin*6+i);
      glow(0,-r,20,gold,.6);
      rect(-1,-r-5,2,15,cream);
      for(let j=0;j<3;j++)rect(-1-2*j,-r-9+3*j,3+4*j,3,gold);
      ctx.rotate(.32);
    }
    ctx.restore();
    for(const f of c.targets){
      if(f.hp<=0)continue;
      const x=f.x-p.x,y=f.y-p.y;
      ctx.save();ctx.translate(x,y);
      const radius=f.r+13;
      ctx.beginPath();ctx.ellipse(0,7,radius,radius*.65,0,0,turn);
      ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.stroke();
      for(let i=-1;i<=1;i++){
        const k=reduced?.79:(t/.45+.95+i*.09)%1;
        ctx.save();ctx.translate(i*18+29*(1-k),-200*(1-k*k));ctx.rotate(.15);
        ctx.globalAlpha*=Math.min(1,k*2);
        rect(-3,-43,6,44,'#ffe26462');rect(-1,-36,2,34,cream);
        for(let j=0;j<3;j++)rect(-2-2*j,-3-3*j,4+4*j,3,gold);
        ctx.restore();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
// Reverse the camera only. The saved run and its collision map stay at depth.
class Pullback{
  constructor(b){
    this.zoom=b.zoom;
    this.deep=this.chart=b.reef.chart;
    this.dx=(b.camera.x-b.reef.origin.x)/b.short;
    this.dy=(b.camera.y-b.reef.origin.y)/b.short;
    this.sprite=hero(0,b.weapon);
    this.flip=b.player.face<0;
    this.time=b.time;
    this.duration=Math.min(4,1.1+.23*b.zoom);
    this.progress=reduced?1:0;
    this.end=this.offset(field.base,0);
  }
  // Express the last position relative to a coarser chart. Subtract on
  // the integer grid first so even very deep coordinates stay local.
  offset(chart,z){
    const gap=this.deep.z-chart.z,skip=Math.max(0,gap-52);
    const pitch=2**(z-this.deep.z+skip)/13,scale=2**(z-this.zoom);
    const project=(a,b)=>Number((a-(b<<BigInt(gap)))>>BigInt(skip))*pitch;
    return {x:project(this.deep.u,chart.u)+this.dx*scale,
      y:project(this.deep.v,chart.v)+this.dy*scale};
  }
  draw(dt){
    this.progress=Math.min(1,this.progress+dt/this.duration);
    const t=this.progress,s=t*t*(3-2*t);
    if(!reduced)this.time+=dt;
    // Fit both the set and the marker in the space beside or above the score.
    const panel=$('panel'),side=panel.offsetLeft>=W/2;
    const w=side?panel.offsetLeft:W,h=side?H:panel.offsetTop;
    const left=Math.min((-2-Coast.x)/Coast.span,this.end.x);
    const right=Math.max((.5-Coast.x)/Coast.span,this.end.x);
    const top=Math.min((Coast.y-1.13)/Coast.span,this.end.y);
    const bottom=Math.max((Coast.y+1.13)/Coast.span,this.end.y);
    const fit=Math.min(.94*U,.82*w/(right-left),.78*h/(bottom-top));
    const pan=Math.min(1,t*Math.max(1,this.duration/1.45)),move=pan*pan*(3-2*pan);
    const px=W/2+move*(w-W)/2+s*(this.end.x-(left+right)/2)*fit;
    const py=H/2+move*(h-H)/2+s*(this.end.y-(top+bottom)/2)*fit;
    const z=this.zoom*(1-s)+Math.log2(fit/U)*s;
    const level=z<20?0:Math.min(this.deep.z,Math.floor(z/4)*4);
    if(level!==this.chart.z){
      const shift=BigInt(this.deep.z-level);
      this.chart=level?localChart(level,this.deep.u>>shift,this.deep.v>>shift,Coast.budget(2*level-1)):field.base;
    }
    const pos=this.offset(this.chart,z),ox=px-pos.x*U,oy=py-pos.y*U;
    ctx.fillStyle='#08051b';ctx.fillRect(0,0,W,H);
    field.draw(ctx,z,ox,oy,U,false,this.chart,true);
    shadeEdges(.87);
    diveStars(this.time,z,ox,oy,this.chart,themeAt(Math.max(0,z*100)));
    const collapse=Math.max(0,1-t*this.duration/.38);
    const r=clamp(U/65,9,15)+10*(1-s)+18*collapse;
    glow(px,py,r*3,gold,.45);
    ring(px,py,r,ink,4);ring(px,py,r,gold,2);
    glint(px,py,r*.68,gold);
    if(collapse)stamp(this.sprite,px,py,1.46*gScale*collapse,0,this.flip);
  }
}
function battleScene(b,stick){
  const t=b.time, camera=b.camera;
  const shake=reduced?0:b.shake*gScale;
  const cx=W/2+shake*Math.sin(345*t),cy=H/2+shake*Math.cos(303*t);
  const x=cx-camera.x*gScale,y=cy-camera.y*gScale;
  ctx.fillStyle='#08051b';ctx.fillRect(0,0,W,H);
  const ox=x+b.reef.origin.x*gScale,oy=y+b.reef.origin.y*gScale;
  field.draw(ctx,b.zoom,ox,oy,U,false,b.reef.chart);
  ctx.fillStyle=b.slow>.5||b.focus>.12?'#05163983':'#06071f53';ctx.fillRect(0,0,W,H);
  shadeEdges(.87);
  const light=ctx.createRadialGradient(cx,cy,.16*U,cx,cy,.87*U);
  light.addColorStop(0,lilac+'00');light.addColorStop(1,lilac+'10');
  ctx.fillStyle=light;ctx.fillRect(0,0,W,H);
  diveStars(t,b.zoom,ox,oy,b.reef.chart,b.theme);
  const danger=b.tentacles;
  if(danger.tint>0){
    const fog=ctx.createRadialGradient(cx,cy,.09*U,cx,cy,.7*U);
    fog.addColorStop(0,'#48094200');fog.addColorStop(1,'#b211749e');
    ctx.globalAlpha=danger.tint;ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
  }
  ctx.save();ctx.translate(x,y);ctx.scale(gScale,gScale);
  drawEnergy(b);
  for(const arm of danger.arms)drawArm(b,arm);
  for(const g of b.drops){
    const px=g.x,py=g.y+Math.sin(t*5+g.x)*3;
    if(g.slot!=null){
      const c=g.slot===0?b.arm.color:treasures[g.slot].color;
      glow(px,py,62,c,.7);
      rect(px-7,py-85,14,78,c+'26');rect(px-2,py-66,4,52,c+'9f');
      ring(px,py,23+3*Math.sin(6*t),c,2);
      if(g.slot===0)stamp(weaponArt(b.weapon,b.tier+1),px-4,py+4,.85,-.78);
      else stamp(icon('bag'),px,py,1.78);
      if(!g.pulled){
        ctx.beginPath();ctx.arc(px,py,28,-Math.PI/2,-Math.PI/2+turn*g.life/7);
        ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.stroke();
      }
      glint(px,py-29,8,c);
      continue;
    }
    glow(px,py,28,g.heal?hotPink:mint,.41);
    stamp(icon(g.heal?'heart':'gem'),px,py,g.heal?1.07:g.value===2?1.12:.87);
  }
  drawEffects(b,true);
  drawAbility(b);
  if(b.mark)drawMark(b.mark);
  for(const f of b.foes)if(f.wake>0)drawEnemy(f,t);
  for(const f of b.foes)if(f.wake<=0)drawEnemy(f,t);
  for(const s of b.shots){
    const color=arms[s.id].color;
    glow(s.x,s.y,29,color,.68);
    ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.angle);
    rect(-36,-2,34,4,color+'88');rect(-21,-3,23,6,color);
    rect(-10,-1,19,2,ice);
    for(const side of [-1,1]){
      rect(-3,side*5-1,6,3,color);rect(2,side*3-1,5,3,ice);
    }
    ctx.restore();
  }
  for(const v of b.bullets){
    const color=v.style==='needle'?'#ff2865':v.style==='ice'?'#f16fff':v.style==='sun'?'#ff5532':hotPink;
    glow(v.x,v.y,27,color,.84);
    if(v.style!=='ember'){
      ctx.save();ctx.translate(v.x,v.y);ctx.rotate(Math.atan2(v.vy,v.vx));
      if(v.style==='needle'){
        rect(-39,-3,40,6,'#ff3565ac');rect(-24,-2,26,4,'#fff095');
      }
      ctx.fillStyle=color;ctx.strokeStyle=ink;ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(1,-8);ctx.lineTo(10,0);ctx.lineTo(1,8);
      ctx.closePath();ctx.stroke();ctx.fill();rect(-2,-3,6,6,cream);ctx.restore();continue;
    }
    ring(v.x,v.y,7,ink,4);
    ring(v.x,v.y,6,flame,4);
    rect(v.x-4,v.y-4,8,8,cream);
  }
  drawHero(b);
  if(danger.grip)drawGrip(b);
  if(danger.grip||danger.flight||danger.count)drawBearing(b);
  drawEffects(b,false);
  ctx.restore();
  if(b.flash>0){
    ctx.globalAlpha=b.flash*.46;ctx.fillStyle='#ff234c';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
  }
  if(stick){
    ctx.globalAlpha=.75;
    ring(stick.x,stick.y,48,'#8edeea',2);
    ctx.fillStyle='#98ffefa6';ctx.beginPath();ctx.arc(stick.x+stick.dx*40,stick.y+stick.dy*40,18,0,turn);ctx.fill();
    ctx.globalAlpha=1;
  }
  targetMarker(b);
  hud(b);
}
