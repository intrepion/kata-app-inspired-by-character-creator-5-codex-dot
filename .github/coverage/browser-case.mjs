import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';
import {compile,files} from './loader.mjs';

const [source,output]=process.argv.slice(2);
const stage=resolve('browser');
mkdirSync(stage);
for(const name of ['index.html','styles.css','favicon.svg','server.mjs','package.json','src','assets','vendor']){
 cpSync(join(source,name),join(stage,name),{recursive:true});
}
for(const [url,{name}] of files)if(name.startsWith('src/')){
 writeFileSync(join(stage,name.replace(/\.ts$/,'.js')),compile(url));
}
const child=spawn(process.execPath,['server.mjs','--port','0','--host','127.0.0.1'],
 {cwd:stage,stdio:['ignore','pipe','inherit']});
let browser;
try{
 const port=await new Promise((res,rej)=>{
  const timer=setTimeout(()=>rej(Error('Preview server startup timed out')),5000);
  child.once('error',err=>{clearTimeout(timer);rej(err);});
  child.once('exit',code=>{clearTimeout(timer);rej(Error('Preview exited: '+code));});
  child.stdout.once('data',chunk=>{clearTimeout(timer);const match=/127\.0\.0\.1:(\d+)/.exec(chunk);match?res(match[1]):rej(Error('Preview did not bind loopback'));});
 });
 const origin='http://127.0.0.1:'+port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const maps=[];
 for(const mode of ['webgl','software']){
  const page=await browser.newPage({viewport:{width:960,height:720}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  try{
   await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   if(mode==='software')await page.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...options){return kind==='webgl2'?null:native.call(this,kind,...options);};
   });
   await page.goto(origin+'/');
   await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.mode || document.querySelector('#load-state.error'),undefined,{timeout:60000});
   assert.equal(await page.locator('#stage').getAttribute('data-mode'),mode,await page.locator('#load-state').textContent());
   assert.match(await page.locator('#mesh-count').textContent(),/TRIANGLES/);
   assert.equal(await page.locator('#export').isEnabled(),true);
   const pose=page.locator('[data-pose="wave"]');
   await pose.click();
   assert.equal(await pose.getAttribute('aria-pressed'),'true');
   await page.locator('#focus-face').click();
   assert.equal(await page.locator('#focus-face').getAttribute('aria-pressed'),'true');
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.locator('#focus-body').click();
   assert.equal(await page.locator('#focus-body').getAttribute('aria-pressed'),'true');
   await page.locator('#lowerGarment').selectOption('skirt');
   assert.equal(await page.locator('#skirt-controls').isVisible(),true);
   const name=page.locator('#name');const initialName=await name.inputValue();
   await name.fill('Coverage character');await name.press('Tab');
   assert.equal(await page.locator('#character-title').textContent(),'Coverage character');
   await page.locator('#focus-body').focus();
   await page.keyboard.press('Control+z');
   assert.equal(await page.locator('#character-title').textContent(),initialName);
   await page.keyboard.press('Control+Shift+z');
   assert.equal(await page.locator('#character-title').textContent(),'Coverage character');
   const gettingProject=page.waitForEvent('download');
   await page.locator('#save').click();
   const project=await gettingProject;
   assert.equal(project.suggestedFilename(),'Coverage-character.persona');
   const projectBytes=readFileSync(await project.path());
   const saved=JSON.parse(projectBytes.toString('utf8'));
   assert.deepEqual([saved.name,saved.pose,saved.lowerGarment],['Coverage character','wave','skirt']);
   if(mode==='webgl'){
    await name.fill('Unsaved edit');await name.press('Tab');
    const load=async accept=>{
     const handled=page.waitForEvent('dialog',{timeout:12000}).then(async dialog=>{
      const message=dialog.message();
      await (accept?dialog.accept():dialog.dismiss());
      assert.match(message,/Replace the current character/);
     });
     await Promise.all([handled,page.locator('#file').setInputFiles({
      name:'sample.persona',mimeType:'application/json',buffer:projectBytes,
     })]);
    };
    await load(false);
    assert.equal(await page.locator('#character-title').textContent(),'Unsaved edit');
    await load(true);
    await page.waitForFunction(()=>document.querySelector('#character-title').textContent==='Coverage character');
    assert.equal(await page.locator('#lowerGarment').inputValue(),'skirt');
   }
   const gettingPng=page.waitForEvent('download');
   await page.locator('#snapshot').click();
   const png=await gettingPng;
   assert.equal(png.suggestedFilename(),'Coverage-character.png');
   assert.equal(readFileSync(await png.path()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   if(mode==='webgl'){
    maps.push(await page.evaluate(()=>globalThis.__coverage__));
    // Older manifests can omit the default model filename; browsers may also
    // decline the optional unmasked renderer information extension.
    await page.route(origin+'/assets/human/manifest.json',async route=>{
     const response=await route.fetch();
     const manifest=await response.json();delete manifest.model;
     await route.fulfill({response,json:manifest});
    });
    await page.addInitScript(()=>{
     const native=WebGL2RenderingContext.prototype.getExtension;
     WebGL2RenderingContext.prototype.getExtension=function(name){
      return name==='WEBGL_debug_renderer_info'?null:native.call(this,name);
     };
    });
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.mode==='webgl',undefined,{timeout:60000});
    assert.equal(await page.locator('#character-title').textContent(),'Coverage character');
    assert.match(await page.locator('#status').textContent(),/Project restored/);
    assert.equal(await page.locator('#lowerGarment').inputValue(),'skirt');
   }
   const map=await page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));
    return globalThis.__coverage__;
   });
   assert.deepEqual(errors,[]);
   assert.ok(map?.['src/human-renderer.ts']);
   maps.push(map);
   console.log('Loopback browser verified:',mode);
  }finally{await page.close();}
 }
 for(const [i,map] of maps.entries())writeFileSync(output.replace(/\.json$/,'-'+i+'.json'),JSON.stringify(map));
}finally{
 if(browser)await browser.close();
 if(child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done;}
}
