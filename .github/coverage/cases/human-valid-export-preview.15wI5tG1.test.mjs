import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import * as T from './vendor/three.module.min.js';
import {defaults} from './src/project.ts';
import {createHumanRenderer} from './src/human-renderer.ts';

test('reimported export renders separately and restores the original CPU editor',async t=>{
 const attrs=[
   {data:new Float32Array([-1,.5,-1,1,.5,-1,1,.5,1,-1,.5,1,-1,1.1,-1,1,1.1,-1,1,1.1,1,-1,1.1,1]),type:'VEC3',componentType:5126,min:[-1,.5,-1],max:[1,1.1,1]},
   {data:new Uint16Array(32),type:'VEC4',componentType:5123},
   {data:new Float32Array(Array.from({length:32},(_,i)=>Number(i%4===0))),type:'VEC4',componentType:5126}
 ];
 const views=[],accessors=[];let offset=0;
 for(const {data,type,componentType,min,max} of attrs){
   const bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:data.byteLength});
   accessors.push({bufferView,type,componentType,count:8,...(min?{min,max}:{})});offset+=data.byteLength;
 }
 const idx=new Uint16Array([0,1,4,1,5,4,1,2,5,2,6,5,2,3,6,3,7,6,3,0,7,0,4,7]);views.push({buffer:0,byteOffset:offset,byteLength:idx.byteLength});accessors.push({bufferView:3,type:'SCALAR',componentType:5123,count:idx.length});
 const binary=Buffer.concat([...attrs.map(a=>Buffer.from(a.data.buffer)),Buffer.from(idx.buffer)]);
 const model={asset:{version:'2.0'},scenes:[{nodes:[0,1,2,3,4]}],scene:0,nodes:[{name:'HumanBody',mesh:0,skin:0},{name:'pelvis'},{name:'HairCrop',mesh:0,skin:0},{name:'HairStrands',mesh:0,skin:0},{name:'Pants',mesh:0,skin:0}],skins:[{joints:[1]}],meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},material:0,indices:3}]}],materials:[{name:'Skin'}],buffers:[{byteLength:binary.length,uri:'data:application/octet-stream;base64,'+binary.toString('base64')}],bufferViews:views,accessors};
 for(const name of ['Lashes','Eyes','Iris','Cornea','Brows']){
   model.materials.push({name});model.meshes.push({primitives:[{attributes:{POSITION:0},material:model.materials.length-1,indices:3}]});
   model.scenes[0].nodes.push(model.nodes.length);model.nodes.push({name,mesh:model.meshes.length-1});
 }
 const dataFetch=globalThis.fetch, hairRequests=[];
 t.mock.method(globalThis,'fetch',async input=>{
   const u=typeof input==='string'?input:input.url??input.href;
   if(u.startsWith('data:'))return dataFetch(input);
   if(u==='http://127.0.0.1/hair-fixture.glb'){hairRequests.push(u);const hair=structuredClone(model);hair.scenes[0].nodes=[1,2,3];hair.nodes[2].name='HairGroom';hair.nodes[3].name='HairCardRoot';hair.nodes[3].skin=0;return new Response(JSON.stringify(hair),{status:200})}
   return {ok:true,url:'http://127.0.0.1/assets/human/manifest.json',json:async()=>({model:'data:model/gltf+json,'+encodeURIComponent(JSON.stringify(model)),morphs:{}})};
 });
 const textures=[];t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{const item=new T.Texture();const entry={url:String(url),disposed:false};item.addEventListener('dispose',()=>{entry.disposed=true});textures.push(entry);return item});
 if(typeof globalThis.ProgressEvent==='undefined'){globalThis.ProgressEvent=class{constructor(type){this.type=type}};t.after(()=>{delete globalThis.ProgressEvent})}
 const frames=[],events=[],listeners=new Map();let imported,observed;
 const canvas={dataset:{},clientWidth:72,clientHeight:64,width:0,height:0,style:{},
 addEventListener(type,cb){listeners.set(type,cb)},dispatchEvent(event){events.push(event);return true},
 getContext(type){return type==='2d'?{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(image){if(imported?.parent)observed=imported.parent.getObjectByName('PersonaForgeHuman').visible;frames.push({width:image.width,height:image.height,rgba:Buffer.from(image.data)})}}:null}};
 const renderer=await createHumanRenderer(canvas,{hairAssetURL:'http://127.0.0.1/hair-fixture.glb'});
 try {
   assert.equal(renderer.info.mode,'software');assert.equal(renderer.info.boneCount,1);
   await assert.rejects(renderer.exportGLB('before startup'),/has not finished loading/);
   renderer.update({...defaults,lowerGarment:'trousers'});assert.equal(renderer.info.auxiliaryBoneCount,0);
   renderer.update({...defaults,lowerGarment:'skirt',blinkLeft:.5,smile:.7});assert.equal(renderer.info.auxiliaryBoneCount,9);
   renderer.setLighting('rim');renderer.setSkinPreview('baseline');renderer.setSkinPreview('regional');
   renderer.render(.32,'body');renderer.render(.32,'body');renderer.render(.55,'face');
   assert.equal(frames.length,3);
   for(const {width,height,rgba} of frames){assert.deepEqual([width,height],[72,64]);assert.equal(rgba.length,72*64*4);assert.ok(rgba.some((v,i)=>i%4===3&&v>0));}
   const hashes=frames.map(({rgba})=>createHash('sha256').update(rgba).digest('hex'));
   assert.equal(hashes[0],hashes[1]);assert.notEqual(hashes[0],hashes[2]);
   const other=structuredClone(model);
   other.scenes[0].nodes=[2,1];other.nodes[2].scale=[.24,.24,.24];
   const binary=new TextEncoder().encode(JSON.stringify(other)).buffer;
   const parse=GLTFLoader.prototype.parseAsync;let disposed=0;
   t.mock.method(GLTFLoader.prototype,'parseAsync',async function(...args){const loaded=await parse.apply(this,args);imported=loaded.scene;imported.traverse(n=>n.geometry?.addEventListener('dispose',()=>disposed++));return loaded;});
   await renderer.renderExportPreview(binary,.32,'body');
   assert.equal(frames.length,4);assert.equal(observed,false);assert.equal(imported.parent,null);assert.ok(disposed>0);
   renderer.render(.32,'body');assert.deepEqual(frames[4].rgba,frames[0].rgba);
 } finally {renderer.dispose();}
 assert.ok(textures.every(x=>x.disposed));

 assert.equal(hairRequests.length,1);assert.equal(textures.length,4);assert.match(textures[0].url,/skin-color\.png$/);
});
