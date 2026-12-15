import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {Server} from 'node:http';

test('preview defaults to loopback without claiming the standard local port',async t=>{
 delete process.env.PORT;delete process.env.HOST;
 const actualListen=Server.prototype.listen;
 let requested;
 t.mock.method(Server.prototype,'listen',function(port,host,callback){
  requested=[port,host];
  return actualListen.call(this,0,host,callback);
 });
 const {server}=await import('./server.mjs');
 try{
  if(!server.listening)await once(server,'listening',{signal:AbortSignal.timeout(2500)});
  assert.deepEqual(requested,[4186,'127.0.0.1']);
  assert.equal(server.address().address,'127.0.0.1');
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/',{signal:AbortSignal.timeout(2500)});
  assert.equal(response.status,200);
  assert.match(await response.text(),/Persona Forge/);
 }finally{await new Promise((res,rej)=>server.close(err=>err?rej(err):res()));}
});
