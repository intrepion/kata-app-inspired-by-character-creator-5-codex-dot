import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from './vendor/three.module.min.js';
import {bodyCameraFrame,measureBodyEnvelope,portraitCameraFrame} from './src/human-framing.ts';

test('camera envelope combines independent morphs, treats paired endpoints as alternatives and restores pose',()=>{
  const g=new T.BufferGeometry();
  const attr=(x,y,z)=>new T.Float32BufferAttribute([x,y,z],3);
  g.setAttribute('position',attr(1,2,0));
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[attr(2,-1,0),attr(3,1,0),attr(0,4,0),attr(0,1,0)];
  const mesh=new T.Mesh(g);
  mesh.position.x=1;
  mesh.updateMatrixWorld(true);
  mesh.morphTargetDictionary={narrow:0,wide:1,shape:2,pose:3};
  mesh.morphTargetInfluences=[.25,.5,.75,.5];
  const v=measureBodyEnvelope([mesh],{width:['narrow','wide','missing'],extra:'shape'},2);
  assert.deepEqual(v,{minY:3,maxY:15,radius:10});
  assert.deepEqual(mesh.morphTargetInfluences,[.25,.5,.75,.5]);
  const ordinary=new T.Mesh(new T.BufferGeometry().setAttribute('position',attr(-1,0,0)));
  assert.deepEqual(measureBodyEnvelope([ordinary],{width:'wide'},1),{minY:0,maxY:0,radius:1});
  assert.equal(bodyCameraFrame(v,2,40).targetY,9);
  assert.ok(bodyCameraFrame(v,.4,40).distance>bodyCameraFrame(v,2,40).distance);
});

test('narrow portrait previews back out while tracking the anatomical head through orbit',()=>{
  const wide=portraitCameraFrame(1.5,.4,2,Math.PI/2,2,40);
  const narrow=portraitCameraFrame(1.5,.4,2,Math.PI/2,.4,40);
  assert.equal(wide.targetY,3);
  assert.equal(wide.targetX,.8);
  assert.ok(Math.abs(wide.targetZ)<1e-12);
  assert.ok(narrow.distance>wide.distance);
});
