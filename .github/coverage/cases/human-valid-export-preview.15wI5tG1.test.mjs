import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {GLTFExporter} from './vendor/exporters/GLTFExporter.js';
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
 const morph=new Float32Array(Array.from({length:24},(_,i)=>i%3===0?.01:0));
 views.push({buffer:0,byteOffset:offset+idx.byteLength,byteLength:morph.byteLength});
 accessors.push({bufferView:4,type:'VEC3',componentType:5126,count:8,min:[.01,0,0],max:[.01,0,0]});
 const binary=Buffer.concat([...attrs.map(a=>Buffer.from(a.data.buffer)),Buffer.from(idx.buffer),Buffer.from(morph.buffer)]);
 const model={asset:{version:'2.0'},scenes:[{nodes:[0,1,2,3,4]}],scene:0,nodes:[{name:'HumanBody',mesh:0,skin:0},{name:'pelvis'},{name:'HairCrop',mesh:0,skin:0},{name:'HairStrands',mesh:0,skin:0},{name:'Pants',mesh:0,skin:0}],skins:[{joints:[1]}],meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},material:0,indices:3}]}],materials:[{name:'Skin'}],buffers:[{byteLength:binary.length,uri:'data:application/octet-stream;base64,'+binary.toString('base64')}],bufferViews:views,accessors};
 model.meshes[0].primitives[0].targets=[{POSITION:4}];
 model.meshes[0].extras={targetNames:['Single']};
 for(const name of ['Lashes','Eyes','Iris','Cornea','Brows']){
   model.materials.push({name});model.meshes.push({primitives:[{attributes:{POSITION:0},material:model.materials.length-1,indices:3}]});
   model.scenes[0].nodes.push(model.nodes.length);model.nodes.push({name,mesh:model.meshes.length-1});
 }
 // glTF permits non-indexed triangles as well as the indexed skin.
 model.accessors.push({bufferView:0,type:'VEC3',componentType:5126,count:3,min:[-1,.5,-1],max:[1,.5,1]});
 model.meshes.push({primitives:[{attributes:{POSITION:5},material:0}]});
 model.scenes[0].nodes.push(model.nodes.length);model.nodes.push({name:'Unindexed swatch',mesh:model.meshes.length-1});
 const dataFetch=globalThis.fetch, hairRequests=[];let posesRelative=true;
 t.mock.method(globalThis,'fetch',async input=>{
   const u=typeof input==='string'?input:input.url??input.href;
   if(u.startsWith('data:'))return dataFetch(input);
   if(u==='http://127.0.0.1/hair-fixture.glb'){hairRequests.push(u);const hair=structuredClone(model);hair.scenes[0].nodes=[1,2,3];hair.nodes[2].name='HairGroom';hair.nodes[3].name='HairCardRoot';hair.nodes[3].skin=0;return new Response(JSON.stringify(hair),{status:200})}
   return {ok:true,url:'http://127.0.0.1/assets/human/manifest.json',json:async()=>({model:'data:model/gltf+json,'+encodeURIComponent(JSON.stringify(model)),morphs:{nose:'Single',jaw:['Low','High'],missingOptionalControl:['OtherLow','OtherHigh']},materials:{outfit:'Eyes',pants:['Iris']},posesRelative,
    poses:{wave:{pelvis:{quaternion:[0,0,Math.SQRT1_2,Math.SQRT1_2]},optionalBone:[0,0,0,1]},
           stride:{pelvis:[0,0,0,1]}},
   })};
 });
 const textures=[];t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{const item=new T.Texture();const entry={url:String(url),disposed:false};item.addEventListener('dispose',()=>{entry.disposed=true});textures.push(entry);return item});
 if(typeof globalThis.ProgressEvent==='undefined'){globalThis.ProgressEvent=class{constructor(type){this.type=type}};t.after(()=>{delete globalThis.ProgressEvent})}
 const frames=[],events=[],listeners=new Map();let imported,observed;
 const canvas={dataset:{},clientWidth:72,clientHeight:64,width:0,height:0,style:{},
 addEventListener(type,cb){listeners.set(type,cb)},dispatchEvent(event){events.push(event);return true},
 getContext(type){return type==='2d'?{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(image){if(imported?.parent)observed=imported.parent.getObjectByName('PersonaForgeHuman').visible;frames.push({width:image.width,height:image.height,rgba:Buffer.from(image.data)})}}:null}};
 const renderer=await createHumanRenderer(canvas,{hairAssetURL:'http://127.0.0.1/hair-fixture.glb'});
 let exportRoot;
 try {
   assert.equal(renderer.info.mode,'software');assert.equal(renderer.info.boneCount,1);
   await assert.rejects(renderer.exportGLB('before startup'),/has not finished loading/);
   assert.equal(renderer.info.auxiliaryBoneCount,0);
   renderer.setSkinPreview('baseline');renderer.setHairPreview('baseline');
   renderer.setSkinPreview('regional');renderer.setHairPreview('groom');
   renderer.render(.2,'face');
   assert.equal(frames.length,1);
   frames.length=0;
   renderer.update({...defaults,lowerGarment:'trousers'});assert.equal(renderer.info.auxiliaryBoneCount,0);
   renderer.update({...defaults,lowerGarment:'skirt',blinkLeft:.5,smile:.7});assert.equal(renderer.info.auxiliaryBoneCount,9);
   assert.throws(()=>renderer.setLighting('invalid'),/Unknown lighting rig/);
   assert.throws(()=>renderer.setSkinPreview('invalid'),/Unknown skin preview/);
   const groomTriangles=renderer.triangleCount;
   renderer.setHairPreview('baseline');renderer.setHairPreview('groom');
   assert.equal(renderer.triangleCount,groomTriangles);
   const glb=new Uint8Array([0x67,0x6c,0x54,0x46]).buffer;
   const observations=[];
   t.mock.method(GLTFExporter.prototype,'parseAsync',async function(root,options){
    exportRoot=root;observations.push({name:root.name,options});
    if(root.name==='Failed export')throw Error('fixture writer failed');
    return glb;
   });
   assert.equal(await renderer.exportGLB('Renamed character'),glb);
   assert.equal(exportRoot.name,'PersonaForgeHuman');
   await assert.rejects(renderer.exportGLB('Failed export'),/fixture writer failed/);
   assert.equal(exportRoot.name,'PersonaForgeHuman');
   renderer.update({...defaults,nose:.8,lowerGarment:'trousers',pose:'wave'});
   assert.equal(await renderer.exportGLB(''),glb);
   assert.ok(Math.abs(exportRoot.getObjectByName('pelvis').quaternion.z-Math.SQRT1_2)<1e-6);
   const body=exportRoot.getObjectByName('HumanBody');
   assert.equal(body.morphTargetInfluences[body.morphTargetDictionary.Single],.8);
   const eyes=exportRoot.getObjectByName('Eyes').material.color;
   const iris=exportRoot.getObjectByName('Iris').material.color;
   assert.equal(eyes.getHexString(),defaults.outfit.slice(1));
   assert.equal(iris.getHexString(),defaults.pants.slice(1));
   renderer.update({...defaults,pose:'stride'});
   assert.equal(exportRoot.getObjectByName('pelvis').quaternion.z,0);
   assert.deepEqual(observations.map(x=>x.name),['Renamed character','Failed export','PersonaForgeHuman']);
   for(const {options} of observations){
    assert.equal(options.binary,true);assert.equal(options.onlyVisible,true);
    assert.equal(options.trs,true);assert.equal(options.includeCustomExtensions,false);
    assert.ok(Array.isArray(options.animations));
   }
   renderer.update({...defaults,lowerGarment:'skirt',blinkLeft:.5,smile:.7});
   renderer.setLighting('rim');renderer.setSkinPreview('baseline');renderer.setSkinPreview('regional');
   renderer.render(.32,'body');renderer.render(.32,'body');renderer.render(.55,'face');
   assert.equal(frames.length,3);
   for(const {width,height,rgba} of frames){assert.deepEqual([width,height],[72,64]);assert.equal(rgba.length,72*64*4);assert.ok(rgba.some((v,i)=>i%4===3&&v>0));}
   const hashes=frames.map(({rgba})=>createHash('sha256').update(rgba).digest('hex'));
   assert.equal(hashes[0],hashes[1]);assert.notEqual(hashes[0],hashes[2]);
   const other=structuredClone(model);
   other.scenes[0].nodes=[2,1];other.nodes[2].scale=[.24,.24,.24];
   const binary=new TextEncoder().encode(JSON.stringify(other)).buffer;
   await renderer.renderExportPreview(binary,.32,'body');
   assert.equal(frames.length,4);
   const parse=GLTFLoader.prototype.parseAsync;let disposed=0,textureDisposed=0,alphaMaterial,importedHair;
   const importMock=t.mock.method(GLTFLoader.prototype,'parseAsync',async function(...args){
    const loaded=await parse.apply(this,args);imported=loaded.scene;
    imported.traverse(n=>n.geometry?.addEventListener('dispose',()=>disposed++));
    importedHair=imported.getObjectByName('HairCrop');importedHair.name='HairGroom';
    importedHair.userData.role='hair';
    alphaMaterial=importedHair.material;alphaMaterial.alphaTest=.38;
    const texture=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    texture.addEventListener('dispose',()=>textureDisposed++);
    alphaMaterial.map=texture;
    const clearMaterial=new T.MeshStandardMaterial({name:'Cornea'});
    importedHair.material=[alphaMaterial,clearMaterial];
    importedHair.geometry.addGroup(0,12,0);importedHair.geometry.addGroup(12,12,1);
    return loaded;
   });
   await renderer.renderExportPreview(binary,.32,'body');
   assert.equal(frames.length,5);assert.equal(observed,false);assert.equal(imported.parent,null);assert.ok(disposed>0);
   assert.equal(importedHair.castShadow,false);assert.equal(importedHair.receiveShadow,false);
   assert.equal(alphaMaterial.alphaToCoverage,true);
   assert.equal(importedHair.material[1].depthWrite,false);
   assert.equal(textureDisposed,1);
   importMock.mock.restore();
   renderer.render(.32,'body');assert.deepEqual(frames[5].rgba,frames[0].rgba);
 } finally {renderer.dispose();}
 assert.ok(textures.every(x=>x.disposed));

 assert.equal(hairRequests.length,1);assert.equal(textures.length,4);assert.match(textures[0].url,/skin-color\.png$/);

 // Without the relative flag, authored pose quaternions replace bone rest.
 posesRelative=false;
 const absolute=await createHumanRenderer(canvas,{hairAssetURL:'http://127.0.0.1/hair-fixture.glb'});
 try{
   absolute.update({...defaults,pose:'wave'});
   assert.ok(Number.isInteger(absolute.triangleCount));
   await absolute.exportGLB('Absolute pose');
   assert.ok(Math.abs(exportRoot.getObjectByName('pelvis').quaternion.z-Math.SQRT1_2)<1e-6);
   absolute.update({...defaults,pose:'stride'});
   assert.equal(exportRoot.getObjectByName('pelvis').quaternion.z,0);
 } finally {absolute.dispose();}
 assert.ok(textures.every(x=>x.disposed));
});
