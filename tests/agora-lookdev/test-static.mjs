import { chromium } from 'playwright';
import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage({viewport:{width:1600,height:900}});let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve('static-preview/index.html')).href);
 for(const name of (process.env.AGORA_SCENES||'piazza,studio,records,news').split(',')){
  await page.locator('[data-scene="'+name+'"]').click();
  await page.waitForFunction(()=>document.querySelector('#art').complete&&document.querySelector('#art').naturalWidth===3840);
  assert.equal(await page.evaluate(()=>window.__staticViewer.scene),name);
  assert.equal(await page.evaluate(()=>window.__staticViewer.zoom),1);
  await page.locator('#plus').click();assert.ok(await page.evaluate(()=>window.__staticViewer.zoom>1));
  const transform=await page.locator('#art').evaluate(el=>el.style.transform);
  await page.mouse.move(800,450);await page.mouse.down();await page.mouse.move(1100,600,{steps:5});await page.mouse.up();
  assert.equal(await page.locator('#art').evaluate(el=>el.style.transform),transform);
  await page.locator('#zoom-reset').click();assert.equal(await page.evaluate(()=>window.__staticViewer.zoom),1);
  assert.equal(await page.locator('canvas').count(),0);
 }
 assert.deepEqual(errors,[]);console.log('PASS: immagini 3840x2160; file locale, solo zoom, nessuna rotazione/canvas/WebGL.');
}finally{await browser.close()}