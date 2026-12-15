import test from 'node:test';import assert from 'node:assert/strict';import{defaults,presets,ranges,validate,History,mesh,exportOBJ}from'../src/model.js';
test('all original archetypes validate',()=>{for(const p of Object.values(presets))assert.equal(validate(p).version,1);});
test('invalid versions and bounds rejected',()=>{assert.throws(()=>validate({...defaults,version:2}));for(const k of Object.keys(ranges))assert.throws(()=>validate({...defaults,[k]:Infinity}));assert.throws(()=>validate({...defaults,skin:'red'}));assert.throws(()=>validate({...defaults,pose:'invalid'}));});
test('untrusted names remain plain text and length bounded',()=>{assert.equal(validate({...defaults,name:'<script>alert(1)</script>'}).name,'<script>alert(1)</script>');assert.throws(()=>validate({...defaults,name:'x'.repeat(61)}));});
test('history branches and returns independent copies',()=>{const h=new History(defaults);h.push({...defaults,head:1.2});assert.equal(h.undo().head,1);h.push({...defaults,head:.9});assert.equal(h.redo().head,.9);const p=h.undo();p.head=5;assert.equal(h.undo().head,1);});
test('history limit retains 41 states',()=>{const h=new History(defaults);for(let i=0;i<80;i++)h.push({...defaults,name:String(i)});assert.equal(h.states.length,41);});
test('all poses have finite nonempty original mesh',()=>{for(const pose of ['relaxed','tpose','wave','stride']){const m=mesh({...defaults,pose});assert.ok(m.length>1000);assert.ok(m.every(f=>f.v.length===3&&f.v.flat().every(Number.isFinite)));}});
test('height morph affects vertical geometry',()=>{const max=p=>Math.max(...mesh(p).flatMap(f=>f.v.map(v=>v[1])));assert.ok(max({...defaults,height:1.2})>max(defaults)*1.19);});
test('OBJ contains 3 vertices per face and no injected line',()=>{const m=mesh(defaults),s=exportOBJ(m,'test\no other');assert.equal(s.split('\n').filter(x=>x.startsWith('v ')).length,m.length*3);assert.equal(s.split('\n').filter(x=>x.startsWith('f ')).length,m.length);assert.equal(s.includes('\no other'),false);});

test('legacy optional camera yaw falls back without changing style or pose',()=>{
 const previous={...defaults,hair:'bob',pose:'stride'};delete previous.yaw;
 const loaded=validate(previous);
 assert.deepEqual([loaded.yaw,loaded.hair,loaded.pose],[defaults.yaw,'bob','stride']);
 assert.equal(previous.yaw,undefined);
});

test('legacy hair styles produce different geometry without touching the head',()=>{
 const bald=mesh({...defaults,hair:'none'}),crop=mesh(defaults),bob=mesh({...defaults,hair:'bob'});
 const hair=faces=>faces.filter(face=>face.part==='hair').length;
 assert.equal(hair(bald),0);
 assert.ok(hair(crop)>0);
 assert.ok(hair(bob)>hair(crop));
 const head=faces=>faces.filter(face=>face.part==='head');
 assert.deepEqual(head(bald),head(crop));
 assert.deepEqual(head(crop),head(bob));
});

test('no-op legacy history entries preserve the next redo state',()=>{
 const h=new History(defaults),next={...defaults,name:'Edited'};
 h.push(next);h.undo();h.push(structuredClone(defaults));
 assert.equal(h.states.length,2);
 assert.deepEqual(h.redo(),next);
 assert.deepEqual(h.redo(),next);
});
