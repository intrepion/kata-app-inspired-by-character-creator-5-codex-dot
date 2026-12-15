import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenderer,frameCharacter} from './src/renderer.js';
const tri=(z,color,part='head')=>({v:[[-1,-1,z],[1,-1,z],[0,1,z]],normals:[[0,0,1],[0,0,1],[0,0,1]],color,part});
test('software preview renders overlapping faces by depth, regardless of insertion order',()=>{
 let output;const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:(image)=>{output=image.data}};
 const canvas={getContext:k=>k==='2d'?ctx:null,dataset:{},getBoundingClientRect:()=>({width:240,height:300})};
 globalThis.devicePixelRatio=2;
 try{
  const render=createRenderer(canvas),front=tri(1,'#ff0000'),back=tri(0,'#0000ff');
  render.render([front,back],0);
  assert.equal(canvas.width,360);assert.equal(canvas.dataset.renderer,'software-depth');
  const a=output.slice();assert.ok(a.some((v,i)=>i%4===0&&v>100&&a[i+1]===0&&a[i+2]===0));
  render.render([back,front],0);assert.deepEqual(output,a);
  assert.throws(()=>createRenderer({getContext:()=>null}),/canvas preview is unavailable/);
  const large={...tri(0,'#000000','leg'),v:[[-12,-10,0],[12,-10,0],[0,10,0]]};
  assert.ok(frameCharacter([front,large],240,300,0,'face').scale>frameCharacter([front,large],240,300,0).scale);
 }finally{delete globalThis.devicePixelRatio;}
});
test('WebGL preview uploads changed geometry only and reports context loss',()=>{
 let lost=false;const uploads=[],draws=[];
 const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,isContextLost:()=>lost,bufferData:(target,data)=>uploads.push(data.length),drawArrays:(mode,offset,count)=>draws.push(count)}, {get:(o,k)=>k in o?o[k]:()=>1});
 const canvas={getContext:()=>gl,dataset:{},getBoundingClientRect:()=>({width:240,height:300})};
 globalThis.devicePixelRatio=1;
 try{
  const render=createRenderer(canvas),faces=[tri(0,'#ff0000')];
  globalThis.devicePixelRatio=0;render.render(faces,0);assert.equal(canvas.width,240);render.render(faces,.1,'face');render.render([...faces,tri(1,'#990000')],0);
  assert.deepEqual(uploads,[27,54]);assert.deepEqual(draws,[3,3,6]);assert.equal(canvas.dataset.renderer,'webgl');
  lost=true;assert.throws(()=>render.render(faces,0),/context was lost/);
 }finally{delete globalThis.devicePixelRatio;}
});

test('GPU compile and link failures surface their diagnostic messages',()=>{
 for(const phase of ['shader','program']){
  const noop=()=>{};
  const gl={
   createShader:()=>({}),shaderSource:noop,compileShader:noop,
   getShaderParameter:()=>phase!=='shader',getShaderInfoLog:()=>'fixture shader rejected',
   createProgram:()=>({}),attachShader:noop,linkProgram:noop,
   getProgramParameter:()=>phase!=='program',getProgramInfoLog:()=>'fixture program rejected',
  };
  assert.throws(()=>createRenderer({getContext:()=>gl}),new RegExp('fixture '+phase+' rejected'));
 }
});

test('portrait software preview clips off-screen body and reversed triangles',()=>{
 let rgba;
 const context={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>{rgba=image.data.slice();}};
 const canvas={getContext:k=>k==='2d'?context:null,dataset:{},getBoundingClientRect:()=>({width:240,height:300})};
 globalThis.devicePixelRatio=0;
 try{
  const preview=createRenderer(canvas), visible=tri(0,'#ff0000');
  preview.render([visible],0,'face');
  const baseline=rgba;
  assert.ok(baseline.some((v,i)=>i%4===0&&v>100&&baseline[i+1]===0));
  const reversed={...tri(.5,'#0000ff'),v:tri(.5,'#0000ff').v.toReversed()};
  const distant={...tri(.5,'#0000ff','body'),v:[[50,-1,0],[51,-1,0],[50,1,0]]};
  preview.render([visible,reversed,distant,tri(-.5,'#ff0000')],0,'face');
  assert.deepEqual(rgba,baseline);
  assert.equal(canvas.width,240);
 }finally{delete globalThis.devicePixelRatio;}
});
