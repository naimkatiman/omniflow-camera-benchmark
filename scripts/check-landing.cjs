const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../public');
const version = /name=\x22omniflow-version\x22 content=\x22(\d+)\x22/.exec(fs.readFileSync(path.join(root,'index.html'),'utf8'))[1];
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'omniflow-v'+version+'-'));
fs.mkdirSync(out,{recursive:true});
const mime = {'.js':'application/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg'};
const server = http.createServer((req,res)=>{
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  for(const [name,width,height] of [['desktop',1440,900],['phone',390,844],['fallback',320,568]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:name==='fallback'?'reduce':'no-preference'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   if(name==='fallback') await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args)};});
   await page.goto(base,{waitUntil:'networkidle'});
   assert.equal(await page.locator('meta[name="omniflow-version"]').getAttribute('content'),version);
   assert.equal(await page.locator('#waiting').innerText(),'9');
   assert.equal(await page.locator('#lanes').innerText(),'1');
   const expected=name==='fallback'?'fallback':'ready';
   await page.waitForFunction(expected=>document.body.dataset.render===expected,expected,{timeout:8000});
   const bounds=await page.locator('#action').boundingBox();
   assert(bounds && bounds.width>35 && bounds.height>=40,'visible action');
   if(name!=='fallback')assert(bounds.y>=0 && bounds.y+bounds.height<=height,'Action below first screen: '+JSON.stringify(bounds));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
   await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:88,animations:'disabled'});
   await page.locator('#action').focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.body.dataset.stage==='2' && document.getElementById('lanes').textContent==='2');
   assert.equal(await page.locator('#waiting').innerText(),'3');
   // After the lane decision the primary is the way into the store twin; replay has its own button.
   assert.equal(await page.locator('#enter').getAttribute('href'),'https://omniflow.m-naim.workers.dev/');
   assert.equal((await page.locator('#enter').innerText()).trim(),'Enter the store');
   assert(await page.locator('#enter').isVisible() && await page.locator('#action').isHidden(),'one primary after the decision');
   if(name==='phone') await page.screenshot({path:path.join(out,'response.jpg'),type:'jpeg',quality:86,animations:'disabled'});
   await page.locator('#replay').click();await page.waitForFunction(()=>document.body.dataset.stage==='1');
   assert.equal(await page.locator('#waiting').innerText(),'9');assert.deepEqual(errors,[]);
   console.log(name+' passed, action bottom '+Math.round(bounds.y+bounds.height)+'/'+height);
   await page.close();
  }
  const page=await browser.newPage();
  await page.goto(base+'/console.html');await page.locator('#rush').click();await page.locator('#respond').click();assert.equal(await page.locator('#lanes-count').innerText(),'2');
  // The footage credit stays on screen; where and when the clip was filmed sits in the info sheet.
  await page.goto(base+'/benchmark.html');assert((await page.locator('body').innerText()).includes('EC Funded CAVIAR project'),'visible footage credit');
  assert((await page.locator('body').textContent()).includes('Lisbon'),'filming place in the page');
  console.log('VERSION '+version+' PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
