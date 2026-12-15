import test from 'node:test';
import assert from 'node:assert/strict';
class Element{
 events={};value='';dataset={};classList={add(){},toggle(){}};attrs={};
 addEventListener(n,f){this.events[n]=f}
 emit(n,e={}){return this.events[n]?.({preventDefault(){},...e})}
 click(){return this.onclick?.()} setAttribute(k,v){this.attrs[k]=v}
 setPointerCapture(id){this.captured=id}
}
const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
const saved=new Map([['kata-persona-v2','{unreadable']]), win=new Element();
Object.assign(globalThis,{window:win,location:{search:''},document:{getElementById:el,querySelectorAll:()=>[]},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},requestAnimationFrame:()=>1,cancelAnimationFrame(){},ResizeObserver:class{observe(){}},confirm:()=>false});
test('exact editor remains usable after preview fails and saves committed changes, history, and view independently',async t=>{
 await import('../src/app.ts');await new Promise(setImmediate);
 assert.match(el('load-state').textContent,/asset fixture unavailable/);
 assert.equal(el('export').disabled,true);assert.equal(el('snapshot').disabled,true);
 assert.equal(saved.get('kata-persona-v2'),'{unreadable');
 await el('export').click();el('snapshot').click();
 assert.equal(saved.get('kata-persona-v2'),'{unreadable');
 const read=()=>JSON.parse(saved.get('kata-persona-v2'));
 el('name').value='  River  ';el('name').emit('change');assert.equal(read().name,'River');
 el('lowerGarment').value='skirt';el('lowerGarment').emit('change');assert.equal(el('skirt-controls').hidden,false);
 el('skirtSwing').value='.2';el('skirtSwing').emit('input');assert.equal(read().skirtSwing,0);
 el('skirtSwing').emit('change');assert.ok(read().skirtSwing>0);
 el('undo').click();assert.equal(read().skirtSwing,0);
 el('redo').click();assert.ok(read().skirtSwing>0);
 const name=read().name;
 await el('file').onchange({target:{files:[{size:20,text:async()=>JSON.stringify({...read(),name:'Other'})}]}});
 assert.equal(read().name,name);
 await el('file').onchange({target:{files:[{size:100001}]}});
 assert.match(el('status').textContent,/100 KB/);
 el('side').click();assert.ok(Math.abs(read().yaw-Math.PI/2)<1e-10);
 el('stage').emit('pointerdown',{clientX:10,pointerId:5});el('stage').emit('pointermove',{clientX:30});el('stage').emit('pointerup');
 assert.equal(el('stage').captured,5);assert.ok(read().yaw>Math.PI/2);
 const beforeOrbit=read().yaw;
 el('stage').emit('keydown',{key:'ArrowRight'});
 assert.ok(Math.abs(read().yaw-beforeOrbit-.1)<1e-9);
 el('name').value='   ';el('name').emit('change');assert.equal(read().name,'Untitled');
 let sample=.4;t.mock.method(Math,'random',()=>sample);
 el('randomize').click();assert.equal(read().hair,'crop');
 sample=.95;el('randomize').click();assert.equal(read().hair,'none');
 assert.match(el('status').textContent,/A new variation/);
});
