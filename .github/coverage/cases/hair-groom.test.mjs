import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {seamScalpGeometry,growthDirection,createHairGroom,buildHairGeometry,HAIR_SEED} from './src/hair-groom.ts';
test('scalp UV wrap preserves source, skin weights and identity morph deltas',()=>{
 const g=new T.BufferGeometry(), F=(a,k)=>new T.Float32BufferAttribute(a,k);
 g.setIndex([0,1,2,0,2,3,3,4,5]);
 g.setAttribute('position',F([0,1,0, 1,0,0, 1,0,1, 0,2,1, -1,0,1, 0,3,2],3));
 g.setAttribute('uv',F([.92,.1,.02,.3,.08,.4,.48,.7,.50,.7,.75,.9],2));
 const weights=F([1,0, .8,.2, .6,.4, .4,.6, .2,.8, 0,1],2);g.setAttribute('skinWeight',weights);
 const morph=F(Array.from({length:18},(_,i)=>i/32),3);morph.name='BuildBroad';g.morphAttributes.position=[morph];
 const oldUV=[...g.getAttribute('uv').array],out=seamScalpGeometry(g),uv=out.getAttribute('uv');
 assert.deepEqual([...g.getAttribute('uv').array],oldUV);
 for(let i=0;i<9;i+=3){
  const u=[uv.getX(i),uv.getX(i+1),uv.getX(i+2)];
  assert.ok(Math.max(...u)-Math.min(...u)<=.5);
 }
 assert.ok(uv.getX(1)>1);assert.equal(out.morphAttributes.position[0].name,'BuildBroad');
 assert.deepEqual([...out.getAttribute('skinWeight').array], [...g.index.array].flatMap(i=>[weights.getX(i),weights.getY(i)]));
 assert.deepEqual([...out.morphAttributes.position[0].array],[...g.index.array].flatMap(i=>[morph.getX(i),morph.getY(i),morph.getZ(i)]));
});
test('groom growth remains tangent to the scalp and uses a tangent fallback',()=>{
 const samples=[new T.Vector3(.04,1.56,.04),new T.Vector3(-.06,1.48,-.05),new T.Vector3(.03,1.525,.13)];
 for(const p of samples){
  const n=new T.Vector3(p.x,.05,p.z).normalize(),v=growthDirection(p,n);
  assert.ok(Math.abs(v.length()-1)<1e-7);assert.ok(Math.abs(v.dot(n))<1e-7);
 }
 const p=samples[0],parallel=growthDirection(p,new T.Vector3());
 const fallback=growthDirection(p,parallel);
 assert.ok(Math.abs(fallback.length()-1)<1e-7);assert.ok(Math.abs(fallback.dot(parallel))<1e-7);
 assert.throws(()=>createHairGroom({human:new T.Group()}),/retained scalp and baseline strands/);
});
test('procedural fibers have reproducible geometry and inherit scalp weights and a uniform morph',()=>{
 const cap=new T.BufferGeometry(),F=(a,k)=>new T.Float32BufferAttribute(a,k);
 cap.setIndex([0,1,2,1,3,2]);cap.setAttribute('position',F([-.025,1.505,.025,.025,1.505,.025,-.025,1.565,.045,.025,1.565,.045],3));cap.computeVertexNormals();
 cap.setAttribute('uv',F([.1,0,.9,0,.1,1,.9,1],2));
 cap.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(4).fill([3,7,0,0]).flat(),4));
 cap.setAttribute('skinWeight',F(Array(4).fill([.75,.25,0,0]).flat(),4));
 const morph=F(Array(4).fill([0,.004,0]).flat(),3);morph.name='ScalpRaise';cap.morphAttributes.position=[morph];
 const sample=()=>buildHairGeometry({geometry:cap}),a=sample(),b=sample();
 assert.deepEqual(a.stats,b.stats);assert.equal(a.stats.seed,HAIR_SEED);
 assert.equal(a.stats.clumps,700);assert.equal(a.stats.fibers,3500);assert.equal(a.stats.flyaways,60);assert.ok(a.stats.hairlineFibers>0);
 const {position,skinIndex,skinWeight,normal}=a.geometry.attributes;
 assert.deepEqual(position.array,b.geometry.attributes.position.array);
 assert.ok(position.array.every(Number.isFinite));assert.ok(normal.array.every(Number.isFinite));
 for(let i=0;i<position.count;i+=97){
   assert.equal(skinIndex.getX(i),3);assert.equal(skinIndex.getY(i),7);
   assert.equal(skinWeight.getX(i),.75);assert.equal(skinWeight.getY(i),.25);
 }
 assert.equal(a.geometry.index.count,a.stats.triangles*3);
 const [delta]=a.geometry.morphAttributes.position; assert.equal(delta.name,'ScalpRaise');
 for(let i=0;i<delta.count;i+=97)assert.ok(Math.abs(delta.getY(i)-.004)<1e-7);
 a.geometry.dispose();b.geometry.dispose();cap.dispose();
});
test('procedural preview switches visibility without modifying the source scalp geometry',()=>{
 const human=new T.Group(),capGeometry=new T.BufferGeometry(),F=(a,k)=>new T.Float32BufferAttribute(a,k);
 capGeometry.setIndex([0,1,2,1,3,2]);
 capGeometry.setAttribute('position',F([-.025,1.505,.025,.025,1.505,.025,-.025,1.565,.045,.025,1.565,.045],3));capGeometry.computeVertexNormals();
 capGeometry.setAttribute('uv',F([.1,0,.9,0,.1,1,.9,1],2));
 capGeometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(16).fill(0),4));
 capGeometry.setAttribute('skinWeight',F(Array(4).fill([1,0,0,0]).flat(),4));
 const original=new T.MeshStandardMaterial(),cap=new T.SkinnedMesh(capGeometry,original),strands=new T.Mesh();
 cap.name='HairCrop';strands.name='HairStrands';human.add(cap,strands);
 cap.bind(new T.Skeleton([new T.Bone()]),new T.Matrix4());
 const rig=createHairGroom({human});
 rig.update({hair:'short',hairColor:'#b58140'});
 assert.equal(rig.mesh.visible,true);assert.equal(strands.visible,false);assert.notEqual(cap.geometry,capGeometry);
 rig.setPreview('baseline');rig.update({hair:'short',hairColor:'#b58140'});
 assert.equal(cap.geometry,capGeometry);assert.equal(cap.material,original);assert.equal(strands.visible,true);assert.equal(rig.mesh.visible,false);
 rig.update({hair:'none',hairColor:'#b58140'});assert.equal(cap.visible,false);assert.equal(strands.visible,false);
 assert.throws(()=>rig.setPreview('unknown'),/Unknown hair preview/);
 let retired=0;original.addEventListener('dispose',()=>retired++);
 rig.dispose();assert.equal(retired,1);
});
