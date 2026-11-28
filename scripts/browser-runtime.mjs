import {createHash} from 'node:crypto';
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {basename, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const src=join(root,'src');
const command=process.argv[2];
if(!['--check','--rebuild','--verify'].includes(command))throw Error('Usage: node scripts/browser-runtime.mjs --check|--rebuild|--verify');

const marker='// Generated browser runtime; edit ';
const normalize=text=>text.replaceAll('\r\n','\n');
const digest=text=>createHash('sha256').update(normalize(text)).digest('hex');
const read=async file=>normalize(await readFile(join(src,file),'utf8'));
const names=await readdir(src);
const sources=new Map();
for(const ts of names.filter(name=>name.endsWith('.ts')&&!name.endsWith('.d.ts'))){
  sources.set(ts.replace(/\.ts$/,'.js'),{name:ts,hash:digest(await read(ts))});
}
if(!sources.size)throw Error('No browser TypeScript modules found');
const header=(source,body)=>marker+source.name+' and run npm run build:runtime.\n'
  + '// Source SHA-256: '+source.hash+'; output SHA-256: '+digest(body)+'\n';

if(command==='--check'){
  // The unchanged Pages job and the app runtime need no npm dependencies.
  for(const [js,source] of sources){
    const current=await read(js);
    const body=current.split('\n').slice(2).join('\n');
    if(current!==header(source,body)+body)throw Error(js+' is stale. Run npm ci && npm run build:runtime.');
  }
  for(const name of names.filter(name=>name.endsWith('.js')&&!sources.has(name))){
    if((await read(name)).startsWith(marker))throw Error(name+' has no matching TypeScript source');
  }
} else {
  const {default:ts}=await import('typescript');
  const filename=join(root,'tsconfig.json');
  const config=ts.readConfigFile(filename,ts.sys.readFile);
  const parsed=ts.parseJsonConfigFileContent(config.config??{},ts.sys,root);
  const program=ts.createProgram(parsed.fileNames,parsed.options);
  const diagnostics=[config.error,...parsed.errors,...ts.getPreEmitDiagnostics(program)].filter(Boolean);
  if(diagnostics.length){
    console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{
      getCurrentDirectory:()=>root,getCanonicalFileName:name=>name,getNewLine:()=>'\n'
    }));
    process.exit(1);
  }
  const outputs=new Map();
  const result=program.emit(undefined,(name,body)=>outputs.set(basename(name),normalize(body)));
  if(result.emitSkipped||outputs.size!==sources.size)throw Error('TypeScript did not emit exactly the browser runtime modules');
  for(const [name,source] of sources){
    if(!outputs.has(name))throw Error('No TypeScript output: '+name);
    const body=outputs.get(name),generated=header(source,body)+body;
    if(command==='--rebuild')await writeFile(join(src,name),generated);
    else if(await read(name)!==generated)throw Error(name+' does not match the TypeScript compiler output');
  }
}
console.log('Verified '+sources.size+' browser runtime modules ('+command.slice(2)+').');
