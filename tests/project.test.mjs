import test from 'node:test';import assert from 'node:assert/strict';
import {defaults,ranges,faceDefaults,eyeControlDefaults,expressionDefaults,garmentDefaults,presets,validate,migrate,parseProject,History} from '../src/project.js';
import {defaults as old} from '../src/model.js';
test('v2 defaults and all archetypes validate and are detached copies',()=>{for(const p of [defaults,...Object.values(presets)])assert.deepEqual(validate(p),p);const copy=validate(defaults);copy.name='Other';assert.equal(defaults.name,'Juniper');});
test('strict numbers, keys, names, colors and enums',()=>{for(const [k,[min,max]] of Object.entries(ranges))for(const value of [NaN,Infinity,'0.5',null,min-1,max+1])assert.throws(()=>validate({...defaults,[k]:value}));for(const x of [{version:3},{version:1},{hair:'bob'},{pose:'dance'},{skin:'#fff'},{name:''},{name:' '.repeat(4)},{name:'a'.repeat(61)},{yaw:Infinity},{unknown:1}])assert.throws(()=>validate({...defaults,...x}));for(const x of [null,[],5])assert.throws(()=>validate(x));});
test('all endpoints accepted and missing properties rejected',()=>{for(const[k,[a,b]]of Object.entries(ranges)){assert.equal(validate({...defaults,[k]:a})[k],a);assert.equal(validate({...defaults,[k]:b})[k],b);}for(const k of Object.keys(defaults).filter(k=>k!=='eyeColor'&&!Object.hasOwn(faceDefaults,k)&&!Object.hasOwn(eyeControlDefaults,k)&&!Object.hasOwn(expressionDefaults,k)&&!Object.hasOwn(garmentDefaults,k))){const x={...defaults};delete x[k];assert.throws(()=>validate(x),k);}});
test('legacy migration is explicit, approximate and non-mutating',()=>{const source={...old,height:1.3,shoulders:.65,head:1.35,arms:.7,legs:1.3,hair:'bob'};const before=structuredClone(source),{project,notice}=migrate(source);assert.deepEqual(source,before);assert.equal(project.version,2);assert.equal(project.height,1.1);assert.equal(project.hair,'crop');assert.deepEqual(project.legacySource,source);assert.match(notice,/approximately/);assert.match(notice,/geometry is not preserved/);assert.deepEqual(migrate(project).project,project);project.legacySource.name='changed';assert.equal(source.name,old.name);});
test('legacy malformed, future and unsafe input rejected',()=>{for(const x of [{...old,height:99},{...old,skin:{}},{...old,pose:'dance'},{...defaults,version:9}])assert.throws(()=>migrate(x));assert.throws(()=>parseProject('x'));assert.throws(()=>parseProject(' '.repeat(100001)));assert.throws(()=>validate({...defaults,legacySource:null}));assert.throws(()=>validate({...defaults,legacySource:{...old,unknown:1}}));});
test('roundtrip preserves colors and original legacy data',()=>{const migrated=migrate(old).project;assert.deepEqual(parseProject(JSON.stringify(migrated)).project,migrated);assert.equal(parseProject(JSON.stringify(defaults)).notice,null);});
test('history is bounded, detached and removes redo on edits',()=>{const h=new History(defaults);h.push({...defaults,name:'Second'});h.push({...defaults,name:'Third'});const previous=h.undo();assert.equal(previous.name,'Second');previous.name='Mutated';assert.equal(h.states[h.index].name,'Second');assert.equal(h.redo().name,'Third');h.undo();h.push({...defaults,name:'Branch'});assert.equal(h.redo().name,'Branch');for(let i=0;i<60;i++)h.push({...defaults,name:'N'+i});assert.equal(h.states.length,41);for(let i=0;i<100;i++)h.undo();assert.equal(h.index,0);});

test('pre-eye projects retain their pose and receive the default eye color',()=>{
 const previous={...defaults,name:'  River  ',pose:'wave'};
 delete previous.eyeColor;
 const restored=parseProject(JSON.stringify(previous)).project;
 assert.equal(restored.eyeColor,defaults.eyeColor);
 assert.deepEqual([restored.name,restored.pose],['River','wave']);
 for(const eyeColor of [null,123,'#12345g']){
  assert.throws(()=>validate({...defaults,eyeColor}),/Invalid eyeColor color/);
 }
 assert.equal(previous.eyeColor,undefined);
});

test('legacy projects without yaw use the original camera default',()=>{
 const previous={...old};delete previous.yaw;
 const {project}=migrate(previous);
 assert.equal(project.yaw,.32);
 assert.equal(project.legacySource.yaw,.32);
 assert.equal(previous.yaw,undefined);
 assert.throws(()=>validate({...defaults,legacySource:{...old,version:2}}),/Invalid legacy source/);
 assert.throws(()=>migrate({...old,version:0}),/Not a supported Persona Forge project/);
});

test('saving a duplicate snapshot neither increases history nor drops redo',()=>{
 const history=new History(defaults);
 const next={...defaults,name:'River'};history.push(next);
 const restored=history.undo();
 history.push(structuredClone(restored));
 assert.equal(history.states.length,2);
 assert.equal(history.index,0);
 assert.deepEqual(history.redo(),next);
});
