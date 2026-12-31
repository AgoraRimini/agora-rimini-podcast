(async function(){
'use strict';
const $=id=>document.getElementById(id),D=window.AGORA_DATA,art=$('art'),viewport=$('viewport'),map=$('map'),canvas=$('actor'),ctx=canvas.getContext('2d'),marker=$('marker'),err=$('error'),arrival=$('arrival');
if(!D){err.textContent='File di gioco mancanti: estrai tutti i file dello ZIP.';return;}
const W=3840,H=2160,P=D.projection,S=D.sprite,[DW,DH]=D.depthSize;
const project=(x,y,z)=>P.origin.map((o,i)=>o+x*P.x[i]+y*P.y[i]+z*P.z[i]);
const determinant=P.x[0]*P.z[1]-P.x[1]*P.z[0];
function unproject(u,v,y=0){const a=u-P.origin[0]-P.y[0]*y,b=v-P.origin[1]-P.y[1]*y;return{x:(a*P.z[1]-b*P.z[0])/determinant,z:(P.x[0]*b-P.x[1]*a)/determinant};}
const N=AgoraNavigation.model(project),terrain=N.terrain;
function loadImg(src){return new Promise((ok,no)=>{const a=new Image();a.onload=()=>ok(a);a.onerror=no;a.src=src;});}
function buffer(img){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(img,0,0);return k.getImageData(0,0,c.width,c.height).data;}
const temp=document.createElement('canvas');temp.width=S.w;temp.height=S.h;const tc=temp.getContext('2d',{willReadFrequently:true});
const sh=document.createElement('canvas');sh.width=canvas.width;sh.height=canvas.height;const sc=sh.getContext('2d',{willReadFrequently:true});
let color,sdepth,bdepth;try{const [col,sd,bd]=await Promise.all([loadImg(D.colors),loadImg(D.spriteDepth),loadImg(D.backgroundDepth)]);color=col;sdepth=buffer(sd);bdepth=buffer(bd);if(!art.complete||!art.naturalWidth)await new Promise((ok,no)=>{art.addEventListener('load',ok,{once:true});art.addEventListener('error',no,{once:true});});}catch(e){err.textContent='Immagini di gioco non disponibili.';throw e;}err.hidden=true;
const dep=(b,i)=>(b[i]*256+b[i+1])/65535;
function backgroundDepth(u,v){let x=Math.floor(u*DW/W),y=Math.floor(v*DH/H);if(x<0||x>=DW||y<0||y>=DH)return 0;return dep(bdepth,(y*DW+x)*4);}
const anchor={x:300,y:300};
let zoom=1,player={x:-.6,z:4.15},direction=1,frame=0,distance=0,queue=[],target=null,last=0,moving=false,keys=new Set(),drawn=null;
if(!N.valid(player.x,player.z)){const i=N.closest(player);player={...N.points[i]};}
function setZoom(value){zoom=Math.max(1,Math.min(3,Number(value)||1));const scale=Math.min(viewport.clientWidth/W,viewport.clientHeight/H)*zoom;map.style.transform='translate(-50%,-50%) scale('+scale+')';$('zoom-value').value=Math.round(zoom*100)+'%';$('minus').disabled=zoom<=1;$('plus').disabled=zoom>=3;}
new ResizeObserver(()=>setZoom(zoom)).observe(viewport);setZoom(1);
$('minus').onclick=()=>setZoom(zoom/1.2);$('plus').onclick=()=>setZoom(zoom*1.2);$('zoom-reset').onclick=()=>setZoom(1);
viewport.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0012));},{passive:false});
function showTarget(p){if(!p){marker.hidden=true;return;}const q=project(p.x,terrain(p.x,p.z)+.012,p.z);marker.style.left=q[0]+'px';marker.style.top=q[1]+'px';marker.hidden=false;}
function go(x,z,dest=null,limit=1.2){const p=N.path(player,{x,z},limit);if(p.length<2){arrival.textContent='Percorso non accessibile';return false;}queue=p.slice(1);target=dest;showTarget(queue.at(-1));arrival.textContent=dest?'Verso '+dest.title:'Piazza';return true;}
function stop(){queue=[];target=null;showTarget(null);}
document.querySelectorAll('[data-dest]').forEach(b=>b.onclick=()=>{const d=N.destinations.find(q=>q.id===b.dataset.dest);go(d.x,d.z,d,1.3);});
$('home').onclick=()=>go(-.6,4.15);
function hitSign(u,v){for(const dest of N.destinations){const [x,y,z,w,h]=dest.sign;const a=project(x-w/2,y-h/2,z),b=project(x+w/2,y+h/2,z);const c=project(x-w/2,y+h/2,z),d=project(x+w/2,y-h/2,z);const pts=[a,c,b,d];let sign=0,inside=true;for(let i=0;i<4;i++){const A=pts[i],B=pts[(i+1)%4],q=(B[0]-A[0])*(v-A[1])-(B[1]-A[1])*(u-A[0]);if(Math.abs(q)<.001)continue;if(!sign)sign=Math.sign(q);else if(Math.sign(q)!==sign){inside=false;break;}}if(inside)return dest;}return null;}
function clickAt(x,y){const r=map.getBoundingClientRect(),u=(x-r.left)*W/r.width,v=(y-r.top)*H/r.height;if(u<0||v<0||u>W||v>H)return;const d=hitSign(u,v);if(d){go(d.x,d.z,d);return;}let p=unproject(u,v,.04);p=unproject(u,v,terrain(p.x,p.z));go(p.x,p.z);}
const pointers=new Map();let pinching=false,pinchStart=0,zoomStart=1;
function distance2(){let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);}
viewport.addEventListener('pointerdown',e=>{if(e.button!==0)return;viewport.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});if(pointers.size===2){pinching=true;pinchStart=distance2();zoomStart=zoom;}});
viewport.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const p=pointers.get(e.pointerId);p.x=e.clientX;p.y=e.clientY;if(pointers.size===2&&pinchStart>0)setZoom(zoomStart*distance2()/pinchStart);});
viewport.addEventListener('pointerup',e=>{const p=pointers.get(e.pointerId);if(!p)return;if(!pinching&&Math.hypot(p.sx-e.clientX,p.sy-e.clientY)<8)clickAt(e.clientX,e.clientY);pointers.delete(e.pointerId);if(!pointers.size)pinching=false;});
viewport.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);if(!pointers.size)pinching=false;});
const motionKeys=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'];
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(motionKeys.includes(k)){e.preventDefault();keys.add(k);stop();arrival.textContent='Piazza';}else if(k==='+'||k==='=')setZoom(zoom*1.2);else if(k==='-')setZoom(zoom/1.2);else if(k==='0')setZoom(1);});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
function velocity(dt){let sx=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),sy=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));let dx=0,dz=0;
 if(sx||sy){dx=(sx*P.z[1]-sy*P.z[0])/determinant;dz=(P.x[0]*sy-P.x[1]*sx)/determinant;const l=Math.hypot(dx,dz);dx=dx/l*dt*1.65;dz=dz/l*dt*1.65;}
 else if(queue.length){const q=queue[0],x=q.x-player.x,z=q.z-player.z,l=Math.hypot(x,z),d=Math.min(dt*1.65,l);if(l<.001){queue.shift();return velocity(dt)}dx=x/l*d;dz=z/l*d;}
 const old={...player},b={x:old.x+dx,z:old.z+dz};
 if((dx||dz)&&N.safeSegment(old,b)){player=b;}else if(dx||dz){if(keys.size){const a={x:old.x+dx,z:old.z};if(N.safeSegment(old,a))player=a;const c={x:player.x,z:player.z+dz};if(N.safeSegment(player,c))player=c;}else{stop();arrival.textContent='Percorso bloccato';}}
 if(queue.length&&Math.hypot(queue[0].x-player.x,queue[0].z-player.z)<.025)queue.shift();
 if(!queue.length&&!keys.size&&target){arrival.textContent=target.title+' — ingresso';target=null;showTarget(null);}else if(!queue.length&&!keys.size)showTarget(null);
 const dx2=player.x-old.x,dz2=player.z-old.z,l=Math.hypot(dx2,dz2);moving=l>.0002;
 if(moving){direction=(Math.round(Math.atan2(dx2,dz2)/(Math.PI/4))+8)%8;distance+=l;frame=1+Math.floor(distance/.92*8)%8;}else frame=0;
}
// Shadow projection: same directional light as the architecture, contact penumbra
// and animated limbs. Mask against the cached scene geometry, not an overlay on roofs.
function drawShadow(px,py,zfoot){
 sc.clearRect(0,0,sh.width,sh.height);const baseY=terrain(player.x,player.z),a=direction*Math.PI/4,fx=Math.sin(a),fz=Math.cos(a),rx=Math.cos(a),rz=-Math.sin(a),t=frame?((frame-1)/8*2*Math.PI):0;
 const shadowPoint=(x,y,z)=>{let wx=player.x+x*rx+z*fx+D.shadow[0]*y,wz=player.z+x*rz+z*fz+D.shadow[1]*y,q=project(wx,terrain(wx,wz)+.018,wz);return[q[0]-px+anchor.x,q[1]-py+anchor.y];};
 sc.save();sc.lineCap='round';sc.lineJoin='round';sc.filter='blur(3px)';sc.strokeStyle='rgba(40,34,32,.34)';sc.fillStyle='rgba(40,34,32,.33)';
 const line=(a,b,w)=>{sc.lineWidth=w;sc.beginPath();sc.moveTo(...a);sc.lineTo(...b);sc.stroke()};
 line(shadowPoint(0,.92,0),shadowPoint(0,1.48,0),24);const head=shadowPoint(0,1.67,.02);sc.beginPath();sc.ellipse(head[0],head[1],11,8,0,0,Math.PI*2);sc.fill();
 for(let side of [-1,1]){const phase=t+(side===1?Math.PI:0),stride=frame?.26*Math.sin(phase):0,lift=frame?.135*Math.max(0,Math.cos(phase)):0;line(shadowPoint(side*.10,.97,0),shadowPoint(side*.11,.48,stride*.55),13);line(shadowPoint(side*.11,.48,stride*.55),shadowPoint(side*.11,lift,stride),10);line(shadowPoint(side*.22,1.43,0),shadowPoint(side*.24,.93,-stride*.7),10);}
 sc.restore();const grd=sc.createRadialGradient(anchor.x,anchor.y,1,anchor.x,anchor.y,27);grd.addColorStop(0,'rgba(24,22,17,.34)');grd.addColorStop(1,'rgba(24,22,17,0)');sc.save();sc.translate(anchor.x,anchor.y);sc.scale(1,.58);sc.translate(-anchor.x,-anchor.y);sc.fillStyle=grd;sc.fillRect(anchor.x-30,anchor.y-30,60,60);sc.restore();
 const im=sc.getImageData(0,0,sh.width,sh.height);for(let y=0;y<sh.height;y++)for(let x=0;x<sh.width;x++){const i=(y*sh.width+x)*4;if(!im.data[i+3])continue;const u=px-anchor.x+x,v=py-anchor.y+y,world=unproject(u,v,baseY),g=project(world.x,terrain(world.x,world.z)+.02,world.z)[2];if(backgroundDepth(u,v)<g-.0020)im.data[i+3]=0;}
 sc.putImageData(im,0,0);ctx.drawImage(sh,0,0);
}
function redraw(){const g=terrain(player.x,player.z),[px,py,footDepth]=project(player.x,g,player.z);const signature=[Math.round(px*2),Math.round(py*2),direction,frame].join(':');if(signature===drawn)return;drawn=signature;
 canvas.style.left=(px-anchor.x)+'px';canvas.style.top=(py-anchor.y)+'px';ctx.clearRect(0,0,canvas.width,canvas.height);drawShadow(px,py,footDepth);
 tc.clearRect(0,0,S.w,S.h);tc.drawImage(color,frame*S.w,direction*S.h,S.w,S.h,0,0,S.w,S.h);const im=tc.getImageData(0,0,S.w,S.h),stride=S.w*9;
 for(let y=0;y<S.h;y++)for(let x=0;x<S.w;x++){const i=(y*S.w+x)*4;if(!im.data[i+3])continue;const at=((direction*S.h+y)*stride+frame*S.w+x)*4,depth=footDepth+dep(sdepth,at)-S.footDepth;if(backgroundDepth(px-S.ax+x,py-S.ay+y)<depth-.0009)im.data[i+3]=0;}
 tc.putImageData(im,0,0);ctx.drawImage(temp,anchor.x-S.ax,anchor.y-S.ay);
}
function tick(now){const dt=Math.min(.045,(now-(last||now))/1000);last=now;velocity(dt);redraw();requestAnimationFrame(tick);}requestAnimationFrame(tick);
window.__staticViewer={camera:'fixed-orthographic',runtime:'image-plus-depth-masked-sprites',scene:'piazza',get zoom(){return zoom},get player(){return {...player,direction,frame,moving}},get route(){return queue.map(x=>({...x}))},get destination(){return target?.id??null},get ready(){return true},navigation:N,project,go,get collisionRadius(){return .24}};
})().catch(e=>{console.error(e);document.getElementById('error').hidden=false;document.getElementById('error').textContent='Errore di caricamento: '+e.message;});