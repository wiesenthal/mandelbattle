// Run after build.py to regenerate the launcher from the actual sprite art.
const {webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
  const browser=await webkit.launch();
  try{
    const page=await browser.newPage();
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../output/Mandelbattle/Mandelbattle.html')).href);
    const url=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=c.height=1024;
      const g=c.getContext('2d');
      const bg=g.createRadialGradient(530,492,80,540,524,670);
      bg.addColorStop(0,'#ec67bd');bg.addColorStop(.5,'#6628bb');bg.addColorStop(1,'#12092d');
      g.beginPath();g.roundRect(36,36,952,952,220);g.fillStyle=bg;g.fill();g.clip();
      g.strokeStyle='#c475ff';g.lineWidth=22;g.stroke();
      g.imageSmoothingEnabled=false;
      function paste(im,x,y,s,a=0){
        g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
        g.drawImage(im,-im.width/2,-im.height/2);g.restore();
      }
      paste(knight(3),476,632,22);
      paste(weaponArt(0),754,763,17,-1.30);
      for(const [x,y] of [[158,329],[656,135],[262,827]]){
        g.fillStyle=gold;g.fillRect(x-11,y-47,22,94);g.fillRect(x-36,y-11,72,22);
        g.fillStyle=cream;g.fillRect(x-11,y-11,22,22);
      }
      return c.toDataURL();
    });
    fs.writeFileSync(path.join(__dirname,'Mandelbattle.png'),Buffer.from(url.split(',')[1],'base64'));
  } finally {await browser.close()}
})();
