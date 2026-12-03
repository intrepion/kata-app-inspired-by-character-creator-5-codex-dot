import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from './vendor/three.module.min.js';
import {createHumanRenderer} from './src/human-renderer.ts';

test('valid hair cards reach garment validation after matching joints',async t=>{
 const attrs=[
   {data:new Float32Array([0,0,0,1,0,0,0,1,0]),type:'VEC3',componentType:5126,min:[0,0,0],max:[1,1,0]},
   {data:new Uint16Array(12),type:'VEC4',componentType:5123},
   {data:new Float32Array([1,0,0,0,1,0,0,0,1,0,0,0]),type:'VEC4',componentType:5126}
 ];
 const views=[],accessors=[];let offset=0;
 for(const {data,type,componentType,min,max} of attrs){
   const bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:data.byteLength});
   accessors.push({bufferView,type,componentType,count:3,...(min?{min,max}:{})});offset+=data.byteLength;
 }
 const binary=Buffer.concat(attrs.map(a=>Buffer.from(a.data.buffer)));
 const model={asset:{version:'2.0'},scenes:[{nodes:[0,1,2,3]}],scene:0,nodes:[{name:'HumanBody',mesh:0,skin:0},{name:'pelvis'},{name:'HairCrop',mesh:0,skin:0},{name:'HairStrands',mesh:0}],skins:[{joints:[1]}],meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},material:0}]}],materials:[{name:'Skin'}],buffers:[{byteLength:binary.length,uri:'data:application/octet-stream;base64,'+binary.toString('base64')}],bufferViews:views,accessors};
 const dataFetch=globalThis.fetch, hairRequests=[];
 t.mock.method(globalThis,'fetch',async input=>{
   const u=typeof input==='string'?input:input.url??input.href;
   if(u.startsWith('data:'))return dataFetch(input);
   if(u==='http://127.0.0.1/hair-fixture.glb'){hairRequests.push(u);const hair=structuredClone(model);hair.scenes[0].nodes=[1,2,3];hair.nodes[2].name='HairGroom';hair.nodes[3].name='HairCardRoot';hair.nodes[3].skin=0;return new Response(JSON.stringify(hair),{status:200})}
   return {ok:true,url:'http://127.0.0.1/assets/human/manifest.json',json:async()=>({model:'data:model/gltf+json,'+encodeURIComponent(JSON.stringify(model))})};
 });
 const textures=[];t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{const item=new T.Texture();const entry={url:String(url),disposed:false};item.addEventListener('dispose',()=>{entry.disposed=true});textures.push(entry);return item});
 if(typeof globalThis.ProgressEvent==='undefined'){globalThis.ProgressEvent=class{constructor(type){this.type=type}};t.after(()=>{delete globalThis.ProgressEvent})}
 const canvas={dataset:{},getContext(type){return type==='2d'?{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}}:null}};
 await assert.rejects(createHumanRenderer(canvas,{hairAssetURL:'http://127.0.0.1/hair-fixture.glb'}),/Skirt requires the original human, trousers, and pelvis/);
 assert.equal(hairRequests.length,1);assert.equal(textures.length,4);assert.match(textures[0].url,/skin-color\.png$/);
});
