import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHumanRenderer} from './src/human-renderer.ts';
test('corrupt model bytes retain the asset-load error rather than starting rendering',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async input=>{
   const url=typeof input==='string'?input:input.url??input.href;
   calls.push(url);
   if(url.startsWith('data:'))return new Response('not glTF',{status:200});
   return {ok:true,url:'http://127.0.0.1/assets/human/manifest.json',json:async()=>({model:'data:model/gltf+json,not%20glTF'})};
 });
 if(typeof globalThis.ProgressEvent==='undefined'){globalThis.ProgressEvent=class{constructor(type){this.type=type}};t.after(()=>{delete globalThis.ProgressEvent})}
 const canvas={dataset:{},getContext(type){return type==='2d'?{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}}:null}};
 await assert.rejects(createHumanRenderer(canvas),/The human model could not be loaded/);
 assert.equal(calls.length,2);
 assert.match(calls[0],/manifest\.json$/);
 assert.match(calls[1],/^data:model\/gltf\+json,/);
});
