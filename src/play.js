document.querySelector('h1').append(titleArt());
document.querySelectorAll('canvas[data-icon]').forEach(c=>setIcon(c,icon(c.dataset.icon)));
const storage={
  get(key){try{return Number(localStorage.getItem('Mandelbattle.'+key))||0}catch{return 0}},
  put(key,v){try{localStorage.setItem('Mandelbattle.'+key,v)}catch{}}
};
let best=storage.get('depth'), selection=clamp(storage.get('weapon')|0,0,arms.length-1);
let battle=null, pullback=null, mode='menu', stick=null, pointer=null, manual=null, tap=false;
let lastFrame=0,menuTime=0,previousTier=0,blockedUntil=0,runBest=0;
const keys=new Set(),touch=matchMedia('(pointer:coarse)').matches;
let boostFinger=null,chargeFinger=null;
const sound=new Sound(!!storage.get('muted'));
for(const id in soundGroups)if(storage.get('mute.'+id))sound.off.add(id);
function showSound(){
  $('sound').setAttribute('aria-pressed',String(sound.muted));
  $('sound').setAttribute('aria-label',sound.muted?'Enable sound':'Mute');
  if($('masterMute'))$('masterMute').textContent=sound.muted?'Enable sound':'Mute sound';
}
function toggleSound(){
  sound.toggle();storage.put('muted',Number(sound.muted));showSound();
}
function fullscreen(){
  if(window.webkit?.messageHandlers?.fullscreen){
    window.webkit.messageHandlers.fullscreen.postMessage('toggle');
  }else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
  else if(document.webkitFullscreenElement)document.webkitExitFullscreen();
  else document.documentElement.webkitRequestFullscreen?.();
}
const classButtons=arms.map((arm,id)=>{
  const btn=document.createElement('button');
  btn.style.setProperty('--tone',arm.color);
  btn.setAttribute('aria-label',arm.role);
  btn.innerHTML='<small>'+(id+1)+'</small><canvas></canvas><span>'+arm.role+'</span>';
  const c=btn.querySelector('canvas');
  c.width=52;c.height=35;
  c.getContext('2d').drawImage(hero(0,id),-30,-29);
  btn.onclick=()=>select(id);
  $('classes').append(btn);
  return btn;
});
function select(id,silent=false){
  selection=(id+arms.length)%arms.length;
  const arm=arms[selection];
  classButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(selection===i)));
  $('profile').style.setProperty('--tone',arm.color);
  $('weaponName').textContent=arm.name;
  weaponIcon($('chosen'),selection);
  $('trait').textContent=arm.info;
  const a=arm.ability;
  setIcon($('talent').querySelector('canvas'),icon(a.key));
  $('talent').querySelector('strong').textContent=a.name;
  $('talent').querySelector('span').textContent=a.hint;
  const hp=$('health');
  hp.setAttribute('aria-label',arm.hearts+' hearts');
  hp.height=24;hp.width=arm.hearts*23;
  for(let i=0;i<arm.hearts;i++)hp.getContext('2d').drawImage(icon('heart'),23*i,0);
  storage.put('weapon',selection);
  if(!silent){
    if($('classes').contains(document.activeElement))$('start').focus({preventScroll:true});
    sound.start();sound.play('select');
  }
}
function resetInput(){
  keys.clear();stick=null;pointer=null;manual=null;tap=false;
  chargeFinger=boostFinger=null;
  if(battle)battle.focus=0;
}
function state(value){
  mode=value;document.body.dataset.state=mode;
  if(mode!=='results')pullback=null;
  $('overlay').hidden=mode==='play'||mode==='menu';
  resetInput();
  document.activeElement?.blur();
  lastFrame=0;
}
function saveBest(){
  if(!battle)return;
  best=Math.max(best,storage.get('depth'),Math.floor(battle.depth));
  storage.put('depth',best);
}
function menu(){
  saveBest();battle=null;
  $('best').textContent=best.toLocaleString('en-US')+' m';
  state('menu');
}
function start(){
  saveBest();state('play');
  sound.start();sound.play('start');sound.beat=0;
  runBest=best;previousTier=0;
  battle=new Battle(W/gScale,H/gScale,selection,(event,source)=>sound.play(event,source));
  const button=$('ability'),a=battle.ability;
  setIcon(button.querySelector('canvas'),icon(a.key));
  button.querySelector('span').textContent=a.name;
  button.style.setProperty('--tone',battle.arm.color);
  button.title=a.name+' · '+a.info;
  button.setAttribute('aria-label',a.name);
  updateMoves();
}
function panel(value,overline,heading){
  state(value);
  $('overline').textContent=overline;$('heading').textContent=heading;
  $('content').replaceChildren();$('actions').replaceChildren();
  $('panel').scrollTop=0;
}
function action(text,fn,primary=false){
  const b=document.createElement('button');
  b.textContent=text;b.className=primary?'primary':'secondary';
  b.onclick=fn;$('actions').append(b);
  return b;
}
function line(art,text){
  const el=document.createElement('div');el.className='helpLine';
  const c=document.createElement('canvas'),d=document.createElement('div');
  if(typeof art==='number')weaponIcon(c,art,battle?.tier);else setIcon(c,icon(art));
  d.innerHTML=text;el.append(c,d);$('content').append(el);
}
function help(){
  panel('help','Mandelbattle','How to play');
  line('skull','<b>Follow one endless coastline.</b> Every three waves bring a boss. The colors change as you dive.');
  line(selection,'<b>Choose one class per run.</b> Your '+arms[selection].role+' starts with the '+arms[selection].name+'. Collect weapons from elites and bosses to upgrade it.');
  line('blade',touch?'<b>Drag to move.</b> Hold another finger on a target to fire. Hold Charge, then release at gold.':'<b>Move with WASD.</b> Hold click to fire. Hold Q or J to aim in slow motion. Release at gold for a finisher.');
  line('guard','<b>Blue arcs block frontal hits.</b> Flank the shield or break it with a charged attack. Strike during the gold opening for extra damage.');
  line('skull','<b>Red rings hit both sides.</b> Change direction when the ring locks. Lure enemies into it to break their guards. Rings and charging enemies cost two hearts.');
  const a=arms[selection].ability;
  line(a.key,'<b>'+(touch?'Tap ':'Press E or right-click for ')+a.name+'.</b> '+a.info);
  line('dive','<b>Fractal energy.</b> '+(touch?'Hold Dive':'Hold Z or scroll up')+' for 3× zoom. Charging and '+a.name+' give 4×. You keep the depth you gain.');
  line('dash','<b>Dash into an incoming shot or charge</b> '+(touch?'':'with Space or Shift ')+'to parry. Your counter deals extra damage and recharges Dash sooner.');
  line('shield','<b>Walls cost two hearts.</b> Slam enemies into them. Tentacles in deep space grab and throw you. Dash to escape the throw. Follow the gold arrows back.');
  line('bag','<b>Hunt crowned enemies.</b> Get close or use '+a.name+' to claim loot before it fades. Boss bags refill a potion. '+(touch?'Tap Heal':'Press R')+' to recover two hearts.');
  line('gem','<b>Collect gems for upgrades.</b> You attack automatically when you stop aiming.');
  action('Got it',menu,true);
}
function pause(){
  if(mode!=='play')return;
  saveBest();
  panel('paused',battle.theme.name+'  /  '+bestDepth(battle),'Paused');
  const arm=battle.arm,weapon=weaponInfo(battle.weapon,battle.tier);
  line(battle.weapon,'<b>'+arm.role+' · '+weapon.name+' T'+battle.tier+'</b><br>'+arm.info);
  const bonuses=arm.tiers.slice(0,battle.tier-1).map(pair=>pair[1]);
  if(bonuses.length)bonuses.unshift('+'+12*battle.gear[0]+'% damage');
  if(bonuses.length)$('content').insertAdjacentHTML('beforeend','<p class="perks">'+bonuses.join(' · ')+'</p>');
  line('bag','<b>Next · '+weapon.next+' T'+(battle.tier+1)+'</b><br>'+weapon.perk);
  for(let i=1;i<battle.gear.length;i++){
    const tier=battle.gear[i],item=treasures[i];
    if(tier)line(item.art,'<b>'+item.name+' '+tier+'</b><br>'+item.info(tier));
  }
  const a=battle.ability;
  line(a.key,'<b>'+a.name+' · '+Number(battle.abilityDelay.toFixed(1))+'s cooldown · 4× zoom</b><br>'+a.info);
  const mix=document.createElement('div');
  mix.id='mix';mix.setAttribute('role','group');mix.setAttribute('aria-label','Sound effects');
  for(const [key,name] of Object.entries(soundGroups)){
    const button=document.createElement('button');
    button.textContent=name;
    button.setAttribute('aria-pressed',String(!sound.off.has(key)));
    button.onclick=()=>{
      if(sound.off.has(key))sound.off.delete(key);else sound.off.add(key);
      storage.put('mute.'+key,Number(sound.off.has(key)));
      button.setAttribute('aria-pressed',String(!sound.off.has(key)));
    };
    mix.append(button);
  }
  $('content').insertAdjacentHTML('beforeend','<div class="mixTitle">Sound</div>');
  $('content').append(mix);
  action('Resume',resume,true);
  action(sound.muted?'Enable sound':'Mute sound',toggleSound).id='masterMute';
  action('End run',finishRun);
}
function resume(){
  if(mode==='paused'){
    state('play');sound.start();
  }
}
function finishRun(){
  const b=battle;
  saveBest();
  panel('results',best>runBest?'New best depth':b.theme.name,b.state==='lost'?'You fell':'Run ended');
  pullback=new Pullback(b);
  $('content').innerHTML='<div class="score">'+
    [[bestDepth(b),'Depth'],[b.kills,'Slain'],[b.bosses,'Bosses']].map(([n,t])=>'<div><b>'+n+'</b><small>'+t+'</small></div>').join('')+
    '</div><p>Level '+b.level+'  •  '+b.parries+(b.parries===1?' parry':' parries')+'  •  '+b.breaks+(b.breaks===1?' wall crash':' wall crashes')+'</p>';
  const weapon=weaponInfo(b.weapon,b.tier);
  line(b.weapon,'<b>'+b.arm.role+' · '+weapon.name+' T'+b.tier+'</b>');
  action('Retry '+b.arm.role,start,true);action('Change class',menu);
}
function bestDepth(b){return Math.floor(b.depth).toLocaleString('en-US')+' m'}
function levelUp(){
  const b=battle;
  saveBest();
  panel('draft','Level '+b.level,'Choose an upgrade');
  blockedUntil=performance.now()+240;
  const cards=document.createElement('div');cards.id='cards';
  b.choices.forEach((u,i)=>{
    const card=document.createElement('button');card.className='card';
    card.innerHTML='<kbd>'+(i+1)+'</kbd><canvas></canvas><strong>'+u.name+'</strong><span>'+u.text+'</span>';
    setIcon(card.querySelector('canvas'),icon(u.art));
    card.onclick=()=>choose(i);
    cards.append(card);
  });
  $('content').append(cards);
}
function choose(i){
  if(performance.now()<blockedUntil||!battle.choices[i])return;
  battle.choose(i);state('play');
}
function updateMoves(){
  const b=battle;
  const stock='Heal ×'+b.potions;
  if($('stock').textContent!==stock)$('stock').textContent=stock;
  $('heal').disabled=b.potions===0||b.player.hp>=b.player.hpMax;
  $('boost').classList.toggle('active',b.boost);
  $('ability').classList.toggle('casting',!!b.cast);
  $('charge').classList.toggle('casting',b.focus>0);
  if(previousTier!==b.tier){
    previousTier=b.tier;
    const weapon=weaponInfo(b.weapon,b.tier);
    $('weaponLabel').textContent=weapon.name;
    $('tier').textContent='T'+b.tier;
    $('charge').setAttribute('aria-label','Charge '+weapon.name+' tier '+b.tier);
    $('charge').style.setProperty('--tone',b.arm.color);
    weaponIcon($('charge').querySelector('canvas'),b.weapon,b.tier);
  }
  for(const [name,cd,delay] of [['dash',b.dashCD,b.dashDelay],['ability',b.abilityCD,b.abilityDelay]]){
    const el=$(name),casting=name==='ability'&&b.cast;
    const text=!casting&&cd>.04?(cd<1?cd.toFixed(1):Math.ceil(cd))+'s':'';
    if(el.dataset.count!==text)el.dataset.count=text;
    const pct=Math.min(100,Math.round((casting?casting.left/casting.duration:cd/delay)*100))+'%';
    if(el.style.getPropertyValue('--charge')!==pct)el.style.setProperty('--charge',pct);
  }
}
function control(){
  const held=(a,b)=>Number(keys.has(a)||keys.has(b));
  const x=stick?stick.dx:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
  const y=stick?stick.dy:held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
  const aim=pointer?Math.atan2(pointer.y-H/2,pointer.x-W/2):null;
  return {x,y,aim,attack:keys.has('KeyJ')||keys.has('KeyQ')||chargeFinger!==null,fire:manual!==null||tap,
    boost:keys.has('KeyZ')||boostFinger!==null};
}
function dash(){
  if(mode!=='play')return;
  const {x,y,aim}=control(),p=battle.player;
  const nearest=battle.nearest(p,325);
  const angle=Math.hypot(x,y)>.05?Math.atan2(y,x):aim??(nearest?towards(p,nearest):p.dir);
  battle.dash(angle);
}
function activate(){
  if(mode!=='play')return;
  if(touch&&manual===null)pointer=null;
  battle.activate();
}
$('start').onclick=start;
$('pause').onclick=pause;
$('full').onclick=fullscreen;
$('sound').onclick=toggleSound;
$('help').onclick=help;
$('dash').onclick=dash;$('ability').onclick=activate;
$('heal').onclick=()=>{if(mode==='play')battle.potion()};
$('charge').onpointerdown=e=>{
  if(mode!=='play')return;
  e.preventDefault();chargeFinger=e.pointerId;
  if(manual===null)pointer=null;
  $('charge').setPointerCapture(e.pointerId);
};
$('boost').onpointerdown=e=>{
  if(mode!=='play')return;
  e.preventDefault();boostFinger=e.pointerId;
  $('boost').setPointerCapture(e.pointerId);
};
screenCanvas.addEventListener('wheel',e=>{
  if(mode!=='play'||e.ctrlKey)return;
  e.preventDefault();
  battle.burst=e.deltaY<0?1.25:0;
},{passive:false});
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen&&!window.webkit?.messageHandlers?.fullscreen)$('full').hidden=true;
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const k=e.code,number=/^(Digit|Numpad)[1-4]$/.test(k)?Number(k.slice(-1))-1:-1;
  if(k==='Tab')return;
  if(k==='Enter'&&document.activeElement?.tagName==='BUTTON')return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(k))e.preventDefault();
  if(e.repeat)return;
  const ok=k==='Enter'||k==='Space';
  if(k==='KeyM')toggleSound();
  else if(k==='KeyF')fullscreen();
  else if(mode==='menu'){
    if(ok)start();
    else if(k==='ArrowLeft'||k==='KeyA')select(selection-1);
    else if(k==='ArrowRight'||k==='KeyD')select(selection+1);
    else if(k==='KeyH'||k==='Slash')help();
    else if(number>=0&&number<arms.length)select(number);
  }else if(mode==='help'&&(ok||k==='Escape'))menu();
  else if(mode==='paused'&&(ok||k==='Escape'||k==='KeyP'))resume();
  else if(mode==='results'){
    // A last-second dash can land just after a fatal hit.
    if(k==='Enter'||k==='Space'&&(battle.state!=='lost'||pullback.progress===1))start();
    else if(k==='Escape')menu();
  }else if(mode==='draft'&&number>=0&&number<3)choose(number);
  else if(mode==='play'){
    keys.add(k);
    if(k==='Escape'||k==='KeyP')pause();
    else if(k==='Space'||k.startsWith('Shift'))dash();
    else if(k==='KeyE'||k==='KeyK')activate();
    else if(k==='KeyR')battle.potion();
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
screenCanvas.addEventListener('contextmenu',e=>e.preventDefault());
screenCanvas.addEventListener('pointerdown',e=>{
  if(mode!=='play')return;
  e.preventDefault();screenCanvas.setPointerCapture(e.pointerId);
  pointer={x:e.clientX,y:e.clientY};
  if(e.pointerType==='touch'){
    if(!stick)stick={...pointer,id:e.pointerId,dx:0,dy:0,drag:false};
    else manual=e.pointerId;
  }else if(e.button===2)activate();
  else if(e.button===0){manual=e.pointerId;tap=true}
});
screenCanvas.addEventListener('pointermove',e=>{
  if(mode!=='play')return;
  if(e.pointerType!=='touch'||manual===e.pointerId)pointer={x:e.clientX,y:e.clientY};
  if(stick?.id===e.pointerId){
    const dx=e.clientX-stick.x,dy=e.clientY-stick.y,d=Math.max(42,Math.hypot(dx,dy));
    stick.dx=dx/d;stick.dy=dy/d;
    if(Math.hypot(dx,dy)>7)stick.drag=true;
  }
});
function release(e){
  if(e.pointerId===boostFinger)boostFinger=null;
  if(e.pointerId===chargeFinger)chargeFinger=null;
  if(manual===e.pointerId)manual=null;
  if(stick?.id===e.pointerId){
    if(!stick.drag&&e.type==='pointerup')tap=true;
    stick=null;
  }
}
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',saveBest);
window.addEventListener('resize',()=>{
  const was=portrait;size();
  if(battle){
    if(was!==portrait)pause();
    battle.resize(W/gScale,H/gScale);
  }
});
function frame(now){
  const elapsed=lastFrame?Math.min(.08,(now-lastFrame)/1000):0;
  lastFrame=now;
  if(!battle){
    if(!reduced)menuTime+=elapsed;
    menuScene(menuTime,selection);
  }else{
    if(mode==='play'){
      let remain=elapsed;
      while(remain>0&&battle.state==='play'){
        const dt=Math.min(1/90,remain);
        battle.step(dt,control());remain-=dt;
        tap=false;
      }
      sound.music(battle.wave,battle.theme);
      updateMoves();
      if(battle.state==='draft')levelUp();
      else if(battle.state!=='play')finishRun();
    }
    if(pullback)pullback.draw(elapsed);
    else battleScene(battle,stick);
  }
  requestAnimationFrame(frame);
}
size();select(selection,true);showSound();menu();requestAnimationFrame(frame);
