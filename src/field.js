// Tiles are indexed in the complex plane. The camera can move or dash any
// distance while the finer of two overlapping zoom levels is being painted.
class Field {
  constructor(){
    this.tiles=new Map();
    this.frames=new Map();
    this.base=localChart(0);
    this.queue=[];
    this.workers=[];
    this.software=false;
    this.tileSize=224;
  }
  startWorkers(){
    if(this.workers.length||this.software)return;
    const code=`const Coast={${Coast.distance.toString()},${Coast.colorIndex.toString()},${Coast.paint.toString()}};
      let terrain;

      onmessage=({data:job})=>{
        if(job.terrain){terrain=job.terrain;return}
        if(!job.palette)job.palette=terrain;
        const pixels=new Uint8ClampedArray(job.w*job.h*4);
        Coast.paint(job,pixels);
        postMessage(pixels,[pixels.buffer]);
      };`;
    let url;
    try{
      url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      const count=clamp(Math.floor((navigator.hardwareConcurrency||2)/2),1,3);
      for(let i=0;i<count;i++){
        const worker=new Worker(url);
        worker.onmessage=e=>{
          const tile=worker.tile;worker.tile=null;
          this.finish(tile,e.data);
        };
        worker.onerror=()=>this.fallback();
        worker.postMessage({terrain:terrainPalette});
        this.workers.push(worker);
      }
    }catch{this.fallback()}
    finally{if(url)URL.revokeObjectURL(url)}
  }
  fallback(){
    for(const worker of this.workers){
      worker.terminate();
      if(worker.tile)worker.tile.busy=false;
    }
    this.workers=[];this.software=true;
  }
  resize(w,h,short){
    this.width=w;this.height=h;
    this.unit=Math.round(short*Math.min(2,Math.sqrt(2450000/(w*h))));
    this.tiles.clear();this.frames.clear();
    this.queue=[];
    this.ready=false;
  }
  image(pixels){
    const size=Math.sqrt(pixels.length/4);
    const c=document.createElement('canvas');
    c.width=c.height=size;
    c.getContext('2d',{alpha:false}).putImageData(new ImageData(pixels,size),0,0);
    return c;
  }
  job(tile,divisor=tile.quick?2:1){
    const span=Coast.span*2**(tile.chart.z-tile.level/2),pitch=span*this.tileSize/this.unit;
    const size=this.tileSize/divisor+2;
    return {x:(tile.i+.5)*pitch,y:-(tile.j+.5)*pitch,
      span,chart:tile.chart,level:tile.level,palette:tile.palette,limit:Coast.budget(tile.level),rim:Coast.rim,w:size,h:size,unit:this.unit/divisor};
  }
  finish(tile,pixels){
    if(this.tiles.get(tile.key)===tile){
      tile.image=this.image(pixels);tile.sharp=true;
    }
    tile.busy=false;
    this.pump();
  }
  pump(){
    if(!this.queue.length)return;
    this.startWorkers();
    if(this.workers.length){
      for(const worker of this.workers){
        if(worker.tile||!this.queue.length)continue;
        const tile=worker.tile=this.queue.shift();
        tile.busy=true;
        const job=this.job(tile);
        if(job.palette===terrainPalette)job.palette=null;
        worker.postMessage(job);
      }
    }else if(!this.pending){
      const tile=this.pending=this.queue.shift();
      tile.busy=true;
      const job=this.job(tile);
      const pixels=new Uint8ClampedArray(job.w*job.h*4);
      let y=0;
      const chunk=()=>{
        const last=Math.min(job.h,y+10);
        Coast.paint(job,pixels,y,last);
        if(last===job.h){this.pending=null;this.finish(tile,pixels)}
        else{y=last;setTimeout(chunk,0)}
      };
      chunk();
    }
  }
  // Project the reference parameter to (x,y), including the exact pan.
  // Extra pixels at each side allow bilinear filtering across tile seams.
  draw(ctx,z,ox,oy,unit,menu,chart=this.base,reverse=false){
    const level=Math.floor(2*z),frac=2*z-level;
    const keep=new Set(),jobs=[];
    const layer=(k,alpha,pad,priority,pass='all')=>{
      // Reproject an already painted layer from its own reference center.
      // A precision change alters the coordinate basis, never the scene.
      let frame=this.frames.get(k);
      if(!frame||frame.menu!==menu||frame.chart.z>chart.z){
        frame={chart,menu,palette:menu?[terrainPalette[0]]:terrainPalette};
        this.frames.set(k,frame);
      }
      let x=ox,y=oy;
      if(frame.chart!==chart){
        const delta=BigInt(chart.z-frame.chart.z),pitch=unit*2**(z-chart.z)/13;
        x+=Number((frame.chart.u<<delta)-chart.u)*pitch;
        y+=Number((frame.chart.v<<delta)-chart.v)*pitch;
      }
      const size=this.tileSize*unit/this.unit*2**(z-k/2);
      const midX=(this.width/2-x)/size,midY=(this.height/2-y)/size;
      for(let j=Math.floor((-y-pad)/size);j*size+y<this.height+pad;j++){
        for(let i=Math.floor((-x-pad)/size);i*size+x<this.width+pad;i++){
          const key=Number(menu)+'|'+frame.chart.z+'|'+k+'|'+i+'|'+j;
          keep.add(key);
          let tile=this.tiles.get(key);
          if(pass==='previous'&&!tile?.sharp)continue;
          if(!tile||tile.quick&&!reverse){
            // The pullback crosses several layers per second. Spend fewer
            // samples on those fleeting layers and fully resolve the map.
            tile={key,i,j,level:k,chart:frame.chart,palette:frame.palette,quick:reverse&&k>0};
            this.tiles.set(key,tile);
          }
          const left=x+i*size,top=y+j*size;
          const visible=left+size>=0&&left<this.width&&top+size>=0&&top<this.height;
          if(!tile.sharp&&!tile.busy&&pass!=='detail'){
            tile.rank=priority+(visible?0:10)+Math.hypot(i+.5-midX,j+.5-midY);
            jobs.push(tile);
          }
          if(!visible||alpha<=0)continue;
          if(pass==='preview'&&tile.sharp||pass==='detail'&&!tile.sharp)continue;
          if(!tile.image){
            // A small synchronous preview prevents a hole on a sudden dash.
            // During a blend, keep the previous resolution until ready.
            if(alpha<1)continue;
            const job=this.job(tile,reverse?4:7),pixels=new Uint8ClampedArray(job.w*job.h*4);
            Coast.paint.call(job,job,pixels);
            tile.image=this.image(pixels);
          }
          const gutter=size/(tile.image.width-2);
          ctx.globalAlpha=alpha;
          ctx.drawImage(tile.image,left-gutter,top-gutter,size+2*gutter,size+2*gutter);
        }
      }
    };
    // Keep projecting detailed tiles from the previous level while new
    // ones render. Only a dash into an unseen area needs the coarse preview.
    if(menu)layer(level,1,0,0);
    else{
      layer(level,1,unit*.23,0,'preview');
      layer(level+(reverse?1:-1),1,0,0,'previous');
      layer(level,1,0,0,'detail');
    }
    const t=clamp((frac-.12)/.88,0,1);
    if(!reverse||level<0)layer(level+1,t*t*(3-2*t),menu?0:unit*.12,frac>.54?2:7);
    if(reverse)layer(level-1,0,0,3);
    if(menu&&frac<.38)layer(level-1,0,0,22);
    for(const k of this.frames.keys())if(Math.abs(k-level)>1)this.frames.delete(k);
    for(const key of this.tiles.keys())if(!keep.has(key))this.tiles.delete(key);
    this.queue=jobs.sort((a,b)=>a.rank-b.rank);
    this.ready=jobs.length===0&&!this.pending&&!this.workers.some(w=>w.tile);
    this.pump();
    ctx.globalAlpha=1;
  }
}
