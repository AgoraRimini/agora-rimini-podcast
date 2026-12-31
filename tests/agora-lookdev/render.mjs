import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const dir='lookdev-renders';await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-webgl','--ignore-gpu-blocklist']});
const results=[];
try{
for(const [i,view] of (process.env.AGORA_SCENES||'piazza,studio,records,news').split(',').entries()){
 const [name,detail]=view.split(':');
 const page=await browser.newPage({viewport:{width:3840,height:2160},deviceScaleFactor:1});
 let errs=[];page.on('pageerror',e=>{errs.push(e.message);console.error("PAGE ERROR",e.message)});page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log("BROWSER",name,m.type(),m.text().slice(0,1200));if(m.type()==='error'&&/shader error|VALIDATE_STATUS|ERROR: 0:|WebGLProgram/i.test(m.text()))errs.push(m.text().slice(0,1500))});page.on('requestfailed',r=>console.log("REQUEST FAILED",r.url(),r.failure()));
 await page.goto('http://127.0.0.1:4175/?render=1&scene='+name+(detail?'&detail='+detail:''),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__ready===true||window.__error,undefined,{timeout:240000}).catch(e=>{console.error(e.message);throw e});
 const error=await page.evaluate(()=>window.__error);if(error)throw Error(error);
 const metadata=await page.evaluate(()=>window.__metadata);if(name==='piazza'&&(!metadata?.exterior?.individualCoppi||!metadata?.exterior?.meshPaving||metadata.exterior.pines!=='maritime'))throw Error('Metadati piazza incompleti');if(metadata?.camera!=='orthographic')throw Error('Versione non ortografica: '+JSON.stringify(metadata));const file=String(i+1).padStart(2,'0')+'-'+name+(detail?'-'+detail:'')+'.png';await page.screenshot({path:dir+'/'+file,timeout:180000});results.push({name,detail,file,metadata,errors:errs});console.log('RENDER COMPLETED',name,JSON.stringify(metadata));
 if(name==='piazza'){
  const data=await page.evaluate(()=>window.__exportWalker());
  await fs.writeFile(dir+'/game-data.js','window.AGORA_DATA='+JSON.stringify(data)+';\n');
  console.log('WALKER EXPORT',data.version,data.sprite,data.depthSize,data.colors.length,data.backgroundDepth.length);
 }
 await page.close();
}
await fs.writeFile(dir+'/render-report.json',JSON.stringify(results,null,2));
if(results.some(r=>r.errors.length||!r.metadata.volumetric||!r.metadata.heightMaps.length))throw Error('Browser errors in render');
}finally{await browser.close()}
