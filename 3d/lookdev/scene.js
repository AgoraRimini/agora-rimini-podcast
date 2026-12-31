import * as T from 'three';
import {makeWalker, exportWalkerAssets} from './piazza-walker.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {SAOPass} from 'three/addons/postprocessing/SAOPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {SavePass} from 'three/addons/postprocessing/SavePass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
const $=q=>document.querySelector(q);
const params=new URLSearchParams(location.search), clean=params.has('render');if(clean)document.body.classList.add('clean');
const manifest=await fetch('./manifest.json').then(r=>{if(!r.ok)throw Error('Manifest materiali assente');return r.json()});
const stage=$('#stage'),renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:clean,alpha:true});
renderer.setPixelRatio(clean?1:Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;renderer.outputColorSpace=T.SRGBColorSpace;$('#canvas').append(renderer.domElement);
const camera=new T.OrthographicCamera(-16,16,9,-9,.1,120),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enableRotate=false;controls.enablePan=false;controls.dampingFactor=.075;controls.maxDistance=32;controls.minDistance=2;controls.maxPolarAngle=Math.PI*.46;controls.minPolarAngle=Math.PI*.20;controls.minZoom=.65;controls.maxZoom=2.2;
const texLoader=new T.TextureLoader(),gltfLoader=new GLTFLoader(),pmrem=new T.PMREMGenerator(renderer);
// Deterministic tileable multi-channel physically based textures; no photographic material maps.
function proceduralMaterials(){
 const N=1024, keys=['paving','plaster','wall','brick','stone','roof','wood','agedwood','leather','carpet','metal','foliage'];
 function hash(x,y,seed){let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
 function noise(u,v,k,seed){let X=u*k,Y=v*k,x=Math.floor(X),y=Math.floor(Y),a=X-x,b=Y-y;a=a*a*(3-2*a);b=b*b*(3-2*b);const h=(i,j)=>hash((i%k+k)%k,(j%k+k)%k,seed);return (h(x,y)*(1-a)+h(x+1,y)*a)*(1-b)+(h(x,y+1)*(1-a)+h(x+1,y+1)*a)*b}
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
 const result={};
 for(const [idx,key] of keys.entries()){
  let H=new Float32Array(N*N), C=new Uint8Array(N*N*4),R=new Uint8Array(N*N*4),A=new Uint8Array(N*N*4),B=new Uint8Array(N*N*4),Q=new Uint8Array(N*N*4);
  const seed=249+idx*149, rgb={paving:[146,133,111],plaster:[225,209,183],wall:[213,198,172],brick:[156,99,70],stone:[186,170,145],roof:[172,92,57],wood:[150,110,68],agedwood:[140,125,99],leather:[85,67,51],carpet:[156,142,123],metal:[139,143,135],foliage:[117,151,79]}[key];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let u=x/N,v=y/N,I=y*N+x,J=I*4,n=noise(u,v,8,seed),f=noise(u,v,32,seed+7),s=noise(u,v,128,seed+2),g=hash(x,y,seed+3),large=noise(u,v,3,seed+6), wear=.65*n+.23*f+.12*s;
   let h=.48+.14*(f-.5)+.055*(g-.5),val=1+(wear-.5)*.28,rough=.82,ao=.98,joint=1;
   if(['paving','brick','stone','roof'].includes(key)){
    const rows=key==='brick'?8:key==='paving'?8:key==='stone'?4:9,cols=key==='brick'?4:key==='paving'?8:key==='stone'?3:7;
    const V=v*rows+(f-.5)*.12, row=Math.floor(V),U=u*cols+(row%2)*.5+(n-.5)*.15,col=Math.floor(U);
    let ex=U-col,ey=V-row,edge=Math.min(ex,1-ex,ey,1-ey);
    if(key==='roof'){edge=Math.min(ex,1-ex,ey,1-ey);h=.37+.46*Math.sin(ex*Math.PI)*(.79+.21*ey)}
    else h=.42+.42*smooth(.018,.15,edge)+.05*(s-.5);
    joint=smooth(.018,.09,edge);h=h*joint+.12*(1-joint);ao=.48+.52*joint;
    val=(.84+.27*hash((col%cols+cols)%cols,(row%rows+rows)%rows,seed)+.12*(f-.5));
    rough=key==='roof'?.78:.87;
   }else if(key==='wood'||key==='agedwood'){
    const U=u*5,pl=Math.floor(U),seam=smooth(.008,.045,Math.min(U-pl,1-U+pl));
    const grain=Math.sin((u*92+noise(u,v,5,seed)*2+noise(u,v,13,seed+6)*.6)*Math.PI*2);
    const fine=Math.sin((u*227+noise(u,v,25,seed+3)) *Math.PI*2);
    h=.5+.09*grain+.025*fine+.10*(s-.5);h*=.65+.35*seam;ao=.67+.33*seam;
    val=.88+.22*hash(pl,0,seed)+.11*grain+.04*fine+.18*(large-.5);rough=key==='wood'?.68:.88;
   }else if(key==='plaster'||key==='wall'){h=.51+.09*(f-.5)+.08*(s-.5)+.028*(g-.5);val=.95+.13*(large-.5)+.12*(n-.5)+.06*(s-.5);rough=.91;ao=.92+.08*f}
   else if(key==='carpet'){h=.5+.12*Math.sin(u*128*Math.PI)*Math.sin(v*128*Math.PI)+.1*(g-.5);rough=.99;val=.9+.15*f}
   else if(key==='metal'){const scratch=Math.pow(Math.max(0,Math.sin((u*200+noise(u,v,18,seed))*Math.PI)),22);h=.5+.035*scratch+.06*(s-.5);val=.85+.22*wear+.08*scratch;rough=.42+.30*large}
   else if(key==='foliage'){h=.54+.08*Math.sin(u*14*Math.PI+v*3)+.09*(s-.5);val=.78+.38*wear;rough=.78}
   H[I]=clamp(h);const mortar=key==='roof'?[92,57,38]:[105,98,84];for(let z=0;z<3;z++)C[J+z]=clamp((rgb[z]*val*joint+mortar[z]*(1-joint)),0,255);C[J+3]=255;
   for(let z=0;z<3;z++){R[J+z]=clamp(rough+.12*(s-.5))*255;A[J+z]=clamp(ao)*255;B[J+z]=H[I]*255}R[J+3]=A[J+3]=B[J+3]=255;
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,dx=H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N],dy=H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x];const len=Math.hypot(dx*3.2,dy*3.2,1);Q[i]=(-dx*3.2/len*.5+.5)*255;Q[i+1]=(-dy*3.2/len*.5+.5)*255;Q[i+2]=(1/len*.5+.5)*255;Q[i+3]=255}
  function tex(data,color=false){const t=new T.DataTexture(data,N,N,T.RGBAFormat);t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t}
  result[key]={color:tex(C,true),normal:tex(Q),rough:tex(R),ao:tex(A),height:tex(B)};
 }
 return result;
}
// Generated floating-point equirectangular sky: warm solar disk, horizon scattering and cool zenith.
function proceduralSky(angle=.0){const W=512,H=256,data=new Float32Array(W*H*4),sun=new T.Vector3(-.84,.39,.39).normalize();sun.applyAxisAngle(new T.Vector3(0,1,0),angle);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let latitude=(y+.5)/H*Math.PI-Math.PI/2,longitude=(x+.5)/W*2*Math.PI-Math.PI,dy=Math.sin(latitude),dx=Math.cos(latitude)*Math.cos(longitude),dz=Math.cos(latitude)*Math.sin(longitude),d=Math.max(0,dx*sun.x+dy*sun.y+dz*sun.z),glow=Math.pow(d,15)*1.7,disk=Math.pow(d,2200)*22,horizon=Math.exp(-Math.abs(dy)*5),sky=Math.max(0,dy),i=(y*W+x)*4;data[i]=.16+.31*horizon+.11*sky+glow*.95+disk;data[i+1]=.19+.23*horizon+.18*sky+glow*.47+disk*.72;data[i+2]=.23+.14*horizon+.36*sky+glow*.17+disk*.36;data[i+3]=1}
 const hdr=new T.DataTexture(data,W,H,T.RGBAFormat,T.FloatType);hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;return hdr;
}
const hdr=proceduralSky();const env=pmrem.fromEquirectangular(hdr).texture;const textures=proceduralMaterials();hdr.dispose();pmrem.dispose();
const content=manifest.content,coverMaps={};
await Promise.all(Object.entries(content).map(async([kind,list])=>{coverMaps[kind]=await Promise.all(list.map(async item=>{if(!item.image)return null;try{const t=await texLoader.loadAsync(item.image);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}catch{return null}}))}));
let human=null,plantModel=null;
if(manifest.models.human){try{human=await gltfLoader.loadAsync(manifest.models.human)}catch(e){console.warn('Human GLB unavailable',e.message)}}
if(manifest.models.plant){try{plantModel=await gltfLoader.loadAsync(manifest.models.plant)}catch(e){console.warn('Plant GLTF unavailable',e.message)}}
const proModels={};await Promise.all(Object.entries(manifest.models).filter(([k,v])=>v&&k!=='human'&&k!=='plant').map(async([k,v])=>{try{proModels[k]=await gltfLoader.loadAsync(v)}catch(e){console.warn('Asset',k,e.message)}}));
const V=(x,y,z)=>new T.Vector3(x,y,z),rnd=(()=>{let a=27829;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}})();
const rootOf=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
function std(color,roughness=.76,metalness=0,extras={}){return new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.85,...extras})}
function pbr(key,color=0xffffff,roughness=1,metalness=0,intensity=.75){
const t=textures[key],relief={paving:.048,plaster:.015,wall:.034,brick:.037,stone:.026,roof:.031,wood:.009,agedwood:.014,leather:.004,carpet:.006}[key]||.014;
const m=std(color,roughness,metalness,{map:t.color,normalMap:t.normal,normalScale:new T.Vector2(intensity*1.35,intensity*1.35),bumpMap:t.height||null,bumpScale:relief,roughnessMap:t.arm||t.rough,aoMap:t.arm||t.ao,aoMapIntensity:1.08,metalnessMap:metalness>0?t.arm:null});
m.onBeforeCompile=shader=>{
shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWeatherPosition;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWeatherPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWeatherPosition;\nfloat weatherHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat weatherNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(weatherHash(i),weatherHash(i+vec3(1,0,0)),f.x),mix(weatherHash(i+vec3(0,1,0)),weatherHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(weatherHash(i+vec3(0,0,1)),weatherHash(i+vec3(1,0,1)),f.x),mix(weatherHash(i+vec3(0,1,1)),weatherHash(i+vec3(1,1,1)),f.x),f.y),f.z);}')
.replace('#include <color_fragment>','#include <color_fragment>\nfloat patina=weatherNoise(vWeatherPosition*.72)*.75+weatherNoise(vWeatherPosition*6.)*.25; diffuseColor.rgb*=mix(vec3(.71,.70,.64),vec3(1.09,1.075,1.02),patina);')
.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n#if defined( USE_NORMALMAP_TANGENTSPACE ) && defined( USE_BUMPMAP )\n normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);\n#endif');
};
m.customProgramCacheKey=()=> 'weather-relief-v3';
return m;
}
function scanned(p,key,x,y,z,height,rotation=0){const asset=proModels[key];if(!asset)return null;const model=asset.scene.clone(true);model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model),sz=b.getSize(V(0,0,0)),ctr=b.getCenter(V(0,0,0));if(!Number.isFinite(sz.y)||sz.y<.001)return null;const g=rootOf(p,x,y,z);g.rotation.y=rotation;const k=height/sz.y;model.scale.multiplyScalar(k);model.position.set(-ctr.x*k,-b.min.y*k,-ctr.z*k);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});g.add(model);return g}

const M={pave:pbr('paving',0xe8e3d8,1,0,1.0),plaster:pbr('plaster'),wall:pbr('wall',0xf3ebdf,1,0,.7),brick:pbr('brick',0xeee7d9),stone:pbr('stone',0xd8d0b9,1,0,.65),roof:pbr('roof',0xd5c0b5),wood:pbr('wood',0xb7a58d,.8,0,.48),aged:pbr('agedwood',0xaaa18f,1,0,.7),darkWood:pbr('wood',0x775944,.7,0,.4),metal:std(0x2d302c,.45,.68),black:std(0x1e201e,.56,.05),brass:std(0xa78854,.37,.74),chrome:std(0xbcb8b0,.25,.83),glass:std(0x5c635e,.18,.12,{envMapIntensity:1.12}),rubber:std(0x252624,.91),cream:std(0xc9c4aa,.7),white:std(0xe4ddcb,.8),fabric:std(0x35322e,.95),terracotta:pbr('roof',0xa07563,1,0,.6),paper:std(0xe9dfc9,.88),green:std(0x344c3a,.74,.03)};
function mappedGeo(w,h,d,unit=2){const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;for(let i=0;i<24;i++){let face=Math.floor(i/4),u=uv.getX(i),v=uv.getY(i),fw=face<2?d:w,fh=face<4?(face<2?h:d):h; // x sides use depth/height, y faces use width/depth, z faces use width/height
if(face===2||face===3){fw=w;fh=d}
uv.setXY(i,u*fw/unit,v*fh/unit)}g.setAttribute('uv1',uv.clone());g.setAttribute('uv2',uv.clone());return g}
function obj(parent,geo,mat,x=0,y=0,z=0,cast=true){if(!geo.attributes.uv1&&geo.attributes.uv)geo.setAttribute('uv1',geo.attributes.uv.clone());if(!geo.attributes.uv2&&geo.attributes.uv)geo.setAttribute('uv2',geo.attributes.uv.clone());const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o}
function box(p,m,x,y,z,w,h,d,cast=true,unit=2){return obj(p,mappedGeo(w,h,d,unit),m,x,y,z,cast)}
function ball(p,m,x,y,z,a,b=a,c=a,cast=true){const o=obj(p,new T.SphereGeometry(1,20,14),m,x,y,z,cast);o.scale.set(a,b,c);return o}
function cyl(p,m,x,y,z,r,h,rTop=r,n=24){return obj(p,new T.CylinderGeometry(rTop,r,h,n),m,x,y,z)}
function ring(p,m,x,y,z,r,t,rot=0){const o=obj(p,new T.TorusGeometry(r,t,10,40),m,x,y,z);o.rotation.x=rot;return o}
function beam(p,m,a,b,r=.035){const va=V(...a),vb=V(...b),len=va.distanceTo(vb),c=obj(p,new T.CylinderGeometry(r,r,len,12),m,...va.clone().add(vb).multiplyScalar(.5).toArray());c.quaternion.setFromUnitVectors(V(0,1,0),vb.sub(va).normalize());return c}
function plane(p,m,x,y,z,w,h,rx=0,unit=2,cast=false){const g=new T.PlaneGeometry(w,h);for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setXY(i,g.attributes.uv.getX(i)*w/unit,g.attributes.uv.getY(i)*h/unit);const o=obj(p,g,m,x,y,z,cast);o.rotation.x=rx;return o}
function texture(draw,w=1024,h=256){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function placard(p,txt,x,y,z,w,h,bg='#24382f',fg='#e9cf95',font='bold 112px Georgia',border=true){const map=texture((c,a,b)=>{c.fillStyle=bg;c.fillRect(0,0,a,b);if(border){c.strokeStyle='#c4a477';c.lineWidth=4;c.strokeRect(12,12,a-24,b-24)}c.fillStyle=fg;c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,a/2,b/2,a-65)},1024,256);const o=obj(p,new T.PlaneGeometry(w,h),std(0xffffff,.68,0,{map}),x,y,z,false);return o}
const contactMap=texture((c,s)=>{let g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(22,16,10,.65)');g.addColorStop(.38,'rgba(22,16,10,.29)');g.addColorStop(1,'rgba(22,16,10,0)');c.fillStyle=g;c.fillRect(0,0,s,s)},128,128);
function contact(p,x,z,w,d,y=.012){const o=obj(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:contactMap,transparent:true,opacity:.75,depthWrite:false}),x,y,z,false);o.rotation.x=-Math.PI/2;return o}
function frame(p,x,y,z,w,h,wid=.08,mat=M.darkWood){for(let n of [-1,1]){box(p,mat,x+n*(w/2-wid/2),y,z,wid,h,.11);box(p,mat,x,y+n*(h/2-wid/2),z,w,wid,.11)}}
function archSolid(p,m,x,y,z,r,t,depth){const shp=new T.Shape();shp.absarc(0,0,r+t,0,Math.PI,false);shp.lineTo(-r,0);shp.absarc(0,0,r,Math.PI,0,true);shp.closePath();return obj(p,new T.ExtrudeGeometry(shp,{depth,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:1,curveSegments:26}),m,x,y,z)}
function archStone(p,x,y,z,r,t,depth,n=13){for(let i=0;i<n;i++){const a=i*Math.PI/n+.014,b=(i+1)*Math.PI/n-.014,s=new T.Shape();s.moveTo(Math.cos(a)*r,Math.sin(a)*r);s.absarc(0,0,r,a,b,false);s.lineTo(Math.cos(b)*(r+t),Math.sin(b)*(r+t));s.absarc(0,0,r+t,b,a,true);s.closePath();obj(p,new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:1,curveSegments:3}),M.stone,x,y,z)}}
function archTop(p,m,x,y,z,r,h,depth){const s=new T.Shape();s.moveTo(-r,0);s.absarc(0,0,r,Math.PI,0,true);s.lineTo(r,h);s.lineTo(-r,h);s.closePath();return obj(p,new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:24}),m,x,y,z)}
function realWindow(p,x,y,z,w=1.0,h=1.58,shutter=0x456053,balcony=false){
box(p,M.stone,x,y,z,w+.28,h+.24,.2);box(p,M.black,x,y,z+.12,w,h,.10);box(p,M.glass,x,y,z+.175,w-.12,h-.12,.04);
frame(p,x,y,z+.205,w,h,.075,M.darkWood);box(p,M.darkWood,x,y,z+.26,.045,h-.12,.07);box(p,M.darkWood,x,y+.05,z+.26,w-.12,.05,.07);
box(p,M.stone,x,y-h/2-.075,z+.25,w+.3,.14,.42);box(p,M.stone,x,y+h/2+.065,z+.185,w+.35,.1,.31);
const slatMat=pbr('agedwood',shutter,.95,0,.5);for(let n of [-1,1]){const xx=x+n*(w/2+.28),g=rootOf(p,xx,y,z+.14);g.rotation.y=n*.12;box(g,slatMat,0,0,0,.48,h,.08);for(let k=0;k<15;k++){const sl=box(g,slatMat,0,-h/2+.075+(k+.5)*(h-.15)/15,.075,.42,.045,.10);sl.rotation.x=-.25}for(let a of [-1,1])box(g,slatMat,a*.213,0,.08,.049,h,.07);box(g,slatMat,0,0,.09,.46,.07,.07);for(let a of [-1,1])box(g,M.metal,n*.18,a*h*.29,.12,.08,.09,.04)}
if(balcony){box(p,M.stone,x,y-h/2-.14,z+.52,w+1.1,.16,.98);for(let i=0;i<12;i++){const xx=x-(w+.9)/2+i*(w+.9)/11;beam(p,M.metal,[xx,y-h/2,z+.96],[xx,y-h/2+.8,z+.96],.018)}beam(p,M.metal,[x-(w+.96)/2,y-h/2+.82,z+.96],[x+(w+.96)/2,y-h/2+.82,z+.96],.031);for(let n of [-1,1]){beam(p,M.metal,[x+n*(w+.96)/2,y-h/2,z+.18],[x+n*(w+.96)/2,y-h/2+.82,z+.96],.02)}}
}
function displayCover(p,kind,index,x,y,z,w=.45,h=w,rot=0){const items=content[kind],item=items[index%Math.max(1,items.length)],t=coverMaps[kind][index%Math.max(1,items.length)];const map=t||texture((c,a,b)=>{c.fillStyle=['#534b3a','#446052','#633e32','#676d62'][index%4];c.fillRect(0,0,a,b);c.fillStyle='#efe4c8';c.font='bold 32px Georgia';c.textAlign='center';c.fillText(item?.title?.slice(0,28)||'AGORÀ',a/2,b*.45,a-20)},512,512);const m=std(0xffffff,.82,0,{map});const g=rootOf(p,x,y,z);g.rotation.y=rot;box(g,M.paper,0,0,0,w,h,.019);obj(g,new T.PlaneGeometry(w-.008,h-.008),m,0,0,.011,false);return g}
function newspaper(p,i,x,y,z,w=.42,h=.57,tilt=0){const item=content.articles[i%content.articles.length],src=coverMaps.articles[i%content.articles.length];const map=texture((c,a,b)=>{c.fillStyle='#e7e0cc';c.fillRect(0,0,a,b);c.fillStyle='#191d19';c.textAlign='center';c.font='bold 70px Georgia';c.fillText('AGORÀ',a/2,80);c.fillRect(22,100,a-44,3);c.font='bold 37px Georgia';let words=(item?.title||'Editoriale').split(' '),line='',y=148;for(const word of words){if(c.measureText(line+' '+word).width>a-50){c.fillText(line,a/2,y);y+=43;line=word}else line+=(line?' ':'')+word}c.fillText(line,a/2,y);if(src?.image)c.drawImage(src.image,25,y+27,a-50,Math.min(290,b-y-125));c.fillStyle='#6b675b';for(let j=0;j<7;j++){c.fillRect(28+(j%2)*((a-48)/2),b-105+Math.floor(j/2)*15,(a-76)/2,3)}},512,700);const g=rootOf(p,x,y,z);g.rotation.x=tilt;box(g,M.paper,0,0,0,w,h,.022);obj(g,new T.PlaneGeometry(w,h),std(0xffffff,.9,0,{map}),0,0,.012,false);return g}
function setupScene(outdoor){const s=new T.Scene();s.environment=env;s.background=new T.Color(outdoor?0x947968:0x273432);s.fog=outdoor?new T.Fog(0xc9a17c,62,110):null;const hemi=new T.HemisphereLight(outdoor?0x9ab8e2:0xb4c9e6,outdoor?0x94715a:0x574236,outdoor?.33:.38);s.add(hemi);return s}
function sunlight(p,pos,target,intensity=3.0,range=32){const sun=new T.DirectionalLight(0xffd39b,intensity);sun.position.set(...pos);sun.target.position.set(...target);p.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(clean?4096:2048,clean?4096:2048);Object.assign(sun.shadow.camera,{left:-range,right:range,top:range,bottom:-range,near:.2,far:90});sun.shadow.normalBias=.012;sun.shadow.bias=-.00012;sun.shadow.radius=2.8;return sun}
function point(p,color,intensity,pos,distance=10){const l=new T.PointLight(color,intensity,distance,2);l.position.set(...pos);p.add(l);return l}
function spot(p,color,intensity,pos,target,angle=.5,shadows=false){const l=new T.SpotLight(color,intensity,18,angle,.55,2);l.position.set(...pos);l.target.position.set(...target);l.castShadow=shadows;if(shadows){l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0001;l.shadow.normalBias=.02}p.add(l,l.target);return l}
const lit=std(0xffe3b2,.26,0,{emissive:0xffbc68,emissiveIntensity:2});
function lantern(p,x,y,z,wall=false){const real=scanned(p,wall?'walllamp':'streetlamp',x,wall?y-.35:y,z,wall?.65:3.72,0);if(real){if(wall)point(p,0xffbc6d,8,[x,y,z+.35],3);return real}const g=rootOf(p,x,y,z);if(!wall){cyl(g,M.metal,0,.12,0,.24,.24,.18);cyl(g,M.metal,0,1.55,0,.065,2.85,.045);cyl(g,M.metal,0,2.98,0,.13,.15,.13)}else{beam(g,M.metal,[0,0,-.25],[0,.1,.13],.035)}
const h=wall?0:3.18;box(g,lit,0,h,0,.19,.33,.19);for(let a of [-1,1])for(let b of [-1,1])beam(g,M.metal,[a*.145,h-.19,b*.145],[a*.12,h+.18,b*.12],.018);let top=cyl(g,M.metal,0,h+.25,0,.26,.18,.06,4);top.rotation.y=Math.PI/4;cyl(g,M.metal,0,h-.23,0,.2,.08,.15,4);if(wall)point(g,0xffbc6d,7,[0,h,.28],3)}
function plant(p,x,z,scale=1){if(plantModel){const g=plantModel.scene.clone(true);g.position.set(x,0,z);g.scale.setScalar(scale);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});p.add(g);contact(p,x,z,.85*scale,.85*scale);return g}const g=rootOf(p,x,0,z);cyl(g,M.terracotta,0,.24,0,.26,.48,.36);cyl(g,M.black,0,.49,0,.33,.05);const leaf=std(0x43643a,.75);for(let i=0;i<22;i++){let a=rnd()*Math.PI*2,l=.26+rnd()*.3;beam(g,M.green,[0,.48,0],[Math.cos(a)*l,.75+rnd()*.35,Math.sin(a)*l],.014);const q=ball(g,leaf,Math.cos(a)*l,.78+rnd()*.22,Math.sin(a)*l,.10,.045,.19);q.rotation.y=a}g.scale.setScalar(scale);return g}
function palm(p,x,z,h=5.5){const g=rootOf(p,x,0,z),trunk=pbr('agedwood',0x9b8064,1,0,.8),frond=std(0x4a633a,.83,0,{side:T.DoubleSide});contact(p,x,z,1.7,1.7);for(let i=0;i<28;i++){const t=i/28;cyl(g,trunk,Math.sin(t*.8)*.32,(i+.5)*h/28,0,.20*(1-t*.37),h/28,.19*(1-t*.37),12)}for(let i=0;i<16;i++){let a=i*2*Math.PI/16;const stem=rootOf(g,.26,h,0);stem.rotation.y=a;const pts=[];for(let k=0;k<=12;k++)pts.push(V(0,.35*Math.sin(k/12*Math.PI)-.85*(k/12)**2,.18+k/12*2.35));const curve=new T.CatmullRomCurve3(pts);obj(stem,new T.TubeGeometry(curve,20,.022,6,false),frond);for(let k=1;k<15;k++){const t=k/16,q=curve.getPoint(t),width=.54*Math.sin(t*Math.PI)+.08;for(let n of [-1,1]){const s=new T.Shape();s.moveTo(0,0);s.quadraticCurveTo(n*width*.85,.04,n*width,.54);s.quadraticCurveTo(n*width*.52,.24,0,.11);s.closePath();const f=obj(stem,new T.ShapeGeometry(s,4),frond,q.x,q.y,q.z,false);f.rotation.x=-Math.PI/2+.58+n*.15;f.rotation.z=n*.1}}}}
function bench(p,x,z,rot=0){const model=scanned(p,'bench',x,0,z,.54,rot);if(model){contact(p,x,z,1.8,.75);return model}const g=rootOf(p,x,0,z);g.rotation.y=rot;contact(g,0,0,2.3,.9);for(let n of [-1,1]){beam(g,M.metal,[n*.74,0,.25],[n*.74,.47,.2],.045);beam(g,M.metal,[n*.74,0,-.3],[n*.74,.82,-.32],.045);beam(g,M.metal,[n*.74,.43,-.32],[n*.74,.43,.27],.045);ring(g,M.metal,n*.74,.62,.03,.19,.026).rotation.y=Math.PI/2}for(let i=0;i<5;i++){box(g,M.aged,0,.49,-.28+i*.135,1.86,.06,.113);box(g,M.aged,0,.66+i*.105,-.30,1.86,.087,.045)}}
function awning(p,x,y,z,w,d,col){const g=rootOf(p,x,y,z),cloth=std(col,.92,0,{side:T.DoubleSide}),stripe=std(0xe9d8b8,.92,0,{side:T.DoubleSide});for(let i=0;i<14;i++){const xx=-w/2+(i+.5)*w/14,geo=new T.PlaneGeometry(w/14,d,1,12),pos=geo.attributes.position;for(let k=0;k<pos.count;k++){const t=(pos.getY(k)+d/2)/d;pos.setZ(k,.12*Math.sin(Math.PI*t)-.18*t)}geo.computeVertexNormals();const o=obj(g,geo,i%2?cloth:stripe,xx,-.13,d/2);o.rotation.x=-Math.PI/2+.14;const f=box(g,i%2?cloth:stripe,xx,-.28,d+.01,w/14,.23,.015);f.rotation.x=.07}beam(g,M.metal,[-w/2,-.28,d],[w/2,-.28,d],.025);for(let n of [-1,1])beam(g,M.metal,[n*(w/2-.1),-.48,0],[n*(w/2-.1),-.28,d],.024)}

function shopSign(p,kind,txt,w){
 // Three real shop signs, mounted to stonework with weathered edges and screws.
 const scheme={studio:{base:'#462c28',edge:'#8e6745',ink:'#ead6a9',metal:0x9d8158,type:'700 154px Georgia',sub:'P O D C A S T'},records:{base:'#264239',edge:'#788572',ink:'#f0dfb8',metal:0x788476,type:'700 166px Georgia',sub:'D I S C H I   E   M U S I C A'},news:{base:'#ded0ae',edge:'#62734f',ink:'#263c32',metal:0x64745b,type:'700 162px Georgia',sub:'Q U O T I D I A N I   •   A R T I C O L I'}}[kind];
 const y=3.30,z=.40,h=.53,g=rootOf(p,0,y,z),edge=std(scheme.metal,.55,.57),base=std(new T.Color(scheme.base),.72,.10),mount=std(0x444237,.82,.4);
 // The placa is spaced off the fascia: backing, lip, individual brackets and rivets cast shadows.
 for(const x of [-w*.40,w*.40]){box(g,mount,x,0,-.045,.14,.40,.21);for(const q of [-1,1])box(g,edge,x,q*.19,-.085,.10,.045,.12)}
 box(g,base,0,0,.03,w,h,.115,true,.8);
 box(g,edge,0,h*.48,.10,w+.035,.043,.12);box(g,edge,0,-h*.48,.10,w+.035,.043,.12);
 for(const n of [-1,1])box(g,edge,n*w*.495,0,.10,.038,h,.12);
 const map=texture((c,a,b)=>{
   c.fillStyle=scheme.base;c.fillRect(0,0,a,b);const rng=(()=>{let k=12197+kind.length;return()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296)})();
   for(let j=0;j<12000;j++){let v=rng(),x=rng()*a,y=rng()*b;c.fillStyle=v>.5?'rgba(234,216,185,.035)':'rgba(24,22,18,.04)';c.fillRect(x,y,1+rng()*4,1+rng()*2)}
   for(let j=0;j<100;j++){c.strokeStyle='rgba(20,19,14,.06)';c.lineWidth=.8+rng();let x=rng()*a,y=rng()*b;c.beginPath();c.moveTo(x,y);c.lineTo(x+rng()*26,y+rng()*3);c.stroke();}
   c.strokeStyle=scheme.edge;c.lineWidth=3;c.strokeRect(17,14,a-34,b-28);c.strokeStyle=scheme.ink;c.globalAlpha=.48;c.lineWidth=1.5;c.strokeRect(25,21,a-50,b-42);c.globalAlpha=1;
   c.font=scheme.type;c.textAlign='center';c.textBaseline='middle';c.fillStyle=kind==='news'?'#f2dfbd':'#1f2722';c.fillText(txt,a/2+2,b*.43+4,a-94);c.fillStyle=scheme.ink;c.fillText(txt,a/2,b*.43,a-94);
   c.font='600 32px Arial';c.fillStyle=scheme.ink;c.globalAlpha=.85;c.fillText(scheme.sub,a/2,b*.78,a-130);c.globalAlpha=1;
 },2048,320);
 const m=std(0xffffff,.68,kind==='news'?.22:.07,{map,envMapIntensity:.7});
 obj(g,new T.PlaneGeometry(w-.09,h-.075),m,0,0,.163,false);
 for(const x of [-w*.46,w*.46])for(const yy of [-h*.32,h*.32]){ball(g,edge,x,yy,.174,.022,.022,.013,true);box(g,mount,x,yy,.186,.020,.004,.002,false)}
}
function streetSign(p,x,z,kind,txt){
 const g=rootOf(p,x,0,z);g.rotation.y=.12;
 const wood=extMat('clay',0x584b3f),iron=std(0x363c32,.75,.35),chalk=std(0x343b32,.94);
 for(let n of [-1,1]){beam(g,wood,[n*.34,.02,.28],[n*.34,1.10,0],.035);beam(g,wood,[n*.34,.02,-.30],[n*.34,1.10,0],.035);beam(g,iron,[n*.34,.24,.21],[n*.34,.24,-.25],.014);}
 const board=rootOf(g,0,.63,.104);board.rotation.x=-.19;box(board,wood,0,0,0,.73,.79,.05);box(board,chalk,0,0,.034,.64,.70,.025);
 const map=texture((c,w,h)=>{c.fillStyle='#353b32';c.fillRect(0,0,w,h);for(let k=0;k<120;k++){let x=(k*123.7)%w,y=(k*65.3)%h;c.fillStyle='rgba(225,219,189,.06)';c.fillRect(x,y,12,2)}c.strokeStyle='#c2b895';c.lineWidth=3;c.strokeRect(15,15,w-30,h-30);c.textAlign='center';c.fillStyle='#e3d6b7';c.font='bold 69px Georgia';c.fillText(txt,w/2,h*.45,w-60);c.font='38px Georgia';c.fillText(kind,w/2,h*.64,w-60);c.font='52px Georgia';c.fillText('↓',w/2,h*.82)},512,600);
 obj(board,new T.PlaneGeometry(.61,.67),std(0xffffff,.95,0,{map}),0,0,.051,false);contact(p,x,z,1.0,1.0);
}

function facade(parent,opts){const {x,z,w,h,kind}=opts,p=rootOf(parent,x,0,z),depth=5.5,wall=extMat('stucco',opts.color),wallSide=extMat('stucco',opts.color);
const yTop=3.35,upperH=h-yTop;
box(p,wallSide,-w/2+.18,h/2,-depth/2,.36,h,depth);box(p,wallSide,w/2-.18,h/2,-depth/2,.36,h,depth);box(p,wall,0,h/2,-depth,w,h,.3);box(p,wall,0,h-.18,-depth/2,w,.36,depth);
box(p,M.stone,0,.19,.10,w,.36,.25);
const bays=[-w*.325,0,w*.325],opening=kind==='studio'?1.0:.91,base=1.94,r=opening;
let prev=-w/2;for(let k=0;k<3;k++){let bx=bays[k],left=bx-r,right=bx+r;if(left>prev)box(p,wall,(left+prev)/2,1.72,.0,left-prev,3.44,.38);archTop(p,wall,bx,base,-.19,r,1.44,.38);archStone(p,bx,base,.18,r,.19,.23);for(let n of [-1,1]){box(p,M.stone,bx+n*(r+.09),base/2,.28,.18,base,.25);box(p,M.stone,bx+n*(r+.09),.12,.34,.29,.24,.38)}prev=right;
let bg=kind==='studio'?0x202c2b:kind==='records'?0x3e4638:0x45473c;const trim=pbr('agedwood',bg,1,0,.6);
box(p,M.black,bx,base/2,-.42,2*r,base,.11);const fill=archSolid(p,M.glass,bx,base,-.43,0,r,.12); // glazed arch infill
box(p,trim,bx,base/2,-.17,2*r-.06,base,.10);box(p,M.glass,bx,base/2+.07,-.09,2*r-.25,base-.22,.07);
frame(p,bx,base/2,-.01,2*r-.1,base,.065,trim);box(p,trim,bx,base/2,.01,.065,base,.05);
if(k===1){for(let n of [-1,1]){box(p,trim,bx+n*r*.5,.34,.06,r-.08,.58,.06);cyl(p,M.brass,bx+n*.11,1.0,.13,.037,.13)}}else{box(p,M.stone,bx,.57,.10,2*r+.14,.12,.37);for(let j=0;j<3;j++){let cx=bx-.54+j*.54;if(kind==='news')newspaper(p,j+(k===2?3:0),cx,.97,.18,.43,.56,-.1);else displayCover(p,kind==='studio'?'episodes':'songs',j+(k===2?3:0),cx,.98,.17,.43,.47)}}
}
if(prev<w/2)box(p,wall,(prev+w/2)/2,1.72,0,w/2-prev,3.44,.38);
const band=3.48;for(let v=0;v<3;v++)box(p,M.stone,0,band+v*.085,.15+v*.04,w+.02,.08,.37+v*.055);
// Window flower boxes, electrical conduit, stone joints and relief masonry trim.
for(let i=0;i<5;i++){const y=.15+i*.66;for(let n of [-1,1])box(p,M.stone,n*(w/2-.15),y,.26,.34,.18,.26,true,.5)}
const upperRows=opts.rows||2;for(let row=0;row<upperRows;row++){const fy=3.76+row*(upperH-.3)/upperRows,fh=(upperH-.3)/upperRows;box(p,wall,0,fy+fh/2,0,w,fh,.38);for(let k=0;k<3;k++)realWindow(p,bays[k],fy+fh*.52,.21,1.02,Math.min(1.6,fh-.4),opts.shutter,(row===0&&k===1&&kind!=='news'));box(p,M.stone,0,fy+.14,.19,w,.10,.30)}
for(let j=0;j<3;j++)box(p,M.stone,0,h-.22+j*.10,.12+j*.06,w+.35,.11,.44+j*.08);
for(let xx=-w/2+.24;xx<w/2;xx+=.44){box(p,M.stone,xx,h-.36,.28,.18,.24,.31,true,.45);box(p,M.aged,xx,h+.03,.34,.12,.17,.42,true,.40)}
for(let i=0;i<2;i++){let xx=bays[i===0?0:2];if(opts.kind!=='studio'){box(p,M.terracotta,xx,4.24,.57,.99,.22,.33,true,.55);for(let n=0;n<4;n++){const q=scanned(p,'terracotta',xx-.36+n*.24,4.29,.57,.38);if(q)q.rotation.y=n*.9}}}

for(let n of [-1,1])for(let q=0;q<7;q++)box(p,M.stone,n*(w/2-.16),.45+q*.47,.26,.28,.29,.22);
const roofH=opts.kind==='records'?1.32:opts.kind==='news'?1.43:1.23;coppiRoof(p,w,depth,h,roofH,wall,-depth*.5,0,true);
box(p,M.brick,-w*.22,h+.86,-depth*.7,.62,1.4,.62);box(p,M.stone,-w*.22,h+1.53,-depth*.7,.8,.15,.8);
shopSign(p,kind,opts.sign,w*.72);
for(let n of [-1,1])lantern(p,n*w*.42,2.55,.44,true);
if(kind==='records'||kind==='news')awning(p,0,2.93,.40,w*.91,1.18,kind==='records'?0x4b5240:0x355b47);
if(kind==='studio'){const on=placard(p,'ON AIR',0,2.45,.44,.67,.26,'#6b2120','#fff0d0','bold 130px Arial',false);on.material.emissive=new T.Color(0x9e251c);on.material.emissiveIntensity=.75;point(p,0xef924b,11,[0,2.4,.65],3)}
box(p,M.stone,0,.08,.43,w+.24,.16,.86);contact(p,0,.7,w,2);
for(let n of [-1,1]){const gutter=beam(p,M.metal,[n*(w/2-.10),h-.05,.30],[n*(w/2-.10),.12,.30],.042);beam(p,M.metal,[n*(w/2-.1),.13,.3],[n*(w/2-.1),.10,.65],.045)}
return p}
function backdrop(p,x,z,w,h,clr){const g=rootOf(p,x,0,z),wall=pbr('plaster',clr,1,0,.6);box(g,wall,0,h/2,0,w,h,5.6);for(let i=0;i<Math.floor(h/2.5);i++){for(let j=0;j<Math.floor(w/2.3);j++)realWindow(g,-w/2+1.3+j*2.2,1.55+i*2.5,2.84,.85,1.4,0x59644c)}box(g,M.roof,0,h+.20,0,w+.30,.4,5.9);return g}
// Exterior material workshop. All channels are generated mathematically, as separate
// linear roughness/height/AO and sRGB albedo maps; no image files are used.
let exterior=null;
function exteriorWorkshop(){
 if(exterior)return exterior;
 const hash=(x,y,k)=>{let n=Math.imul(x+k*17,374761393)+Math.imul(y-k*13,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295};
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
 function n2(u,v,k,seed){const ix=Math.floor(u*k),iy=Math.floor(v*k),fx=u*k-ix,fy=v*k-iy, a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy),get=(x,y)=>hash((x%k+k)%k,(y%k+k)%k,seed);return lerp(lerp(get(ix,iy),get(ix+1,iy),a),lerp(get(ix,iy+1),get(ix+1,iy+1),a),b)}
 function maps(kind,N,seed){
  const count=N*N,H=new Float32Array(count),rgba=()=>new Uint8Array(count*4),col=rgba(),rough=rgba(),ao=rgba(),height=rgba(),norm=rgba();
  const base={stucco:[232,223,204], limestone:[194,183,161], cobble:[170,166,154], granite:[149,152,150], clay:[194,141,108], grout:[98,93,82], bark:[121,108,90], leaf:[162,188,119]}[kind];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,I=y*N+x,J=I*4,n=n2(u,v,5,seed),m=n2(u,v,17,seed+7),f=n2(u,v,61,seed+13),q=n2(u,v,173,seed+27),g=hash(x,y,seed+2);
   let h=.50+(f-.5)*.11+(q-.5)*.10+(g-.5)*.06, shade=1+(n-.5)*.12+(m-.5)*.10+(f-.5)*.045, R=.87, A=.99, tint=0;
   if(kind==='stucco'){
    const flakes=smooth(.56,.76,m*.60+f*.4), pits=smooth(.66,.93,q*g);h=.54+(f-.5)*.13+(q-.5)*.11+(g-.5)*.055-pits*.13-flakes*.035;
    shade=.98+(n-.5)*.13+(m-.5)*.14-pits*.10-flakes*.065;tint=(m-.5)*.12;R=.9+.07*(q-.5);A=1-pits*.10;
   }else if(kind==='limestone'||kind==='cobble'||kind==='granite'){
    const mineral=smooth(.60,.82,(q*.7+g*.3)), vein=Math.abs(Math.sin((u*4+v*6+n*.30+m*.12)*Math.PI*2)), veinLine=1-smooth(.015,.065,vein);
    h=.5+(m-.5)*.09+(f-.5)*.14+(q-.5)*.13+(g-.5)*.075-mineral*.07;
    shade=.97+(n-.5)*.18+(m-.5)*.14+(q-.5)*.10+(g-.5)*.10+mineral*.11-veinLine*.035;
    tint=(m-.5)*.09;R=.78+(f-.5)*.18;A=.98-mineral*.07;
    if(kind==='granite'){shade+=.15*(g-.5);R=.77;}
   }else if(kind==='clay'){
    const oxide=smooth(.57,.82,m*.65+n*.35),speck=smooth(.66,.94,q*g);
    h=.5+(f-.5)*.09+(q-.5)*.075+(g-.5)*.05-speck*.08;
    shade=.99+(n-.5)*.20+(m-.5)*.21-oxide*.20-speck*.16;
    tint=(m-.5)*.13;R=.73+(q-.5)*.13;A=.99-speck*.08;
   }else if(kind==='bark'){
    const ridges=Math.abs(Math.sin((u*19+n*.85+f*.22)*Math.PI*2)), cracks=1-smooth(.08,.27,ridges);
    h=.34+.29*smooth(.0,.8,ridges)+.09*(m-.5)+.1*(q-.5)-cracks*.1;
    shade=.77+.24*ridges+.22*(n-.5)+.21*(m-.5)+.11*(f-.5)-cracks*.16;R=.94;A=.69+.31*ridges;
   }else if(kind==='grout'){
    h=.43+.19*(q-.5)+.16*(g-.5);shade=.93+.18*(n-.5)+.13*(f-.5)+.13*(g-.5);R=.95;A=.8+.15*f;
   }else if(kind==='leaf'){
    const mid=1-smooth(.005,.025,Math.abs(u-.5)),side=1-smooth(.015,.045,Math.abs(Math.sin((v*10-Math.abs(u-.5)*4)*Math.PI)));
    h=.5+mid*.17+side*.035;shade=.91+.16*v+mid*.16+side*.025;R=.64+.17*(1-v);A=.96;
   }
   H[I]=clamp(h);col[J]=clamp(base[0]*shade*(1+tint),0,255);col[J+1]=clamp(base[1]*shade,0,255);col[J+2]=clamp(base[2]*shade*(1-tint*.9),0,255);col[J+3]=255;
   for(let c=0;c<3;c++){rough[J+c]=clamp(R)*255;ao[J+c]=clamp(A)*255;height[J+c]=H[I]*255;}rough[J+3]=ao[J+3]=height[J+3]=255;
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=4*(y*N+x),dx=H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N],dy=H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x],k=kind==='bark'?4.2:2.5,l=Math.hypot(dx*k,dy*k,1);norm[i]=(-dx*k/l*.5+.5)*255;norm[i+1]=(-dy*k/l*.5+.5)*255;norm[i+2]=(1/l*.5+.5)*255;norm[i+3]=255;}
  function tex(d,c=false){const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.colorSpace=c?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t}
  return {map:tex(col,true),normalMap:tex(norm),roughnessMap:tex(rough),aoMap:tex(ao),bumpMap:tex(height)};
 }
 const sets={};for(const [i,key] of ['stucco','limestone','cobble','granite','clay','grout','bark','leaf'].entries())sets[key]=maps(key,['stucco','limestone','cobble','granite'].includes(key)?1024:512,791+i*199);
 const materials=new Map();
 function material(key,tint=0xffffff){
  const id=key+':'+tint;if(materials.has(id))return materials.get(id);
  const a=sets[key],bump={stucco:.013,limestone:.018,cobble:.014,granite:.012,clay:.007,grout:.015,bark:.027,leaf:.002}[key];
  const m=new T.MeshStandardMaterial({color:tint,map:a.map,normalMap:a.normalMap,normalScale:new T.Vector2(key==='bark'?1.1:.7,key==='bark'?1.1:.7),roughnessMap:a.roughnessMap,roughness:1,aoMap:a.aoMap,aoMapIntensity:.85,bumpMap:a.bumpMap,bumpScale:bump,envMapIntensity:.67,side:key==='leaf'?T.DoubleSide:T.FrontSide});
  m.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vExtWorld;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 ew=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n ew=instanceMatrix*ew;\n#endif\nvExtWorld=(modelMatrix*ew).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vExtWorld;\nfloat ehash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat enoise(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ehash(i),ehash(i+vec3(1,0,0)),f.x),mix(ehash(i+vec3(0,1,0)),ehash(i+vec3(1,1,0)),f.x),f.y),mix(mix(ehash(i+vec3(0,0,1)),ehash(i+vec3(1,0,1)),f.x),mix(ehash(i+vec3(0,1,1)),ehash(i+vec3(1,1,1)),f.x),f.y),f.z);}')
    .replace('#include <color_fragment>','#include <color_fragment>\nfloat broad=enoise(vExtWorld*.58); float medium=enoise(vExtWorld*2.7); float grit=enoise(vExtWorld*12.); float variation=.56*broad+.29*medium+.15*grit; diffuseColor.rgb*=mix(vec3(.79,.80,.77),vec3(1.13,1.12,1.10),variation);'+(key==='stucco'?'\nfloat streak=smoothstep(.57,.85,enoise(vExtWorld*vec3(4.,.34,4.))); float dirt=exp(-max(vExtWorld.y,0.)*.63)*(.24+.76*medium); float stain=clamp(streak*.24+dirt*.20,0.,.36); diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.61,.49),stain);':''))
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n#if defined( USE_NORMALMAP_TANGENTSPACE ) && defined( USE_BUMPMAP )\n normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);\n#endif');
  };m.customProgramCacheKey=()=> 'exterior-procedural-v4-'+key;materials.set(id,m);return m;
 }
 exterior={material,sets};return exterior;
}
function extMat(key,tint=0xffffff){return exteriorWorkshop().material(key,tint)}
function withExteriorMaterials(fn){
 const prev={...M};Object.assign(M,{stone:extMat('limestone',0xe8dbc4),roof:extMat('clay',0xe5c8ac),terracotta:extMat('clay',0xb57851)});try{return fn()}finally{Object.assign(M,prev)}
}
// A coppo is a tapered, curved ceramic shell. The weathered surface is physically
// lit; reversed channels below and convex covers above create real self-shadowing.
const roofTileCache={};
function coppoGeometry(convex,detail=9){
 const key=convex+':'+detail;if(roofTileCache[key])return roofTileCache[key];
 const vs=[],uv=[],idx=[],rows=4,cols=detail;
 for(let l=0;l<=rows;l++)for(let j=0;j<=cols;j++){let t=l/rows,a=-Math.PI*.49+Math.PI*.98*j/cols,r=.113+.018*t;let z=Math.sin(a)*r,y=(convex?1:-1)*Math.cos(a)*r*.69+.012*t;vs.push(t*.51-.255,y,z);uv.push(t,j/cols)}
 for(let l=0;l<rows;l++)for(let j=0;j<cols;j++){let a=l*(cols+1)+j,b=a+cols+1,c=b+1,d=a+1;idx.push(a,d,b,b,d,c)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('uv1',g.attributes.uv.clone());g.setIndex(idx);g.computeVertexNormals();roofTileCache[key]=g;return g;
}
function coppiRoof(parent,w,d,h,rise,wall,zCenter=0,rotation=0,detail=true){
 const g=rootOf(parent,0,h+.075,zCenter);g.rotation.y=rotation;
 const span=Math.hypot(w/2,rise)+.24,angle=Math.atan2(rise,w/2),deck=extMat('clay',0x88624d),tileMat=extMat('clay',0xeee8df);
 // Gables and masonry eaves.
 const sh=new T.Shape();sh.moveTo(-w/2,0);sh.lineTo(0,rise);sh.lineTo(w/2,0);sh.closePath();for(let z of [-d/2,d/2-.19])obj(g,new T.ExtrudeGeometry(sh,{depth:.19,bevelEnabled:false}),wall,0,0,z);
 const tm=tileMat.clone();tm.side=T.DoubleSide;tm.onBeforeCompile=tileMat.onBeforeCompile;tm.customProgramCacheKey=tileMat.customProgramCacheKey;
 const colorPalette=[0xdab49c,0xe2c0a3,0xac9382,0xd8ae92,0xa98b76,0xd1b7a3,0xe9c5a8,0xc39c83];
 for(let side of [-1,1]){
  const pivot=rootOf(g,0,rise,0);if(side===-1)pivot.rotation.y=Math.PI;
  const pitch=rootOf(pivot);pitch.rotation.z=-angle;
  box(pitch,deck,span/2,-.08,0,span,.13,d+.42,true,1.5);
  const stepX=detail?.34:.40,stepZ=detail?.215:.242,cols=Math.ceil((d+.46)/stepZ),rows=Math.ceil(span/stepX),N=cols*rows;
  const lower=new T.InstancedMesh(coppoGeometry(false,detail?9:5),tm,N),cover=new T.InstancedMesh(coppoGeometry(true,detail?9:5),tm,N),o=new T.Object3D();
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const k=r*cols+c,x=(r+.46)*stepX,z=-d/2-.21+(c+.5)*stepZ;
   const shade=new T.Color(colorPalette[Math.floor(rnd()*colorPalette.length)]).lerp(new T.Color(0xffffff),.20+rnd()*.23);
   o.position.set(x,.055+(rnd()-.5)*.013,z);o.rotation.set(0,(rnd()-.5)*.022,(rnd()-.5)*.017);o.scale.set(.98+(rnd()-.5)*.10,.88+rnd()*.17,.97+rnd()*.07);o.updateMatrix();lower.setMatrixAt(k,o.matrix);lower.setColorAt(k,shade.clone().multiplyScalar(.84));
   o.position.set(x+.035,.091+(rnd()-.5)*.012,z+stepZ*.49);o.rotation.set(0,(rnd()-.5)*.024,(rnd()-.5)*.014);o.updateMatrix();cover.setMatrixAt(k,o.matrix);cover.setColorAt(k,shade);
  }
  for(let a of [lower,cover]){a.castShadow=true;a.receiveShadow=true;pitch.add(a)}
  beam(g,extMat('limestone',0xaca292),[side*(w/2+.24),-.065,-d/2-.22],[side*(w/2+.24),-.065,d/2+.22],.065);
 }
 // Ridge coppi turn 90 degrees to follow the ridge, individually overlapped.
 const n=Math.ceil((d+.5)/.345),cap=new T.InstancedMesh(coppoGeometry(true,10),tm,n),o=new T.Object3D();
 for(let i=0;i<n;i++){o.position.set(0,rise+.155,-d/2-.20+i*.345);o.rotation.set(0,Math.PI/2,0);o.scale.set(1.12,1.6,1.55);o.updateMatrix();cap.setMatrixAt(i,o.matrix);cap.setColorAt(i,new T.Color(colorPalette[(i+2)%colorPalette.length]));}
 cap.castShadow=true;cap.receiveShadow=true;g.add(cap);return g;
}
// Uneven bevelled paving modules, mesh relief instead of a repeating paving picture.
let paverGeometry=null;
function paverShape(){
 if(paverGeometry)return paverGeometry;
 const sh=new T.Shape();for(const [i,[x,y]] of [[-.46,-.50],[.35,-.49],[.50,-.37],[.49,.38],[.38,.50],[-.40,.48],[-.50,.32],[-.49,-.39]].entries())i?sh.lineTo(x,y):sh.moveTo(x,y);sh.closePath();
 const g=new T.ExtrudeGeometry(sh,{depth:.085,bevelEnabled:true,bevelSegments:1,bevelSize:.026,bevelThickness:.017,curveSegments:1});g.rotateX(-Math.PI/2);g.computeVertexNormals();g.setAttribute('uv1',g.attributes.uv.clone());paverGeometry=g;return g;
}
function paveRect(s,x0,z0,x1,z1,opt){
 const {width=.52,depth=.40,material='cobble',height=0,palette=[0xc3bfb2,0xcac1b2,0xb7b5af,0xd1c9bb,0xb6b0a7],direction=0,gap=.024}=opt;
 const pieces=[];let z=z0,row=0;while(z<z1-.025){const dz=Math.min(z1-z,depth*(.83+rnd()*.34));let x=x0;while(x<x1-.025){let dx=Math.min(x1-x,width*(.72+rnd()*.56));if(x===x0&&row%2)dx=Math.min(x1-x,dx*.52);if(x1-x-dx<.14)dx=x1-x;const cx=x+dx/2,cz=z+dz/2;const patch=.5+.22*Math.sin(cx*.69+cz*.41)+.16*Math.sin(cz*.71-cx*.31);const color=new T.Color(palette[Math.floor(rnd()*palette.length)]);color.multiplyScalar(.91+.14*patch+.045*(rnd()-.5));pieces.push({cx,cz,dx:Math.max(.02,dx-gap),dz:Math.max(.02,dz-gap),h:height+.008*(rnd()-.5),color,rotation:(rnd()-.5)*.032+direction});x+=dx;}z+=dz;row++;}
 const m=extMat(material),mesh=new T.InstancedMesh(paverShape(),m,pieces.length),o=new T.Object3D();
 for(let i=0;i<pieces.length;i++){let p=pieces[i];o.position.set(p.cx,p.h-.065,p.cz);o.rotation.set(0,p.rotation,0);o.scale.set(p.dx,1,p.dz);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,p.color)}
 mesh.castShadow=true;mesh.receiveShadow=true;s.add(mesh);
}
function pavement(s){
 // Continuous ground under buildings, street network and plaza. No world edge is visible.
 const base=new T.PlaneGeometry(150,132,1,1);const uv=base.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*38,uv.getY(i)*33);
 obj(s,base,extMat('grout',0xc7c0ad),0,-.077,-23,false).rotation.x=-Math.PI/2;
 // Broad, varied limestone field, framing granite bands and smaller cobbles.
 paveRect(s,-12.3,-3.15,12.3,10.15,{width:.70,depth:.48,height:.006,material:'cobble',gap:.023,palette:[0xe2d9c6,0xcfc7b8,0xd7d3c8,0xc4bdac,0xe2ddd1,0xc9cbc5]});
 const trim={width:.51,depth:.28,height:.023,material:'limestone',gap:.013,palette:[0xeee0c7,0xd3c8b3,0xe2d9c5]};
 paveRect(s,-12.7,-3.53,12.7,-3.15,trim);paveRect(s,-12.7,10.15,12.7,10.53,trim);
 paveRect(s,-12.7,-3.15,-12.3,10.15,{...trim,width:.29,depth:.51});paveRect(s,12.3,-3.15,12.7,10.15,{...trim,width:.29,depth:.51});
 const small={width:.26,depth:.23,height:-.002,material:'granite',gap:.019,palette:[0xa2a19a,0xb1aaa0,0x939592,0xbfb9ad,0x9c9b96]};
 paveRect(s,-17.5,10.53,19.5,15.0,small);
 // Extend both lateral streets and the foreground carriageway beyond the visible crop.
 const road={...small,width:.38,depth:.31,palette:[0x92928d,0xa09d93,0xaaa79c,0x96948b,0xb0aca3]};
 paveRect(s,-28,15.0,28,24.5,road);
 paveRect(s,-26.0,-4.95,-17.2,15.0,road);
 paveRect(s,19.2,-4.95,28.0,15.0,road);
 paveRect(s,-17.2,-4.95,-12.7,10.53,small);paveRect(s,12.7,-4.95,19.2,10.53,small);
 // Raised sidewalk with long ashlar slabs directly under the store fronts.
 paveRect(s,-12.5,-5.43,12.5,-3.53,{width:.82,depth:.54,height:.105,material:'limestone',gap:.014,palette:[0xe9e1d1,0xd9d3c5,0xcfc8ba,0xe3d8c6]});
 for(let x=-12.5;x<12.5;x+=.73){box(s,extMat('limestone',0xd6cbb9),x+.35,.065,-3.62,.70,.14,.18,true,.7);}
 // Drainage grates and stone repairs; no artificial graphic overlays.
 const iron=std(0x3c3d37,.8,.42);
 for(const [x,z] of [[-11.65,-3.45],[11.68,-3.45],[0,10.35],[-12.56,6.12],[12.56,5.08]]){
  box(s,iron,x,.041,z,.38,.032,.24,true,.5);for(let n=0;n<6;n++)box(s,M.black,x-.145+n*.058,.061,z,.024,.012,.17,false);for(let n of [-1,1])box(s,iron,x,.062,z+n*.083,.33,.017,.024,true);}
 // A few mismatched repair slabs and subtle narrow fractures near the periphery.
 for(let i=0;i<12;i++){let x=-11.2+rnd()*22.4,z=9.7+rnd()*.39;let q=box(s,extMat('granite',0xb7b9b2),x,.053,z,.21+rnd()*.18,.04,.16+rnd()*.13,true,.4);q.rotation.y=(rnd()-.5)*.14;}
}
// Small individual leaf geometry, with folded midrib, curved tip and texture veins.
let leafGeometry=null;
function leafShape(){if(leafGeometry)return leafGeometry;const vs=[],uv=[],idx=[],rows=7;for(let i=0;i<=rows;i++){const t=i/rows,w=.24*Math.pow(Math.sin(Math.PI*t),.78)*(1-.24*t),curve=.15*Math.sin(t*Math.PI)-.08*t*t;for(let j of [-1,0,1]){vs.push(w*j,t,curve+(j===0?.025:-.015)*Math.sin(t*Math.PI));uv.push((j+1)*.5,t)}}for(let i=0;i<rows;i++)for(let j=0;j<2;j++){let a=i*3+j,b=a+3,c=b+1,d=a+1;idx.push(a,b,d,b,c,d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('uv1',g.attributes.uv.clone());g.setIndex(idx);g.computeVertexNormals();leafGeometry=g;return g;}
function realPlanter(s,x,z,scale=1,kind='laurel',y=0){
 const g=rootOf(s,x,y,z);g.scale.setScalar(scale);const clay=extMat('clay',0xd6a381),stone=extMat('limestone',0xdbcab0),earth=extMat('grout',0x564738);
 const pts=[[.25,.025],[.26,.055],[.28,.075],[.31,.28],[.39,.51],[.405,.55],[.414,.58],[.414,.62],[.388,.65],[.355,.62],[.347,.575]].map(([r,h])=>new T.Vector2(r,h));
 obj(g,new T.LatheGeometry(pts,36),clay);cyl(g,earth,0,.555,0,.347,.025,.351,32);
 ring(g,clay,0,.095,0,.27,.014,Math.PI/2);ring(g,clay,0,.53,0,.39,.015,Math.PI/2);ring(g,clay,0,.602,0,.405,.017,Math.PI/2);
 const leafy=extMat('leaf',0x95b475),colors=[0x476c37,0x557c3a,0x6a8b48,0x8caa57,0x34572c,0x567947],leaves=[],stemMat=std(0x566944,.92);
 for(let b=0;b<(kind==='rosemary'?27:20);b++){
  const a=b*2.39996+rnd()*.3,r=(.17+rnd()*.27)*(kind==='rosemary'?.82:1),h=.70+rnd()*.47,base=V((rnd()-.5)*.12,.55,(rnd()-.5)*.12),tip=V(Math.cos(a)*r,h,Math.sin(a)*r);
  beam(g,stemMat,base.toArray(),tip.toArray(),kind==='rosemary'?.007:.011);
  for(let k=0;k<(kind==='rosemary'?10:8);k++){const t=.22+.76*k/(kind==='rosemary'?9:7),p=base.clone().lerp(tip,t),a2=a+(k%2?1:-1)*(.72+rnd()*.9),length=(kind==='rosemary'?.115:.205)*(.70+rnd()*.55)*(1-.13*t),d=V(Math.cos(a2)*(.62+rnd()*.42),.2+rnd()*.66,Math.sin(a2)*(.62+rnd()*.42)).normalize();leaves.push({p,d,length,width:kind==='rosemary'?.33:.92+rnd()*.28,c:colors[Math.floor(rnd()*colors.length)]})}
 }
 const mat=leafy.clone();mat.side=T.DoubleSide;mat.onBeforeCompile=leafy.onBeforeCompile;mat.customProgramCacheKey=leafy.customProgramCacheKey;
 const mesh=new T.InstancedMesh(leafShape(),mat,leaves.length),o=new T.Object3D(),up=V(0,1,0);
 for(let i=0;i<leaves.length;i++){const l=leaves[i];o.position.copy(l.p);o.quaternion.setFromUnitVectors(up,l.d);o.rotateY((rnd()-.5)*1.6);o.scale.set(l.length*l.width,l.length,l.length);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(l.c).lerp(new T.Color(0xffffff),.18));}mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
 if(kind==='flower'){const petals=[std(0xd07770,.75),std(0xc383b1,.76),std(0xe5bd94,.76)];for(let i=0;i<10;i++){let a=i*2.39996,r=.13+rnd()*.32,h=1.04+rnd()*.06;let cx=Math.cos(a)*r,cz=Math.sin(a)*r;beam(g,stemMat,[0,.6,0],[cx,h,cz],.007);for(let j=0;j<5;j++){let a2=j*Math.PI*2/5;ball(g,petals[i%3],cx+.036*Math.cos(a2),h,cz+.036*Math.sin(a2),.043,.017,.031);}ball(g,std(0xe7bd65,.82),cx,h+.008,cz,.021,.022,.021)}}
 contact(s,x,z,.95*scale,.95*scale,y+.018);return g;
}
// Variable-radius textured branch mesh. Individual branches carry their own bark and taper.
function barkBranch(g,positions,radii,mat){
 const vs=[],uv=[],indices=[],n=9;let distance=0;
 for(let k=0;k<positions.length;k++){if(k)distance+=positions[k].distanceTo(positions[k-1]);const tangent=(k===0?positions[1].clone().sub(positions[0]):k===positions.length-1?positions[k].clone().sub(positions[k-1]):positions[k+1].clone().sub(positions[k-1])).normalize(),ref=Math.abs(tangent.y)>.92?V(1,0,0):V(0,1,0),u=ref.clone().cross(tangent).normalize(),v=tangent.clone().cross(u).normalize();
  for(let j=0;j<=n;j++){let a=j/n*Math.PI*2,r=radii[k]*(1+.035*Math.sin(j*2.3+k*1.7));const p=positions[k].clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a));vs.push(p.x,p.y,p.z);uv.push(j/n*(k===0?1:1),distance*.75)}
 }
 for(let k=0;k<positions.length-1;k++)for(let j=0;j<n;j++){let a=k*(n+1)+j,b=a+n+1,c=b+1,d=a+1;indices.push(a,d,b,b,d,c)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('uv1',geo.attributes.uv.clone());geo.setIndex(indices);geo.computeVertexNormals();obj(g,geo,mat);
}
let needleGeo=null;
function needleTuft(){
 if(needleGeo)return needleGeo;const vs=[],uv=[],idx=[];
 for(let i=0;i<45;i++){let a=i*2.39996,b=.22+rnd()*.98,l=.18+rnd()*.20,w=.013+rnd()*.021,origin=V((rnd()-.5)*.07,(rnd()-.5)*.06,(rnd()-.5)*.07),d=V(Math.cos(a)*b,.26+rnd()*.9,Math.sin(a)*b).normalize(),side=V(Math.cos(a+Math.PI/2),.07,Math.sin(a+Math.PI/2)).multiplyScalar(w),mid=origin.clone().addScaledVector(d,l*.65),tip=origin.clone().addScaledVector(d,l);const pts=[origin.clone().sub(side),origin.clone().add(side),mid.clone().addScaledVector(side,.48),tip,mid.clone().addScaledVector(side,-.48)];let n=vs.length/3;for(const p of pts)vs.push(p.x,p.y,p.z);uv.push(0,0,1,0,1,.65,.5,1,0,.65);idx.push(n,n+1,n+2,n,n+2,n+4,n+4,n+2,n+3)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();needleGeo=geo;return geo;
}
function maritimePine(s,x,z,h=6.7,R=2.35){
 const g=rootOf(s,x,0,z),bark=extMat('bark',0xdfd7c6),branches=extMat('bark',0xbfb2a0);
 const core=[V(0,0,0),V(-.09,h*.18,.02),V(.04,h*.42,-.055),V(.18,h*.62,.01),V(.32,h*.82,.09),V(.29,h*.96,.14)];
 barkBranch(g,core,[.37,.25,.19,.16,.10,.045],bark);
 for(let i=0;i<6;i++){let a=i*Math.PI/3;barkBranch(g,[V(Math.cos(a)*.56,.022,Math.sin(a)*.56),V(Math.cos(a)*.26,.08,Math.sin(a)*.26),V(0,.35,0)],[.045,.13,.14],bark)}
 const lobes=[];
 for(let i=0;i<11;i++){let a=i*2.39996,rr=R*(.39+rnd()*.48),low=h*(.59+rnd()*.10),start=V(.10,h*.54,.01),middle=V(Math.cos(a)*rr*.47,low,Math.sin(a)*rr*.47),tip=V(Math.cos(a)*rr+.22,h*(.78+rnd()*.11),Math.sin(a)*rr+.04);
 barkBranch(g,[start,middle,tip],[.115,.072,.022],branches);
 for(let j=0;j<3;j++){const az=a+(j-1)*.75,base=middle.clone().lerp(tip,.42+.17*j),end=tip.clone().add(V(Math.cos(az)*(.48+rnd()*.38),.2+rnd()*.37,Math.sin(az)*(.45+rnd()*.4)));barkBranch(g,[base,base.clone().lerp(end,.6),end],[.036,.022,.009],branches);lobes.push({p:end,r:.63+rnd()*.25,y:.30+rnd()*.20})}
 }
 lobes.push({p:V(.23,h*.92,.05),r:R*.48,y:.44});lobes.push({p:V(-.48,h*.91,-.12),r:R*.37,y:.38});
 const clusters=[];for(const l of lobes){for(let j=0;j<35;j++){let a=rnd()*Math.PI*2,t=rnd()*2-1,rad=Math.cbrt(rnd()),q=Math.sqrt(1-t*t);const px=l.p.x+Math.cos(a)*l.r*q*rad,py=l.p.y+t*l.y*rad,pz=l.p.z+Math.sin(a)*l.r*q*rad;clusters.push({p:V(px,py,pz),size:.8+rnd()*.48,y:py});}}
 const colors=[0x234a29,0x31582b,0x3e6330,0x4a7034,0x607d3e,0x72954a,0x3f6938],mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.88,side:T.DoubleSide,envMapIntensity:.5});
 const mesh=new T.InstancedMesh(needleTuft(),mat,clusters.length),o=new T.Object3D(),up=V(0,1,0);
 for(let i=0;i<clusters.length;i++){const c=clusters[i],az=rnd()*Math.PI*2,d=V(Math.cos(az)*.7,.45+rnd()*.62,Math.sin(az)*.7).normalize();o.position.copy(c.p);o.quaternion.setFromUnitVectors(up,d);o.rotateY(rnd()*Math.PI*2);o.scale.set(c.size,c.size*(.8+rnd()*.48),c.size);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);let index=Math.floor(rnd()*colors.length);if(c.y>h*.87)index=Math.min(colors.length-1,index+1);mesh.setColorAt(i,new T.Color(colors[index]));}
 mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
 contact(s,x,z,1.8,1.8);return g;
}
// Coherent urban fabric: adjoining buildings, real streets behind and serried
// rooflines. The rear façades get cheaper geometry but the same ceramic roof system.
function townWindow(g,x,y,z,w,h,shutter,open=false,simple=false){
 const stone=extMat('limestone',0xe8dbc4),wood=pbr('agedwood',shutter,.92,0,.42),glass=std(0x303d3a,.22,.13,{envMapIntensity:1.04});
 box(g,stone,x,y,z,w+.21,h+.20,.13);box(g,glass,x,y,z+.077,w,h,.07);if(simple){box(g,M.darkWood,x,y,z+.12,.045,h,.05);for(let n of [-1,1])box(g,wood,x+n*(w/2+.18),y,z+.13,.30,h,.058);box(g,stone,x,y-h/2-.055,z+.16,w+.23,.11,.25);return;}frame(g,x,y,z+.12,w,h,.055,M.darkWood);
 box(g,M.darkWood,x,y,z+.15,.05,h,.065);box(g,M.darkWood,x,y-.10,z+.15,w,.047,.065);
 box(g,stone,x,y-h/2-.055,z+.16,w+.26,.12,.28);
 for(let n of [-1,1]){const p=rootOf(g,x+n*(w/2+.18),y,z+.13);p.rotation.y=open?n*.25:0;box(p,wood,0,0,0,.33,h,.055);for(let i=0;i<5;i++)box(p,wood,0,-h/2+.12+i*(h-.2)/5,.037,.29,.035,.038)}
}
function townhouse(s,{x,z,w=6,h=8,d=6,color=0xe0c6a9,shutter=0x5e6451,orientation=0,style=0,near=false}){
 const g=rootOf(s,x,0,z);g.rotation.y=orientation;const wall=extMat('stucco',color),stone=extMat('limestone',0xe0cfb6),base=extMat('limestone',0xc2b098),rowHeight=2.40;
 box(g,wall,0,h/2,0,w,h,d,true,1.8);
 for(let y of [.23,2.44,h-.28])box(g,stone,0,y,d/2+.018,w+.06,.13,y<.5?.22:.18,true,1.4);
 // Side elevations receive windows and trim too; no featureless extrusion ends.
 const rows=Math.floor((h-.7)/rowHeight),n=Math.max(2,Math.round(w/2.0));
 for(let row=0;row<rows;row++){for(let j=0;j<n;j++){let xx=-w/2+(j+.5)*w/n,y=.8+row*rowHeight+(.84*(row!==0));if(row===0&&j===Math.floor(n/2)){
  box(g,stone,xx,1.14,d/2+.03,1.31,2.3,.14);box(g,M.darkWood,xx,1.12,d/2+.12,1.12,2.12,.12);for(let k=0;k<4;k++)box(g,M.aged,xx-.42+k*.28,1.12,d/2+.20,.055,2.00,.035);ball(g,M.brass,xx+.38,1.01,d/2+.24,.038);
 }else townWindow(g,xx,y,d/2+.04,.80+(style%3)*.06,row===0?1.17:1.39,shutter,(row+j+style)%3===0,!near);}}
 // Side façade faces camera from the right and fills the urban fabric behind it.
 for(let n of [-1,1]){const side=rootOf(g,n*w/2,0,0);side.rotation.y=n*Math.PI/2;for(let row=1;row<rows;row++){for(let j=0;j<Math.max(2,Math.floor(d/2.7));j++)townWindow(side,-d/2+(j+.5)*d/Math.max(2,Math.floor(d/2.7)),1.64+row*rowHeight,.065,.73,1.34,shutter,(j+row)%3===0,!near)}for(let y of [.25,2.43,h-.28])box(side,stone,0,y,.07,d,.11,.21);}
 for(let n of [-1,1])for(let q=0;q<Math.floor(h/(near?.58:1.16));q++){let len=q%2?.28:.39;box(g,stone,n*(w/2-.13),.26+q*(near?.58:1.16),d/2+.06,len,.28,.13,true,.5);}
 const rise=w*(.16+(style%3)*.028),rotate=style%4===2?Math.PI/2:0;if(rotate)coppiRoof(g,d,w,h,rise*.92,wall,0,rotate,near);else coppiRoof(g,w,d,h,rise,wall,0,0,near);
 for(let j=0;j<1+Number(style%4===1);j++){let cx=(j?-.25:.22)*w,cz=(style%2?-.18:.17)*d,y=h+rise*.58;box(g,extMat('stucco',0xcfb394),cx,y+.48,cz,.49,1.25,.55,true,.55);box(g,extMat('clay',0x9a6d55),cx,y+1.14,cz,.66,.15,.69,true,.6);for(let k of [-1,1])box(g,M.black,cx+k*.15,y+1.18,cz,.14,.07,.29,true);}
 if(near){
  // Rain pipes, timber attic vents and reinforced stone window sills.
  for(let n of [-1,1]){beam(g,M.metal,[n*(w/2-.12),.10,d/2+.20],[n*(w/2-.12),h-.05,d/2+.20],.035);}
  if(style%3===0){const ledge=box(g,stone,0,4.0,d/2+.41,w*.42,.16,.85);for(let j=0;j<12;j++){let xx=-w*.20+j*w*.40/11;beam(g,M.metal,[xx,4.08,d/2+.79],[xx,4.84,d/2+.79],.017)}beam(g,M.metal,[-w*.22,4.85,d/2+.79],[w*.22,4.85,d/2+.79],.03);}
 }
 return g;
}
function urbanFabric(s){
 const colors=[0xd6b39a,0xdac6a6,0xcbbb9d,0xe3c8aa,0xbeb9a6,0xdecdad,0xe4c3a4,0xc9bca9],shutters=[0x58634e,0x6a6855,0x4c6860,0x72654d,0x63554a];
 // Row immediately behind the three landmark buildings, staggered alleys.
 let i=0;
 for(const [x,w,h,z,d] of [[-25,7.7,8.5,-14.5,7.5],[-16.9,7.8,10.6,-14.2,7.1],[-8.75,7.8,10.6,-16.2,7.4],[-.65,7.4,11.3,-17.1,7.4],[7.35,7.6,10.8,-16.1,7.1],[15.4,7.8,9.3,-15.0,7.2],[23.6,7.9,10.0,-13.7,7.6],[31.7,7.7,8.4,-12.9,7.3]]){
  townhouse(s,{x,z,w,h,d,color:colors[i%colors.length],shutter:shutters[i%shutters.length],style:i++,near:true});
 }
 // Parallel streets continue to the crop boundaries. Farther rows are less ornate
 // but remain complete buildings rather than empty boxes.
 for(let row=0;row<2;row++){
  let x=-43+row*1.65;
  while(x<43){const w=5.8+rnd()*3.0,h=7.6+rnd()*4.7,d=6.9+rnd()*1.8,z=-27.4-row*11.4+(rnd()-.5)*1.8;townhouse(s,{x:x+w/2,z,w,h,d,color:colors[(i+2)%colors.length],shutter:shutters[i%shutters.length],style:i++,near:false});x+=w+.25+rnd()*.62}
 }
 // Framing blocks at the sides, offset so the three selected storefronts remain visible.
 townhouse(s,{x:-19.7,z:-3.35,w:8.2,d:8.1,h:9.55,color:0xdfc3a8,shutter:0x5a6552,orientation:Math.PI/2,style:3,near:true});
 townhouse(s,{x:-26.6,z:2.1,w:6.7,d:7.8,h:8.7,color:0xc2b8a4,shutter:0x606a5b,orientation:Math.PI/2,style:5,near:true});
 townhouse(s,{x:20.9,z:-5.5,w:8.4,d:7.6,h:8.6,color:0xe9cba4,shutter:0x4b6257,orientation:-Math.PI/2,style:4,near:true});
 townhouse(s,{x:28.2,z:-1.6,w:7.1,d:8.4,h:10.1,color:0xc6b69b,shutter:0x6b5c45,orientation:-Math.PI/2,style:1,near:false});
}
function piazzaV4(){return withExteriorMaterials(()=>{
 const s=setupScene(true),solar=sunlight(s,[-31,18,24],[0,0,-4],4.6,32);solar.color.set(0xffdfb6);s.userData.sun=solar;s.environmentIntensity=.76;s.fog=new T.Fog(0xcbb49c,68,124);
 pavement(s);
 const landmarks=[
 {kind:'studio',x:-8.1,z:-5.5,w:7.7,h:8.6,color:0xe7c2ac,shutter:0x625e4e,sign:'STUDIO AGORÀ',rows:2},
 {kind:'records',x:.1,z:-6.4,w:8.3,h:9.55,color:0xe6cc9d,shutter:0x41574c,sign:'IL RUMORE',rows:2},
 {kind:'news',x:8.25,z:-5.1,w:7.6,h:7.7,color:0xe1d1b6,shutter:0x496256,sign:'L’EDICOLA',rows:2}
 ];
 for(let k=0;k<landmarks.length;k++){const a=landmarks[k],p=facade(s,a);const side=rootOf(p,a.w/2+.085,0,-2.8);side.rotation.y=Math.PI/2;for(let j=0;j<2;j++)for(let row=0;row<2;row++)realWindow(side,-1.47+j*2.8,4.63+row*(a.h-4.9)/2,.12,.86,1.28,a.shutter);for(let y of [3.4,a.h-.22])box(side,M.stone,0,y,.07,5.55,.14,.29);for(let j=0;j<2;j++){let x=(j===0?-1:1)*a.w*.325;const g=rootOf(p,x,4.32,.56);box(g,M.terracotta,0,0,0,1.02,.21,.38,true,.6);for(let n=0;n<3;n++)realPlanter(g,-.31+.31*n,0,.26,n%2?'flower':'rosemary',.10);}}
 urbanFabric(s);
 // Pine trunks sit at the margins, with three landmark signs left clear.
 for(let [x,z,h,r] of [[-11.65,1.72,6.45,2.03],[16.0,4.75,6.42,1.96]]){cyl(s,M.stone,x,.028,z,.78,.12,.81,32);cyl(s,extMat('grout',0x76684b),x,.104,z,.63,.03,.63,30);maritimePine(s,x,z,h,r)}
 // Pots with actual folded leaves, branching stems and small flowers.
 const pots=[[-12.6,-2.75,1.0,'rosemary'],[-9.5,-3.3,.83,'flower'],[-5.7,-2.9,1.09,'laurel'],[-2.8,-4.0,.76,'rosemary'],[4.4,-3.1,1.08,'flower'],[7.1,-3.0,.81,'laurel'],[11.7,-3.1,.94,'rosemary'],[-9.65,6.3,1.1,'laurel'],[10.8,7.25,1.0,'flower'],[-5.3,10.85,.88,'rosemary'],[6.1,11.0,.88,'laurel']];
 for(let [x,z,k,kind] of pots)realPlanter(s,x,z,k,kind);
 for(let x of [-11.4,-4.1,4.0,11.7])lantern(s,x,0,3.8,false);
 bench(s,-9.6,5.7,.18);bench(s,11.1,6.2,-.14);
 // Historic portico joins a real lateral building instead of floating in an empty lot.
 for(let i=0;i<3;i++){const z=9.6-i*4.4;box(s,M.stone,-14.15,.22,z,.83,.40,.83,true,.8);cyl(s,M.stone,-14.15,2.04,z,.29,3.52,.25,28);box(s,M.stone,-14.15,3.86,z,.60,.25,.60,true,.6)}
 box(s,extMat('stucco',0xc6b39b),-14.15,4.33,5.2,.98,.79,11.1,true,1.2);coppiRoof(rootOf(s,-14.15,0,5.2),1.37,11.25,4.74,.44,extMat('stucco',0xd1bca6),0,0,true);
 for(let i=0;i<9;i++){cyl(s,M.metal,-12.2+i*3.0,.30,12.5,.073,.51,.052);ball(s,M.metal,-12.2+i*3,.59,12.5,.078);}
 streetSign(s,-10.2,-2.11,'Ascolta','PODCAST');streetSign(s,3.0,-2.11,'Ascolta','VINILI');streetSign(s,10.5,-2.11,'Leggi','ARTICOLI');
 // Sparse original-scale pedestrians add life without blocking façades.
 function person(x,z,j){const p=rootOf(s,x,0,z);p.rotation.y=j*.8+.4;const shirt=std([0x4d5650,0x786754,0x667686,0x9a7563][j%4],.9),denim=std(0x353d40,.91),skin=std(0xc6a080,.82),shoes=std(0x30302b,.85);
  ball(p,shirt,0,1.20,0,.23,.36,.15);for(let n of [-1,1]){beam(p,denim,[n*.11,.93,0],[n*.12,.12,n*.09],.091);ball(p,shoes,n*.12,.075,n*.04,.087,.07,.144);beam(p,shirt,[n*.20,1.37,0],[n*.27,1.05,.015],.074);beam(p,skin,[n*.27,1.05,.015],[n*.24,.87,.04],.051)}cyl(p,skin,0,1.54,0,.067,.12);ball(p,skin,0,1.69,0,.111,.145,.117);ball(p,std(0x3e3630,.88),0,1.77,.027,.112,.07,.113);}
 // Un solo visitatore mobile nel visualizzatore; nessun personaggio duplicato nel fondale.
 return {scene:s,position:V(25,27,34),target:V(0,3.3,-4.2),span:23.1,mixer:null,avatar:false};
})}
function roomShell(s,clr,width=9.7,depth=7.8){box(s,M.stone,0,-.43,0,width+.56,.37,depth+.56);box(s,M.darkWood,0,-.22,0,width+.33,.12,depth+.33);box(s,M.wood,0,-.10,0,width,.19,depth,false,1.7);const wall=pbr('wall',clr,1,0,.48);box(s,wall,0,1.75,-depth/2,width,3.5,.25);box(s,wall,-width/2,1.75,0,.25,3.5,depth);box(s,M.darkWood,-width/2+.15,.1,0,.07,.2,depth);box(s,M.darkWood,0,.09,-depth/2+.15,width,.18,.08);box(s,M.stone,0,3.55,-depth/2,width+.2,.12,.34);box(s,M.stone,-width/2,3.55,0,.34,.12,depth+.2);for(let n of [-1,1]){box(s,M.stone,n*width/2,.12,depth/2,.35,.24,.35);}s.userData.sun=sunlight(s,[-10,7,10],[0,0,0],3.2,9);return {w:width,d:depth}}
function ceilingTrack(s,x,z,targetX,targetZ,color=0xffdbad){const g=rootOf(s,x,3.4,z);beam(g,M.metal,[-.5,0,0],[.5,0,0],.018);for(let i=-1;i<=1;i++){cyl(g,M.metal,i*.32,-.13,0,.065,.22);cyl(g,lit,i*.32,-.254,0,.051,.035)}spot(s,color,45,[x,3.15,z],[targetX,.8,targetZ],.58,false)}
function chair(p,x,z,rotation=0){const g=rootOf(p,x,0,z);g.rotation.y=rotation;const leather=pbr('leather',0x635e55,.72,0,.4);contact(g,0,0,.95,.95);for(let i=0;i<5;i++){let a=i*Math.PI*2/5;beam(g,M.chrome,[0,.16,0],[Math.cos(a)*.35,.105,Math.sin(a)*.35],.031);let wheel=cyl(g,M.black,Math.cos(a)*.35,.07,Math.sin(a)*.35,.065,.07);wheel.rotation.z=Math.PI/2}cyl(g,M.chrome,0,.32,0,.045,.34);ball(g,leather,0,.54,0,.33,.078,.30);box(g,M.black,0,.65,-.26,.08,.29,.06);ball(g,leather,0,.92,-.27,.31,.40,.085);for(let n of [-1,1]){beam(g,M.metal,[n*.28,.54,0],[n*.33,.78,0],.025);box(g,leather,n*.33,.80,0,.10,.06,.32)}return g}
function monitor(p,x,y,z,w=.70){box(p,M.black,x,y,z,w,.43,.045);box(p,M.glass,x,y,z+.028,w-.055,.38,.012);const screen=texture((c,a,b)=>{c.fillStyle='#17322f';c.fillRect(0,0,a,b);for(let i=0;i<5;i++){c.fillStyle=['#537b6f','#a99d61','#557982'][i%3];c.fillRect(15,20+i*42,a*(.2+.65*rnd()),10);c.fillStyle='#47766b';c.beginPath();for(let x=0;x<a;x+=4)c.lineTo(x,36+i*42+Math.sin(x*.065+i)*6*Math.sin(x*.05)*2);c.strokeStyle='#84a89a';c.stroke()}},512,256);obj(p,new T.PlaneGeometry(w-.07,.37),std(0xffffff,.35,0,{map:screen,emissive:0x204441,emissiveIntensity:.3}),x,y,z+.038,false);box(p,M.metal,x,y-.31,z,.07,.20,.06);box(p,M.metal,x,y-.40,z,.30,.043,.19)}
function mic(p,x,z,y=1.05,dir=1){const g=rootOf(p,x,y,z);cyl(g,M.metal,0,.045,0,.11,.09);const a=[0,.07,0],b=[dir*.21,.48,-.10],c=[dir*.56,.53,.17];beam(g,M.metal,a,b,.027);beam(g,M.metal,b,c,.026);for(let at of [a,b,c])ball(g,M.metal,...at,.046,.046,.046);const h=rootOf(g,c[0],c[1],c[2]);h.rotation.z=dir*.33;cyl(h,M.black,0,.09,0,.065,.22,.064);cyl(h,M.metal,0,.18,0,.065,.08,.055,32);for(let i=0;i<8;i++)cyl(h,M.black,0,.153+i*.01,0,.067,.005,.067,32);ring(h,M.metal,0,.045,0,.10,.012,Math.PI/2);return g}
function headphones(p,x,y,z){const g=rootOf(p,x,y,z);const sh=new T.Shape();sh.absarc(0,0,.13,0,Math.PI,false);sh.lineTo(-.103,0);sh.absarc(0,0,.103,Math.PI,0,true);sh.closePath();obj(g,new T.ExtrudeGeometry(sh,{depth:.045,bevelEnabled:true,bevelSize:.009,bevelThickness:.004,bevelSegments:1,curveSegments:24}),M.black,0,0,0);for(let n of [-1,1]){ball(g,M.black,n*.12,-.015,.026,.045,.082,.065);ball(g,M.rubber,n*.105,-.015,.026,.025,.074,.058)}g.rotation.x=-.18}
function studioRoom(){const s=setupScene(false);roomShell(s,0x81756b,10,8);s.userData.cone={source:V(2.6,3.23,1.65),target:V(-1.3,.75,-1.4),radius:.46};point(s,0xffd0a6,17,[2.9,2.2,1.5],6);
scanned(s,'cabinet',-3.5,0,1.45,.82,Math.PI/2);
for(let i=0;i<5;i++){box(s,M.darkWood,-4.4+i*2.15,3.38,-3.78,.11,.21,.23);}

box(s,M.brick,0,1.76,-3.88,9.7,3.52,.12);const acoustic=std(0x292a27,.98);for(let x=-4.5;x<-1.55;x+=.19)box(s,M.darkWood,x,1.85,-3.72,.105,2.7,.12);for(let x=1.6;x<4.6;x+=.19)box(s,M.darkWood,x,1.85,-3.72,.105,2.7,.12);for(let n of [-1,1]){box(s,acoustic,n*3.05,1.8,-3.80,3.25,2.72,.08)}
box(s,M.darkWood,0,2.72,-3.64,3.5,.77,.13);const logo=placard(s,'AGORÀ',0,2.72,-3.562,3.39,.67,'#292822','#efd59f','bold 154px Georgia',false);logo.material.emissive=new T.Color(0x8a5b29);logo.material.emissiveIntensity=.5;
const on=placard(s,'ON AIR',0,3.32,-3.64,1.57,.32,'#681b1b','#ffe6c0','bold 122px Arial',false);on.material.emissive=new T.Color(0xff3218);on.material.emissiveIntensity=.95;
for(let x of [-1.6,0,1.6]){box(s,acoustic,x,1.02,-3.60,1.22,1.04,.12);for(let z of [1,2,3,4,5,6])box(s,M.black,x-.48+z*.135,1.02,-3.51,.028,1,.04)}
const desk=rootOf(s,0,0,-.12);const rug=pbr('carpet',0x70685a,1,0,.65);box(s,rug,0,.012,0,5.3,.018,3.60,false,.65);contact(desk,0,0,5.8,3.0,.026);const top=cyl(desk,M.darkWood,0,1.06,0,2.1,.09,2.1,80);top.scale.z=.66;const edge=cyl(desk,M.aged,0,1.01,0,2.11,.025,2.11,80);edge.scale.z=.66;for(let n of [-1,1]){for(let side of [-1,1])beam(desk,M.metal,[n*1.23,.04,side*.54],[n*1.10,1.0,side*.47],.055);beam(desk,M.metal,[n*1.23,.18,-.54],[n*1.23,.18,.54],.035)}
for(let i=0;i<3;i++){const x=[-1.42,0,1.42][i],z=i===1?-1.35:-1.08;chair(s,x,z-.56,Math.PI);mic(s,x-.25,z+.34,1.13,i===2?-1:1);headphones(s,x+.16,1.27,z+.27)}
const mixer=rootOf(s,0,1.12,.62);box(mixer,M.black,0,.055,0,1.12,.13,.64);for(let i=0;i<10;i++){let x=-.47+i*.104;for(let j=0;j<3;j++)cyl(mixer,j%2?M.rubber:M.metal,x,.148,-.23+j*.103,.024,.048);box(mixer,M.metal,x,.145,.20,.018,.02,.22);box(mixer,M.white,x,.168,.11+rnd()*.17,.043,.025,.053);ball(mixer,std(i%3===0?0xc0a044:0x417c55,.4,0,{emissive:i%3===0?0xd4a229:0x35a25e,emissiveIntensity:.5}),x,.145,-.31,.012)}
monitor(s,-2.1,1.60,.0,.73);monitor(s,2.1,1.60,.0,.73);
for(let n of [-1,1]){const sp=rootOf(s,n*3.72,0,-2.91);box(sp,M.darkWood,0,.57,0,.76,1.14,.55);box(sp,M.black,0,1.45,0,.67,.72,.48);let a=ring(sp,M.rubber,0,1.49,.253,.22,.046);ball(sp,M.black,0,1.49,.268,.17,.17,.058);ring(sp,M.metal,0,1.72,.256,.068,.018)}
// Cover wall, monitors and dedicated warm fixtures.
for(let i=0;i<6;i++)displayCover(s,'episodes',i,-4.72,1.44+(i%3)*.65,-2.5+Math.floor(i/3)*.7,.54,.54,Math.PI/2);box(s,M.darkWood,-4.0,.44,.65,.95,.86,1.35);for(let n=0;n<6;n++){box(s,M.metal,-3.50,.24+n*.11,.65,.04,.09,1.24);for(let j=0;j<7;j++)ball(s,j%3===0?M.brass:M.black,-3.47,.24+n*.11,.15+j*.14,.021)}for(let i=0;i<8;i++){const f=box(s,acoustic,-4.85,2.42,-.22+i*.45,.09,.92,.35);frame(s,-4.84,2.42,-.22+i*.45,.29,.88,.025,M.darkWood)}
ceilingTrack(s,-2.6,-.3,-1.2,-1.1);ceilingTrack(s,2.6,-.3,1.2,-1.1);spot(s,0xffd0a6,65,[0,3.32,2.0],[0,.85,-.2],.7,true);point(s,0xe8b16b,9,[0,2.8,-3.35],4);plant(s,4.05,-2.39,1.25);
return {scene:s,position:V(12,13,16),target:V(0,1.25,0),span:10.1}}
function recordDisc(p,x,y,z,r=.16){const o=cyl(p,M.black,x,y,z,r,.015,r,64);for(let i=0;i<5;i++){const g=ring(p,std(0x343532,.37,.08),x,y+.009,z,r*(.43+i*.105),.0014,Math.PI/2)}cyl(p,std(0xad784b,.7),x,y+.011,z,r*.26,.002,r*.26,24);return o}
function turntable(p,x,z,y=.94){box(p,M.darkWood,x,y+.05,z,.65,.11,.49);box(p,M.metal,x,y+.115,z,.59,.035,.43);recordDisc(p,x-.08,y+.145,z,.19);cyl(p,M.chrome,x-.08,y+.162,z,.012,.025);cyl(p,M.brass,x+.19,y+.144,z-.12,.045,.055);beam(p,M.chrome,[x+.19,y+.18,z-.12],[x+.13,y+.19,z+.02],.011);beam(p,M.chrome,[x+.13,y+.19,z+.02],[x+.06,y+.17,z+.06],.010);box(p,M.black,x+.06,y+.17,z+.07,.04,.027,.063)}
function shelf(p,x,z,w,h,kind,row=0,rotate=0){const g=rootOf(p,x,0,z);g.rotation.y=rotate;box(g,M.darkWood,0,h/2,-.15,w,h,.26);for(let n of [-1,1])box(g,M.wood,n*(w/2-.07),h/2,.12,.13,h,.55);for(let j=0;j<4;j++){let y=.33+j*(h-.55)/4;box(g,M.darkWood,0,y,.10,w,.10,.57);for(let k=0;k<Math.floor(w/.44);k++){let xx=-w/2+.30+k*.44; if((j+2*k+row)%9===7)continue;let c=kind==='songs'?displayCover(g,kind,row+j*3+k,xx,y+.28,.29,.42,.43):newspaper(g,row+j*3+k,xx,y+.31,.31,.39,.56,-.08);c.rotation.x=-.08-rnd()*.11;c.rotation.z=(rnd()-.5)*.045;}}}
function recordsRoom(){const s=setupScene(false);roomShell(s,0xa69879,9.4,7.5);s.userData.cone={source:V(3.1,3.3,2.7),target:V(-.65,.85,-1.5),radius:.62};point(s,0xe7d2ab,32,[3.2,2.2,2.6],6);point(s,0xd4e4e6,12,[-3.4,1.9,1.3],5);box(s,M.brick,0,1.75,-3.66,9.15,3.5,.12);
const sign=placard(s,'IL RUMORE',0,3.03,-3.51,4.9,.58,'#303a2e','#ecd29c','bold 118px Georgia');sign.material.emissive=new T.Color(0x66512e);sign.material.emissiveIntensity=.3;
shelf(s,0,-3.35,7.9,2.56,'songs');shelf(s,-4.1,-.4,4.8,2.55,'songs',3,Math.PI/2);
for(let idx=0;idx<2;idx++){const x=-1.85+idx*2.05,z=.12;contact(s,x,z,2.1,1.2);box(s,M.darkWood,x,.50,z,1.82,1,.86);box(s,M.aged,x,.97,z,1.91,.12,.92);for(let i=0;i<3;i++){box(s,M.black,x-.61+i*.61,1.22,z,.06,.46,.69);for(let j=0;j<8;j++){const c=displayCover(s,'songs',idx*3+i+j,x-.60+i*.61+j*.045,1.23,z+.13-j*.042,.43,.43);c.rotation.x=-.20;c.rotation.y=-.07}}}
box(s,M.darkWood,2.65,.46,-2.1,1.7,.92,1.05);turntable(s,2.65,-2.1,.94);scanned(s,'radio',2.45,1.0,-1.83,.24,-.26);scanned(s,'cassette',3.3,1.01,-1.82,.13,.1);for(let n of [-1,1]){const xx=2.65+n*.65;box(s,M.black,xx,1.28,-2.48,.35,.64,.34);ring(s,M.rubber,xx,1.25,-2.297,.103,.02);ball(s,M.metal,xx,1.25,-2.285,.071,.071,.025)}
box(s,M.aged,3.5,.45,1.3,1.3,.90,.70);monitor(s,3.5,1.29,1.2,.68);plant(s,3.85,-.81,1.15);
for(let i=0;i<4;i++){displayCover(s,'songs',i,3.35+(i%2)*.48,.68,-2.05+Math.floor(i/2)*.25,.40,.40,0)}
ceilingTrack(s,-2.2,.2,-2.2,-1.0);ceilingTrack(s,1.5,.3,.2,-2.0);spot(s,0xffd2a0,68,[.7,3.3,2.35],[0,.9,-.3],.65,true);point(s,0xdab991,15,[-2.8,2.9,-2.9],5);return {scene:s,position:V(11,12,15),target:V(0,1.25,0),span:9.6}}
function newsRoom(){const s=setupScene(false);roomShell(s,0xbbb69d,8.6,6.95);s.userData.cone={source:V(2.6,3.28,2.7),target:V(-1.4,.85,-1.3),radius:.53};point(s,0xd1e0e0,24,[2.3,2.3,2.4],6);point(s,0xece6d5,11,[-2.2,2,1.5],5);scanned(s,'cabinet',-2.85,0,2.0,.79,Math.PI/2);const paperWall=pbr('wall',0xc6bda8);box(s,paperWall,0,1.75,-3.35,8.3,3.5,.12);
const m=std(0x3c5a48,.58,.05);box(s,m,0,3.00,-3.19,7.6,.64,.16);placard(s,'L’EDICOLA',0,3.00,-3.10,7.2,.50,'#344e3d','#ecd7b2','bold 125px Georgia');
shelf(s,-.75,-2.98,6.2,2.50,'articles');shelf(s,-3.76,-.35,4.8,2.55,'articles',5,Math.PI/2);
const counter=rootOf(s,1.12,0,.28);counter.rotation.y=-.04;contact(counter,0,0,3.6,1.7);box(counter,m,0,.48,0,3.4,.96,1.06);box(counter,M.wood,0,.98,0,3.57,.12,1.17);for(let j=0;j<8;j++){box(counter,M.paper,-1.26+(j%4)*.83,1.075,.15-Math.floor(j/4)*.53,.65,.07,.42);const p=newspaper(counter,j,-1.26+(j%4)*.83,1.128,.15-Math.floor(j/4)*.53,.63,.40,-Math.PI/2)}for(let i=0;i<6;i++)box(counter,M.metal,-1.5+i*.6,.44,.56,.02,.80,.015);
for(let i=0;i<3;i++){const x=3.45,z=-1.75+i*.76;box(s,m,x,.66,z,.52,1.32,.68);newspaper(s,i+6,x-.286,1.2,z,.49,.63).rotation.y=-Math.PI/2}
plant(s,3.61,2.48,.8);ceilingTrack(s,-1.6,.2,-1.2,-1.9);ceilingTrack(s,1.9,.2,1.0,-2);spot(s,0xffe0b4,56,[.4,3.22,2.75],[.2,.95,-.1],.74,true);point(s,0xffd3a0,8,[-2.2,2.8,-2.75],5);return {scene:s,position:V(10,11,14),target:V(0,1.25,0),span:8.8}}
// Scattering integrated along the visible view ray. Directional light samples
// the actual packed sun shadow map, so rays are interrupted by buildings.
const volumeShader={
uniforms:{tDiffuse:{value:null},tOriginal:{value:null},tDepth:{value:null},tShadow:{value:null},invProj:{value:new T.Matrix4()},camWorld:{value:new T.Matrix4()},sunMatrix:{value:new T.Matrix4()},sunDir:{value:V(0,1,0)},lightSource:{value:V(0,3,0)},lightAxis:{value:V(0,-1,0)},coneWidth:{value:.55},isOutdoor:{value:1},strength:{value:1}},
vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`#include <packing>
varying vec2 vUv;
uniform sampler2D tDiffuse,tOriginal,tDepth,tShadow;
uniform mat4 invProj,camWorld,sunMatrix;
uniform vec3 sunDir,lightSource,lightAxis;
uniform float coneWidth,isOutdoor,strength;
float shadowAt(vec3 p){
vec4 sc=sunMatrix*vec4(p,1.);vec3 q=sc.xyz/sc.w;
if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;
return smoothstep(q.z-.0025,q.z+.0005,unpackRGBAToDepth(texture2D(tShadow,q.xy)));
}
void main(){
vec4 col=texture2D(tDiffuse,vUv);vec4 original=texture2D(tOriginal,vUv);col.rgb=mix(original.rgb,clamp(col.rgb,original.rgb*.36,original.rgb),.63);float d=texture2D(tDepth,vUv).x;
vec4 n=invProj*vec4(vUv*2.-1.,min(d,.99998)*2.-1.,1.);
vec4 nearP=invProj*vec4(vUv*2.-1.,-1.,1.);vec3 eye=(camWorld*vec4(nearP.xyz/nearP.w,1.)).xyz;vec3 endp=(camWorld*vec4(n.xyz/n.w,1.)).xyz;
vec3 delta=endp-eye;vec3 ray=normalize(delta);
float distanceToSurface=min(length(delta),mix(9.,44.,isOutdoor));
float stepLen=distanceToSurface/16.;float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.65;
float scatter=0.;float optical=0.;
float phase=.30+.70*pow(max(0.,dot(ray,sunDir)),4.);
for(int i=0;i<16;i++){
float t=(float(i)+.25+jitter)*stepLen;vec3 p=endp-ray*(distanceToSurface-t);
if(isOutdoor>.5){
float density=exp(-max(0.,p.y)*.13)*(.76+.24*sin(p.x*.62+p.z*.41));
float visibility=shadowAt(p);
scatter+=density*visibility*stepLen*phase;optical+=density*stepLen;
}else{
vec3 q=p-lightSource;float l=dot(q,lightAxis);float r=length(q-lightAxis*l);
float beam=smoothstep(.03,.24,l)*(1.-smoothstep(l*coneWidth*.65,l*coneWidth+0.08,r))*(1.-smoothstep(3.2,6.,l));
scatter+=beam*stepLen/(1.+l*l*.16);
}
}
vec3 fogColor=mix(vec3(1.,.68,.37),vec3(1.,.78,.53),isOutdoor);
float amount=clamp(scatter*mix(.028,.012,isOutdoor)*strength,0.,.15);
vec3 outColor=max(col.rgb,vec3(0.))*exp(-optical*.0018*isOutdoor)+fogColor*amount;
gl_FragColor=vec4(outColor,col.a);
}`};
// Second art pass: distinct silhouette, handcrafted props and architectural depth.
const accent={olive:std(0x697b43,.88),green:std(0x344c31,.89),sage:std(0x849254,.89),ochre:std(0xba864e,.8),copper:std(0x915834,.56,.45),ivory:std(0xdfcfaf,.88)};
function planterDetail(p,x,z,scale=1){const g=rootOf(p,x,0,z);g.scale.setScalar(scale);cyl(g,M.terracotta,0,.24,0,.26,.48,.38,16);cyl(g,M.stone,0,.48,0,.39,.07,.39,20);cyl(g,M.black,0,.51,0,.34,.025,.34,20);
 for(let i=0;i<32;i++){const a=i*2.39996;let r=.16+rnd()*.4,h=.65+rnd()*.43;beam(g,M.green,[0,.49,0],[Math.cos(a)*r,h,Math.sin(a)*r],.009);const l=ball(g,[accent.olive,accent.green,accent.sage][i%3],Math.cos(a)*r,h,Math.sin(a)*r,.075,.035,.16);l.rotation.y=-a;if(i%5===0)ball(g,std(i%2?0xd1964a:0xb74a41,.78),Math.cos(a)*r,h+.05,Math.sin(a)*r,.048)}
}
function stackBooks(p,x,y,z,n=5,scale=1){let g=rootOf(p,x,y,z);g.scale.setScalar(scale);for(let i=0;i<n;i++){let b=rootOf(g,(rnd()-.5)*.05,.033+i*.06,(rnd()-.5)*.035);b.rotation.y=(rnd()-.5)*.26;box(b,[M.darkWood,accent.ochre,accent.green,M.terracotta][i%4],0,0,0,.38,.055,.27);box(b,M.paper,.014,0,.008,.35,.042,.25);box(b,[M.darkWood,accent.ochre,accent.green,M.terracotta][i%4],-.18,0,0,.035,.057,.27)}}
function stool(p,x,z){const g=rootOf(p,x,0,z);for(let i=0;i<4;i++){let a=i*Math.PI/2+Math.PI/4;beam(g,M.darkWood,[Math.cos(a)*.23,0,Math.sin(a)*.23],[Math.cos(a)*.16,.50,Math.sin(a)*.16],.035)}cyl(g,M.aged,0,.53,0,.29,.085,.29,28);ring(g,M.metal,0,.20,0,.21,.019,Math.PI/2)}
function artPass(a,name){const s=a.scene;
 if(name==='piazza'){return a; }else{
 a.span*=1.06;point(s,0xffd5a5,18,[-1.3,3.8,2.9],8);s.environmentIntensity=.73;
 if(name==='studio'){
  box(s,M.darkWood,-3.4,.51,1.9,1.9,1.0,.73);for(let i=0;i<3;i++){box(s,M.aged,-4.05+i*.63,.53,2.28,.59,.78,.045);ball(s,M.brass,-4.05+i*.63,.65,2.32,.035)}stackBooks(s,-3.9,1.03,1.85,4,1.1);box(s,M.black,-3.04,1.12,1.9,.50,.22,.38);for(let i=0;i<5;i++)cyl(s,M.chrome,-3.22+i*.085,1.25,1.93,.025,.045);stool(s,-1.2,2.3);stool(s,1.2,2.3);
  for(let i=0;i<3;i++){let x=-1.35+i*1.35;box(s,M.paper,x,1.122,.18,.28,.018,.21);beam(s,M.black,[x-.09,1.14,.12],[x+.07,1.14,.21],.009);cyl(s,accent.ivory,x+.35,1.19,-.24,.07,.12);ring(s,accent.ivory,x+.42,1.21,-.24,.045,.009,Math.PI/2)}
  planterDetail(s,-4.1,3.1,.85);
 }else if(name==='records'){
  const g=rootOf(s,-2.65,0,2.1);box(g,M.darkWood,0,.42,0,1.55,.84,.72);for(let i=0;i<18;i++) {let c=displayCover(g,'songs',i,-.60+i*.066,.93,.04,.45,.45);c.rotation.x=-.3;c.rotation.y=-.12}
  stool(s,2.5,-.4);stackBooks(s,3.5,.94,1.15,3,.75);for(let i=0;i<3;i++){let x=-2.6+i*.8;box(s,M.aged,x,.19,3.10,.66,.36,.56);for(let j=0;j<5;j++)displayCover(s,'songs',i*3+j,x-.22+j*.1,.44,3.10,.39,.39)}
  planterDetail(s,-3.9,2.5,.78);
 }else{
  for(let i=0;i<3;i++){let x=-2.9+i*.83;box(s,M.aged,x,.45,2.25,.72,.90,.48);for(let j=0;j<4;j++){stackBooks(s,x,.57+j*.08,2.25,1,1.12)}newspaper(s,i+3,x,1.05,2.33,.55,.72,-.3)}
  stool(s,2.9,1.2);stackBooks(s,.15,1.14,.08,4,.78);box(s,M.black,2.35,1.15,-.02,.37,.14,.26);box(s,M.metal,2.35,1.24,-.02,.27,.025,.17);planterDetail(s,-3.7,2.8,.65);
 }
 }
 return a;
}
const builders={piazza:piazzaV4,studio:studioRoom,records:recordsRoom,news:newsRoom},cache={};let active=null,composer=null,sao=null,volume=null,frames=0;
const mobile=matchMedia('(pointer:coarse)').matches;
function renderConfig(){const w=stage.clientWidth||1280,h=stage.clientHeight||720;renderer.setSize(w,h,false);const span=active?.span||23;camera.left=-span*w/h/2;camera.right=span*w/h/2;camera.top=span/2;camera.bottom=-span/2;camera.updateProjectionMatrix();if(composer){composer.setSize(w,h);if(sao)sao.setSize(Math.round(w*.65),Math.round(h*.65));}}
new ResizeObserver(renderConfig).observe(stage);
function selectScene(name){
 if(!builders[name])name='piazza';active=cache[name]??(cache[name]=artPass(builders[name](),name));
 camera.zoom=1;camera.position.copy(active.position);controls.target.copy(active.target);
 controls.update();renderer.toneMappingExposure=name==='piazza'?1.08:1.10;camera.updateProjectionMatrix();
 if(composer){for(const pass of composer.passes)pass.dispose?.();composer.dispose();}
 composer=new EffectComposer(renderer);composer.addPass(new RenderPass(active.scene,camera));const rawColor=new SavePass(new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,depthBuffer:false}));composer.addPass(rawColor);
 sao=new SAOPass(active.scene,camera,new T.Vector2(768,432));Object.assign(sao.params,{saoBias:.50,saoIntensity:.21,saoScale:1.85,saoKernelRadius:26,saoMinResolution:0,saoBlur:true,saoBlurRadius:4,saoBlurStdDev:2.0,saoBlurDepthCutoff:.012});composer.addPass(sao);
 volume=new ShaderPass(volumeShader);const u=volume.uniforms;u.isOutdoor.value=name==='piazza'?1:0;u.strength.value=name==='piazza'?1.32:(mobile?.65:1);
 if(sao.normalRenderTarget?.depthTexture){u.tDepth.value=sao.normalRenderTarget.depthTexture;u.tOriginal.value=rawColor.renderTarget.texture;composer.addPass(volume);}else{console.warn('SAO depth unavailable');volume.dispose();volume=null;}
 if(active.scene.userData.cone&&volume){const c=active.scene.userData.cone;u.lightSource.value.copy(c.source);u.lightAxis.value.copy(c.target.clone().sub(c.source).normalize());u.coneWidth.value=c.radius;}
 const bloom=new UnrealBloomPass(new T.Vector2(640,360),.045,.24,2.1);if(!mobile)composer.addPass(bloom);else bloom.dispose();
 composer.addPass(new OutputPass());renderConfig();document.querySelectorAll('[data-scene]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.scene===name)));
 frames=0;window.__ready=false;window.__scene=name;window.__metadata={camera:'orthographic',materialSource:'procedural',hdri:'floating-point procedural',exterior:name==='piazza'?{materialSets:Object.keys(exteriorWorkshop().sets),cityContinuity:true,individualCoppi:true,meshPaving:true,foldedLeaves:true,pines:'maritime'}:null,textures:Object.keys(textures),heightMaps:Object.keys(textures).filter(k=>textures[k].height),models:Object.keys(proModels),human:!!human,plant:!!plantModel,ao:'SAO',volumetric:!!volume,covers:Object.fromEntries(Object.entries(coverMaps).map(([k,v])=>[k,v.filter(Boolean).length]))};
}
document.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>selectScene(b.dataset.scene));selectScene(params.get('scene')||'piazza');$('#status').hidden=true;
function tick(){if(!active)return;controls.update();camera.updateMatrixWorld();if(!clean&&active.mixer)active.mixer.update(.016);
 if(volume){const u=volume.uniforms;u.invProj.value.copy(camera.projectionMatrixInverse);u.camWorld.value.copy(camera.matrixWorld);const sun=active.scene.userData.sun;
 if(sun){if(!sun.shadow.map){renderer.render(active.scene,camera);}u.tShadow.value=sun.shadow.map?.texture||null;u.sunMatrix.value.copy(sun.shadow.matrix);u.sunDir.value.copy(sun.position.clone().sub(sun.target.position).normalize());} }
 composer.render();if(clean){renderer.getContext().finish();if(window.__scene==='piazza')window.__exportWalker=()=>exportWalkerAssets(T,renderer,active.scene,camera,env,makeWalker);window.__ready=true;return;}if(++frames===3)window.__ready=true;requestAnimationFrame(tick);
}
tick();
