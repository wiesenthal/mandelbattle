const regions=[
  {boss:'Spiral King',sprite:'king',color:'#ff9462',hint:'Weave through the rings and dodge his charge'},
  {boss:'Frostwing',sprite:'manta',color:'#77eeff',hint:'Slip between the curving ice shards'},
  {boss:'Sun Scarab',sprite:'scarab',color:'#ffe267',hint:'Stay in the gaps between the rays'}
];
// Each palette gives the sky, surrounding haze, thin branches and hot core.
const themes=[
  {name:'Ember Coast',rgb:[12,9,41, 73,27,117, 158,49,-76, 126,134,5],accent:[255,148,98]},
  {name:'Glass Reef',rgb:[6,14,39, 34,47,124, 13,128,79, 166,133,109],accent:[119,238,255]},
  {name:'Sunken Gold',rgb:[26,9,31, 80,29,64, 138,94,-37, 142,139,22],accent:[255,226,103]},
  {name:'Orchid Rift',rgb:[20,6,38, 62,24,123, 98,18,69, 189,148,56],accent:[255,142,226]},
  {name:'Jade Sea',rgb:[4,18,32, 14,68,93, 21,116,9, 161,133,0],accent:[93,255,188]}
];
const themeLength=760;
function themeAt(depth){
  const stage=Math.max(0,depth/themeLength),index=Math.floor(stage)%themes.length;
  const next=(index+1)%themes.length,t=stage%1,blend=t*t*(3-2*t);
  const from=themes[index],to=themes[next];
  const mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*blend);
  const weight=k=>k===index?1-blend:k===next?blend:0;
  const color='#'+mix(from.accent,to.accent).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  return {name:(blend<.5?from:to).name,colors:mix(from.rgb,to.rgb),color,
    ice:weight(1)+weight(4),gold:weight(2)+weight(3)};
}
// Sample the repeating gradient every five meters once for the tile renderer.
const terrainPalette=Array.from({length:themes.length*themeLength/5},(_,i)=>themeAt(i*5).colors);
const treasures=[
  null, // The first slot is the class weapon.
  {name:'Frost guard',art:'guard',color:'#79dfff',info:t=>'Blocks a monster hit every '+guardTime(t)+'s'},
  {name:'Star ring',art:'star',color:'#ffd668',info:t=>t<=4?'Twin side shots every '+ringInterval(t)+' volleys':'Twin shots at '+(75+8*(t-4))+'% every 2 volleys'}
];
const guardTime=tier=>tier<=6?20-tier*2:Math.round((4+4/(1+.18*(tier-6)))*10)/10;
const ringInterval=tier=>Math.max(2,6-tier);

function bossVolley(b,f){
  const a=f.dir,angry=f.angry;
  switch(f.variant){
    case 1:{
      const n=angry?9:7;
      for(let i=0;i<n;i++){
        const angle=a+i*tau/n;
        b.shoot(f,angle,137,.72,'ice');
        b.shoot(f,angle+.27,166,-.42,'ice');
      }
      f.cd=angry?.94:1.38;
      break;
    }
    case 2:{
      const n=angry?8:6;
      for(let i=0;i<n;i++){
        const angle=a+i*tau/n;
        for(let j=0;j<3;j++)b.shoot(f,angle+j*.052,106+j*49,0,'sun');
      }
      f.cd=angry?1.08:1.52;
      break;
    }
    default:{
      const n=angry?16:11;
      for(let j=0;j<n;j++){
        b.shoot(f,a+j*tau/n,155);
        if(angry)b.shoot(f,a+(j+.5)*tau/n,96,.24);
      }
      f.cd=angry?.98:1.4;
    }
  }
}
