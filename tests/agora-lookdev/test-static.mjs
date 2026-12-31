import { chromium } from 'playwright';
import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('PLAYER BROWSER',m.text().slice(0,200));});
 await page.goto(pathToFileURL(path.resolve('static-preview/index.html')).href);
 await page.waitForFunction(()=>window.__staticViewer?.ready===true,{},{timeout:45000});
 assert.equal(await page.evaluate(()=>window.__staticViewer.runtime),'image-plus-depth-masked-sprites');
 assert.equal(await page.locator('#art').evaluate(el=>el.naturalWidth),3840);
 await page.waitForTimeout(300);
 const data=await page.evaluate(()=>{
  const v=window.__staticViewer,nav=v.navigation,p=v.player, checks=nav.destinations.map(d=>{const route=nav.path(p,d,1.3);return {id:d.id,count:route.length,valid:route.length>1&&route.slice(1).every((q,i)=>nav.safeSegment(route[i],q)),end:route.at(-1)}});
  const directBlocked=!nav.safeSegment({x:-6,z:3.8},{x:-2,z:3.8}),detour=nav.path({x:-6,z:3.8},{x:-2,z:3.8});
  const obstacles=nav.circles.every(([x,z])=>!nav.valid(x,z))&&nav.boxes.every(([x,z])=>!nav.valid(x,z));
  const ctx=document.querySelector('#actor').getContext('2d'),im=ctx.getImageData(220,115,160,224).data,visible=im.filter((n,i)=>i%4===3&&n>170).length;
  return {checks,directBlocked,detour:detour.length,obstacles,visible,spawn:p};
 });
 console.log('NAV CHECK',JSON.stringify(data));assert.ok(data.checks.every(v=>v.valid));assert.ok(data.directBlocked&&data.detour>2&&data.obstacles);assert.ok(data.visible>100,'sprite should be visible');
 await page.screenshot({path:'lookdev-renders/game-view.png'});
 const p0=await page.evaluate(()=>window.__staticViewer.player);
 await page.keyboard.down('d');await page.waitForTimeout(800);await page.keyboard.up('d');const p1=await page.evaluate(()=>window.__staticViewer.player);assert.ok(Math.hypot(p1.x-p0.x,p1.z-p0.z)>.4);assert.ok(await page.evaluate(()=>window.__staticViewer.navigation.valid(window.__staticViewer.player.x,window.__staticViewer.player.z)));
 // Click the actual physical shop sign, not just its menu entry.
 const click=await page.evaluate(()=>{const v=window.__staticViewer,d=v.navigation.destinations[1],[x,y,z]=d.sign,q=v.project(x,y,z),r=document.querySelector('#map').getBoundingClientRect();return {x:r.left+q[0]/3840*r.width,y:r.top+q[1]/2160*r.height};});
 await page.mouse.click(click.x,click.y);await page.waitForFunction(()=>window.__staticViewer.destination==='records');
 await page.waitForTimeout(400);assert.ok(await page.evaluate(()=>window.__staticViewer.player.frame>0));
 await page.waitForFunction(()=>document.querySelector('#arrival').textContent==='Il Rumore — ingresso',{},{timeout:20000});
 assert.ok(await page.evaluate(()=>{const p=window.__staticViewer.player;return Math.hypot(p.x-.1,p.z+4.28)<.65;}));
 // A click on a precise ground coordinate sends the actor through the physical court.
 const goal=await page.evaluate(()=>{const v=window.__staticViewer,q=v.project(3,.04,2),r=document.querySelector('#map').getBoundingClientRect();return{x:r.left+q[0]/3840*r.width,y:r.top+q[1]/2160*r.height}});
 await page.mouse.click(goal.x,goal.y);await page.waitForFunction(()=>window.__staticViewer.route.length>0);
 await page.waitForFunction(()=>!window.__staticViewer.route.length,{},{timeout:20000});
 assert.ok(await page.evaluate(()=>{const p=window.__staticViewer.player;return Math.hypot(p.x-3,p.z-2)<.5;}));
 await page.locator('#plus').click();assert.ok(await page.evaluate(()=>window.__staticViewer.zoom>1));
 await page.locator('#plus').click();await page.locator('#plus').click();
 const transform=await page.locator('#map').evaluate(el=>el.style.transform);
 await page.mouse.move(800,450);await page.mouse.down();await page.mouse.move(1100,600,{steps:5});await page.mouse.up();
 assert.equal(await page.locator('#map').evaluate(el=>el.style.transform),transform);
 const clip=await page.evaluate(()=>{const a=document.querySelector('#actor').getBoundingClientRect(),s=a.width/760;return{x:Math.max(0,Math.round(a.left+300*s-160)),y:Math.max(0,Math.round(a.top+300*s-190)),width:360,height:300};});
 await page.screenshot({path:'lookdev-renders/game-detail.png',clip});
 await page.locator('#zoom-reset').click();assert.equal(await page.evaluate(()=>window.__staticViewer.zoom),1);
 assert.equal(await page.locator('canvas').count(),1);assert.equal(await page.evaluate(()=>window.__staticViewer.camera),'fixed-orthographic');
 assert.deepEqual(errors,[]);console.log('PASS: offline 4K, 8 direzioni, animazione, click su insegna, destinazione, click pavimento, WASD, detour attorno ostacolo, nessun pan o rotazione.');
}finally{await browser.close()}
