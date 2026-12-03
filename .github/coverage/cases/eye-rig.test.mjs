import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {createEyeRig,EYE_TARGETS} from './src/eye-rig.ts';
const names=['HumanBody','Lashes','Eyes','Iris','Cornea'];
function figure(missing){
 const human=new T.Group(), disposals=new Map();
 for(const name of names){
   if(name===missing)continue;
   const values=[.027,1.461,.131,.032,1.466,.126,.034,1.456,.127,-.027,1.461,.131,-.032,1.466,.126,-.034,1.456,.127];
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(values,3));g.setIndex([0,1,2,3,5,4]);g.computeVertexNormals();g.morphTargetsRelative=true;
   const morph=new T.Float32BufferAttribute(values.map((_,i)=>i%3===1?.004:0),3);morph.name='Build';g.morphAttributes.position=[morph];
   const mesh=new T.Mesh(g);mesh.name=name;mesh.morphTargetInfluences[0]=.25;g.addEventListener('dispose',()=>disposals.set(name,(disposals.get(name)??0)+1));human.add(mesh);
 }
 return {human,disposals,manifest:{morphs:{build:{}}}};
}
test('eye rig preserves identity morphs and uses separate left/right blink and gaze correctives',()=>{
 const f=figure(),rig=createEyeRig(f);
 assert.deepEqual(rig.targets,EYE_TARGETS);
 for(const mesh of f.human.children)mesh.morphTargetInfluences[0]=.25;
 rig.update({blinkLeft:2,blinkRight:.25,gazeHorizontal:-2,gazeVertical:.5});
 for(const name of names){
   const mesh=f.human.getObjectByName(name),g=mesh.geometry;
   assert.deepEqual(mesh.morphTargetInfluences,[.25,1,.25,1,0,.5,0,.5,0,.125,0]);
   assert.equal(mesh.morphTargetDictionary.Build,0);assert.equal(mesh.morphTargetDictionary.BlinkLeft,1);
   assert.ok(g.morphAttributes.position.every(a=>a.array.every(Number.isFinite)));
   assert.equal(f.disposals.get(name),1);
 }
 const lid=f.human.getObjectByName('HumanBody').geometry.morphAttributes.position[1].array;
 assert.ok(lid.slice(0,9).some(v=>v!==0));assert.ok(lid.slice(9).every(v=>v===0));
 rig.update({blinkRight:1,gazeVertical:-1});
 assert.equal(f.disposals.get('HumanBody'),1);
 assert.equal(f.human.getObjectByName('Eyes').morphTargetInfluences[10],1);
 rig.update({build:.75});
 assert.equal(f.disposals.get('HumanBody'),2);
});
test('eye rig identifies a missing mesh',()=>assert.throws(()=>createEyeRig(figure('Cornea')),/requires Cornea/));
