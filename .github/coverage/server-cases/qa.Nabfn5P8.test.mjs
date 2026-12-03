import {test} from 'node:test';
import A from 'node:assert/strict';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
test('QA preview accepts only valid fixture formats and records exact saved bytes',async()=>{
 process.env.PORT='0';process.env.HOST='127.0.0.1';
 process.argv.push('--qa-exports');
 const {server}=await import('./server.mjs');
 try{
 if(!server.listening)await once(server,'listening',{signal:AbortSignal.timeout(2000)});
 const origin='http://127.0.0.1:'+server.address().port;
 const send=(route,body)=>fetch(origin+route,{method:'POST',headers:{origin},body,signal:AbortSignal.timeout(2500)});
 const exp='/__qa/export/skirt-neutral.glb',js='/__qa/capture/skirt-report.json',png='/__qa/capture/skirt-comparison.png';
 const json=Buffer.from('{"asset":{"version":"2.0"}}  ');
 const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 const hdr=Buffer.alloc(20);hdr.write('glTF');hdr.writeUInt32LE(2,4);hdr.writeUInt32LE(20+padded.length,8);hdr.writeUInt32LE(padded.length,12);hdr.write('JSON',16);
 const glb=Buffer.concat([hdr,padded]);
 for(const invalid of [Buffer.alloc(12),Buffer.concat([Buffer.from('nope'),glb.subarray(4)]),Buffer.from(glb).fill(1,4,5),glb.subarray(0,-1)]){
   const r=await send(exp,invalid);A.equal(r.status,400);A.equal(await r.text(),'Invalid GLB');
 }
 for(const body of ['null','[]','22','{"oops"',Buffer.from([0x7b,0xff])]){
   const r=await send(js,body);A.equal(r.status,400);A.equal(await r.text(),'Expected JSON object');
 }
 const bad=await send(png,'not a PNG');A.equal(bad.status,400);A.equal(await bad.text(),'Expected PNG signature');
 await A.rejects(readdir('artifacts'),{code:'ENOENT'});
 const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+7JbYAAAAASUVORK5CYII=','base64');
 for(const [route,bytes] of [[exp,glb],[js,Buffer.from('{"fixture":true}')],[png,tiny]]){
  const r=await send(route,bytes);A.equal(r.status,201);
  const name=route.split('/').at(-1);A.deepEqual(await r.json(),{name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  A.deepEqual(await readFile('artifacts/'+name),bytes);
 }
 } finally {await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
});
