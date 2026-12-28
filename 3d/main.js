import * as T from 'three';
import './catalog.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
const $=s=>document.querySelector(s), mobile=matchMedia('(pointer:coarse)').matches;
const stage=$('#stage'), renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.75));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=T.SRGBColorSpace;
$('#world').append(renderer.domElement);
const camera=new T.PerspectiveCamera(42,16/9,.1,180), scene=new T.Scene(), colors={studio:0x813b30,records:0x315e56,news:0xc38f44};
let seed=5772;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
function canvasTex(draw,sz=256){const c=document.createElement('canvas');c.width=c.height=sz;draw(c.getContext('2d'),sz);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
function pattern(kind,base,grout){const t=canvasTex((c,s)=>{c.fillStyle=grout;c.fillRect(0,0,s,s);if(kind==='plaster'){c.fillStyle=base;c.fillRect(0,0,s,s)}else if(kind==='wood'){for(let x=0;x<s;x+=32){c.fillStyle=base;c.fillRect(x+1,0,30,s);for(let n=0;n<12;n++){c.strokeStyle='rgba(20,12,8,.12)';c.beginPath();c.moveTo(x+rnd()*32,0);c.bezierCurveTo(x+rnd()*32,80,x+rnd()*32,180,x+rnd()*32,s);c.stroke()}}}else{const w=kind==='stone'?64:64,h=kind==='stone'?40:30;for(let y=-h;y<s;y+=h)for(let x=-w;x<s;x+=w){let xx=x+(Math.round(y/h)%2)*w/2;c.fillStyle=base;c.fillRect(xx+1,y+1,w-2,h-2);c.fillStyle='rgba(255,255,255,'+(rnd()*.15)+')';c.fillRect(xx+2,y+2,w-4,h-4);c.strokeStyle='rgba(44,37,30,.19)';c.strokeRect(xx+2,y+2,w-4,h-4)}}for(let n=0;n<8500;n++){c.fillStyle=rnd()>.5?'rgba(255,255,255,.025)':'rgba(0,0,0,.035)';c.fillRect(rnd()*s,rnd()*s,1+rnd()*3,1+rnd()*3)}});t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const stone=pattern('stone','#aa9a83','#675f54'), brick=pattern('brick','#a86d52','#74574a'), wood=pattern('wood','#6d5037','#453322'), stucco=pattern('plaster','#dec7ac','#d9c0a3'), tile=pattern('brick','#a65742','#71382e');
function material(color,map=null,repeat=null,roughness=.83){let m=map;if(map&&repeat){m=map.clone();m.repeat.set(...repeat);m.needsUpdate=true}return new T.MeshStandardMaterial({color,map:m,roughness,bumpMap:m,bumpScale:m ? .08 : 0})}
const mat={stone:material(0xffffff,stone,[3,3]),trim:material(0xdac6a0,stucco),brick:material(0xffffff,brick,[3,2]),ground:material(0xc8beac,stone,[18,12]),wood:material(0xffffff,wood,[2,2]),roof:material(0xffffff,tile,[3,2]),metal:material(0x263936,null,null,.38),glass:material(0x29443f,null,null,.27),dark:material(0x152420),cream:material(0xe9d5a9),leaf:material(0x4e7443),plant:material(0x7d8b49),gold:material(0xd4a35a,null,null,.5)};
const boxGeo=new T.BoxGeometry(1,1,1), sphereGeo=new T.SphereGeometry(1,18,12);
function mesh(g,m,p,x=0,y=0,z=0,cast=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;p.add(o);return o}
function box(p,m,x,y,z,w,h,d,cast=true){const o=mesh(boxGeo,m,p,x,y,z,cast);o.scale.set(w,h,d);return o}
function sphere(p,m,x,y,z,w,h,d,cast=true){const o=mesh(sphereGeo,m,p,x,y,z,cast);o.scale.set(w,h,d);return o}
function cyl(p,m,x,y,z,r,h,r2=r,n=16){return mesh(new T.CylinderGeometry(r2,r,h,n),m,p,x,y,z)}
function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
function sign(p,text,x,y,z,w,h,bg='#213d37',fg='#f6d69d',font=48){const t=canvasTex((c,s)=>{c.fillStyle=bg;c.fillRect(0,0,s,s);c.strokeStyle='#e7c18c';c.lineWidth=3;c.strokeRect(7,8,s-14,s-16);c.fillStyle=fg;c.font='bold '+font+'px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText(text,s/2,s/2,s-24)},512);const m=new T.MeshStandardMaterial({map:t,roughness:.72,emissive:0x241900,emissiveIntensity:.3});const o=mesh(new T.PlaneGeometry(w,h),m,p,x,y,z,false);return o}
const aoTex=canvasTex((c,s)=>{let g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(24,18,10,.65)');g.addColorStop(.4,'rgba(24,18,10,.3)');g.addColorStop(1,'rgba(24,18,10,0)');c.fillStyle=g;c.fillRect(0,0,s,s)},128);
function contact(p,x,z,w,d,y=.015){const o=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:aoTex,transparent:true,depthWrite:false}),p,x,y,z,false);o.rotation.x=-Math.PI/2;return o}
function archFrame(p,x,y,z,r,thick,depth,m=mat.trim){const s=new T.Shape();s.absarc(0,0,r+thick,0,Math.PI,false);s.lineTo(-r,0);s.absarc(0,0,r,Math.PI,0,true);s.closePath();return mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:18}),m,p,x,y,z)}
function facadeArch(p,x,z,w,y0,h,m=mat.trim){const r=w/2;box(p,m,x-r-.12,y0+(h-r)/2,z,.24,h-r,.28);box(p,m,x+r+.12,y0+(h-r)/2,z,.24,h-r,.28);archFrame(p,x,y0+h-r,z-.13,r,.24,.28,m)}
function facadeWindow(p,x,y,z,w=1.0,h=1.65){box(p,mat.trim,x,y,z,w+.24,h+.28,.17);box(p,mat.glass,x,y,z+.1,w,h,.12);box(p,mat.wood,x,y,z+.19,.08,h,.09);box(p,mat.wood,x,y+.05,z+.19,w,.07,.09);box(p,mat.stone,x,y-h/2-.06,z+.16,w+.34,.15,.45);for(const n of [-1,1]){box(p,mat.dark,x+n*(w/2+.24),y,z+.15,.38,h,.08);for(let k=0;k<8;k++)box(p,mat.metal,x+n*(w/2+.24),y-h/2+.16+k*h/8,z+.21,.35,.035,.04)}}
function planter(p,x,z){contact(p,x,z,2.4,2.4);cyl(p,mat.stone,x,.28,z,.57,.55,.69);cyl(p,mat.dark,x,.58,z,.59,.08);for(let i=0;i<8;i++){const a=i*2.4;sphere(p,i%2?mat.leaf:mat.plant,x+Math.cos(a)*.35,.67+rnd()*.3,z+Math.sin(a)*.35,.38,.35,.38)}}
function palm(p,x,z,h=5){contact(p,x,z,3.8,3.8);const trunk=material(0x8e6e4a,wood,[1,4]);cyl(p,trunk,x,h/2,z,.18,h,.12);for(let i=0;i<16;i++)cyl(p,mat.wood,x,.15+i*h/17,z,.2,.04,.2,9);for(let i=0;i<9;i++){let a=i*2*Math.PI/9,g=group(p,x,h,z);g.rotation.y=a;const o=sphere(g,mat.leaf,0,-.1,1.05,.20,.27,1.55);o.rotation.x=.22;for(let j=0;j<4;j++){const f=sphere(g,mat.plant,(j%2?1:-1)*.25,-.22,j*.34+.5,.4,.06,.36);f.rotation.y=(j%2?1:-1)*.6}}}
function lamp(p,x,z){contact(p,x,z,1.2,1.2);cyl(p,mat.stone,x,.15,z,.32,.3,.22);cyl(p,mat.metal,x,1.9,z,.07,3.65,.045);cyl(p,mat.metal,x,3.7,z,.3,.15,.14);box(p,new T.MeshStandardMaterial({color:0xffe6b2,emissive:0xffc277,emissiveIntensity:1.4}),x,3.84,z,.3,.32,.3);const roof=cyl(p,mat.metal,x,4.07,z,.27,.25,0,4);roof.rotation.y=Math.PI/4}
function bench(p,x,z){contact(p,x,z,2.9,1.3);for(let n of [-1,1]){box(p,mat.metal,x+n*.85,.35,z,.12,.7,.62);box(p,mat.metal,x+n*.85,.72,z-.25,.12,.85,.1)}for(let i=0;i<4;i++){box(p,mat.wood,x,.69,z-.25+i*.16,2.1,.08,.13);box(p,mat.wood,x,.88+i*.13,z-.35,2.1,.1,.07)}}
const locations=[{id:'studio',x:-12,z:-4.9,name:'Studio di registrazione',sign:'STUDIO AGORÀ',color:0x8e5544},{id:'records',x:0,z:-4.9,name:'Negozio di dischi',sign:'IL RUMORE',color:0x487367},{id:'news',x:12,z:-4.9,name:'Edicola',sign:'L’EDICOLA',color:0xc09557}];
const colliders=[];
function building(loc){const p=group(scene,loc.x,0,-9.6), wall=material(loc.color,stucco,[3,2]);
const w=10.6,h=7.6,d=7.7;box(p,wall,0,h/2,-.6,w,h,d);box(p,mat.stone,0,.34,3.35,w+.25,.68,.4);box(p,mat.trim,0,4,3.4,w+.3,.23,.5);box(p,mat.trim,0,7.3,3.39,w+.4,.3,.55);
for(let x of [-3.6,0,3.6])facadeWindow(p,x,5.55,3.4,1.26,1.75);
for(let xx of [-5.1,5.1])for(let i=0;i<7;i++)box(p,mat.trim,xx,.48+i*1.04,3.46,.26,.45,.22);
const roofShape=new T.Shape();roofShape.moveTo(-w/2-.4,0);roofShape.lineTo(w/2+.4,0);roofShape.lineTo(0,1.6);roofShape.closePath();const roof=mesh(new T.ExtrudeGeometry(roofShape,{depth:d+.15,bevelEnabled:false}),mat.roof,p,0,h,-d/2-1.0); 
box(p,mat.brick,-3.6,h+.75,-1.7,.64,1.5,.67);box(p,mat.trim,-3.6,h+1.55,-1.7,.88,.15,.9);
const frame=material(loc.color,null,null,.5);box(p,mat.dark,0,1.5,3.53,2.35,3.0,.2);box(p,frame,-.58,1.35,3.68,1.08,2.68,.17);box(p,frame,.58,1.35,3.68,1.08,2.68,.17);
for(let n of [-1,1]){box(p,mat.glass,n*.58,1.7,3.79,.87,1.65,.06);box(p,mat.gold,n*.16,1.22,3.84,.07,.22,.07);box(p,mat.wood,n*.58,.55,3.82,.82,.62,.08)}
facadeArch(p,0,3.74,2.35,.12,3.22);sign(p,loc.sign,0,3.62,3.97,5.35,.68,loc.id==='records'?'#244d43':loc.id==='news'?'#795324':'#62342d','#fff3ce',62);
for(let n of [-1,1]){let x=n*3.48;box(p,mat.wood,x,1.76,3.51,2.85,2.65,.16);box(p,mat.glass,x,1.77,3.61,2.55,2.35,.1);box(p,mat.trim,x,.51,3.73,2.93,.17,.48);box(p,mat.wood,x,1.7,3.72,.08,2.35,.08);box(p,mat.wood,x,1.64,3.72,2.55,.09,.08);
for(let k=0;k<3;k++){let cover=material([0xb64238,0xc0ad76,0x354e53,0x705952][(k+(n===1?1:0))%4]);box(p,cover,x-0.8+k*.8,1.24,3.77,.52,.62,.055)}
}
for(let n of [-1,1]){box(p,mat.metal,n*1.65,2.46,3.8,.11,.5,.13);box(p,new T.MeshStandardMaterial({color:0xffd18a,emissive:0xffbc64,emissiveIntensity:.8}),n*1.65,2.55,3.88,.18,.25,.19)}
if(loc.id!=='studio'){for(let i=0;i<12;i++){const o=box(p,material(i%2?0xf0d6aa:loc.color),-5.0+.87*i,3.24,4.36,.88,.11,1.62);o.rotation.x=-.19;box(p,material(i%2?0xf0d6aa:loc.color),-5.0+.87*i,3.08,5.14,.86,.27,.1)}}
else{sign(p,'ON AIR',0,2.84,3.96,1.22,.31,'#951f28','#fff4d4',92)}
box(p,mat.stone,0,.1,4.4,3.1,.2,1.65);contact(scene,loc.x,-4.7,11,3.3);
colliders.push({x:loc.x,z:-9.6,w:10.7,d:7.8});loc.object=p;
}
function sky(s){s.background=new T.Color(0xe3c4a0);s.fog=new T.FogExp2(0xe3c4a0,.011);const dome=mesh(new T.SphereGeometry(130,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#83abc6')},bottom:{value:new T.Color('#f6d7a7')}},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 v;uniform vec3 top;uniform vec3 bottom;void main(){float h=pow(max(normalize(v).y,0.0),0.46);gl_FragColor=vec4(mix(bottom,top,h),1.0);}' }),s,0,0,0,false);dome.frustumCulled=false}
function lighting(s,inside=false){s.add(new T.HemisphereLight(inside?0xffe0b0:0xc1dbf2,0x766047,inside?1.45:2.15));let sun=new T.DirectionalLight(0xffdfae,inside?2.25:3.35);sun.position.set(-15,18,12);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-28,right:28,top:25,bottom:-25,near:.5,far:85});sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;sun.shadow.radius=3;s.add(sun);return sun}
sky(scene);lighting(scene);
box(scene,mat.ground,0,-.31,1,66,.6,50,false);
box(scene,material(0xc8b7a0,stone,[12,3]),0,-.025,-3.4,43,.07,2.2,false);
for(let x=-21;x<=21;x+=2.2){box(scene,mat.trim,x,.02,11,.07,.04,38,false)}
for(let z=-2;z<=16;z+=2.2)box(scene,mat.trim,0,.026,z,42,.035,.055,false);
for(const loc of locations)building(loc);
for(let x of [-18,-6,6,18]){planter(scene,x,-2.2);lamp(scene,x,2.6);}
for(let x of [-21,21]){palm(scene,x,4.2,5.9);palm(scene,x,13,5.5);bench(scene,x>0?17:-17,8.7)}
// A distant Adriatic promenade and atmospheric seaside horizon.
const sea=box(scene,material(0x598d9e,null,null,.36),0,-.78,-33,145,.2,30,false);
for(let i=0;i<28;i++){const w=2+rnd()*4,h=3+rnd()*9;box(scene,material([0xb99173,0xb7a58d,0xc5ac97][i%3]),-50+i*3.8,h/2,-26-rnd()*7,w,h,4,false)}
// The Roman-inspired gateway is an original stylised landmark, not a reconstruction.
const gate=group(scene,-23,0,-10);const gm=material(0xc9b58e,stone,[2,2]);for(let n of [-1,1]){box(gate,gm,n*3,3.2,0,1.2,6.4,2.2);box(gate,mat.trim,n*3,.3,0,1.75,.6,2.65);box(gate,mat.trim,n*3,5.7,0,1.65,.3,2.65)}archFrame(gate,0,4.2,-1.05,2.4,1.05,2.1,gm);box(gate,gm,0,8.0,0,7.2,.72,2.4);box(gate,mat.trim,0,8.5,0,7.65,.24,2.65);
for(let n of [-1,1])palm(scene,25*n,-9,7);
// Fountain: stone basin and layered moving water sheen.
const fountain=group(scene,-8,0,9);contact(scene,-8,9,6,6);cyl(fountain,mat.stone,0,.22,0,2.25,.44);cyl(fountain,material(0x5c9699,null,null,.2),0,.46,0,1.96,.07);let tor=mesh(new T.TorusGeometry(2.07,.2,12,48),mat.trim,fountain,0,.56,0);tor.rotation.x=Math.PI/2;cyl(fountain,mat.stone,0,.88,0,.30,.8);cyl(fountain,mat.trim,0,1.28,0,.77,.14,.53);sphere(fountain,mat.trim,0,1.46,0,.22,.23,.22);colliders.push({x:-8,z:9,w:4.7,d:4.7});
const waterJets=[];for(let i=0;i<8;i++){let a=i*Math.PI/4;const points=[];for(let j=0;j<15;j++){let t=j/14;points.push(new T.Vector3(Math.cos(a)*1.46*t,1.4+Math.sin(t*Math.PI)*.65-.9*t,Math.sin(a)*1.46*t));}const g=new T.BufferGeometry().setFromPoints(points);const l=new T.Line(g,new T.LineBasicMaterial({color:0xb8e0de,transparent:true,opacity:.48}));fountain.add(l);waterJets.push(l)}
// Soft procedural haze in the sun shafts; true screen-space AO on desktop.
function shaft(p,x,y,z,angle=.65){const g=new T.ConeGeometry(1.6,10,32,1,true);const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 v;void main(){float a=sin(v.y*3.14159)*.045;gl_FragColor=vec4(1.0,.78,.42,a);}' });const o=mesh(g,m,p,x,y,z,false);o.rotation.z=angle;return o}
shaft(scene,-16,5.1,-.8);shaft(scene,-12,5.1,1.8);
// Batch repeated static geometry by material to reduce draw calls on mobile and software GPUs.
scene.updateMatrixWorld(true);
const batches=new Map();
scene.traverse(o=>{if(!o.isMesh||o.material.transparent||!(o.geometry===boxGeo||o.geometry===sphereGeo))return;const key=o.geometry.uuid+':'+o.material.uuid+':'+o.castShadow;let list=batches.get(key);if(!list)batches.set(key,list=[]);list.push(o)});
for(const list of batches.values()){if(list.length<3)continue;const first=list[0], batch=new T.InstancedMesh(first.geometry,first.material,list.length);batch.name='Static geometry batch';batch.castShadow=first.castShadow;batch.receiveShadow=true;list.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.visible=false});batch.instanceMatrix.needsUpdate=true;scene.add(batch)}
const player=group(scene,0,0,8), skin=material(0xc48e66), shirt=material(0x264d48), pants=material(0x303d45), shoes=material(0x242522), hair=material(0x473b32);
const body=group(player);box(body,pants,0,.68,0,.54,.27,.34);sphere(body,shirt,0,1.08,0,.41,.47,.29);box(body,shirt,0,.89,0,.64,.31,.4);cyl(body,skin,0,1.53,0,.105,.17);
sphere(body,skin,0,1.77,.015,.25,.3,.25);sphere(body,hair,0,1.95,-.035,.255,.145,.25);sphere(body,skin,0,1.76,.25,.065,.07,.08);for(let n of [-1,1]){sphere(body,skin,n*.25,1.75,0,.055,.095,.055);sphere(body,shoes,n*.09,1.82,.225,.025,.025,.018)}
box(body,material(0xc8a469),0,1.14,-.27,.45,.48,.15);box(body,mat.dark,0,1.24,-.365,.29,.17,.025);
const arms=[],legs=[];for(let n of [-1,1]){const a=group(body,n*.42,1.32,0);sphere(a,shirt,0,-.12,0,.14,.26,.14);sphere(a,skin,0,-.36,0,.11,.23,.11);sphere(a,skin,0,-.57,.013,.105,.11,.10);arms.push(a);const l=group(body,n*.175,.68,0);box(l,pants,0,-.24,0,.27,.46,.28);box(l,shoes,0,-.53,.1,.29,.17,.46);legs.push(l)}
const shadow=contact(scene,0,8,2,1.45);
function roomBase(color){const s=new T.Scene();s.background=new T.Color(0x1e2b27);s.fog=new T.Fog(0x1e2b27,21,56);lighting(s,true);const floor=material(0xffffff,wood,[7,7]);box(s,floor,0,-.2,0,13,.4,10);box(s,material(color,stucco,[3,2]),0,2.3,-4.8,13,4.6,.24);box(s,material(color,stucco,[2,2]),-6.4,2.3,0,.24,4.6,10);box(s,mat.dark,0,.17,-4.6,13,.34,.15);box(s,mat.dark,-6.2,.17,0,.15,.34,10);for(let x of [-4,0,4]){box(s,mat.cream,x,4.22,-4.59,2.8,.10,.08)}return s}
function mic(p,x,z){cyl(p,mat.metal,x,1.21,z,.065,.15);cyl(p,mat.metal,x,1.49,z,.037,.5);const m=cyl(p,mat.metal,x,1.78,z,.10,.29,.10,12);m.rotation.z=-.42;sphere(p,mat.dark,x+.06,1.89,z,.115,.115,.115)}
function studioRoom(){const s=roomBase(0x493e37);for(let x=-5.4;x<5.5;x+=1.2)for(let y=1.35;y<4;y+=.85){const m=material((Math.round(x*10+y*100)%2)?0x343b37:0x55534c);box(s,m,x,y,-4.53,1.03,.72,.26);for(let j=0;j<6;j++)box(s,mat.dark,x-.43+j*.16,y,-4.36,.04,.68,.045)}
sign(s,'AGORÀ',0,3.55,-4.13,3.4,.85,'#28332e','#ffcc7b',108);sign(s,'ON AIR',0,2.72,-4.12,1.65,.40,'#922f31','#fff1d2',95);
contact(s,0,.15,9,5);const desk=cyl(s,mat.wood,0,1.02,0,2.9,.18,2.9,48);desk.scale.z=.63;for(let n of [-1,1])box(s,mat.metal,n*1.6,.51,0,.25,1,.65);
for(let x of [-1.6,0,1.6]){let z=x===0?-1.35:-.72;mic(s,x,z);const g=group(s,x,0,z-1.05);cyl(g,mat.metal,0,.3,0,.36,.19);cyl(g,mat.metal,0,.59,0,.075,.49);box(g,mat.dark,0,.86,0,.64,.19,.61);box(g,mat.dark,0,1.20,-.26,.65,.79,.18)}
box(s,mat.metal,0,1.22,.65,1.45,.16,.75);for(let i=0;i<8;i++){box(s,mat.gold,-.6+i*.17,1.33,.68,.06,.08,.25);sphere(s,material(i%2?0x8cbe77:0xdfa953),-.6+i*.17,1.34,.38,.026,.026,.026)}
for(let n of [-1,1]){box(s,mat.dark,n*4.97,1.25,-3.1,.72,2.5,.65);cyl(s,mat.metal,n*4.97,1.7,-2.72,.25,.1).rotation.x=Math.PI/2;box(s,mat.wood,n*4.97,2.65,-3.1,.9,.13,.8)}
const light=new T.PointLight(0xffb95c,22,10,2);light.position.set(-2,3.5,1.2);s.add(light);shaft(s,-3.1,2.2,-2.6,.22);return s}
function recordsRoom(){const s=roomBase(0x314e46);sign(s,'IL RUMORE',0,3.82,-4.48,4.5,.76,'#223b35','#ffcd88',75);for(let x=-4.8;x<=4.8;x+=1.45){for(let y of [1.05,2.05,3.05]){box(s,mat.wood,x,y-.43,-4.37,1.4,.08,.45);for(let i=0;i<3;i++){const c=material([0xaf5b45,0x294a51,0xddb46f,0x7a655b,0x7d8872][Math.floor(rnd()*5)]);box(s,c,x-.42+i*.42,y-.1,-4.13,.37,.57,.055);let o=mesh(new T.CircleGeometry(.15,20),new T.MeshStandardMaterial({color:0x232524}),s,x-.42+i*.42,y-.1,-4.09,false);}}}for(let x of [-2.7,.1,2.9]){contact(s,x,.6,2.5,2.6);box(s,mat.wood,x,.65,.8,2.1,1.3,1.25);box(s,mat.dark,x,1.29,.8,1.9,.11,1.1);for(let i=0;i<7;i++){const t=box(s,material([0xc3a475,0x914b43,0x325c55][i%3]),x-.78+i*.26,1.48,.8, .2,.48,.9);t.rotation.z=.13}}
box(s,mat.wood,-3.9,.7,-1.6,2.2,1.4,1.2);box(s,mat.metal,-3.9,1.46,-1.6,1.3,.16,.8);let o=cyl(s,mat.dark,-3.9,1.57,-1.66,.35,.035);cyl(s,mat.gold,-3.9,1.61,-1.66,.09,.035);return s}
function newsRoom(){const s=roomBase(0x8e6942);sign(s,'L’EDICOLA',0,3.82,-4.48,4.2,.76,'#674b2c','#fff0ba',78);for(let x=-5.2;x<=5.2;x+=1.3)for(let y of [1.05,2.05,3.03]){box(s,mat.wood,x,y-.41,-4.35,1.26,.13,.55);const paper=canvasTex((c,d)=>{c.fillStyle='#eee0ba';c.fillRect(0,0,d,d);c.fillStyle='#4b4336';c.font='bold 30px Georgia';c.fillText('AGORÀ',20,39);c.fillRect(18,55,220,4);c.fillStyle=['#7b6954','#5e7768','#984e3f'][Math.floor(rnd()*3)];c.fillRect(18,72,220,90);c.fillStyle='#71624c';for(let j=0;j<5;j++)c.fillRect(18,175+j*11,220-j*9,3)});const o=mesh(new T.PlaneGeometry(.77,.78),new T.MeshStandardMaterial({map:paper}),s,x,y,-4.05);o.rotation.x=-.13}
contact(s,0,0,6,5);box(s,mat.wood,0,.65,.1,5.9,1.3,1.6);box(s,mat.trim,0,1.35,.1,6.1,.14,1.75);for(let x of [-2,-.75,.5,1.75])for(let z of [-.3,.4])box(s,mat.cream,x,1.47,z,.91,.12,.57);return s}
let active=scene,room=null;const rooms={};const cameraTarget=new T.Vector3(0,2.2,-3.4), targetPos=new T.Vector3(0,13.4,28);
let useAO=!mobile,composer,renderPass,ssao;
try{if(useAO){composer=new EffectComposer(renderer);renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);ssao=new SSAOPass(scene,camera,800,450);ssao.kernelRadius=8;ssao.minDistance=.004;ssao.maxDistance=.16;composer.addPass(ssao);composer.addPass(new OutputPass());}}catch(e){console.warn('SSAO non disponibile',e);useAO=false;}
function resize(){const w=stage.clientWidth||960,h=stage.clientHeight||540;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);if(composer)composer.setSize(w,h)}new ResizeObserver(resize).observe(stage);resize();
const keys=new Set();let joy={x:0,y:0},near=null,frame=0,last=performance.now(),paused=false;
function clearKeys(){keys.clear();joy={x:0,y:0};$('#knob').style.transform='translate(-50%,-50%)'}
window.addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','e','E','Enter','Escape'].includes(e.key)){if(e.key.startsWith('Arrow'))e.preventDefault();keys.add(e.key.toLowerCase());if((e.key.toLowerCase()==='e'||e.key==='Enter')&&!room&&near&&!e.repeat)enter(near.id);if(e.key==='Escape'){if(room)exit();else document.dispatchEvent(new Event('agora:closeplayer'));}}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{paused=document.hidden;clearKeys();last=performance.now()});
const stick=$('#stick');let pointer=null;function joystick(e){let r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,lim=r.width*.31,len=Math.hypot(dx,dy);if(len>lim){dx*=lim/len;dy*=lim/len}joy={x:dx/lim,y:dy/lim};$('#knob').style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))'}
stick.addEventListener('pointerdown',e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);joystick(e)});stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId)joystick(e)});for(let n of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(n,e=>{if(pointer===e.pointerId){pointer=null;clearKeys()}});
function collision(x,z){return colliders.some(b=>Math.abs(x-b.x)<b.w/2+.36&&Math.abs(z-b.z)<b.d/2+.36)}
function enter(id){const loc=locations.find(x=>x.id===id);if(!loc)return;clearKeys();room=id;active=rooms[id]??(rooms[id]=id==='studio'?studioRoom():id==='records'?recordsRoom():newsRoom());stage.classList.add('room');$('#location').textContent=loc.name.toUpperCase();$('#enter').hidden=true;$('#back').hidden=false;camera.position.set(6.7,5.8,11.3);camera.lookAt(1.6,1.65,-.6);document.dispatchEvent(new CustomEvent('agora:room',{detail:id}))}
function exit(){room=null;active=scene;stage.classList.remove('room');$('#location').textContent='PIAZZA AGORÀ';$('#back').hidden=true;document.dispatchEvent(new Event('agora:exit'));clearKeys()}
document.querySelectorAll('[data-room]').forEach(b=>b.addEventListener('click',()=>enter(b.dataset.room)));$('#back').addEventListener('click',exit);$('#close').addEventListener('click',exit);$('#enter').addEventListener('click',()=>near&&enter(near.id));$('#more').addEventListener('click',()=>{$('#links').hidden=!$('#links').hidden;$('#more').setAttribute('aria-expanded',String(!$('#links').hidden))});$('#full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen?.();else stage.requestFullscreen?.().catch(()=>{})});
const raycaster=new T.Raycaster();renderer.domElement.addEventListener('click',e=>{if(room)return;const b=renderer.domElement.getBoundingClientRect();raycaster.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height)*2+1),camera);const hit=raycaster.intersectObjects(locations.map(l=>l.object),true)[0];if(hit){let o=hit.object;while(o){const loc=locations.find(l=>l.object===o);if(loc){enter(loc.id);break}o=o.parent}}});
camera.position.copy(targetPos);camera.lookAt(cameraTarget);
function tick(now){requestAnimationFrame(tick);if(paused||stage.clientWidth===0)return;const dt=Math.min(.05,(now-last)/1000);last=now;
if(!room){let dx=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0)+joy.x,dz=(keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0)+joy.y;const speed=Math.min(1,Math.hypot(dx,dz));if(speed>.07){const len=Math.hypot(dx,dz);dx/=len;dz/=len;const x=T.MathUtils.clamp(player.position.x+dx*dt*5.1*speed,-21,21),z=T.MathUtils.clamp(player.position.z+dz*dt*5.1*speed,-5.85,16);if(!collision(x,player.position.z))player.position.x=x;if(!collision(player.position.x,z))player.position.z=z;const a=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(a-player.rotation.y),Math.cos(a-player.rotation.y));player.rotation.y+=diff*Math.min(1,dt*13);frame+=dt*10;body.position.y=Math.abs(Math.sin(frame))*.055;for(let n=0;n<2;n++){legs[n].rotation.x=Math.sin(frame+n*Math.PI)*.63;arms[n].rotation.x=-Math.sin(frame+n*Math.PI)*.48}}else{body.position.y=0;for(let n=0;n<2;n++){arms[n].rotation.x*=.8;legs[n].rotation.x*=.8}}
shadow.position.x=player.position.x;shadow.position.z=player.position.z;near=locations.find(l=>Math.hypot(player.position.x-l.x,player.position.z-l.z)<2.9)??null;$('#enter').hidden=!near;if(near)$('#enter b').textContent='Entra · '+near.name;
$('#mapplayer').style.left=((player.position.x+22)/44*84+8)+'%';$('#mapplayer').style.top=((player.position.z+6)/22*64+25)+'%';
targetPos.set(player.position.x*.43,13.4,26+player.position.z*.3);camera.position.lerp(targetPos,1-Math.exp(-dt*3));cameraTarget.set(player.position.x*.38,2.0,-3.5+player.position.z*.15);camera.lookAt(cameraTarget)}
if(useAO&&!room){try{composer.render()}catch(e){console.warn('Fallback renderer',e);useAO=false;renderer.render(active,camera)}}else renderer.render(active,camera);
}
requestAnimationFrame(tick);$('#loading').hidden=true;
export {enter,exit};


