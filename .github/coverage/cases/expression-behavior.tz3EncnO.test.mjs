import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from './vendor/three.module.min.js';
import {createExpressionRig,expressionEyeControls,expressionWeights} from './src/expression-rig.ts';

test('opposing expressions cancel and a smile squint never weakens a full manual blink',()=>{
  assert.deepEqual(expressionWeights({smile:.6,frown:.6,browRaise:.5,browFurrow:.5}),[0,0,0,0]);
  assert.deepEqual(expressionWeights({smile:-1,frown:2,browRaise:2,browFurrow:0}),[0,1,1,0]);
  const p={smile:1,blinkLeft:1,blinkRight:.5};
  const q=expressionEyeControls(p);
  assert.equal(q.blinkLeft,1);
  assert.equal(q.blinkRight,.56);
  assert.equal(p.blinkRight,.5);
});
test('expression targets preserve identity morph indices and update both face meshes',()=>{
  const human=new T.Group();
  const points=[-.025,1.396,.145,.025,1.401,.145,.014,1.485,.14,0,1.25,.01];
  for(const name of ['HumanBody','Brows']){
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex([0,1,2,0,2,3]);g.morphTargetsRelative=true;
    g.morphAttributes.position=[new T.Float32BufferAttribute(new Float32Array(12),3)];
    g.morphAttributes.position[0].name='Wide';
    const m=new T.Mesh(g);m.name=name;human.add(m);
  }
  const rig=createExpressionRig({human,manifest:{morphs:{width:['Missing','Wide']}}});
  rig.update({smile:1,browFurrow:1,width:.8});
  for(const m of human.children){
    assert.equal(m.morphTargetDictionary.Wide,0);
    assert.equal(m.morphTargetDictionary.Smile,1);
    assert.deepEqual(m.morphTargetInfluences.slice(1),[1,0,0,1]);
    assert.ok(m.geometry.morphAttributes.position[1].array.some(v=>v!==0));
    assert.deepEqual(Array.from(m.geometry.morphAttributes.position[1].array.slice(9)),[0,0,0]);
  }
  rig.update({frown:1,browRaise:1,width:.8});
  for(const m of human.children)assert.deepEqual(m.morphTargetInfluences.slice(1),[0,1,1,0]);
});
