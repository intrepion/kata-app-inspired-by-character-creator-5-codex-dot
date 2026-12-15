import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';

test('ordinary requests serve the exact app and preserve HEAD metadata', async ()=>{
  process.env.PORT='0';
  process.env.HOST='127.0.0.1';
  const {server}=await import('./server.mjs');
  try{
    if(!server.listening)await once(server,'listening',{signal:AbortSignal.timeout(2500)});
    const base='http://127.0.0.1:'+server.address().port;
    const get=(route,options)=>fetch(base+route,{...options,signal:AbortSignal.timeout(2000)});
    for(const [route,file,type] of [['/','index.html','text/html'],['/src/model.js','src/model.js','text/javascript']]){
      const r=await get(route);
      assert.equal(r.status,200);
      assert.ok(r.headers.get('content-type').startsWith(type));
      assert.equal(r.headers.get('cache-control'),'no-store');
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile(file));
      const head=await get(route,{method:'HEAD'});
      assert.equal(head.status,200);
      assert.equal(head.headers.get('content-type'),r.headers.get('content-type'));
      assert.equal((await head.arrayBuffer()).byteLength,0);
    }
    for(const route of ['/.hidden-fixture','/preview%00fixture','/preview%5Cfixture']){
      const invalid=await get(route);assert.equal(invalid.status,404);assert.equal(await invalid.text(),'Not found');
    }
    const absent=await get('/absent-coverage-test.txt');
    assert.equal(absent.status,404);
    assert.equal(await absent.text(),'Not found');
  } finally {
    await new Promise((res,rej)=>server.close(err=>err?rej(err):res()));
  }
});
