import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {applyPoseCorrectives,exportPoseClips,bindPoseClipsToUUID} from './src/pose-morphs.ts';

test('each export pose selects its own corrective without mutating editable appearance',()=>{
  const mesh={name:'HumanBody',morphTargetDictionary:{appearance:0,sit:1,run:2},morphTargetInfluences:[0.4,0,1]};
  const clips=['Sit','Run'].map(name=>new T.AnimationClip(name,0,[new T.NumberKeyframeTrack('HumanBody.morphTargetInfluences',[0],[0]),new T.NumberKeyframeTrack('HumanBody.position[x]',[0],[1])]));
  const mapping={Sit:'sit',Run:'run',Other:'missing'};
  const result=exportPoseClips(clips,[{name:'NoMorphs'},mesh],mapping);
  assert.equal(result[0].tracks.length,2);
  assert.equal(result[0].tracks[0].name,'HumanBody.position[x]');
  assert.ok(result[0].tracks[1].times[1]>0);
  for(const [i,expected] of [[0,[.4,1,0]],[1,[.4,0,1]]]){
    const data=Array.from(result[i].tracks[1].values);
    assert.deepEqual(data,expected.concat(expected).map(Math.fround));
  }
  assert.deepEqual(mesh.morphTargetInfluences,[.4,0,1]);
  assert.equal(clips[0].tracks[0].name,'HumanBody.morphTargetInfluences');
  applyPoseCorrectives(mesh,undefined,'Sit');
  assert.deepEqual(mesh.morphTargetInfluences,[.4,0,1]);
});

test('export binds animation to child UUID before a user can rename the root to the same name',()=>{
  const root=new T.Group(); root.name='Avatar';
  const child=new T.Object3D(); child.name='Skirt'; root.add(child);
  const clip=new T.AnimationClip('Pose',1,[new T.NumberKeyframeTrack('Skirt.position[x]',[0,1],[0,1])]);
  const [bound]=bindPoseClipsToUUID([clip],root);
  root.name='Skirt';
  assert.equal(clip.tracks[0].name,'Skirt.position[x]');
  assert.equal(bound.tracks[0].name,child.uuid+'.position[x]');
  const wrong=new T.AnimationClip('Wrong',1,[new T.NumberKeyframeTrack('Missing.position[x]',[0,1],[0,1])]);
  assert.throws(()=>bindPoseClipsToUUID([wrong],root),/Missing export animation target/);
});

test('UUID rewriting retains bone selectors and unindexed properties',()=>{
 const root=new T.Group(), character=new T.Object3D();
 character.name='Character';root.add(character);
 const tracks=[
  new T.NumberKeyframeTrack('Character.bones[Spine].position[x]',[0,1],[0,1]),
  new T.NumberKeyframeTrack('Character.bones.position[x]',[0,1],[0,1]),
  new T.VectorKeyframeTrack('Character.position',[0,1],[0,0,0,1,2,3]),
 ];
 const clip=new T.AnimationClip('Pose',1,tracks);
 const [bound]=bindPoseClipsToUUID([clip],root);
 assert.deepEqual(bound.tracks.map(t=>t.name),[
  character.uuid+'.bones[Spine].position[x]',
  character.uuid+'.bones.position[x]',
  character.uuid+'.position',
 ]);
 assert.deepEqual(clip.tracks.map(t=>t.name),tracks.map(t=>t.name));
 for(let i=0;i<tracks.length;i++)assert.deepEqual(bound.tracks[i].values,tracks[i].values);
});
