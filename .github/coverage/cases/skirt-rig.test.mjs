import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {createSkirtRig,skirtPoseRotations} from './src/skirt-rig.ts';
test('fitted skirt keeps seam and waist anchored and follows authored pose and build',()=>{
  const human=new T.Group(),pelvis=new T.Bone();
  human.add(pelvis);
  const hull=new T.CylinderGeometry(.23,.25,.4,32,1,true);
  hull.translate(0,.85,0);
  const pants=new T.SkinnedMesh(hull,new T.MeshStandardMaterial()); human.add(pants);
  const rig=createSkirtRig({human,pants,pelvis});
  assert.equal(rig.root.parent,pelvis); assert.equal(rig.bones.length,9);
  assert.equal(rig.mesh.visible,false); assert.equal(pants.visible,true);
  const {position,normal,skinWeight}=rig.mesh.geometry.attributes;
  for(let i=0;i<position.count;i+=97){
    for(const buffer of [position,normal])for(const axis of ['getX','getY','getZ'])assert.equal(buffer[axis](i),buffer[axis](i+96));
  }
  assert.equal(skinWeight.getX(0),1); assert.equal(skinWeight.getX(position.count-1),0);
  assert.equal(rig.triangleCount,14*96*2);
  rig.update({lowerGarment:'skirt',build:.25,pose:'stride',pants:'#ff0000',skirtSwing:1});
  assert.equal(rig.mesh.visible,true); assert.equal(pants.visible,false);
  assert.deepEqual(rig.mesh.morphTargetInfluences,[.5,0]); assert.equal(rig.mesh.material.color.getHex(),0xff0000);
  assert.ok(Math.abs(rig.bones[3].rotation.x)>.1); assert.equal(rig.bones[1].rotation.z, .12);
  const source=new T.AnimationClip('stride',1,[]);
  const [extended]=rig.extendClips([source],1);
  assert.equal(source.tracks.length,0); assert.equal(extended.tracks.length,8);
  assert.equal(extended.tracks[0].name,'skirt_panel_01.quaternion');
  assert.deepEqual(skirtPoseRotations('stride',10),skirtPoseRotations('stride',.12));
  assert.deepEqual(skirtPoseRotations('relaxed'),skirtPoseRotations('relaxed',0));
  const [neutral]=rig.extendClips([new T.AnimationClip('relaxed',0,[])]);
  assert.equal(neutral.tracks.length,8);
  assert.equal(neutral.tracks[0].times[0],0);
  assert.ok(Math.abs(neutral.tracks[0].times[1]-1/24)<1e-6);
  const expected=new T.Quaternion().setFromEuler(new T.Euler(...skirtPoseRotations('relaxed')[0]));
  assert.deepEqual(Array.from(neutral.tracks[0].values.slice(0,4)),expected.toArray().map(Math.fround));
});
test('missing trousers or a missing fitting contour fails rather than generating a broken skirt',()=>{
  const human=new T.Group(),pelvis=new T.Bone(); human.add(pelvis);
  assert.throws(()=>createSkirtRig({human,pelvis}),/original human, trousers, and pelvis/);
  const pants=new T.SkinnedMesh(new T.BoxGeometry(.1,.1,.1),new T.MeshStandardMaterial());
  assert.throws(()=>createSkirtRig({human,pants,pelvis}),/Missing foundation fitting contour/);
});
