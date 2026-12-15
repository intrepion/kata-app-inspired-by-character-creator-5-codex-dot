import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/project.ts';
import {defaults as legacy} from '../src/model.js';
class Element {
 events={};dataset={};classList={add(){},toggle(){}};attrs={}; disabled=false;
 addEventListener(n,f){this.events[n]=f} click(){return this.onclick?.()} setAttribute(k,v){this.attrs[k]=v}
}
const cache=new Map(),el=id=>{if(!cache.has(id))cache.set(id,new Element());return cache.get(id)};
const win=new Element(), links=[],blobs=[],stored=new Map([['kata-persona-v1-qa',JSON.stringify({...legacy,name:'Legacy Artist'})]]);let release,broken=false,disposed=0;
const edit=[new Element(),new Element()];edit[1].disabled=true;
const state={info:{mode:'software'},triangleCount:1800,update(p){this.name=p.name},render(){},dispose(){disposed++},exportGLB(name){this.exportName=name;return new Promise((ok,fail)=>{release=()=>broken?fail('fixture export failed'):ok(new Uint8Array([1,2,3]))})}};
Object.assign(globalThis,{previewFixture:state,window:win,location:{search:'?qa'},document:{getElementById:el,querySelector:el,querySelectorAll:s=>s.startsWith('.left')?edit:[],createElement:()=>({click(){links.push(this.download)}})},localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)},requestAnimationFrame:()=>1,cancelAnimationFrame(){},ResizeObserver:class{observe(){}},confirm:()=>true,setTimeout:()=>1});
URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:fixture'};
el('stage').toBlob=fn=>fn(new Blob(['preview']));
test('accepted project import persists QA-only state and exports restore edit controls on success or failure',async()=>{
 await import('../src/app.ts');await new Promise(setImmediate);
 assert.equal(el('load-state').hidden,true);assert.match(el('mesh-count').textContent,/CPU/);
 assert.equal(JSON.parse(stored.get('kata-persona-v2-qa')).name,'Legacy Artist');
 assert.match(el('status').textContent,/converted approximately/);
 assert.equal(JSON.parse(stored.get('kata-persona-v1-qa')).version,1);
 const project={...defaults,name:'Artist One',yaw:1.1};
 await el('file').onchange({target:{files:[{size:100,text:async()=>JSON.stringify(project)}]}});
 assert.equal(state.name,'Artist One');assert.equal(JSON.parse(stored.get('kata-persona-v2-qa')).yaw,1.1);assert.ok(!stored.has('kata-persona-v2'));
 el('save').click();assert.equal(links[0],'Artist-One.persona');assert.equal(JSON.parse(await blobs[0].text()).name,'Artist One');
 let request=el('export').click(); assert.ok(edit.every(o=>o.disabled));assert.equal(state.exportName,'Artist One');
 release();await request;assert.deepEqual(edit.map(o=>o.disabled),[false,true]);assert.equal(links[1],'Artist-One.glb');assert.equal(blobs[1].type,'model/gltf-binary');
 broken=true;request=el('export').click();release();await request;assert.deepEqual(edit.map(o=>o.disabled),[false,true]);assert.match(el('status').textContent,/fixture export failed/);assert.equal(links.length,2);
 el('snapshot').click();assert.equal(links[2],'Artist-One.png');
 el('stage').toBlob=fn=>fn(null);el('snapshot').click();
 assert.match(el('status').textContent,/PNG export failed/);assert.equal(links.length,3);
 el('stage').toBlob=()=>{throw new Error('Canvas is unavailable');};el('snapshot').click();
 assert.match(el('status').textContent,/Canvas is unavailable/);assert.equal(links.length,3);
 await el('file').onchange({target:{files:[]}});assert.equal(state.name,'Artist One');
 await el('file').onchange({target:{files:[{size:5,text:async()=>'{bad'}]}});
 assert.match(el('status').textContent,/Could not open/);assert.equal(state.name,'Artist One');
 win.events.pagehide({persisted:true});assert.equal(disposed,0);win.events.pagehide({persisted:false});assert.equal(disposed,1);
});
