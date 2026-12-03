import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {createSkinMaterial,skinDirectShader,SKIN_FILES} from './src/skin-material.ts';

test('regional skin uses four textures, preserves the original, and frees all clones',async t=>{
  const textures=[];
  t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{
    const texture=new T.Texture();
    const record={url,texture,disposed:0};
    texture.addEventListener('dispose',()=>record.disposed++);
    textures.push(record);
    return texture;
  });
  const original=new T.MeshPhysicalMaterial({metalness:.3}); original.userData={preset:'warm'};
  const {material,dispose}=await createSkinMaterial(original,8);
  assert.deepEqual(textures.map(x=>x.url.split('/').at(-1)),SKIN_FILES);
  assert.equal(original.map,null);
  assert.equal(original.metalness,.3);
  assert.equal(material.map,textures[0].texture);
  assert.equal(material.normalMap,textures[1].texture);
  assert.equal(material.roughnessMap,textures[2].texture);
  assert.equal(material.map.colorSpace,T.SRGBColorSpace);
  assert.equal(material.normalMap.anisotropy,8);
  assert.equal(material.map.flipY,false);
  assert.equal(material.userData.preset,'warm');
  assert.equal(material.ior,1.4);
  const shader={uniforms:{},fragmentShader:'#include <lights_physical_pars_fragment>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.skinThinMap.value,textures[3].texture);
  assert.match(shader.fragmentShader,/geometryViewDir/);
  assert.equal(material.customProgramCacheKey(),'persona-regional-skin-v1');
  dispose();
  assert.deepEqual(textures.map(t=>t.disposed),[1,1,1,1]);
  assert.throws(()=>skinDirectShader('unexpected'),/does not match bundled Three/);
});

test('a failed skin map load disposes maps already loaded',async t=>{
  const texture=new T.Texture();
  let n=0,disposed=0;
  texture.addEventListener('dispose',()=>disposed++);
  t.mock.method(T.TextureLoader.prototype,'loadAsync',async ()=>{if(n++)throw new Error('fixture failure');return texture;});
  await assert.rejects(createSkinMaterial(new T.MeshStandardMaterial()),/fixture failure/);
  assert.equal(disposed,1);
});
