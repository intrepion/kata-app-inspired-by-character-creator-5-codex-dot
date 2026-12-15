import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
const browser=args.includes('--browser');
const root=resolve(args.find(arg=>arg!=='--browser') ?? join(here,'../..'));
const temp=realpathSync(tmpdir());
const work=mkdtempSync(join(temp,'persona-coverage-'));
const raw=join(work,'raw');
const config=join(here,'scope.json');
const loader=pathToFileURL(join(here,'loader.mjs')).href;
const scope=JSON.parse(readFileSync(config,'utf8')).scope;
const copy=(source,to)=>{mkdirSync(dirname(to),{recursive:true});copyFileSync(source,to);};
const files=dir=>readdirSync(dir,{withFileTypes:true}).filter(x=>x.isFile()).map(x=>x.name).sort();
const run=(cwd,args,cfg=config,hits=raw)=>{
 const env={...process.env,KATA_COVERAGE_CONFIG:cfg};
 if(hits)env.KATA_COVERAGE_RUN=hits;else delete env.KATA_COVERAGE_RUN;
 execFileSync(process.execPath,args,{cwd,env,stdio:'inherit',timeout:120000});
};
try {
 mkdirSync(raw);
 for(const file of ['index.html','package.json',...Object.keys(scope),'vendor/three.core.min.js','vendor/three.module.min.js','vendor/loaders/GLTFLoader.js','vendor/utils/BufferGeometryUtils.js','vendor/exporters/GLTFExporter.js'])copy(join(root,file),join(work,file));
 for(const name of files(join(root,'src')))copy(join(root,'src',name),join(work,'src',name));
 // Exercise shipped geometry fixtures as well as the editor's isolated cases.
 for(const name of ['foundation.glb','manifest.json','hair-cards/hair-cards.glb']){
  const file=join('assets','human',name);copy(join(root,file),join(work,file));
 }
 copy(join(root,'tests','eye-fixture.mjs'),join(work,'tests','eye-fixture.mjs'));
 const existing=['blink-project','distinct-project','expression-project','expression-rig',
  'eye-rig','hair-card-groom','hair-groom','human-framing','human-software','model',
  'pose-export-binding','pose-morphs','project','renderer','skirt-project','skirt-rig'];
 for(const name of existing){
  const file=join('tests',name+'.test.mjs');
  copy(join(root,file),join(work,file));
 }
 for(const sub of ['','tests'])for(const f of files(join(here,'cases',sub)))copy(join(here,'cases',sub,f),join(work,sub,f));
 const normal=[...files(work).filter(x=>x.endsWith('.test.mjs')),...files(join(work,'tests')).filter(x=>x.endsWith('.test.mjs')).map(x=>'tests/'+x)];
 const special=files(join(work,'tests')).filter(x=>x.endsWith('.case.mjs')).map(x=>'tests/'+x);
 assert.ok(normal.length&&special.length);
 run(work,['--import',loader,'--test','--test-concurrency=1',...normal]);
 run(work,['--import',loader,'--import','./fixture.mjs','--test','--test-concurrency=1',...special]);
 const qa=files(join(here,'server-cases')).filter(f=>f.endsWith('.test.mjs'));
 assert.equal(qa.length,2);
 for(const [i,f] of qa.entries()){
  const cwd=join(work,'server-'+i), cfg=join(cwd,'scope.json');
  copy(join(root,'server.mjs'),join(cwd,'server.mjs'));copy(join(here,'server-cases',f),join(cwd,f));
  writeFileSync(cfg,JSON.stringify({scope:{'server.mjs':'module'},emitFallback:true}));
  run(cwd,['--import',loader,'--test',f],cfg);
 }
 if(browser)run(work,[join(here,'browser-case.mjs'),root,join(raw,'browser.json')],config,null);
 run(work,[join(here,'report.mjs'),raw,join(here,'coverage-report.json')],config,null);
} finally {
 const safe=realpathSync(work);
 if(safe!==work||dirname(safe)!==temp||!basename(safe).startsWith('persona-coverage-')||!statSync(safe).isDirectory())throw Error('Unexpected temp location');
 rmSync(safe,{recursive:true,force:true});
}
