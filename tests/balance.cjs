// Matched seeds, starting weapons and upgrade priorities. The second pilot
// only changes course once a targeting ring stops tracking. The third adds
// counters, charged attacks and class abilities. This measures bots, not human win rates.
const fs=require('node:fs');
const path=require('node:path');
const src=['coast','tentacles','realms','battle'].map(id=>fs.readFileSync(path.join(__dirname,'../src',id+'.js'),'utf8'));
const {Battle,dist,along,towards}=new Function(src.join('\n')+';return {Battle,dist,along,towards}')();

function run(seed,play){
  let x=seed*2239;
  const random=()=>((x=Math.imul(x,16807)>>>0)/4294967296);
  const b=new Battle(1264,790,3,()=>{},random),p=b.player;
  let damage=0,hold=false,control={};
  for(let i=0;i<60*130&&b.bosses<1&&p.hp;i++){
    if(b.state==='draft'){
      const j=['power','rapid','heart','arc','orbit'].map(key=>b.choices.findIndex(c=>c.key===key)).find(j=>j>=0);
      b.choose(j??0);
    }
    if(i%7===0){
      const f=b.boss||b.nearest(p,660),wall=b.tentacles.edge;
      const bearing=wall?towards(p,wall):Math.PI;
      const gap=wall?dist(p,wall):150;
      let a=bearing+(gap>200?.54:gap<105?2.76:1.48);
      if(play!=='strafe'&&b.mark?.left<=.57){
        const away=towards(b.mark,p);
        a=away+Math.PI/3;
        if(b.reef.sweep(p,along(p,a,133),p.r+5))a=away-Math.PI/3;
      }
      if(play==='technique'){
        const shot=b.bullets.find(s=>dist(s,p)<130&&Math.cos(towards(s,p)-Math.atan2(s.vy,s.vx))>.84);
        if(!b.mark&&!b.dashCD&&shot&&!b.reef.sweep(p,along(p,towards(p,shot),245),p.r+5))b.dash(towards(p,shot));
        if(!b.abilityCD&&(b.foes.length>=6||b.bullets.length>=12))b.activate();
        hold=!!f&&(f.elite||f===b.boss)&&f.open===0&&dist(f,p)<390&&b.focus<.63;
      }
      if(p.hp<=4&&b.potions)b.potion();
      control={x:Math.cos(a),y:Math.sin(a),fire:!!f,aim:f?towards(p,f):0,attack:hold};
    }
    const prev=p.hp;
    b.step(1/60,control);
    if(p.hp<prev)damage+=prev-p.hp;
  }
  return {seed,damage,bosses:b.bosses,health:p.hp,baits:b.baits,parries:b.parries,depth:Math.round(b.depth)};
}
for(const play of ['strafe','dodge','technique']){
  const runs=Array.from({length:8},(_,i)=>run(i+1,play));
  console.log(play,runs.filter(r=>r.bosses>0).length+'/8 cleared the Spiral King',JSON.stringify(runs));
}
