// A local coordinate is a displacement from this reference in units of
// 2^-z. Keep the chart center as integers on a dyadic lattice, so that
// recentering arithmetic never replaces the point the player chose.
function localChart(z,u,v,limit){
  if(!z)return {z:0,u:0n,v:0n,x:Coast.x,y:Coast.y,scale:1,n:0};
  const shift=BigInt(z),bits=shift+88n,unit=1n<<bits,step=1n<<88n;
  const center=(zero,offset)=>(zero*13n*unit+37200000n*offset*step)/130000000n;
  const a=center(-7615740n,u),b=center(-847596n,-v);
  const real=x=>Number(x>>shift)/2**88;
  const chart={z,u,v,x:real(a),y:real(b),scale:2**-z,n:0};
  // Expand z_n(c + delta) through the cubic term once per chart. Stop
  // well before the orbit separates, then iterate each sample directly.
  let x=0n,y=0n,d=0n,e=0n,g=0n,h=0n,j=0n,k=0n;
  const small=(value,l)=>value<l&&value>-l;
  const first=unit>>15n,second=unit>>29n,third=unit>>43n;
  while(chart.n<limit-1&&x*x+y*y<16n*unit*unit){
    const dj=(2n*(x*j-y*k+d*g-e*h))>>bits,dk=(2n*(x*k+y*j+d*h+e*g))>>bits;
    const dg=(2n*(x*g-y*h)+d*d-e*e)>>bits,dh=(2n*(x*h+y*g+d*e))>>bits;
    const dd=((2n*(x*d-y*e))>>bits)+step,de=(2n*(x*e+y*d))>>bits;
    if(!small(dd,first)||!small(de,first)||!small(dg,second)||!small(dh,second)||
      !small(dj,third)||!small(dk,third))break;
    const next=((x*x-y*y)>>bits)+a;
    y=((2n*x*y)>>bits)+b;x=next;d=dd;e=de;g=dg;h=dh;j=dj;k=dk;chart.n++;
  }
  return Object.assign(chart,{sx:real(x),sy:real(y),d:real(d),e:real(e),
    g:real(g),h:real(h),j:real(j),k:real(k)});
}

const Coast = {
  x:-.761574,y:-.0847596,span:3.72,rim:.00175,
  start:{x:-.90,y:-.535},
  previewZoom:Math.log2(3.72/.0225),
  budget(level){return 480+Math.max(0,level-16)*7},
  // Returns the exterior distance in viewport units. Negative is interior.
  // The worker and collision grid run this same orbit and derivative.
  distance(u,v,c,limit,span,out){
    const a=c.x+u*c.scale,b=c.y+v*c.scale;
    if(!c.n){
      const q=(a-.25)**2+b*b;
      if(q*(q+a-.25)<=.25*b*b||(a+1)**2+b*b<=.0625)return -1;
    }
    let x=0,y=0,dx=0,dy=0;
    if(c.n){
      const r=u*u-v*v,s=2*u*v;
      x=c.sx+c.d*u-c.e*v+c.g*r-c.h*s+c.j*(u*r-v*s)-c.k*(u*s+v*r);
      y=c.sy+c.d*v+c.e*u+c.g*s+c.h*r+c.k*(u*r-v*s)+c.j*(u*s+v*r);
      dx=c.d+2*(c.g*u-c.h*v)+3*(c.j*r-c.k*s);
      dy=c.e+2*(c.g*v+c.h*u)+3*(c.k*r+c.j*s);
    }
    for(let n=c.n;n<limit;n++){
      const r=x*x,s=y*y;
      if(r+s>256){
        const logR=Math.log(r+s)*.5,mag=dx*dx+dy*dy;
        const len=Math.sqrt((r+s)/mag);
        if(out){
          out.iter=n-Math.log2(logR);
          out.light=(-.6*(x*dx+y*dy)+.8*(y*dx-x*dy))*len/(r+s);
        }
        return len*logR/span;
      }
      const tx=2*(x*dx-y*dy)+c.scale;
      dy=2*(x*dy+y*dx);dx=tx;
      y=2*x*y+b;x=r-s+a;
    }
    return -1;
  },
  // A detail first resolves when its exterior distance spans about one pixel.
  // Express that distance in the original plane, in log space. Doubling zoom
  // also doubles d, so a revealed contour keeps its hue across every redraw.
  colorIndex(d,level,rim,period){
    const reveal=level*.5-Math.log2(d/rim);
    return reveal>0&&Number.isFinite(reveal)?Math.floor(reveal*20)%period:0;
  },
  paint({w,h,x,y,span,unit,chart,limit,rim,palette,level},pixels,start=0,end=h){
    const step=span/unit,out={iter:0,light:0};
    for(let j=start;j<end;j++){
      const v=y-(j+.5-h/2)*step;
      let index=j*w*4;
      for(let i=0;i<w;i++){
        const u=x+(i+.5-w/2)*step;
        const d=Coast.distance(u,v,chart,limit,span,out);
        let red=5,green=5,blue=21;
        if(d>=0){
          const k=out.iter,t=1/(1+d*65),l=t*t,hot=l**6,fire=hot**4;
          const bands=.5+.5*Math.cos(4.6*Math.sqrt(k));
          const waves=.5+.5*Math.cos(1.4*k);
          const relief=Math.max(0,out.light)*t,shade=Math.min(0,out.light)*t;
          // Narrow contour lines reveal satellite branches and escape bands.
          const ridge=(.5+.5*Math.cos(13*k))**8;
          const thread=(.5+.5*Math.cos(8.8*Math.log(1+d*380)))**7;
          const line=(.5*ridge+.8*thread)*t;
          const haze=1+bands*.48+waves*.28;
          const body=t*.63+l*.56+relief*.54+shade*.32+line*.64;
          const edge=l*.39+hot*.96+relief*.46+shade*.16+line*.29;
          const core=fire*.82+(d<rim?.31:0)+line*.28;
          const colors=palette.length===1?palette[0]:palette[Coast.colorIndex(d,level,rim,palette.length)];
          red=colors[0]*haze+colors[3]*body+colors[6]*edge+colors[9]*core;
          green=colors[1]*haze+colors[4]*body+colors[7]*edge+colors[10]*core;
          blue=colors[2]*haze+colors[5]*body+colors[8]*edge+colors[11]*core;
        }
        pixels[index++]=red;pixels[index++]=green;pixels[index++]=blue;pixels[index++]=255;
      }
    }
  }
};

class Reef {
  constructor(){
    this.cells=new Map();
    this.origin={x:0,y:0};
    this.chart=localChart(0);
  }
  update(short,depth,p){
    const level=Math.floor(depth/50),z=depth/100;
    const frame=Math.floor(z/4)*4;
    if(p&&frame>=20&&frame>this.chart.z){
      const shift=BigInt(frame-this.chart.z),pitch=short*2**(z-frame)/13;
      const x=Math.round((p.x-this.origin.x)/pitch),y=Math.round((p.y-this.origin.y)/pitch);
      const u=(this.chart.u<<shift)+BigInt(x),v=(this.chart.v<<shift)+BigInt(y);
      this.chart=localChart(frame,u,v,Coast.budget(level-1));
      this.origin.x+=x*pitch;this.origin.y+=y*pitch;
      this.cells.clear();
    }
    if(this.level!==level||this.short!==short){
      this.cells.clear();this.short=short;this.level=level;
      this.base=Math.min(2.45,short*.00345);
      this.limit=Coast.budget(level);
      this.span=Coast.span*2**(this.chart.z-level/2);
      this.step=this.span*this.base/short;
    }
    this.unit=this.base*2**(z-level/2);
  }
  solid(i,j){
    const key=Math.max(Math.abs(i),Math.abs(j))<33554432?i+j*67108864:i+','+j;
    const known=this.cells.get(key);
    if(known!==undefined)return known;
    const result=Coast.distance(i*this.step,-j*this.step,this.chart,this.limit,this.span,null)<Coast.rim;
    this.cells.set(key,result);
    return result;
  }
  contains(pos){
    return this.solid(Math.round((pos.x-this.origin.x)/this.unit),Math.round((pos.y-this.origin.y)/this.unit));
  }
  // A coarse search finds a branch even outside the viewport. Refine the
  // bearing against real solid cells so a throw always aims at the terrain.
  nearestWall(pos,previous){
    const u=this.unit,ox=this.origin.x,oy=this.origin.y;
    const x=(pos.x-ox)/u,y=(pos.y-oy)/u;
    let best=Infinity,ix,iy;
    const check=(i,j)=>{
      const d=(i-x)**2+(j-y)**2;
      if(d<best&&this.solid(i,j)){best=d;ix=i;iy=j}
    };
    if(previous)check(Math.round((previous.x-ox)/u),Math.round((previous.y-oy)/u));
    let stride=2;
    for(;stride<=256;stride*=2){
      const cx=Math.round(x/stride)*stride,cy=Math.round(y/stride)*stride;
      for(let j=-15;j<=15;j++)for(let i=-15;i<=15;i++){
        check(cx+i*stride,cy+j*stride);
      }
      if(best<(14*stride)**2)break;
    }
    if(!isFinite(best)){
      // Stay in local coordinates even if the entire search area is open.
      // Keep pulling along the last known bearing and rescan on the way.
      const a=previous?Math.atan2(previous.y-pos.y,previous.x-pos.x):0;
      return {x:pos.x+this.short*3*Math.cos(a),y:pos.y+this.short*3*Math.sin(a)};
    }
    for(let s=stride;s>=1;s/=2){
      const cx=ix,cy=iy;
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)check(cx+i*s,cy+j*s);
    }
    return {x:ox+ix*u,y:oy+iy*u};
  }
  // Return the nearest solid sample inside the circular body.
  contact(pos,radius){
    const u=this.unit, r=radius/u+.65;
    const {x:ox,y:oy}=this.origin, x=(pos.x-ox)/u, y=(pos.y-oy)/u;
    const i0=Math.round(x),j0=Math.round(y);
    if(this.solid(i0,j0))return {x:ox+i0*u,y:oy+j0*u};
    let best=r*r,nearest=null;
    for(let j=Math.ceil(y-r);j<=y+r;j++){
      const dy=(y-j)**2;
      if(dy>=best)continue;
      for(let i=Math.ceil(x-r);i<=x+r;i++){
        const d=dy+(x-i)**2;
        if(d<best&&this.solid(i,j)){
          nearest={x:ox+i*u,y:oy+j*u};best=d;
        }
      }
    }
    return nearest;
  }
  sweep(from,to,radius){
    const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/Math.min(6,radius*.5)));
    let clear=from;
    for(let i=1;i<=n;i++){
      const t=i/n;
      const test={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
      const point=this.contact(test,radius);
      if(point)return {point,clear};
      clear=test;
    }
    return null;
  }
}
