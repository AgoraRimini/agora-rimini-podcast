import * as T from 'three';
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
const stage=$('#stage'),renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:clean});
renderer.setPixelRatio(clean?1:Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;renderer.outputColorSpace=T.SRGBColorSpace;$('#canvas').append(renderer.domElement);
const camera=new T.OrthographicCamera(-16,16,9,-9,.1,120),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;controls.maxDistance=32;controls.minDistance=2;controls.maxPolarAngle=Math.PI*.46;controls.minPolarAngle=Math.PI*.20;controls.minZoom=.65;controls.maxZoom=2.2;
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
function facade(parent,opts){const {x,z,w,h,kind}=opts,p=rootOf(parent,x,0,z),depth=5.5,wall=pbr('plaster',opts.color,1,0,.62),wallSide=pbr('wall',opts.color,1,0,.66);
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
const roofY=h+.1,roofH=opts.kind==='records'?.68:opts.kind==='news'?1.5:1.08;const gable=new T.Shape();gable.moveTo(-w/2,0);gable.lineTo(0,roofH);gable.lineTo(w/2,0);gable.closePath();obj(p,new T.ExtrudeGeometry(gable,{depth:.30,bevelEnabled:false}),wall,0,h,-.26);
for(let n of [-1,1]){const angle=Math.atan2(roofH,w/2),span=Math.hypot(w/2,roofH)+.27;const roof=box(p,M.roof,n*w*.252,roofY+roofH*.5,-depth*.5,span,.16,depth+.45,true,1.3);roof.rotation.z=-n*angle;const tiles=new T.InstancedMesh(new T.CylinderGeometry(.13,.15,.43,8,1,false,0,Math.PI),M.roof,Math.ceil(span/.27)*Math.ceil((depth+.4)/.34));let i=0;const o=new T.Object3D();for(let x=.07;x<span;x+=.27)for(let z=-depth-.15;z<.13;z+=.34){o.position.set(n*x*Math.cos(angle),roofY+roofH-x*Math.sin(angle)+.095,z);o.rotation.set(Math.PI/2,0,-n*angle);o.updateMatrix();tiles.setMatrixAt(i,o.matrix);tiles.setColorAt(i,new T.Color().setHSL(.055+rnd()*.025,.22+rnd()*.15,.78+rnd()*.11));i++}tiles.count=i;tiles.castShadow=true;tiles.receiveShadow=true;p.add(tiles);}
box(p,M.brick,-w*.22,h+.86,-depth*.7,.62,1.4,.62);box(p,M.stone,-w*.22,h+1.53,-depth*.7,.8,.15,.8);
const boardBg=kind==='studio'?'#643d32':kind==='records'?'#254536':'#314c3b';box(p,M.darkWood,0,3.30,.38,w*.69,.56,.13);placard(p,opts.sign,0,3.30,.458,w*.66,.50,boardBg,'#e5cb9a','bold 118px Georgia');
for(let n of [-1,1])lantern(p,n*w*.42,2.55,.44,true);
if(kind==='records'||kind==='news')awning(p,0,2.93,.40,w*.91,1.18,kind==='records'?0x4b5240:0x355b47);
if(kind==='studio'){const on=placard(p,'ON AIR',0,2.45,.44,.67,.26,'#6b2120','#fff0d0','bold 130px Arial',false);on.material.emissive=new T.Color(0x9e251c);on.material.emissiveIntensity=.75;point(p,0xef924b,11,[0,2.4,.65],3)}
box(p,M.stone,0,.08,.43,w+.24,.16,.86);contact(p,0,.7,w,2);
for(let n of [-1,1]){const gutter=beam(p,M.metal,[n*(w/2-.10),h-.05,.30],[n*(w/2-.10),.12,.30],.042);beam(p,M.metal,[n*(w/2-.1),.13,.3],[n*(w/2-.1),.10,.65],.045)}
return p}
function backdrop(p,x,z,w,h,clr){const g=rootOf(p,x,0,z),wall=pbr('plaster',clr,1,0,.6);box(g,wall,0,h/2,0,w,h,5.6);for(let i=0;i<Math.floor(h/2.5);i++){for(let j=0;j<Math.floor(w/2.3);j++)realWindow(g,-w/2+1.3+j*2.2,1.55+i*2.5,2.84,.85,1.4,0x59644c)}box(g,M.roof,0,h+.20,0,w+.30,.4,5.9);return g}
function piazza(){const s=setupScene(true);const solar=sunlight(s,[-23,10.5,13],[0,0,-4],5.0,23);s.userData.sun=solar;s.environmentIntensity=.85;
const geo=new T.PlaneGeometry(66,50,180,140);for(let i=0;i<geo.attributes.uv.count;i++)geo.attributes.uv.setXY(i,geo.attributes.uv.getX(i)*33,geo.attributes.uv.getY(i)*25);const gmat=M.pave.clone();if(textures.paving.height){gmat.displacementMap=textures.paving.height;gmat.displacementScale=.058;gmat.displacementBias=-.019;gmat.onBeforeCompile=M.pave.onBeforeCompile;gmat.customProgramCacheKey=M.pave.customProgramCacheKey}const ground=obj(s,geo,gmat,0,-.025,-3,false);ground.rotation.x=-Math.PI/2;
for(let x=-13;x<=13;x+=2.6){box(s,M.stone,x,.015,8.0,2.48,.03,.13,false)}
const studio=facade(s,{kind:'studio',x:-8.1,z:-5.5,w:7.7,h:8.6,color:0xd9b7a3,shutter:0x5b5946,sign:'STUDIO AGORÀ',rows:2});const records=facade(s,{kind:'records',x:.1,z:-6.4,w:8.3,h:9.55,color:0xe9c999,shutter:0x434e40,sign:'IL RUMORE',rows:2});const edicola=facade(s,{kind:'news',x:8.25,z:-5.1,w:7.6,h:7.7,color:0xd1c2a3,shutter:0x4e5e4d,sign:'L’EDICOLA',rows:2});
for(let i=0;i<5;i++){backdrop(s,-20.3+i*8.6,-15.5,8,7.3+rnd()*3,[0xc5af95,0xc0a895,0xd1c0a3][i%3])}
const left=backdrop(s,-16.3,-4.5,12,8.2,0xc5ad92);left.rotation.y=Math.PI/2;const right=backdrop(s,17.1,-13.1,8,7.4,0xe2c39a);right.rotation.y=-Math.PI/2;
for(let x of [-11.6,-4.2,4.2,11.8]){plant(s,x,-3.9,.92);lantern(s,x,0,3.4,false)}
if(!scanned(s,'terracotta',-10.65,0,1.15,3.8,.7))palm(s,-10.65,1.15,5.6);if(!scanned(s,'terracotta',10.8,0,1.35,3.25,2.4))palm(s,10.8,1.35,5.9);
scanned(s,'terracotta',-4.9,0,8.35,2.8,.2);scanned(s,'terracotta',10.3,0,8.9,2.15,2.7);
scanned(s,'door',-13.6,0,-7.2,2.75,Math.PI/2);
for(let i=0;i<3;i++){const x=-10.2+i*9.5; const step=box(s,M.stone,x,.045,-3.18,5.3,.13,.8,true,.8);}
// Side portico columns cast real long shadows on the stone pavement.
for(let i=0;i<3;i++){const z=9.8-i*4.4;box(s,M.stone,-13.1,.19,z,.92,.38,.92,true,.8);cyl(s,M.stone,-13.1,2.05,z,.32,3.5,.28,24);box(s,M.stone,-13.1,3.85,z,.65,.23,.65,true,.6);}
box(s,M.brick,-13.1,4.35,5.4,1.1,.9,11.3,true,1.4);
bench(s,-9.6,5.5,.18);bench(s,11.1,6.2,-.14);for(let x of [-8,8])plant(s,x,6.2,1.15);
for(let i=0;i<9;i++){cyl(s,M.metal,-12.2+i*3.0,.31,12.2,.073,.51,.052);ball(s,M.metal,-12.2+i*3,.59,12.2,.078,.078,.078)}
// Three-legged signs and shallow steps; no fountain or water objects.
for(let x of [-10.2,3.0,10.5]){const a=rootOf(s,x,0,-2.15);a.rotation.y=.12;for(let n of [-1,1])beam(a,M.darkWood,[n*.31,0,-.16],[n*.31,1.02,.08],.034);box(a,M.darkWood,0,.62,.10,.69,.66,.05);placard(a,x<0?'PODCAST':x<6?'VINILI':'ARTICOLI',0,.62,.136,.60,.55,'#252e26','#e1d6b7','bold 98px Georgia')}
let mixer=null;let avatar=null;
if(human){
  const rig=human.scene,parts=[];rig.updateMatrixWorld(true);
  rig.traverse(o=>{if(o.isMesh){const b=new T.Box3().setFromObject(o,true),sz=b.getSize(V(0,0,0));parts.push({o,b,sz});console.log('HUMAN PART',o.name,o.isSkinnedMesh,sz.toArray())}});
  const skin=parts.filter(p=>p.o.isSkinnedMesh&&p.sz.y>.1),chosen=skin.length?skin:parts.filter(p=>p.sz.y>.1&&p.sz.y>p.sz.x*.75);
  const bound=new T.Box3();chosen.forEach(p=>bound.union(p.b));const size=bound.getSize(V(0,0,0)),center=bound.getCenter(V(0,0,0));
  if(chosen.length&&size.y>0&&size.x/size.y<1.6&&size.z/size.y<1.2){
    parts.forEach(p=>{if(!chosen.includes(p)&&Math.max(p.sz.x,p.sz.y,p.sz.z)>size.y*1.1)p.o.visible=false;p.o.castShadow=p.o.visible;p.o.receiveShadow=true});
    const norm=rootOf(s,1.4,0,6.65);norm.rotation.y=Math.PI*.90;const scale=1.79/size.y;rig.scale.setScalar(scale);rig.position.set(-center.x*scale,-bound.min.y*scale,-center.z*scale);norm.add(rig);avatar=norm;
    if(human.animations.length){mixer=new T.AnimationMixer(rig);const clip=human.animations.find(c=>/walk/i.test(c.name))||human.animations[0];mixer.clipAction(clip).play();mixer.update(.32)}
  }else{console.warn('Human dimensions invalid, using temporary reference figure',size.toArray())}
}
if(!avatar){const p=rootOf(s,1.4,0,6.65),shirt=std(0x38483d,.9),denim=std(0x283942,.91),skin=std(0xc6a080,.82),shoes=std(0x30302b,.85);ball(p,shirt,0,1.20,0,.29,.38,.16);for(let n of [-1,1]){beam(p,denim,[n*.13,.90,0],[n*.14,.12,.03],.115);ball(p,shoes,n*.14,.075,-.04,.115,.076,.17);beam(p,shirt,[n*.26,1.40,0],[n*.34,1.05,0],.09);beam(p,skin,[n*.34,1.05,0],[n*.28,.83,.03],.065)}cyl(p,skin,0,1.55,0,.075,.12);ball(p,skin,0,1.71,0,.12,.155,.13);ball(p,std(0x34312b,.8),0,1.80,.025,.12,.085,.12)}
contact(s,1.4,6.65,1.02,1.0);
return {scene:s,position:V(25,27,34),target:V(0,3,-4.5),span:23,mixer,avatar:!!avatar}}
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
float amount=clamp(scatter*mix(.028,.009,isOutdoor)*strength,0.,.12);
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
 if(name==='piazza'){
 for(let [x,z] of [[-12.5,-1.9],[-5.7,-2.8],[5.3,-1.9],[12.5,2.7],[-8.3,6.6]])planterDetail(s,x,z,1.22);
 for(let i=0;i<3;i++){let x=-8.1+i*8.15,z=[-5.5,-6.4,-5.1][i],w=[7.7,8.3,7.6][i],h=[8.6,9.55,7.7][i],g=rootOf(s,x+w/2+.065,0,z-2.8);g.rotation.y=Math.PI/2;for(let j=0;j<2;j++)for(let k=0;k<2;k++)realWindow(g,-1.45+j*2.8,4.75+k*(h-5.1)/2,.12,.88,1.26,[0x656044,0x354e43,0x6b5942][i]);for(let y of [3.4,h-.25])box(g,M.stone,0,y,.07,5.55,.14,.32)}
 for(let i=0;i<6;i++){let x=-10+i*4.2,z=8.5+(i%2)*1.3;const g=rootOf(s,x,0,z);g.rotation.y=(rnd()-.5)*.3;box(g,M.stone,0,.07,0,.75,.14,.8);for(let n=0;n<3;n++)box(g,M.aged,0,.19+n*.12,0,.62,.085,.68);planterDetail(g,0,0,.68)}
 for(let k=0;k<3;k++){let x=-6+k*7,z=-1.85;const g=rootOf(s,x,0,z);for(let i=0;i<4;i++){box(g,M.aged,0,.14+i*.19,0,.8,.15,.57);for(let j=0;j<4;j++)box(g,M.darkWood,-.34+j*.22,.14+i*.19,.30,.055,.15,.025)}}
 s.environmentIntensity=.62;a.span=23.5;
 }else{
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
const builders={piazza,studio:studioRoom,records:recordsRoom,news:newsRoom},cache={};let active=null,composer=null,sao=null,volume=null,frames=0;
const mobile=matchMedia('(pointer:coarse)').matches;
function renderConfig(){const w=stage.clientWidth||1280,h=stage.clientHeight||720;renderer.setSize(w,h,false);const span=active?.span||23;camera.left=-span*w/h/2;camera.right=span*w/h/2;camera.top=span/2;camera.bottom=-span/2;camera.updateProjectionMatrix();if(composer){composer.setSize(w,h);if(sao)sao.setSize(Math.round(w*.65),Math.round(h*.65));}}
new ResizeObserver(renderConfig).observe(stage);
function selectScene(name){
 if(!builders[name])name='piazza';active=cache[name]??(cache[name]=artPass(builders[name](),name));
 camera.zoom=1;camera.position.copy(active.position);controls.target.copy(active.target);
 controls.update();renderer.toneMappingExposure=name==='piazza'?1.02:1.10;camera.updateProjectionMatrix();
 if(composer){for(const pass of composer.passes)pass.dispose?.();composer.dispose();}
 composer=new EffectComposer(renderer);composer.addPass(new RenderPass(active.scene,camera));const rawColor=new SavePass(new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,depthBuffer:false}));composer.addPass(rawColor);
 sao=new SAOPass(active.scene,camera,new T.Vector2(768,432));Object.assign(sao.params,{saoBias:.50,saoIntensity:.21,saoScale:1.85,saoKernelRadius:26,saoMinResolution:0,saoBlur:true,saoBlurRadius:4,saoBlurStdDev:2.0,saoBlurDepthCutoff:.012});composer.addPass(sao);
 volume=new ShaderPass(volumeShader);const u=volume.uniforms;u.isOutdoor.value=name==='piazza'?1:0;u.strength.value=mobile?.65:1;
 if(sao.normalRenderTarget?.depthTexture){u.tDepth.value=sao.normalRenderTarget.depthTexture;u.tOriginal.value=rawColor.renderTarget.texture;composer.addPass(volume);}else{console.warn('SAO depth unavailable');volume.dispose();volume=null;}
 if(active.scene.userData.cone&&volume){const c=active.scene.userData.cone;u.lightSource.value.copy(c.source);u.lightAxis.value.copy(c.target.clone().sub(c.source).normalize());u.coneWidth.value=c.radius;}
 const bloom=new UnrealBloomPass(new T.Vector2(640,360),.045,.24,2.1);if(!mobile)composer.addPass(bloom);else bloom.dispose();
 composer.addPass(new OutputPass());renderConfig();document.querySelectorAll('[data-scene]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.scene===name)));
 frames=0;window.__ready=false;window.__scene=name;window.__metadata={camera:'orthographic',materialSource:'procedural',hdri:'floating-point procedural',textures:Object.keys(textures),heightMaps:Object.keys(textures).filter(k=>textures[k].height),models:Object.keys(proModels),human:!!human,plant:!!plantModel,ao:'SAO',volumetric:!!volume,covers:Object.fromEntries(Object.entries(coverMaps).map(([k,v])=>[k,v.filter(Boolean).length]))};
}
document.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>selectScene(b.dataset.scene));selectScene(params.get('scene')||'piazza');$('#status').hidden=true;
function tick(){if(!active)return;controls.update();camera.updateMatrixWorld();if(!clean&&active.mixer)active.mixer.update(.016);
 if(volume){const u=volume.uniforms;u.invProj.value.copy(camera.projectionMatrixInverse);u.camWorld.value.copy(camera.matrixWorld);const sun=active.scene.userData.sun;
 if(sun){if(!sun.shadow.map){renderer.render(active.scene,camera);}u.tShadow.value=sun.shadow.map?.texture||null;u.sunMatrix.value.copy(sun.shadow.matrix);u.sunDir.value.copy(sun.position.clone().sub(sun.target.position).normalize());} }
 composer.render();if(clean){renderer.getContext().finish();window.__ready=true;return;}if(++frames===3)window.__ready=true;requestAnimationFrame(tick);
}
tick();
