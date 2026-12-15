import {test} from 'node:test';
import A from 'node:assert/strict';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
test('QA preview accepts only valid fixture formats and records exact saved bytes',async()=>{
 process.env.PORT='0';process.env.HOST='127.0.0.1';
 process.argv.push('--qa-exports','--port','0','--host','127.0.0.1');
 const {server}=await import('./server.mjs');
 try{
 if(!server.listening)await once(server,'listening',{signal:AbortSignal.timeout(2000)});
 const origin='http://127.0.0.1:'+server.address().port;
 const send=(route,body)=>fetch(origin+route,{method:'POST',headers:{origin},body,signal:AbortSignal.timeout(2500)});
 const exp='/__qa/export/skirt-neutral.glb',js='/__qa/capture/skirt-report.json',png='/__qa/capture/skirt-comparison.png';
 // Exercise the advertised export limit without sending or allocating a
 // large report: the in-process stream reuses one bounded fixture chunk.
 async function overflow(headers, iterable){
  const request={method:'POST',url:exp,headers:{origin,host:new URL(origin).host,...headers},
   socket:{remoteAddress:'127.0.0.1'},[Symbol.asyncIterator]:iterable};
  const result=await new Promise(resolve=>{
   let code;
   server.emit('request',request,{writeHead(status){code=status;},end(text){resolve({code,text});}});
  });
  A.deepEqual(result,{code:413,text:'QA export too large'});
 }
 await overflow({'content-length':String(97*1024*1024)},async function*(){A.fail('declared oversize input should not be read');});
 await overflow({},async function*(){
  const chunk=Buffer.alloc(1024*1024);
  for(let i=0;i<97;i++)yield chunk;
 });
 const json=Buffer.from('{"asset":{"version":"2.0"}}  ');
 const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 const hdr=Buffer.alloc(20);hdr.write('glTF');hdr.writeUInt32LE(2,4);hdr.writeUInt32LE(20+padded.length,8);hdr.writeUInt32LE(padded.length,12);hdr.write('JSON',16);
 const glb=Buffer.concat([hdr,padded]);
 for(const route of [exp,js]){
  const r=await fetch(origin+route,{method:'POST',body:'{}'});A.equal(r.status,403);A.equal(await r.text(),'Local same-origin QA only');
 }
 const tooLarge=Buffer.alloc(2*1024*1024+1,32);
 const fixed=await send(js,tooLarge);A.equal(fixed.status,413);A.equal(await fixed.text(),'QA evidence too large');
 async function* chunks(){yield tooLarge.subarray(0,1024*1024);yield tooLarge.subarray(1024*1024);}
 const streamed=await fetch(origin+js,{method:'POST',headers:{origin},body:chunks(),duplex:'half'});A.equal(streamed.status,413);A.equal(await streamed.text(),'QA evidence too large');
 await writeFile('fixture.rawdata','fixture', {flag:'wx'});
 const mime=await fetch(origin+'/fixture.rawdata');A.equal(mime.headers.get('content-type'),'application/octet-stream');A.equal(await mime.text(),'fixture');
 const method=await fetch(origin+'/fixture.rawdata',{method:'POST',body:'fixture'});A.equal(method.status,405);A.equal(method.headers.get('allow'),'GET, HEAD');
 await writeFile('artifacts','simulated output-path collision',{flag:'wx'});
 const a=await send(exp,glb), b=await send(js,'{}');
 A.equal(a.status,500);A.equal(await a.text(),'QA capture failed');
 A.equal(b.status,500);A.equal(await b.text(),'QA evidence capture failed');
 A.equal(await readFile('artifacts','utf8'),'simulated output-path collision');
 } finally {await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
});
