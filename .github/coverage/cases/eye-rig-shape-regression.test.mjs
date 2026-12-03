import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {createEyeRig,EYE_TARGETS} from './src/eye-rig.ts';
const names=['HumanBody','Lashes','Eyes','Iris','Cornea'];
function figure(missing){
 const human=new T.Group(), disposals=new Map();
 for(const name of names){
   if(name===missing)continue;
   const values=[];
   for(const sign of [1,-1])for(const x of [.008,.010,.016,.025,.0302,.038,.049,.054])for(const y of [1.428,1.433,1.447,1.456,1.462,1.468,1.478,1.489,1.496])for(const z of [.111,.114,.119,.123,.127,.131,.136]) values.push(sign*x,y,z);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(values,3));g.computeVertexNormals();g.morphTargetsRelative=true;
   const morph=new T.Float32BufferAttribute(values.map((_,i)=>i%3===1?.004:0),3);morph.name='Build';g.morphAttributes.position=[morph];
   const mesh=new T.Mesh(g);mesh.name=name;mesh.morphTargetInfluences[0]=.25;g.addEventListener('dispose',()=>disposals.set(name,(disposals.get(name)??0)+1));human.add(mesh);
 }
 return {human,disposals,manifest:{morphs:{build:{}}}};
}
test('eyelid limits and mirrored gaze keep synthetic mesh morphs finite and neutral updates reversible',()=>{
 const f=figure(),rig=createEyeRig(f);
 rig.update({});
 for(const mesh of f.human.children){
   const geometry=mesh.geometry;assert.ok(geometry.morphAttributes.position.every(a=>a.array.every(Number.isFinite)));
   assert.ok(geometry.morphAttributes.normal.every(a=>a.array.every(Number.isFinite)));
   assert.ok(mesh.morphTargetInfluences.slice(1).every(w=>w===0));
 }
 const eye=f.human.getObjectByName('Eyes'),lid=f.human.getObjectByName('HumanBody');
 const left=lid.geometry.morphAttributes.position[1].array;const right=lid.geometry.morphAttributes.position[2].array;
 const half=left.length/2;
 assert.ok(left.slice(0,half).some(v=>Math.abs(v)>1e-7));assert.ok(left.slice(half).every(v=>v===0));
 assert.ok(right.slice(half).some(v=>Math.abs(v)>1e-7));assert.ok(right.slice(0,half).every(v=>v===0));
 rig.update({blinkLeft:.75,blinkRight:.3,gazeHorizontal:1,gazeVertical:-1});
 assert.deepEqual(eye.morphTargetInfluences.slice(1),[.75,.3,0,1,0,1,0,.75,0,.3]);
 rig.update({gazeHorizontal:-1,gazeVertical:1});
 assert.deepEqual(eye.morphTargetInfluences.slice(1),[0,0,1,0,1,0,0,0,0,0]);
 rig.update({build:.9});assert.ok(eye.morphTargetInfluences.slice(1).every(w=>w===0));
 assert.equal(f.disposals.get('HumanBody'),2);
});
