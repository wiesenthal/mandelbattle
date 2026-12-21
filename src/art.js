// Sprites are drawn on an integer grid, cached, then scaled without filtering.
const ink='#0b0820', cream='#fff6d5', gold='#ffcc52', mint='#50ffdc';
const sky='#8fe8ff', steel='#8697ce', shade='#494581', night='#242047';
const teal='#0cadac', deep='#145380', flame='#ff7656', rust='#ac3a34', wine='#611d40';
const ice='#e7f9ff', hotPink='#ff4373', lilac='#c29aff';
const sprites=new Map();

function sprite(key,size,draw,outline=1){
  if(sprites.has(key))return sprites.get(key);
  const im=document.createElement('canvas');
  im.width=im.height=size;
  const ctx=im.getContext('2d',{willReadFrequently:true}), center=size/2;
  ctx.translate(center,center);
  const box=(color,x,y,w=1,h=1)=>{
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  function poly(color,...xy){
    const points=[];
    for(let i=0;i<xy.length;i+=2) points.push([Math.round(xy[i]),Math.round(xy[i+1])]);
    const ys=points.map(p=>p[1]);
    for(let row=Math.min(...ys);row<Math.max(...ys);row++){
      const y=row+.5,xs=[];
      let [x1,y1]=points.at(-1);
      for(const [x2,y2] of points){
        if((y2>y)!=(y1>y)) xs.push(Math.round(x1+(x2-x1)*(y-y1)/(y2-y1)));
        x1=x2; y1=y2;
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2)box(color,xs[i],row,xs[i+1]-xs[i]);
    }
  }
  function oval(color,cx,cy,rx,ry=rx){
    for(let y=-ry;y<ry;y++){
      const r=Math.round(rx*Math.sqrt(1-((y+.5)/ry)**2));
      box(color,cx-r,cy+y,2*r);
    }
  }
  const mirror=fn=>{fn();ctx.save();ctx.scale(-1,1);fn();ctx.restore()};
  draw({box,poly,oval,mirror});
  if(outline){
    const data=ctx.getImageData(0,0,size,size).data;
    ctx.globalCompositeOperation='destination-over';
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      if(data[(y*size+x)*4+3])box(ink,x-center-outline,y-center-outline,1+2*outline,1+2*outline);
    }
  }
  sprites.set(key,im);
  return im;
}

const uniforms=[
  [deep,teal,mint,steel,shade,ice],
  ['#48217d','#9352df','#deb1ff','#a089d1','#573783','#faf1ff'],
  ['#952745','#ed5236','#ffbb55','#ec9953','#93334d','#fff4be'],
  ['#104654','#128060','#a5f483','#c38c48','#70414a','#ffefb4']
];
function hero(frame=0,id=0){
  const [deep,teal,mint,steel,shade,ice]=uniforms[id];
  return sprite('hero'+id+'-'+frame,112,({poly:p,box:b,oval:o})=>{
    const wave=[0,1,2,1,0,-1,-2,-1][frame];
    // Two ends of a scarf, curling in opposite phases.
    p(deep, -4,1, -19,-6, -30,-4, -40,3+wave, -30,2+wave, -32,5+wave, -24,1,-19,0,-7,7);
    p(teal, -11,0,-25,-3,-37,2+wave,-25,0,-18,0);
    p(teal,-5,1,-18,-4,-30,-14-wave,-43,-14-wave,-39,-11-wave,-49,-9-wave,-37,-8-wave,-27,-5-wave,-18,2,-7,5);
    p(mint,-8,0,-17,-5,-29,-15-wave,-43,-14-wave,-37,-12-wave,-30,-12-wave,-17,-2);
    p('#187c99',-13,1,-31,-9-wave,-43,-9-wave,-30,-6-wave,-18,2);
    p(ice,-35,-14-wave,-30,-15-wave,-24,-10,-30,-13-wave);
    // Cloak and boots.
    p(ink,-7,2,-22,11,-25,16,-14,12,-15,16,5,10,5,2);
    p(deep,-7,2,-22,12,-12,10,-17,14,3,9);
    p(teal,-8,2,-20,11,-7,7,-15,12,0,6);
    const leg=wave>0?1:0;
    p(ink,-6,6,5,6,9,12,7,17,11,20,2,20,0,13,-3,12,-9,16,-15,14+leg,-16,9+leg,-9,10+leg);
    p(shade,-8,10,-5,11,-9,15,-14,14+leg,-15,10+leg);
    p(steel,-10,10,-13,14+leg,-15,11+leg);b(ice,-15,10+leg,3);
    p(steel,1,10,7,11,6,16,9,18,3,18,2,16);
    p(shade,1,11,4,13,4,17,7,19,2,19);b(ice,5,12,2,3);b(gold,2,11,5);
    p(night,-7,1,6,1,5,9,1,12,-5,10,-9,8);
    p(steel,-3,3,5,1,4,7,1,9,-5,6);
    p(ice,-1,3,5,2,3,6,1,7);b(gold,-6,8,10,2);b(rust,-6,9,7);b(cream,0,8,2);
    // Forward gauntlet.
    p(ink,3,0,8,1,10,4,15,0,16,6,10,9,5,8);
    p(steel,6,2,10,5,14,1,14,5,9,8,6,7);b(ice,7,3,2,2);b(gold,11,4,2,3);
    // Back shoulder and fist.
    o(ink,-8,5,6,5);o(shade,-8,4,5,4);p(steel,-13,4,-10,1,-6,1,-4,5,-7,4);
    b(ice,-10,1,4); b(sky,-12,3,4);b(gold,-13,5,8);b(rust,-12,6,7);
    p(ink,-11,7,-15,7,-18,11,-15,14,-10,13,-9,9);
    p(steel,-11,8,-14,8,-17,11,-14,13,-11,12);b(ice,-15,9,4);b(shade,-15,11,4);
    // Knight's collar.
    p(ink,-12,-3,9,-3,6,2,1,5,-8,2);
    p(teal,-11,-2,8,-2,5,1,1,4,-9,1);
    p(mint,-11,-3,8,-3,5,1,-4,1,-10,0);
    b(ice,-8,0,4);
    if(id===3){
      // A deep leaf hood, gilded feather and diagonal leather strap.
      p(ink,-15,-1,-13,-15,-20,-16,-10,-22,3,-22,13,-15,16,-8,12,-7,11,0,2,2,-6,0,-12,4);
      p(deep,-14,-1,-11,-15,-18,-16,-8,-21,4,-21,13,-13,14,-9,6,-3,-11,2);
      p(teal,-16,-16,-7,-21,4,-21,14,-12,1,-14,-13,-6,-6,-16);
      p(mint,-13,-17,-4,-21,4,-21,11,-15,2,-18,-3,-18,-10,-14);
      p(ink,-6,-7,4,-14,15,-10,11,-1,5,1,-1,-1);
      p(gold,-11,-2,-4,-11,5,-16,16,-10,6,-13,1,-12,-6,-6);
      p(cream,2,-14,5,-16,13,-12,6,-14);
      p('#265058',-4,-4,4,-2,12,-4,10,1,3,2);
      b(gold,1,-8,4,2);b(cream,3,-8,2,3);b(cream,10,-9,2,3);
      p(gold,-10,-10,-15,-18,-21,-21,-23,-26,-13,-23,-10,-17,-8,-19,-8,-12);
      p(cream,-23,-26,-15,-24,-10,-19,-17,-22,-14,-19);
      b(ink,-13,-12,6,5);b(gold,-12,-11,4,3);b(mint,-11,-11,2,2);
      p('#8f4934',-5,2,-2,2,6,8,4,10);b(cream,-3,3,2,2);
      return;
    }
    if(id===2){
      // A wrapped headscarf and a copper sun behind the mask.
      o(rust,-4,-10,14);o(gold,-4,-10,13);o(wine,-4,-10,11);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        p(gold,-4+13*Math.cos(a-.19),-10+13*Math.sin(a-.19),-4+17*Math.cos(a),-10+17*Math.sin(a),-4+13*Math.cos(a+.19),-10+13*Math.sin(a+.19));
      }
      o(ink,1,-10,13,11);o(deep,0,-11,12,10);
      p(teal,-12,-9,-9,-17,-1,-21,8,-19,13,-13,4,-16,-5,-13,-10,-5);
      p(mint,-10,-15,-2,-20,6,-19,10,-16,1,-18,-5,-16);
      p(ink,-4,-10,8,-15,14,-9,10,-1,5,1,-1,-2);
      p(gold,-11,-8,-4,-10,8,-17,14,-12,13,-9,7,-13,0,-8,-6,-6);
      b(cream,1,-8,4,3);b(cream,10,-8,2,3);
      p(teal,-9,-5,4,-3,12,-4,10,1,3,4,-9,0);
      p(flame,-8,-3,4,-1,10,-2,4,2,-4,0);
      p(gold,3,-14,7,-20,11,-14,7,-8);
      p(wine,5,-14,7,-18,9,-14,7,-11);b(ice,6,-16,2,3);
      o(ink,-9,-6,4);o(gold,-9,-6,3);o(rust,-9,-6,2);b(ice,-10,-7,2,2);
      return;
    }
    if(id===1){
      // A swept plume and the split horns of a dragon helm.
      p(deep,-4,-12,-10,-20,-24,-17-wave,-17,-23-wave,-7,-26,4,-22,8,-14);
      p(teal,-6,-17,-13,-21,-22,-18-wave,-13,-24-wave,-5,-25,4,-21);
      p(mint,-17,-22-wave,-10,-25,-5,-25,3,-21,-8,-23);
      p(ice,7,-14,15,-24,13,-13,9,-8);
      p(shade,-12,-2,-12,-13,-6,-18,4,-19,11,-15,15,-9,10,-2,5,2,-6,0);
      p(steel,-10,-9,-4,-17,4,-18,11,-14,14,-9,2,-11);
      p(ice,-4,-14,0,-18,5,-18,12,-13,2,-15);
      p(ink,-7,-10,8,-8,15,-11,12,-3,6,1,-3,-2);
      p(mint,-2,-8,5,-6,4,-3,1,-4);b(ice,3,-6,2,2);b(mint,10,-7,2,3);
      p(ice,5,-18,9,-13,10,-3,7,2,5,-9);
      p(gold,1,-12,6,-17,8,-12,6,-8);b(ice,5,-14,2,3);
      p(deep,-5,-12,-13,-15,-18,-23,-19,-11,-14,-2,-8,3,-4,-5);
      p(teal,-6,-10,-15,-14,-18,-22,-17,-10,-11,-4,-12,-8,-6,0);
      p(ice,-17,-21,-12,-15,-5,-11,-11,-11,-15,-13);
      p(gold,-13,-5,-7,-10,-5,-4,-7,2);
      return;
    }
    // Enameled helm with a swept gold wing.
    p(ink,-11,-3,-12,-10,-8,-16,-3,-19,5,-19,10,-16,13,-10,14,-8,12,-6,11,-2,6,1,-4,0);
    p(shade,-10,-3,-11,-10,-7,-16,-2,-18,5,-18,10,-15,12,-9,6,-3,-1,-1);
    p(steel,-8,-10,-5,-16,-1,-18,6,-18,10,-15,13,-9,3,-7);
    p(ice,-6,-12,-2,-16,3,-18,7,-17,11,-13,12,-10,6,-10);
    p('#fff',1,-16,5,-18,9,-16,5,-16,1,-12,-3,-13);
    p(ink,-4,-11,7,-8,13,-10,11,-3,6,0,1,-1,-2,-3);
    p(night,-2,-6,5,-4,11,-5,9,-2,6,-1,1,-2);
    b(teal,2,-6,3,4);b(mint,3,-6,2,3);b('#fff',4,-6,1,2);
    b(mint,9,-7,2,3);b(ice,10,-7,1,2);
    p(shade,-6,-12,8,-10,13,-13,14,-9,8,-7,-3,-9);
    p(ice,-5,-13,8,-11,13,-13,14,-10,8,-9,-3,-11);
    p(gold,3,-18,6,-21,8,-19,8,-13,10,-10,7,-7,5,-11,6,-15);
    b(cream,6,-19,1,6);b(cream,7,-11,2,2);
    p(ink,-3,-9,-7,-15,-13,-17,-19,-22,-17,-14,-14,-11,-18,-12,-14,-7,-8,-4,-4,-4);
    p('#d66924',-4,-8,-8,-14,-13,-16,-18,-20,-16,-14,-11,-10,-16,-11,-11,-7,-6,-5);
    p(gold,-5,-8,-9,-14,-14,-16,-18,-20,-15,-14,-10,-10,-14,-10,-8,-7);
    p(cream,-6,-10,-9,-14,-14,-16,-18,-20,-14,-14,-10,-13);
    o(ink,-5,-6,4);o(gold,-5,-6,3);o(deep,-5,-6,2);b(mint,-6,-7,2,2);b(ice,-6,-7);
  });
}

function weaponArt(id,tier=1){
  const rank=Math.min(tier,4);
  return sprite('weapon'+id+'-'+rank,100,({poly:p,box:b,oval:o})=>{
    const accent=[mint,lilac,flame,gold][id];
    if(rank>=2){
      for(const sign of [-1,1]){
        const fin=(color,...points)=>p(color,...points.map((v,i)=>i%2?sign*v:v));
        if(id===3){
          fin(accent,3,19,9,26,-12,36,-6,28);
          if(rank>=3)fin(ice,5,11,14,18,3,24,8,17);
          if(rank>=4)fin(flame,18,3,28,10,11,5,6,1);
        }else if(id===2){
          for(const dir of [-1,1]){
            o(gold,dir*13,sign*13,rank+1);
            o(rank>=3?lilac:ice,dir*13,sign*13,rank-1);
          }
          if(rank>=4){o(cream,sign*20,0,3);o(cream,0,sign*20,3)}
        }else{
          fin(accent,8,2,15,6,36,rank>=3?10:5,19,4);
          if(rank>=3)fin(ice,12,6,22,8,38,11,26,7);
          if(rank>=4)fin(gold,7,4,3,17,17,8,9,10);
        }
      }
    }
    if(id===3){
      for(const s of [-1,1]){
        const half=(color,...xy)=>p(color,...xy.map((v,i)=>i%2?v*s:v));
        half('#b5612f',-3,0,0,17,-9,29,1,26,6,18,5,0);
        half(gold,1,0,1,17,-9,29,3,23,9,12,5,16,4,0);
        half(cream,3,4,3,18,-4,25,3,22,9,12,5,16);
        half(ice,-8,27,-13,0,-12,0,-7,27);
        half('#ec852b',-2,3,9,1,14,6,2,7);
      }
      b(cream,-16,-1,41,2);p(gold,18,-5,32,0,18,5,22,0);
      b(teal,-2,-4,6,8);b(mint,0,-3,3,6);b(ice,0,-2,2,2);
      return;
    }
    if(id===2){
      for(let k=0;k<4;k++){
        const turn=(color,...path)=>{
          for(let j=0;j<k;j++)for(let i=0;i<path.length;i+=2)
            [path[i],path[i+1]]=[-path[i+1],path[i]];
          p(color,...path);
        };
        turn('#a63e53',-2,-4,6,-14,5,-20,12,-13,12,-6,4,2,0,1);
        turn(flame,0,-4,7,-14,6,-20,11,-12,10,-7,4,0);
        turn(cream,6,-20,12,-13,12,-8,5,0,10,-10);
        turn(gold,1,-2,9,-5,14,-4,8,0);
      }
      o(wine,0,0,6);o(gold,0,0,5);o(rust,0,0,3);b(cream,-1,-2,2,3);
      return;
    }
    const lance=id===1, a=lance?-23:-8, color=lance?lilac:mint;
    b(night,a,-2,32,4);b(lance?'#ad61e6':teal,a,-1,32);
    for(let i=a;i<6;i+=4)b(gold,i,-1,1,2);
    b(gold,a-1,-2,4,4);b(cream,a,-2,2,2);
    if(lance){
      p('#9954ff',8,0,18,-7,46,0,18,7);
      p(ice,11,-1,18,-7,46,0,20,-2);
      p(lilac,10,0,24,-2,46,0,20,2);
      p(cream,14,0,25,-1,46,0,24,1);
      p(gold,9,0,13,-7,21,-10,16,-5,16,5,21,10,13,7);
    }else{
      p(teal,7,-3,28,-4,39,0,28,5,7,3);
      p(ice,8,-4,28,-5,39,0,25,0,10,-1);
      p(mint,9,0,39,0,27,4,13,3);
      p('#fff',11,-3,29,-4,39,0,27,-2);
      p('#167cad',10,-3,27,0,10,2);
      p(ice,9,1,18,0,10,-1);
    }
    p(rust,3,0,7,-7,13,-9,9,-4,10,3,13,9,7,7);
    p(gold,4,0,7,-7,13,-9,8,-3,9,3,13,9,7,6);
    b(cream,7,-6,2,4);b(cream,8,4,2,2);
    o(wine,7,0,4);o(gold,7,0,3);o(deep,7,0,2);b(color,6,-1,2,2);
    b(ink,-2,-3,6,7);b(steel,-2,-2,5,5);b(ice,-1,-2,4,2);b(shade,-2,1,4,2);
  });
}

function monster(type,frame){
  return sprite(type+frame,80,({poly:p,box:b,oval:o,mirror})=>{
    const beat=[0,2,4,2,0,-2,-4,-2][frame];
    function eye(x,y,r){
      o(ink,x,y,r+1,r);o(flame,x,y,r,r-1);o(cream,x,y-1,r-1,r-2);
      o(wine,x,y,Math.ceil(.31*r),r-1);b(ink,x-1,y-r+1,2,r*2-2);b('#fff',x-2,y-2,2,2);
    }
    if(type==='bat'){
      mirror(()=>{
        p(wine,3,-2,9,-8+beat,16,-10+beat,13,-4+beat,15,1+beat,10,0+beat,10,5+beat,4,3);
        p('#e83a64',5,-2,10,-8+beat,16,-10+beat,13,-5+beat,8,-3+beat,10,1+beat);
        p('#ff8993',6,-4,11,-9+beat,16,-10+beat,10,-7+beat);
      });
      o(ink,0,0,9,8);o('#951c52',0,0,8,7);o(hotPink,0,-1,7,6);
      mirror(()=>{
        p(hotPink,1,-5,7,-10,6,-3);b(flame,4,-6,2);
        p(cream,2,5,5,4,4,8);
      });
      eye(0,0,6);
    }else if(type==='mage'){
      p('#633bba',-10,4,-11,-5,-4,-14,3,-15,10,-6,11,4,14,11+beat,6,9,2,16-beat/2,-3,10,-11,12+beat);
      p(lilac,-10,5,-10,-5,-4,-14,4,-15,10,-5,6,-9,0,-11,-8,-4);
      p('#393071',-7,4,3,-2,8,5,12,10+beat,5,6,2,13-beat/2,-2,7,-8,9);
      o(ink,0,-2,8,7);
      mirror(()=>{
        p('#ff77f4',1,-1,7,-4,4,1,1,2);b('#fff',3,-1,2);
        o('#f644b0',14,3+beat,3);b(cream,13,1+beat,2,3);
        p(gold,0,6,8,2,5,6,0,8);
      });
      p(gold,0,-15,3,-10,0,-6,-3,-10);b(cream,-1,-12,2,3);
    }else if(type==='hunter'){
      mirror(()=>{
        p('#962657',1,4,6,-10,21,-14-beat,13,-3,20,8+beat,8,4,4,15);
        p('#ff494e',5,2,9,-8,21,-14-beat,10,-2,16,5+beat,8,2,4,12);
        p(cream,10,-7,21,-14-beat,12,-5);
        b(gold,13,1,3,2);
      });
      p(wine,0,-15,10,-2,0,16,-10,-2);
      p('#ff704c',0,-14,7,-2,0,13,-7,-2);
      eye(0,-1,7);b(cream,-1,8,2,6);
    }else if(type==='watcher'){
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+beat*.055;
        const point=(u,v)=>[u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)];
        p('#773299',...point(7,-6),...point(21,-5),...point(15,1),...point(9,5));
        p('#ff64bf',...point(9,-4),...point(21,-5),...point(13,-1));
        p(cream,...point(16,-4),...point(22,-6),...point(19,-3));
        const [x,y]=point(14,2);
        o(ink,x,y,3);o(hotPink,x,y,2);b(cream,x-1,y-1,1,2);
      }
      o(ink,0,0,13);o('#8036b4',0,0,12);o('#ea56df',0,-1,11);
      eye(0,0,10);
      mirror(()=>p(gold,1,-8,8,-7,12,-12,10,-4,5,-4));
    }else if(type==='manta'){
      mirror(()=>{
        p('#293287',0,2,9,-9,21,-8,36,-23+beat,33,6+beat,24,4,20,15,13,7,8,18,7,2);
        p('#2d8ecc',7,-7,19,-11,37,-23+beat,26,1+beat,23,-2,17,8,12,1,10,5);
        p(sky,9,-7,19,-12,37,-23+beat,27,-10+beat,31,-17+beat,17,-4);
        p(ice,34,-19+beat,36,-25+beat,38,-21+beat,34,-15+beat);
        p(mint,19,-3,30,-8+beat,25,-2+beat,23,-5,17,3);
        p(lilac,3,8,11,9,16,20+beat,12,17,9,25+beat,7,14);
        p('#46a6ea',1,-6,4,-17,15,-22,9,-9,12,-3);
        p(ice,4,-14,14,-22,10,-15,4,-10);
      });
      o('#334098',0,-1,13,14);o(ink,0,1,11,10);
      mirror(()=>{
        p(mint,1,0,5,-3,10,-3,6,3,2,4);b(ice,3,0,3,2);
        p(sky,3,6,13,1,9,10,2,15,6,8);
      });
      p(ice,0,-19,6,-8,0,0,-6,-8);
      p('#477ada',0,-14,3,-8,0,-3,-3,-8);
      p(mint,0,6,5,12,0,22,-5,12);
    }else if(type==='scarab'){
      mirror(()=>{
        p('#832657',5,3,24,-9,34,-3+beat,27,4,34,11+beat,17,13,14,19,9,10);
        p('#ff5860',7,1,29,-6+beat,26,3,31,9+beat,17,10);
        p(gold,10,-4,29,-10,38,-2+beat,28,-4,15,4);
        p(cream,24,-9,29,-10,37,-2+beat,30,-6);
        p(flame,6,15,18,13,25,26+beat,18,20,13,24);
        p(gold,2,-7,12,-17,18,-27,19,-16,15,-2);
        p(cream,11,-15,18,-27,16,-17);
      });
      o(wine,0,0,18,20);o(gold,0,-2,16,18);o(ink,0,-1,14,13);
      mirror(()=>{
        p('#e3802c',0,1,13,-8,18,5,12,16,4,19);
        p(gold,3,8,15,0,17,5,9,14,4,16);
        p(cream,4,6,16,-1,16,2,6,9);
      });
      eye(0,0,9);p(flame,0,-27,7,-15,0,-8,-7,-15);
      p(cream,0,-23,4,-15,0,-11,-4,-15);
      p(gold,0,25,5,17,0,10,-5,17);
    }else if(type==='ram'){
      o(rust,0,0,13,12);o('#eb5c37',0,-2,12,10);o(ink,0,2,10,7);
      mirror(()=>{
        p('#af3040',3,-3,14,-9,17,1,12,11+beat/2,6,12,10,5);
        p(flame,6,-1,14,-9,16,-1,12,4,14,-3);
        p(gold,6,-4,10,-10,11,-17,14,-10,13,-5,8,0);
        p(cream,10,-8,11,-17,13,-10,11,-7);
        p(gold,1,3,8,0,6,4,2,5);b(cream,4,2,2,2);
        p(cream,4,7,9,5,8,11);
      });
      p(gold,-8,-8,0,-12,8,-8,0,3);p(cream,-4,-9,0,-11,4,-9,0,-7);
    }else{
      mirror(()=>{
        p(wine,7,8,14,-10,32,-15+beat,24,0,21,16,13,25,14,11,8,19);
        p('#b33069',10,10,17,-8,31,-14+beat,19,4,16,15);
        p(flame,18,-8,32,-15+beat,26,-7+beat,21,-6);
        o('#942355',26,12+beat,7);o(flame,26,10+beat,5);
        for(let k=-1;k<=1;k++)p(gold,24+k*4,14+beat,27+k*4,14+beat,24+k*4,22+beat-2*k);
      });
      o(night,0,0,19,19);o('#77215e',0,0,17,17);o(hotPink,0,-1,15,13);
      mirror(()=>{
        p('#ae4839',0,-10,5,-22,10,-15,20,-19,25,-28,24,-11,17,-2,13,-7);
        p(gold,1,-11,5,-21,10,-14,20,-18,25,-28,21,-11,16,-6,12,-11);
        p(cream,9,-13,20,-18,25,-28,20,-14);
        p(gold,1,16,12,9,13,15,6,17,0,24);
        p(cream,3,13,7,10,7,17);
      });
      p(gold,-7,-14,0,-29,7,-14,0,-9);
      p(hotPink,-4,-15,0,-24,4,-15,0,-11);
      eye(0,1,12);
    }
  });
}

// Title lettering with stepped bevels and a second, extruded layer.
function titleArt(){
  const c=document.createElement('canvas');
  c.width=194;c.height=88;
  const g=c.getContext('2d');
  const glyph={
    M:[0,32,0,0,8,0,14,12,20,0,28,0,28,32,20,32,20,15,14,26,8,15,8,32],
    A:[0,32,0,8,7,0,19,0,26,8,26,32,18,32,18,25,8,25,8,32,0,32,0,10,8,10,8,18,18,18,18,10,15,7,11,7,8,10,0,10],
    N:[0,32,0,0,8,0,18,17,18,0,26,0,26,32,18,32,8,15,8,32],
    D:[0,32,0,0,19,0,26,7,26,25,19,32,0,32,0,7,8,7,8,25,15,25,18,22,18,10,15,7,8,7,0,7],
    E:[0,32,0,0,24,0,24,7,8,7,8,13,21,13,21,19,8,19,8,25,24,25,24,32],
    L:[0,32,0,0,8,0,8,24,23,24,23,32],
    B:[0,32,0,0,21,0,27,6,27,12,23,16,27,20,27,26,21,32,0,32,0,7,9,7,9,13,17,13,19,11,19,9,17,7,9,7,0,7,0,19,9,19,9,25,17,25,19,23,19,21,17,19,9,19,0,19],
    T:[0,8,0,0,26,0,26,8,17,8,17,32,9,32,9,8]
  };
  function line(text,offset,colors){
    const dots=[], mask=new Set();
    let left=0;
    for(const char of text){
      const path=glyph[char];
      let right=0;
      for(let y=0;y<32;y++){
        const xs=[];
        for(let i=0;i<path.length;i+=2){
          const a=path[i],b=path[i+1],u=path[(i+2)%path.length],v=path[(i+3)%path.length];
          right=Math.max(right,a);
          if((b>y)!=(v>y))xs.push(Math.round(a+(u-a)*(y+.5-b)/(v-b)));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2)for(let x=xs[i];x<xs[i+1];x++){
          const px=x+left+9+Math.floor((66-offset-y)/6);
          dots.push([px,y]);mask.add(px+256*y);
        }
      }
      left+=right+2;
    }
    for(const [color,o,r] of [[ink,4,4],[ink,0,4],['#391337',4,2],['#9b3749',3,1],['#491634',0,1]]){
      g.fillStyle=color;for(const [x,y] of dots)g.fillRect(x-r,y+offset+o-r,2*r+1,2*r+1);
    }
    for(const [x,y] of dots){
      const i=x+256*y;
      const tone=!mask.has(i-256)||!mask.has(i-1)?0:
        !mask.has(i+256)||!mask.has(i+1)?5:!mask.has(i+512)||!mask.has(i+2)?4:
        y<11?1:y<16?2:y<23?3:4;
      g.fillStyle=colors[tone];g.fillRect(x,y+offset,1,1);
    }
  }
  line('MANDEL',6,['#fff','#fffdeb','#fff4cd','#ffdea1','#ffbc73','#bf5f52']);
  line('BATTLE',41,['#fff4ac','#ffdd49','#ffbf33','#ff9227','#ff621d','#ca3032']);
  return c;
}

function icon(name){
  return sprite('icon'+name,24,({box:b,poly:p,oval:o,mirror})=>{
    const colors=['#0b6946','#20d887','#a9ffca'];
    if(name==='potion'){
      o('#a83155',0,3,8);o('#ff5e79',0,2,7);b(sky,-3,-7,6,6);
      b(wine,-4,-10,8,4);b(gold,-4,-10,8,2);b(cream,-4,2,8,2);b(cream,-1,-1,2,8);
      b(ice,-5,-1,2,2);b(ice,-2,-6,2,4);
    }else if(name==='dive'){
      for(let i=0;i<3;i++){
        const y=i*6-10;
        p([ice,sky,'#7c99ff'][i],-9,y,0,y+4,9,y,9,y+4,0,y+9,-9,y+4);
      }
    }else if(name==='bag'){
      p('#8d4a47',-6,-10,6,-10,4,-5,9,1,9,7,6,10,-6,10,-9,6,-9,0,-4,-5);
      o('#d57a39',0,3,8,6);b(cream,-5,-6,10,2);b(gold,-4,-10,8,3);
      p(gold,0,-3,6,2,0,9,-6,2);o(wine,0,3,3);b(ice,-1,0,2,3);
    }else if(name==='crown'){
      p('#d6672b',-10,-6,-5,-1,0,-8,5,-1,10,-6,7,6,-7,6);
      p(gold,-10,-7,-4,-2,0,-9,4,-2,10,-7,7,3,-7,3);
      b(cream,-7,3,14,2);o(flame,0,-1,2);
    }else if(name==='star'){
      o(gold,0,2,8);o(ink,0,2,5);
      p(cream,0,-11,3,-7,7,-5,3,-3,0,2,-3,-3,-7,-5,-3,-7);o(gold,0,-5,2);
    }else if(name==='guard'){
      p(sky,0,-10,9,-7,8,2,0,11,-8,2,-9,-7);
      p('#4487d6',0,-7,6,-5,5,2,0,7,-5,2,-6,-5);b(ice,-1,-6,2,11);b(ice,-4,-2,8,2);
    }else if(name==='fang'){
      p('#af3d64',-9,-4,-5,-9,4,-8,9,-3,0,11);
      p(hotPink,-9,-4,9,-4,-1,9);p('#ff8272',-4,-9,4,-9,9,-4,-9,-4);
      p(cream,-4,-4,2,-4,0,7);b(ice,-4,-7,4,2);
    }else if(name==='gem'||name==='ember'){
      const a=name==='gem'?colors:[wine,flame,cream];
      p(a[0],0,-8,6,0,0,8,-6,0);p(a[1],0,-8,4,0,0,5,-6,0);p(a[2],0,-8,0,2,-4,0);b('#fff',-2,-4,2,3);
    }else if(name==='heart'||name==='empty'){
      const full=name==='heart';
      mirror(()=>p(full?'#b32050':night,0,-4,3,-7,6,-7,9,-4,9,0,0,9));
      if(full){
        mirror(()=>p('#f63255',0,-4,3,-7,6,-7,9,-4,8,-1,0,6));
        b('#ff8392',-7,-4,5,3);b(cream,-6,-5,4,2);b(cream,-7,-3,2,2);
      }
    }else if(name==='cup'){
      mirror(()=>{
        b('#e07932',0,-8,6,9);b(gold,5,-7,5,2);b(gold,8,-5,2,4);b(gold,6,-2,3,3);
        b(gold,4,0,3,2);b(gold,0,0,4,3);b(gold,0,2,2,5);b(gold,0,6,5,2);b(rust,0,8,6,2);
      });b(gold,-6,-8,10,8);b(cream,-7,-9,14,2);b(cream,-4,-6,2,5);b(cream,-2,5,4,2);
    }else if(name==='skull'){
      o(cream,0,-1,8,7);b(cream,-5,3,10,5);
      mirror(()=>{b(ink,1,-2,5,4);b(ink,1,6,1,2)});b(ink,-1,2,2,2);
    }else if(name==='dash'){
      for(let j=-1;j<2;j++)b(mint,-10+(j===0?0:3),j*4,7,2);
      p(mint,-3,-8,3,-8,11,0,3,8,-3,8,4,0);
      p(ice,-1,-8,3,-8,11,0,5,0);
    }else if(name==='aegis'){
      p(mint,0,-10,10,-7,9,3,0,11,-9,3,-10,-7);
      p(deep,0,-7,7,-5,6,2,0,8,-6,2,-7,-5);
      p(teal,0,-7,7,-5,6,2,0,8);
      p(cream,0,-6,2,-2,5,0,2,1,0,6,-2,1,-5,0,-2,-2);
    }else if(name==='beam'){
      p(lilac,0,-10,10,-10,2,-3,9,-3,-7,11,-3,2,-10,2);
      p(ice,1,-8,5,-8,-3,0,2,0,-4,6,-1,0,-6,0);
      b(sky,-9,-7,5,2);b(sky,-8,-9,2,6);b(cream,5,6,5,2);b(cream,6,4,2,6);
    }else if(name==='vortex'){
      o(flame,0,0,10);o(wine,0,0,8);
      for(const side of [-1,1]){
        const path=[-10,-3,-4,-9,6,-8,8,-5,1,-6,-4,-3,-5,3];
        p(gold,...path.map(n=>n*side));
      }
      o(cream,0,0,3);o(flame,0,0,1);
    }else if(name==='rain'){
      for(const x of [-7,0,7]){
        const y=x===0?2:-3;
        b(gold,x-1,-7+y,2,12);b(cream,x,-7+y,1,9);
        p(gold,x-3,1+y,x,9+y,x+3,1+y);
        p(cream,x-3,-8+y,x,-6+y,x+3,-8+y,x,0+y);
      }
    }else if(name==='energy'){
      mirror(()=>{
        p(gold,0,-10,3,-3,8,-6,5,0,10,1,4,3,6,8,2,5,0,11);
        p(cream,0,-7,2,-1,7,1,2,2,0,6);
      });
    }else if(name==='orbit'){
      o(lilac,0,0,9);o(ink,0,0,7);o(mint,0,0,3);o(ice,6,-5,3);o(ice,-6,5,3);
    }else if(name==='bolt'){
      p(gold,0,-10,8,-10,1,-2,8,-2,-6,11,-2,2,-8,2);p(cream,0,-10,3,-10,-3,0,-6,0);
    }else if(name==='shield'){
      p(sky,0,-9,8,-6,7,3,0,10,-7,3,-8,-6);p(steel,0,-6,6,-4,5,2,0,7,-5,2,-6,-4);
      b(ice,-1,-4,2,8);b(ice,-4,-2,8,2);
    }else if(name==='blade'){
      p(ice,-5,2,5,-8,10,-9,8,-3,-2,6);p(mint,-5,2,10,-9,8,-3,-2,6);
      p(gold,-10,0,-8,-2,2,8,0,10);p(gold,-10,7,-6,3,-3,6,-7,10);
    }
  });
}
