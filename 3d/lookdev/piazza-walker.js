// Original, articulated visitor. Model and animation authored for this project.
// Only the prerender tool needs WebGL; the viewer uses color/depth sprite sheets.
export function makeWalker(T){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const mat=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const jacket=mat(0x405e60),denim=mat(0x77705a),skin=mat(0xc69b78,.72),hair=mat(0x3c3128),shirt=mat(0xd0c2a8),shoe=mat(0x3c3832),sole=mat(0x80766b),seam=mat(0x31474a),belt=mat(0x57483a),button=mat(0xab9977,.58);
 const sphere=new T.SphereGeometry(1,24,16),unit=new T.CylinderGeometry(1,1,1,20,1),v=(x,y,z)=>new T.Vector3(x,y,z);
 function mesh(parent,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function ell(p,m,x,y,z,a,b,c){const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o}
 function bx(p,m,x,y,z,a,b,c){return mesh(p,new T.BoxGeometry(a,b,c),m,x,y,z)}
 function segment(p,m,a,b,r1,r2){const g=new T.CylinderGeometry(r2,r1,1,18,1);const o=mesh(p,g,m);place(o,a,b);return o}
 function place(o,a,b){o.position.copy(a).add(b).multiplyScalar(.5);o.scale.y=a.distanceTo(b);o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize())}
 // Tailored, rounded torso rather than a primitive block: stacked elliptical sections.
 const rings=[[.92,.166,.11],[1.02,.185,.126],[1.13,.185,.118],[1.29,.21,.115],[1.43,.234,.106],[1.50,.198,.087],[1.54,.088,.071]];
 const pos=[],uv=[],idx=[],N=28;
 rings.forEach(([y,x,z],i)=>{for(let j=0;j<=N;j++){let a=j/N*2*Math.PI;pos.push(Math.sin(a)*x,y,Math.cos(a)*z+.012);uv.push(j/N,i/(rings.length-1))}});
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){let a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1)}
 const torso=new T.BufferGeometry();torso.setAttribute('position',new T.Float32BufferAttribute(pos,3));torso.setAttribute('uv',new T.Float32BufferAttribute(uv,2));torso.setIndex(idx);torso.computeVertexNormals();jacket.side=T.DoubleSide;mesh(body,torso,jacket);
 ell(body,denim,0,.96,0,.177,.14,.114);
 bx(body,belt,0,.985,.109,.30,.028,.022);bx(body,button,0,.985,.125,.044,.032,.014);
 ell(body,shirt,0,1.445,.104,.081,.090,.018);
 for(let n of [-1,1]){const l=bx(body,seam,n*.062,1.403,.121,.052,.20,.012);l.rotation.z=n*.18;bx(body,seam,n*.113,1.19,.126,.112,.025,.014);}
 for(let i=0;i<5;i++)ell(body,button,.008,1.075+.058*i,.137,.009,.009,.005);
 const neck=ell(body,skin,0,1.555,.015,.066,.080,.063);
 const head=new T.Group();head.position.set(0,1.669,.019);body.add(head);
 ell(head,skin,0,0,0,.107,.136,.099);ell(head,skin,0,-.074,.039,.084,.067,.067);
 ell(head,skin,0,-.007,.102,.018,.033,.026);
 for(let n of [-1,1]){ell(head,skin,n*.109,-.008,-.008,.022,.042,.026);ell(head,hair,n*.043,.019,.092,.012,.008,.006);ell(head,hair,n*.043,.040,.093,.025,.006,.003)}
 ell(head,hair,0,.080,-.008,.111,.073,.103);ell(head,hair,0,.025,-.068,.103,.098,.050);
 ell(head,mat(0x9d715d),0,-.049,.101,.027,.005,.005);
 const legs=[],arms=[];
 for(let n of [-1,1]){
  const hip=v(n*.101,.98,0),knee=v(n*.109,.55,.045),ankle=v(n*.11,.11,0);
  const thigh=segment(root,denim,hip,knee,.091,.072),shin=segment(root,denim,knee,ankle,.071,.051),joint=ell(root,denim,...knee.toArray(),.071,.070,.075);
  const foot=new T.Group();root.add(foot);ell(foot,shoe,0,.064,.053,.071,.062,.141);ell(foot,sole,0,.025,.056,.073,.024,.143);ell(foot,shoe,0,.095,-.025,.060,.069,.069);
  legs.push({n,thigh,shin,joint,foot});
  const shoulder=v(n*.219,1.435,.005),elbow=v(n*.252,1.159,.008),hand=v(n*.242,.935,.035);
  const upper=segment(root,jacket,shoulder,elbow,.075,.058),fore=segment(root,jacket,elbow,hand,.057,.044),cap=ell(root,jacket,...shoulder.toArray(),.077,.080,.081),el=ell(root,jacket,...elbow.toArray(),.057,.059,.059),palm=ell(root,skin,...hand.toArray(),.043,.078,.037);
  arms.push({n,upper,fore,cap,el,palm});
 }
 function pose(direction,frame){root.rotation.y=direction*Math.PI/4;const walking=frame>0,t=(frame-1)/8*2*Math.PI,bob=walking?.019*Math.cos(2*t):0;body.position.y=bob;body.rotation.y=walking?.045*Math.cos(t):0;head.rotation.y=walking?-.035*Math.cos(t):0;
 for(const {n,thigh,shin,joint,foot} of legs){const a=t+(n===1?Math.PI:0),stride=walking?.26*Math.sin(a):0,lift=walking?.135*Math.max(0,Math.cos(a)):0;
  const hip=v(n*.10,.97+bob,0),ankle=v(n*.111,.10+lift,stride),D=ankle.clone().sub(hip),d=D.length(),mid=hip.clone().add(ankle).multiplyScalar(.5),bend=Math.sqrt(Math.max(.003,.45*.45-d*d/4));const forward=v(0,D.z,-D.y).normalize();const knee=mid.addScaledVector(forward,bend);
  place(thigh,hip,knee);place(shin,knee,ankle);joint.position.copy(knee);foot.position.set(ankle.x,lift,stride);foot.rotation.x=walking?-.13*Math.max(0,Math.cos(a)):.0;
 }
 for(const {n,upper,fore,cap,el,palm} of arms){const a=t+(n===1?Math.PI:0),swing=walking?-.19*Math.sin(a):0;const sh=v(n*.218,1.425+bob,0),e=v(n*.255,1.157+bob,swing*.58),h=v(n*.244,.952+bob,swing+.045);place(upper,sh,e);place(fore,e,h);cap.position.copy(sh);el.position.copy(e);palm.position.copy(h).add(v(0,-.034,.009));}
 root.updateMatrixWorld(true);
 }
 pose(0,0);return {root,pose};
}

export async function exportWalkerAssets(T,renderer,scene,cam,env,factory){
 const W=3840,H=2160, DW=1920,DH=1080,SW=160,SH=224,AX=80,AY=184,ppu=H/(cam.top-cam.bottom);
 cam.updateMatrixWorld(true);
 const project=(x,y,z,c=cam)=>{const a=new T.Vector3(x,y,z).project(c);return [(a.x+1)*W/2,(1-a.y)*H/2,(a.z+1)/2]};
 const O=project(0,0,0),X=project(1,0,0).map((a,i)=>a-O[i]),Y=project(0,1,0).map((a,i)=>a-O[i]),Z=project(0,0,1).map((a,i)=>a-O[i]);
 const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const depthMat=new T.ShaderMaterial({toneMapped:false,side:T.DoubleSide,vertexShader:`void main(){vec4 p=vec4(position,1.0); #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*p;}`.replace('; #ifdef',';\n#ifdef'),fragmentShader:`void main(){float v=floor(clamp(gl_FragCoord.z,0.,1.)*65535.+.5);gl_FragColor=vec4(floor(v/256.)/255.,mod(v,256.)/255.,0.,1.);}`});
 function depth(sc,c,w,h){
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:true,stencilBuffer:false,type:T.UnsignedByteType});const bg=sc.background;sc.background=null;const old=sc.overrideMaterial;sc.overrideMaterial=depthMat;
  const oldColor=renderer.getClearColor(new T.Color()),oldAlpha=renderer.getClearAlpha(),oldTarget=renderer.getRenderTarget();renderer.setClearColor(0xffff00,1);renderer.setRenderTarget(target);renderer.clear();renderer.render(sc,c);
  const raw=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,raw);renderer.setRenderTarget(oldTarget);renderer.setClearColor(oldColor,oldAlpha);sc.background=bg;sc.overrideMaterial=old;target.dispose();const canvas=cv(w,h),cx=canvas.getContext('2d'),im=cx.createImageData(w,h);
  for(let y=0;y<h;y++)im.data.set(raw.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);return canvas;
 }
 const dep=depth(scene,cam,DW,DH).toDataURL('image/png');
 // Sprite lighting mirrors the original Mediterranean HDRI, sun direction and color.
 const ss=new T.Scene();ss.environment=env;ss.environmentIntensity=.76;const hemi=new T.HemisphereLight(0x9ab8e2,0x94715a,.33);ss.add(hemi);
 const sun=scene.userData.sun,offset=sun.position.clone().sub(sun.target.position),sl=new T.DirectionalLight(sun.color,sun.intensity);sl.position.copy(offset);ss.add(sl,sl.target);sl.castShadow=true;sl.shadow.mapSize.set(1024,1024);Object.assign(sl.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.2,far:90});sl.shadow.normalBias=.008;sl.shadow.bias=-.00015;sl.shadow.radius=2;
 const model=factory(T);ss.add(model.root);
 const spriteCam=new T.OrthographicCamera(-SW/2/ppu,SW/2/ppu,SH/2/ppu,-SH/2/ppu,cam.near,cam.far);
 const up=new T.Vector3(0,1,0).applyQuaternion(cam.quaternion),back=new T.Vector3(0,0,1).applyQuaternion(cam.quaternion);
 spriteCam.quaternion.copy(cam.quaternion);spriteCam.position.copy(back.multiplyScalar(55)).addScaledVector(up,(AY-SH/2)/ppu);spriteCam.updateMatrixWorld(true);spriteCam.updateProjectionMatrix();const fdepth=(new T.Vector3().project(spriteCam).z+1)/2;
 const color=cv(SW*9,SH*8),cd=color.getContext('2d'),depthAtlas=cv(SW*9,SH*8),dd=depthAtlas.getContext('2d');
 renderer.setSize(SW,SH,false);renderer.setClearColor(0x000000,0);
 for(let d=0;d<8;d++)for(let f=0;f<9;f++){model.pose(d,f);renderer.setRenderTarget(null);renderer.clear();renderer.render(ss,spriteCam);renderer.getContext().finish();cd.drawImage(renderer.domElement,f*SW,d*SH);dd.drawImage(depth(ss,spriteCam,SW,SH),f*SW,d*SH);}
 renderer.setSize(W,H,false);depthMat.dispose();
 // Static depth and per-frame depth permit true foreground occlusion in a 2D canvas.
 return {version:5,projection:{origin:O,x:X,y:Y,z:Z},shadow:[-offset.x/offset.y,-offset.z/offset.y],sprite:{w:SW,h:SH,ax:AX,ay:AY,footDepth:fdepth},depthSize:[DW,DH],backgroundDepth:dep,colors:color.toDataURL('image/png'),spriteDepth:depthAtlas.toDataURL('image/png')};
}
