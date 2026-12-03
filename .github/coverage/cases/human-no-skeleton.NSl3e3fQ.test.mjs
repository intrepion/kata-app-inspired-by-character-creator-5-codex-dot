import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHumanRenderer} from './src/human-renderer.ts';
test('a valid glTF without the editable skeleton is rejected rather than shown as an editable character',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async(input,...init)=>{
   const u=typeof input==='string'?input:input.url??input.href;
   if(u.startsWith('data:'))return new Response(decodeURIComponent(u.split(',')[1]),{status:200});
   const model='data:model/gltf+json,'+encodeURIComponent(JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[]}],scene:0}));
   calls.push(u);
   return {ok:true,url:'http://127.0.0.1/assets/human/manifest.json',json:async()=>({model})};
 });
 if(typeof globalThis.ProgressEvent==='undefined'){globalThis.ProgressEvent=class{constructor(type){this.type=type}};t.after(()=>{delete globalThis.ProgressEvent})}
 const canvas={dataset:{},getContext(type){return type==='2d'?{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}}:null}};
 await assert.rejects(createHumanRenderer(canvas),/missing its editable skin and skeleton/);
 assert.equal(calls.length,1);
});
