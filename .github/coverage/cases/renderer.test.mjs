import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import {createHumanSoftwareRenderer} from './src/human-software-renderer.js';

test('software preview draws nearer geometry and stops presenting when disposed', () => {
  let latest, presented=0;
  const canvas={width:24,height:24,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)}),
    putImageData:(image)=>{latest=image;presented++},
  })};
  const preview=createHumanSoftwareRenderer(canvas);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene();
  const geometry=new T.PlaneGeometry(1,1);
  const mesh=(color,z)=>{
    const m=new T.Mesh(geometry,new T.MeshBasicMaterial({color}));
    m.position.z=z;
    scene.add(m);
  };
  mesh(0xff0000,0.4);
  mesh(0x0000ff,0);
  preview.render(scene,camera);
  assert.equal(canvas.dataset.renderer,'software-human');
  const center=4*(12*24+12);
  assert.deepEqual(Array.from(latest.data.slice(center,center+4)),[255,0,0,255]);
  preview.dispose();
  preview.render(scene,camera);
  assert.equal(presented,1);
});

test('software preview keeps opaque skin visible through a translucent surface', () => {
  let image;
  const canvas={width:24,height:24,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })};
  const preview=createHumanSoftwareRenderer(canvas);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene();
  const mesh=(params,z)=>{
    const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial(params));
    m.position.z=z;
    scene.add(m);
  };
  mesh({color:0x0000ff,transparent:true,opacity:0.5,depthWrite:false},0.4);
  mesh({color:0xff0000},0);
  preview.render(scene,camera);
  const center=4*(11*24+13);
  const [red,green,blue,alpha]=image.data.slice(center,center+4);
  assert.ok(red>100 && blue>100);
  assert.equal(green,0);
  assert.equal(alpha,255);
});

test('software preview skips transparent texels and refreshes the texture when its version changes', () => {
  let image;
  const canvas={width:18,height:18,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })};
  const preview=createHumanSoftwareRenderer(canvas);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene(), plane=new T.PlaneGeometry(1,1);
  const pixels=new Uint8Array([0,255,0,0]);
  const texture=new T.DataTexture(pixels,1,1);
  texture.wrapS=T.RepeatWrapping;
  texture.wrapT=T.MirroredRepeatWrapping;
  texture.flipY=true;
  const background=new T.Mesh(plane,new T.MeshBasicMaterial({color:0xff0000}));
  const detail=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,alphaTest:0.5}));
  detail.position.z=0.2;
  scene.add(background,detail);
  const offset=(9*18+10)*4;
  const pixel=()=>Array.from(image.data.slice(offset,offset+4));
  preview.render(scene,camera);
  assert.deepEqual(pixel(),[255,0,0,255]);
  preview.render(scene,camera);
  assert.deepEqual(pixel(),[255,0,0,255]);
  texture.image.data=new Uint8Array([0,255,0,255]);
  texture.needsUpdate=true;
  preview.render(scene,camera);
  assert.deepEqual(pixel(),[0,255,0,255]);
});

test('software preview honors vertex color and ignores helper meshes', () => {
  let image;
  const canvas={width:12,height:12,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })};
  const preview=createHumanSoftwareRenderer(canvas);
  preview.setSize(1800,24);
  assert.equal(canvas.width,900);
  assert.equal(canvas.height,12);
  assert.equal(canvas.style.width,'1800px');
  preview.setSize(12,12);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene();
  const detail=new T.PlaneGeometry(1,1).toNonIndexed();
  detail.deleteAttribute('normal');
  detail.setAttribute('color',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],3));
  const body=new T.Mesh(detail,new T.MeshBasicMaterial({vertexColors:true}));
  const helper=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xff0000}));
  helper.name='ground';
  helper.position.z=.5;
  scene.add(body,helper);
  preview.render(scene,camera);
  const offset=4*(6*12+7);
  assert.deepEqual(Array.from(image.data.slice(offset,offset+4)),[0,0,255,255]);
});

test('software preview requires a 2D context and culls reversed front-only faces', () => {
  assert.throws(()=>createHumanSoftwareRenderer({getContext:()=>null}),/2D canvas/);
  let image;
  const canvas={width:16,height:16,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })};
  const preview=createHumanSoftwareRenderer(canvas);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene();
  const g=new T.PlaneGeometry(1,1);
  const main=new T.Mesh(g,new T.MeshBasicMaterial({color:0xff0000}));
  const reversed=new T.Mesh(g,new T.MeshBasicMaterial({color:0x00ff00,side:T.FrontSide}));
  reversed.rotation.y=Math.PI;
  reversed.position.z=.5;
  scene.add(main,reversed);
  const offset=4*(8*16+9);
  const pixel=()=>Array.from(image.data.slice(offset,offset+4));
  preview.render(scene,camera);
  assert.deepEqual(pixel(),[255,0,0,255]);
  reversed.material.side=T.BackSide;
  preview.render(scene,camera);
  assert.deepEqual(pixel(),[0,255,0,255]);
});

test('software preview uses material groups and does not draw hidden materials', () => {
  let image;
  const preview=createHumanSoftwareRenderer({width:24,height:24,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene(), geometry=new T.PlaneGeometry(1.5,1.5);
  geometry.addGroup(0,3,0);
  geometry.addGroup(3,3,1);
  const red=new T.MeshBasicMaterial({color:0xff0000});
  const green=new T.MeshBasicMaterial({color:0x00ff00,visible:false});
  scene.add(new T.Mesh(geometry,[red,green]));
  const colors=()=> {
    const found=new Set();
    for(let i=0;i<image.data.length;i+=4) found.add(image.data.slice(i,i+3).join(','));
    return found;
  };
  preview.render(scene,camera);
  assert.ok(colors().has('255,0,0'));
  assert.ok(!colors().has('0,255,0'));
  green.visible=true;
  preview.render(scene,camera);
  assert.ok(colors().has('255,0,0') && colors().has('0,255,0'));
});

test('software preview moves weighted vertices when a bone moves', () => {
  let image;
  const preview=createHumanSoftwareRenderer({width:32,height:32,dataset:{},style:{},getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(data)=>{image=data},
  })});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const scene=new T.Scene(), plane=new T.PlaneGeometry(0.5,0.5);
  plane.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(16),4));
  plane.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],4));
  const bone=new T.Bone();
  const mesh=new T.SkinnedMesh(plane,new T.MeshBasicMaterial({color:0xff0000}));
  mesh.add(bone);
  mesh.bind(new T.Skeleton([bone]));
  scene.add(mesh);
  const red=(x,y)=>image.data[(y*32+x)*4]===255 && image.data[(y*32+x)*4+1]===0;
  preview.render(scene,camera);
  assert.equal(red(16,16),true);
  assert.equal(red(26,16),false);
  bone.position.x=0.65;
  preview.render(scene,camera);
  assert.equal(red(16,16),false);
  assert.equal(red(26,16),true);
});
