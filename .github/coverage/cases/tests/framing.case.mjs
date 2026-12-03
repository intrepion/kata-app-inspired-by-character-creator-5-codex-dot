import test from 'node:test';
import assert from 'node:assert/strict';
import {measureBodyEnvelope,bodyCameraFrame,portraitCameraFrame} from '../src/human-framing.ts';
import {expressionWeights,expressionEyeControls} from '../src/expression-rig.ts';
test('body bounds combine independent extremes, keep paired alternatives exclusive, and restore pose on exit',()=>{
 const influences=[.7,.6,.5,1],mesh={morphTargetInfluences:influences,morphTargetDictionary:{down:0,up:1,wider:2},matrixWorld:{x:0,y:0,z:0},geometry:{attributes:{position:{count:1}}},getVertexPosition(i,out){return out.set(1+influences[2],influences[3]-influences[0]*2+influences[1]*3,0)}};
 const envelope=measureBodyEnvelope([mesh],{height:['down','up'],width:'wider',missing:'unused'},2);
 assert.deepEqual(envelope,{minY:-2,maxY:8,radius:4});assert.deepEqual(influences,[.7,.6,.5,1]);
 assert.ok(bodyCameraFrame(envelope,.4,40).distance>bodyCameraFrame(envelope,1.6,40).distance);
 assert.equal(bodyCameraFrame(envelope,1.6,40).targetY,3);
 const front=portraitCameraFrame(1.6,.15,2,0,.5,40),side=portraitCameraFrame(1.6,.15,2,Math.PI/2,.5,40);
 assert.equal(front.targetY,side.targetY);assert.ok(Math.abs(side.targetX-front.targetZ)<1e-12);
 mesh.getVertexPosition=()=>{throw Error('fixture failed')};
 assert.throws(()=>measureBodyEnvelope([mesh],{height:'down'},2),/fixture failed/);
 assert.deepEqual(influences,[.7,.6,.5,1]);
});
test('opposing expression controls compete and a full manual blink stays closed',()=>{
 assert.deepEqual(expressionWeights({smile:2,frown:.5,browRaise:-1,browFurrow:1}),[.5,0,0,1]);
 const eyes=expressionEyeControls({smile:1,blinkLeft:1});assert.equal(eyes.blinkLeft,1);assert.equal(eyes.blinkRight,.12);
 assert.deepEqual(expressionWeights({}),[0,0,0,0]);
});
import {createExpressionRig} from '../src/expression-rig.ts';
import {BufferGeometry,Float32BufferAttribute} from '../vector.mjs';
test('expression rig keeps baseline morph indexes and rebuilds identity only when needed',()=>{
 function mesh(){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([.02,1.398,.14,-.025,1.40,.14,.02,1.481,.15,0,1,.1],3));
  geometry.morphAttributes.position=[new Float32BufferAttribute(new Float32Array(12),3),new Float32BufferAttribute([.001,0,0,-.002,0,0,0,.003,0,0,0,0],3)];
  return {geometry,userData:{},morphTargetDictionary:{Narrow:0,Wide:1},morphTargetInfluences:[0,0],updateMorphTargets(){this.morphTargetInfluences=Array(this.geometry.morphAttributes.position.length).fill(0)}};
 }
 const body=mesh(), brows=mesh(),human={getObjectByName:n=>({HumanBody:body,Brows:brows})[n]};
 const manifest={morphs:{headWidth:['Narrow','Wide']}};
 assert.throws(()=>createExpressionRig({human:{getObjectByName:()=>null},manifest}),/requires HumanBody/);
 const rig=createExpressionRig({human,manifest});
 rig.update({smile:.8,browRaise:.5});
 assert.deepEqual(body.morphTargetDictionary,{Narrow:0,Wide:1,Smile:2,Frown:3,BrowRaise:4,BrowFurrow:5});
 assert.deepEqual(body.morphTargetInfluences.slice(2),[.8,0,.5,0]);
 const delta=(i)=>body.geometry.morphAttributes.position[i].array;
 assert.ok(delta(2)[1]>0);assert.ok(delta(3)[1]<0);assert.ok(delta(4)[7]>0);assert.ok(delta(5)[7]<0);
 assert.deepEqual(Array.from(delta(2).slice(9)),[0,0,0]);
 assert.equal(body.geometry.morphAttributes.normal.length,6);
 rig.update({frown:.7});assert.equal(body.geometry.disposals,1);assert.deepEqual(brows.morphTargetInfluences.slice(2),[0,.7,0,0]);
 rig.update({headWidth:1});assert.equal(body.geometry.disposals,2);
});
