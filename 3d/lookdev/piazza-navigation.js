/* World-space navigation. Colliders match the V4 courtyard furniture and buildings. */
(function(){
 const bounds={minX:-13.36,maxX:15.10,minZ:-4.90,maxZ:12.10},radius=.24,step=.24;
 const circles=[
 [-11.65,1.72,.82],[16,4.75,.82],
 ...[[-12.6,-2.75,1],[-9.5,-3.3,.83],[-5.7,-2.9,1.09],[-2.8,-4,.76],[4.4,-3.1,1.08],[7.1,-3,.81],[11.7,-3.1,.94],[-9.65,6.3,1.1],[10.8,7.25,1],[-5.3,10.85,.88],[6.1,11,.88]].map(([x,z,k])=>[x,z,.44*k]),
 ...[-11.4,-4.1,4,11.7].map(x=>[x,3.8,.26]),
 ...[9.6,5.2,.8].map(z=>[-14.15,z,.55]),
 ...Array.from({length:9},(_,i)=>[-12.2+i*3,12.5,.10])
 ];
 const boxes=[
 [-8.1,-8.25,3.85,3.16,0],[.1,-9.15,4.15,3.16,0],[8.25,-7.85,3.80,3.16,0],
 [-9.6,5.7,1.02,.37,.18],[11.1,6.2,1.02,.37,-.14],
 ...[-10.2,3,10.5].map(x=>[x,-2.11,.42,.34,.12])
 ];
 const destinations=[{id:'studio',title:'Studio Agorà',x:-8.1,z:-4.24,sign:[-8.1,3.30,-5.5+.565,7.7*.72,.53]},{id:'records',title:'Il Rumore',x:.1,z:-4.28,sign:[.1,3.3,-6.4+.565,8.3*.72,.53]},{id:'news',title:'L’Edicola',x:8.25,z:-3.94,sign:[8.25,3.30,-5.1+.565,7.6*.72,.53]}];
 const terrain=(x,z)=>z>=-5.43&&z<-3.53&&Math.abs(x)<12.5?.15:.04;
 function model(project){
 function valid(x,z){
  if(x<bounds.minX+radius||x>bounds.maxX-radius||z<bounds.minZ+radius||z>bounds.maxZ-radius)return false;
  const [u,v]=project(x,terrain(x,z),z);if(u<90||u>3750||v<200||v>2100)return false;
  for(const [a,b,r] of circles)if(Math.hypot(x-a,z-b)<r+radius)return false;
  for(const [a,b,w,d,yaw] of boxes){const dx=x-a,dz=z-b,c=Math.cos(yaw),s=Math.sin(yaw),u=dx*c-dz*s,v=dx*s+dz*c;if(Math.hypot(Math.max(0,Math.abs(u)-w),Math.max(0,Math.abs(v)-d))<radius)return false;}
  return true;
 }
 function safeSegment(a,b){const l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/.08));for(let i=0;i<=n;i++){const t=i/n;if(!valid(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}return true}
 const nx=Math.floor((bounds.maxX-bounds.minX)/step)+1,nz=Math.floor((bounds.maxZ-bounds.minZ)/step)+1,nn=nx*nz;
 const points=Array.from({length:nn},(_,i)=>({x:bounds.minX+(i%nx)*step,z:bounds.minZ+Math.floor(i/nx)*step}));
 const pass=points.map(p=>valid(p.x,p.z));
 function closest(p,limit=Infinity){let id=-1,best=limit;for(let i=0;i<nn;i++)if(pass[i]){const d=Math.hypot(points[i].x-p.x,points[i].z-p.z);if(d<best){best=d;id=i}}return id}
 function path(a,b,limit=1.2){
  if(valid(b.x,b.z)&&safeSegment(a,b))return [a,b];
  const start=closest(a,.75),goal=closest(b,limit);if(start<0||goal<0)return [];
  const cost=new Float64Array(nn).fill(Infinity),pre=new Int32Array(nn).fill(-1),closed=new Uint8Array(nn),heap=[];const h=i=>Math.hypot(points[goal].x-points[i].x,points[goal].z-points[i].z);
  function push(i,f){let j=heap.length;heap.push([i,f]);while(j){let p=(j-1)>>1;if(heap[p][1]<=f)break;heap[j]=heap[p];j=p;heap[j]=[i,f]}}
  function pop(){const a=heap[0],last=heap.pop();if(heap.length){let j=0;heap[0]=last;while(2*j+1<heap.length){let k=2*j+1;if(k+1<heap.length&&heap[k+1][1]<heap[k][1])k++;if(heap[j][1]<=heap[k][1])break;[heap[j],heap[k]]=[heap[k],heap[j]];j=k}}return a[0]}
  cost[start]=0;push(start,h(start));
  while(heap.length){const i=pop();if(closed[i])continue;if(i===goal)break;closed[i]=1;const ix=i%nx,iz=Math.floor(i/nx);
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const x=ix+dx,z=iz+dz,j=z*nx+x;if(x<0||x>=nx||z<0||z>=nz||!pass[j]||closed[j]||!safeSegment(points[i],points[j]))continue;const c=cost[i]+Math.hypot(dx,dz)*step;if(c<cost[j]){cost[j]=c;pre[j]=i;push(j,c+h(j));}}
  }
  if(goal!==start&&pre[goal]<0)return [];
  const p=[];for(let i=goal;i>=0;i=pre[i]){p.push(points[i]);if(i===start)break;}p.reverse();if(!safeSegment(a,p[0]))return [];p.unshift(a);if(valid(b.x,b.z)&&safeSegment(p.at(-1),b))p.push(b);
  const smooth=[a];let k=0;while(k<p.length-1){let j=p.length-1;while(j>k+1&&!safeSegment(p[k],p[j]))j--;if(!safeSegment(p[k],p[j]))return [];smooth.push(p[j]);k=j;}return smooth;
 }
 return {valid,safeSegment,path,closest,points,terrain,destinations,circles,boxes};
 }
 window.AgoraNavigation={model,terrain,destinations};
})();
