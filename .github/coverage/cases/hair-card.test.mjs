import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {bindHairCardMesh,createHairCardGroom} from './src/hair-card-groom.ts';
function mesh(names,weights=[.75,.25,0,0]){
 const g=new T.BufferGeometry(),F=(a,k)=>new T.Float32BufferAttribute(a,k);
 g.setIndex([0,1,2]);g.setAttribute('position',F([0,0,0,1,0,0,0,1,0],3));g.computeVertexNormals();
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute([0,1,0,0,0,1,0,0,0,1,0,0],4));g.setAttribute('skinWeight',F(Array(3).fill(weights).flat(),4));
 g.morphTargetsRelative=true;const lift=F([0,.125,0,0,.125,0,0,.125,0],3);lift.name='Shape';g.morphAttributes.position=[lift];
 const m=new T.SkinnedMesh(g),bones=names.map(name=>{const b=new T.Bone();b.name=name;return b;});m.bind(new T.Skeleton(bones),new T.Matrix4());return m;
}
test('hair cards remap reordered bones without changing the imported mesh or identity deltas',()=>{
 const cap=mesh(['neck','head']),authored=mesh(['head','neck']);authored.name='HairGroom';authored.morphTargetInfluences[0]=.4;
 const bound=bindHairCardMesh(authored,cap);
 assert.equal(bound.skeleton,cap.skeleton);assert.notEqual(bound.geometry,authored.geometry);
 assert.notEqual(bound.material,authored.material);
 assert.equal(bound.geometry.attributes.skinIndex.getX(0),1);assert.equal(bound.geometry.attributes.skinIndex.getY(0),0);
 assert.equal(authored.geometry.attributes.skinIndex.getX(0),0);
 assert.equal(bound.geometry.morphAttributes.position[0].getY(0),.125);
 assert.deepEqual(bound.morphTargetInfluences,[.4]);assert.equal(bound.castShadow,false);
});
test('unmapped weighted joints and invalid skin normalization reject the import',()=>{
 const cap=mesh(['neck','head']);
 assert.throws(()=>bindHairCardMesh(mesh(['unknown','neck']),cap),/unknown bone/);
 assert.throws(()=>bindHairCardMesh(mesh(['neck','head'],[.125,.125,0,0]),cap),/sum to one/);
});
test('baked cards switch preview and restore the base assets when disposed',async()=>{
 const human=new T.Group(),cap=mesh(['neck','head']),strands=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial());
 cap.name='HairCrop';strands.name='HairStrands';human.add(cap,strands);
 const asset=new T.Group(),groom=mesh(['head','neck']),root=mesh(['head','neck']);groom.name='HairGroom';root.name='HairCardRoot';asset.add(groom,root);
 const originals={geometry:cap.geometry,material:cap.material};
 const tex=new T.Texture();groom.material=new T.MeshStandardMaterial({map:tex});root.material=new T.MeshStandardMaterial({map:tex});
 let textureDisposals=0,originalDisposals=0;tex.addEventListener('dispose',()=>textureDisposals++);groom.geometry.addEventListener('dispose',()=>originalDisposals++);
 const rig=await createHairCardGroom({human,loader:{loadAsync:async()=>({scene:asset})},maxAnisotropy:4});
 assert.equal(originalDisposals,1);assert.equal(rig.stats.meshCount,2);assert.equal(rig.stats.comparisonEnabled,false);
 assert.equal(rig.mesh.material.isMeshPhysicalMaterial,true);assert.equal(tex.anisotropy,4);
 cap.morphTargetInfluences[0]=.25;rig.update({hair:'short',hairColor:'#120806'});
 assert.equal(rig.mesh.visible,true);assert.equal(cap.visible,false);assert.equal(rig.mesh.morphTargetInfluences[0],.25);
 rig.setPreview('baseline');assert.equal(strands.visible,true);assert.equal(cap.visible,true);assert.equal(rig.mesh.visible,false);
 assert.throws(()=>rig.setPreview('procedural'),/requires/);
 rig.update({hair:'none',hairColor:'#120806'});assert.equal(strands.visible,false);
 rig.dispose();rig.dispose();
 assert.equal(textureDisposals,1);assert.deepEqual(human.children,[cap,strands]);
 assert.equal(cap.geometry,originals.geometry);assert.equal(cap.material,originals.material);assert.equal(strands.visible,true);
});
test('failed hair card imports clean up an already loaded mesh and keep the original preview',async()=>{
 const human=new T.Group(),cap=mesh(['neck','head']),strands=new T.Mesh();
 cap.name='HairCrop';strands.name='HairStrands';human.add(cap,strands);
 const invalid=new T.Group(),original=mesh(['head','neck']);original.name='HairGroom';invalid.add(original);
 const tex=new T.Texture();original.material.map=tex;let disposed=0;
 tex.addEventListener('dispose',()=>disposed++);
 await assert.rejects(createHairCardGroom({human,loader:{loadAsync:async()=>({scene:invalid})}}),/original HairCrop skeleton/);
 assert.equal(disposed,1);assert.deepEqual(human.children,[cap,strands]);
 assert.equal(cap.visible,true);assert.equal(strands.visible,true);
 await assert.rejects(createHairCardGroom({human,loader:{loadAsync:async()=>{throw Error('unavailable')}}}),/could not be loaded.*unavailable/);
 assert.deepEqual(human.children,[cap,strands]);
});

test('malformed skin data and mismatched rest poses fail before attaching cards',()=>{
 const cap=mesh(['neck','head']);
 const pristine=cap.geometry.attributes.position.array.slice();
 for(const [mutate,expected] of [
  [m=>m.geometry.deleteAttribute('skinIndex'),/invalid skin attributes/],
  [m=>m.geometry.deleteAttribute('skinWeight'),/invalid skin attributes/],
  [m=>m.geometry.attributes.skinWeight.setX(0,-1),/invalid skin weights/],
  [m=>m.geometry.attributes.skinWeight.setX(0,NaN),/invalid skin weights/],
  [m=>m.geometry.attributes.skinIndex.setX(0,999),/unknown bone: 999/],
  [m=>{m.skeleton.boneInverses[1]=undefined;},/missing inverse bind matrices/],
  [m=>m.skeleton.boneInverses[1].makeTranslation(.2,0,0),/rest skeleton does not match/],
  [m=>{m.skeleton.boneInverses[1].elements[0]=NaN;},/invalid bind matrices/],
  [m=>{m.morphTargetDictionary={};},/missing identity target: Shape/],
 ]){
  const source=mesh(['neck','head']);mutate(source);
  assert.throws(()=>bindHairCardMesh(source,cap),expected);
  assert.deepEqual(cap.geometry.attributes.position.array,pristine);
 }
 assert.throws(()=>bindHairCardMesh(mesh(['neck','head']),mesh(['head','head'])),/Duplicate target bone/);
});

test('absolute positions receive bind translation and array materials are cloned',()=>{
 const cap=mesh(['head','neck']), source=mesh(['head','neck']);
 source.name='HairCardRoot';source.geometry.morphTargetsRelative=false;
 source.bindMatrix.makeTranslation(2,3,4);
 source.geometry.morphAttributes.normal=[new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3)];
 source.material=[new T.MeshStandardMaterial({color:'#000000'}),new T.MeshStandardMaterial({color:'#ffffff'})];
 const bound=bindHairCardMesh(source,cap);
 assert.deepEqual(Array.from(bound.geometry.morphAttributes.position[0].array.slice(0,3)),[2,3.125,4]);
 assert.deepEqual(Array.from(bound.geometry.morphAttributes.normal[0].array.slice(0,3)),[0,0,1]);
 assert.equal(bound.receiveShadow,true);
 assert.equal(bound.material.length,2);
 for(let i=0;i<2;i++){
  assert.notEqual(bound.material[i],source.material[i]);
  assert.equal(bound.material[i].color.getHex(),source.material[i].color.getHex());
 }
 assert.equal(source.geometry.morphAttributes.position[0].getX(0),0);
});

test('an empty hair-card mesh is rejected without altering the scalp',()=>{
 const source=mesh(['neck','head']),cap=mesh(['neck','head']);
 for(const name of ['position','skinIndex','skinWeight']){
  const previous=source.geometry.attributes[name];
  const empty=new previous.array.constructor(0);
  source.geometry.setAttribute(name,new T.BufferAttribute(empty,previous.itemSize));
 }
 const capPositions=cap.geometry.attributes.position.array.slice();
 assert.throws(()=>bindHairCardMesh(source,cap),/no weighted vertices/);
 assert.deepEqual(cap.geometry.attributes.position.array,capPositions);
});

test('coincident hair sections retain separate cloned materials and ignore padded zero-weight joints',async()=>{
 const human=new T.Group(),cap=mesh(['neck','head']),strands=new T.Mesh();
 cap.name='HairCrop';strands.name='HairStrands';human.add(cap,strands);
 const asset=new T.Group(),groom=mesh(['neck','head']),root=mesh(['neck','head']);
 groom.name='HairGroom';root.name='HairCardRoot';asset.add(groom,root);
 groom.material=[new T.MeshStandardMaterial({color:'#333333'}),new T.MeshPhysicalMaterial({anisotropy:.1})];
 groom.geometry.attributes.skinIndex.setZ(0,99);
 const rig=await createHairCardGroom({human,loader:{loadAsync:async()=>({scene:asset})}});
 try{
  assert.equal(rig.mesh.geometry.attributes.skinIndex.getZ(0),0);
  assert.equal(groom.geometry.attributes.skinIndex.getZ(0),99);
  assert.equal(rig.mesh.material.length,2);
  assert.ok(rig.mesh.material.every(material=>material.isMeshPhysicalMaterial&&material.alphaTest===.38));
  assert.deepEqual(rig.mesh.material.map(material=>material.anisotropy),[.65,.1]);
  rig.update({hair:'crop',hairColor:'#123456'});
  assert.ok(rig.mesh.material.every(material=>material.color.getHexString()==='123456'));
 }finally{rig.dispose();}
 assert.deepEqual(human.children,[cap,strands]);
});
