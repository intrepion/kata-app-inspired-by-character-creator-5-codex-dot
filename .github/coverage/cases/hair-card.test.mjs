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
