import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHumanRenderer} from './src/human-renderer.ts';

test('renderer explains that a project can still be opened and saved without graphics contexts', async () => {
  const requested=[];
  await assert.rejects(createHumanRenderer({getContext(type){requested.push(type);return null}}), /Projects can still be opened and saved/);
  assert.deepEqual(requested,['webgl2','2d']);
});

test('software fallback reports missing assets after WebGL is unavailable', async (t) => {
  const requested=[];
  const requests=[];
  t.mock.method(globalThis,'fetch',async url=>{requests.push(String(url));return {ok:false,status:404}});
  await assert.rejects(createHumanRenderer({dataset:{},getContext(type){requested.push(type);return type==='2d'?{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}}:null}}), /complete assets folder.*HTTP 404/);
  assert.deepEqual(requested,['webgl2','2d']);
  assert.equal(requests.length,1);
  assert.match(requests[0],/assets\/human\/manifest\.json$/);
});
