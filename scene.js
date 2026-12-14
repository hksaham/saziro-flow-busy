(() => {
"use strict";
const $ = q=>document.querySelector(q), root=document.documentElement;
const stage=$('.stage'), canvas=$('canvas'), ctx=canvas.getContext('2d'), hero=$('#glass');
const spin=$('#spin'), motion=$('#motion'), audio=$('#audio'), retry=$('.retry');
const TAU=2*Math.PI, {sin,cos,min,max,abs,exp}=Math;
const clamp=n=>max(0,min(1,n)), mix=(a,b,p)=>a+(b-a)*p;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches, pageProgress=0, target=0, speed=0, last=0, t=0, request=0;
let px=0,py=0,tx=0,ty=0,w,h,dpr,small,cx,cy,H,runway;
let seed=45266;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const stars=Array.from({length:1040},()=>[rand(),rand(),rand(),rand(),rand()]);
const dust=Array.from({length:970},()=>[rand(),rand(),rand(),rand(),rand()]);
function texture(type){
 const el=document.createElement('canvas');el.width=el.height=128;const c=el.getContext('2d');
 function glow(x,y,color){
   c.save();c.translate(64,64);c.scale(x,y);
   const g=c.createRadialGradient(0,0,0,0,0,64);
   color.forEach(([p,col])=>g.addColorStop(p,col));c.fillStyle=g;c.fillRect(-64,-64,128,128);c.restore()
 }
 glow(1,1,type===1?[[0,'#67fce6bb'],[.35,'#21c3b082'],[.7,'#11907829'],[1,'#0dc2aa00']]:[[0,'#f8fffe'],[.075,'#adfff1ed'],[.17,'#47ffd683'],[.42,'#0fffbd32'],[1,'#04d6b400']]);
 if(type===2){
   const streak=[[0,'#ffffff'],[.45,'#c6fff682'],[1,'#7dffed00']];
   glow(1,.011,streak);glow(.011,.62,streak)
 }
 return el
}
const sparks=[texture(0),texture(1),texture(2)];
function dot(x,y,size,a,type=0){
 ctx.globalAlpha=clamp(a);ctx.drawImage(sparks[type],x-size,y-size,2*size,2*size)
}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight;small=matchMedia('(max-aspect-ratio:11/10), (max-width:740px) and (orientation:portrait)').matches;
 dpr=min(devicePixelRatio||1,2,Math.sqrt(3400000/(w*h)));
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 H=hero.offsetHeight;cx=hero.offsetLeft;cy=hero.offsetTop;
 runway=max(1,document.documentElement.scrollHeight-innerHeight);
 onscrolling();invalidate()
}
const sheets=new Array(12), needed=new Set();
const lid=new Image();
let activeLoads=0,desired=0,streaming=false;
function queueFrames(){
 if(navigator.connection?.saveData && !streaming)return;
 while(activeLoads<3&&needed.size){
   const n=[...needed].sort((a,b)=>abs(a-desired)-abs(b-desired))[0];needed.delete(n);
   const img=new Image();activeLoads++;
   img.onload=()=>{sheets[n]=img;activeLoads--;queueFrames();invalidate()};
   img.onerror=()=>{activeLoads--;queueFrames()};
   img.src='turn/'+n+'.webp'
 }
}
function stream(){
 if(streaming||paused)return;
 streaming=true;
 lid.src='face.webp';
 for(let i=0;i<12;i++)needed.add(i);
 queueFrames()
}
function imageAt(index,height,opacity){
 ctx.globalAlpha=opacity;
 if(!index||(index===72&&lid.naturalWidth)){ctx.drawImage(index?lid:hero,-height*.375,-height*.5,height*.75,height);return}
 const cell=index-1;
 ctx.drawImage(sheets[Math.floor(cell/6)],cell%3*480,Math.floor(cell%6/3)*640,480,640,-height*.375,-height*.5,height*.75,height)
}
function available(i){return !i||sheets[Math.floor((i-1)/6)]}
let displayed=0;
function hourglass(height,elev,angle,delta){
 const index=elev*72;
 desired=min(11,Math.floor(index/6));
 let frame=Math.round(index);
 if(!available(frame)){
   for(let i=1;i<=72;i++){
    if(frame>=i&&available(frame-i)){frame-=i;break}
    if(frame+i<=72&&available(frame+i)){frame+=i;break}
   }
 }
 if(!paused)displayed+=clamp(delta*28)*(frame-displayed);
 let f=Math.round(displayed);if(!available(f))f=frame;
 if(abs(frame-displayed)<.45)f=frame;
 const elevation=(19.6+70.4*f/72)*Math.PI/180;
 ctx.save();ctx.rotate(angle);
 imageAt(f,height,1);
 ctx.globalCompositeOperation='lighter';
 const streamOpacity=1-clamp((elevation-.73)/.36);
 if(streamOpacity>.005){
   const bottom=height*.18*cos(elevation)/.942;
   const start=-height*.009;
   const beam=ctx.createLinearGradient(0,start,0,bottom);
   beam.addColorStop(0,'#0effbf00');beam.addColorStop(.15,'#59ffdb');beam.addColorStop(1,'#77ffebac');
   ctx.fillStyle=beam;
   for(const [s,a] of [[.033,.05],[.018,.12],[.008,.36],[.0025,.83]]){
     ctx.globalAlpha=a*streamOpacity;
     ctx.fillRect(-s*height*.5,start,height*s,bottom-start)
   }
   for(let i=0;i<325;i++){
     const [a,b,c,d,e]=dust[i];
     const q=(a+t*(.9+c*.53))%1;
     const x=(b-.5)*height*(.013+.032*q*q)*d+sin(q*13+t*6)*height*.001;
     const y=start+(bottom-start)*q;
     dot(x,y,height*(.0015+e*.004),streamOpacity*(.3+d))
   }
   for(let i=325;i<490;i++){
     const [a,b,c,d,e]=dust[i];
     const q=(a+t*(.68+c*.49))%1;
     const x=(b-.5)*q*height*.27;
     dot(x,bottom+q*(abs(x)*.6-height*d*.15*(1-q)),height*(.002+e*.004),streamOpacity*(1-q)*.9)
   }
   dot(0,0,height*.053,streamOpacity*.56);dot(0,bottom,height*.081,streamOpacity*.75)
 }
 // Light skating over the polished rims in perspective.
 for(const s of [-1,1]){
   const a=.7*sin(t*.76+s)+s*.63;
   const r=1.085, yy=1.7*s, z=r*cos(a);
   const scale=height/4.36/(1-(yy*sin(elevation)+z*cos(elevation))*.1);
   let x=r*sin(a)*scale,y=(z*sin(elevation)-yy*cos(elevation))*scale;
   dot(x,y,height*.055,.57*streamOpacity,2);dot(x,y,height*.12,.32*streamOpacity,1)
 }
 ctx.restore()
}
function cosmos(x,y,size,p){
 ctx.globalCompositeOperation='lighter';
 for(let i=0;i<(small?430:850);i++){
   const [a,b,z,d,k]=stars[i], depth=.1+z*z;
   const X=((a+t*.002*depth+p*.18*depth)%1)*w+px*depth*35;
   const Y=((b+1-t*.002*depth)%1)*h+py*depth*26;
   const mask=small?clamp((.65-Y/h)*4):clamp((X/w-.16)*2);
   const opacity=(.08+.85*mask)*(.58+.37*sin(t*(1+k)+a*95))*depth;
   if(i<27){dot(X,Y,(6+24*k)*size/800,opacity*.68,1)}
   else if(i<64){dot(X,Y,(6+17*k)*size/800,opacity,2)}
   else{ctx.fillStyle=i%4?'#6beed1':'#dcfff1';ctx.globalAlpha=clamp(opacity);ctx.fillRect(X,Y,d*1.6+.36,d*1.6+.36)}
 }
 ctx.save();ctx.translate(x,y);ctx.scale(size,size);
 // A traveling wave made of strands and small, independently moving motes.
 const slope=.37+.05*sin(t*.26)-.19*p;
 const wave=(u,a)=>.055-u*slope+.098*sin(u*4.65+t*.25+a*1.53)+a*(.04+.072*cos(u*3.25-t*.21))+.12*p*sin(5*u);
 const grad=ctx.createLinearGradient(-1.4,0,.78,0);
 grad.addColorStop(0,'#1beac700');grad.addColorStop(.31,'#0abb9d34');grad.addColorStop(.54,'#22edbfb5');grad.addColorStop(.77,'#80ffe3');grad.addColorStop(1,'#18eab4bb');
 ctx.strokeStyle=grad;
 for(let j=0;j<52;j++){
   const a=j/26-1;
   ctx.lineWidth=(j===15?1.45:.65)/size;
   ctx.globalAlpha=j===15?.75:.12+.15*sq(cos(a*6+t*.3));
   ctx.beginPath();
   for(let i=0;i<=140;i++){const u=-1.55+i*.018;ctx.lineTo(u,wave(u,a))}
   ctx.stroke()
 }
 for(let i=0;i<530;i++){
   const [a,b,z,d,k]=dust[i], u=-1.39+((a+t*.023*(.34+d)+p*.46)%1)*2.27;
   const y=wave(u,b*2-1)+(z-.5)*.23*d;
   dot(u,y,.0018+.007*k*k,clamp(1.5+u*1.38)*(.18+k*.64),i%27?0:2)
 }
 ctx.restore()
}
function sq(a){return a*a}
function orbit(size,p,front){
 ctx.save();
 ctx.rotate(-.32+.14*sin(t*.29)-p*2.96);
 ctx.scale(size,size);ctx.globalCompositeOperation='lighter';
 const turn=.127+.024*sin(t*.38)+.28*p;
 const start=front?0:Math.PI;
 const path=(a,r,z)=>[cos(a)*r,sin(a)*turn*r/.45+z*cos(a+.7+t*.32)];
 for(let i=0;i<9;i++){
   let r=.43+.018*i;
   ctx.beginPath();
   for(let j=0;j<=80;j++){
     const [x,y]=path(start+Math.PI*j/80,r,(i-4)*.013);ctx.lineTo(x,y)
   }
   ctx.globalAlpha=i===1?.53:i===2?.31:.106;
   ctx.strokeStyle='#5efdd8';ctx.lineWidth=(i===1?1.1:.68)/size;ctx.stroke()
 }
 for(let i=0;i<dust.length;i++){
   const [a,b,c,d,e]=dust[i];
   const angle=(a*TAU-t*(.18+.03*c)+p*5.5+TAU*50)%TAU;
   if((angle<Math.PI)!==front)continue;
   const spread=(d-.5)*(.055+.17*sq(e));
   const [x,y]=path(angle,.467+spread,spread*.67);
   const alpha=clamp((.64+.36*sin(a*32+t*1.9))*(1.3-abs(spread)*8));
   if(i%123===0){
     dot(x,y,.037,alpha,2);dot(x,y,.06,alpha*.5)
   }else dot(x,y,.0015+.007*b*b,alpha*(.22+c*.78))
 }
 for(let i=0;i<3;i++){
   const a=(i*TAU/3+TAU*100-t*.54+p*7)%TAU;
   if((a<Math.PI)!==front)continue;
   ctx.beginPath();
   for(let j=0;j<18;j++){
     let u=a+j*.024;
     if(u>start+Math.PI)break;
     const [x,y]=path(u,.448,-.039);ctx.lineTo(x,y)
   }
   ctx.strokeStyle='#bcfffa';ctx.globalAlpha=.7;ctx.lineWidth=1.25/size;ctx.stroke();
   const [x,y]=path(a,.448,-.039);dot(x,y,.015,1);dot(x,y,.049,.62)
 }
 ctx.restore()
}
function frame(now){
 request=0;
 const dt=last&&!paused?min(.05,(now-last)/1000):0;last=now;
 if(!paused){
   t+=dt;
   const blend=1-exp(-dt*5.4);
   px=mix(px,tx,blend);py=mix(py,ty,blend);
   const prev=pageProgress;
   pageProgress=mix(pageProgress,target,1-exp(-dt*6));
   if(abs(pageProgress-target)<.0002)pageProgress=target;
   speed=mix(speed,(pageProgress-prev)/max(dt,.001),blend)
 }
 const p=pageProgress, peak=sq(sin(Math.PI*p));
 const angle=.25+.044*sin(t*.71)+px*.087+p*TAU-.25*peak+.06*speed;
 const size=H*(1+.14*peak-(small?.18:.255)*abs(sin(p*TAU))+.014*sin(t*.82));
 const x=cx+H*(.018*px+.009*sin(t*.51)), y=cy+H*(.014*py+.012*cos(t*.91));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 cosmos(x,y,H,peak);
 ctx.save();ctx.translate(x,y);
 orbit(H*(1+peak*.08),p,false);
 ctx.globalCompositeOperation='source-over';
 if(hero.naturalWidth){
   hourglass(size,peak,angle,dt);
   root.classList.add('ready')
 }
 orbit(H*(1+peak*.08),p,true);
 ctx.restore();
 if(!paused)invalidate()
}
function invalidate(){if(!request) request=requestAnimationFrame(frame)}
function onscrolling(){
 if(paused)return;
 target=clamp(scrollY/runway);
 if(target>0)stream();
 const end=target>.96;
 $('.hint').textContent=end?'Spin back':'Scroll to spin'
}
function applyMotion(){
 root.classList.toggle('paused',paused);
 motion.title=paused?'Play animation':'Pause animation';
 motion.setAttribute('aria-label',motion.title);
 if(!paused){
   last=0;
   if(pageProgress>.001)scrollTo(0,pageProgress*max(1,document.documentElement.scrollHeight-innerHeight))
 }
 resize()
}
motion.onclick=()=>{paused=!paused;applyMotion()};
reduced.addEventListener('change',()=>{paused=reduced.matches;applyMotion()});
spin.onclick=()=>{stream();scrollTo({top:target>.93?0:runway,behavior:'smooth'})};
addEventListener('pointermove',e=>{if(!paused&&e.pointerType!=='touch'){tx=e.clientX/w*2-1;ty=e.clientY/h*2-1}},{passive:true});
document.addEventListener('pointerleave',()=>tx=ty=0);
addEventListener('scroll',onscrolling,{passive:true});
addEventListener('resize',resize);
hero.addEventListener('load',invalidate);
applyMotion();

let sound, gain, interval, chord=0;
function chime(){
 const time=sound.currentTime;
 const base=[146.83,110,130.81,98][chord++%4];
 [1,1.5,2,3,4.5].forEach((ratio,i)=>{
   const osc=sound.createOscillator(), envelope=sound.createGain();
   const start=time+i*.32;
   osc.frequency.value=base*ratio;
   envelope.gain.setValueAtTime(0,start);
   envelope.gain.linearRampToValueAtTime(.068/(i+1),start+.7+i*.29);
   envelope.gain.exponentialRampToValueAtTime(.00005,start+8);
   osc.connect(envelope).connect(gain);osc.start(start);osc.stop(start+8.1)
 })
}
if(!window.AudioContext&&!window.webkitAudioContext)audio.style.display='none';
audio.onclick=()=>{
 const enabled=audio.getAttribute('aria-pressed')!=='true';
 if(enabled){
   sound=new (window.AudioContext||window.webkitAudioContext)();
   sound.resume();gain=sound.createGain();gain.gain.value=.76;gain.connect(sound.destination);chime();interval=setInterval(chime,5200)
 }else{
   clearInterval(interval);const old=sound;
   gain.gain.setTargetAtTime(0,sound.currentTime,.055);setTimeout(()=>old.close(),360)
 }
 audio.setAttribute('aria-pressed',enabled);$('.sound-label').textContent=enabled?'Sound on':'Sound off'
};
try{
 if(Date.now()-Number(sessionStorage.getItem('flow-retry'))<15000){
   root.classList.add('retried');
   $('.feedback').textContent='Still busy. Please check back later.';
   sessionStorage.removeItem('flow-retry')
 }
}catch{}
retry.addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
 e.preventDefault();
 if(retry.classList.contains('checking'))return;
 retry.classList.add('checking');retry.querySelector('span').textContent='Retrying…';
 try{sessionStorage.setItem('flow-retry',Date.now())}catch{}
 setTimeout(()=>location.reload(),480)
})
})();
