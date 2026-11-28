// Project data is independent of rendering, so migration and recovery stay testable.
export const faceDefaults=Object.freeze({headWidth:.5,headHeight:.5,cheeks:.5,chin:.5,noseWidth:.5,noseProjection:.5,eyeSpacing:.5,browHeight:.5,lips:.5});
export const eyeControlDefaults=Object.freeze({blinkLeft:0,blinkRight:0,gazeHorizontal:0,gazeVertical:0});
export const expressionDefaults=Object.freeze({smile:0,frown:0,browRaise:0,browFurrow:0});

export type HairStyle = 'crop' | 'none';
export type Pose = 'relaxed' | 'tpose' | 'wave' | 'stride';
export type Garment = 'trousers' | 'skirt';
export type ColorField = 'skin' | 'outfit' | 'pants' | 'hairColor';
export type NumericField = 'height' | 'build' | 'shoulders' | 'jaw' | 'nose' | 'eyes'
  | keyof typeof faceDefaults | keyof typeof eyeControlDefaults | keyof typeof expressionDefaults;
type LegacyNumeric = 'height' | 'shoulders' | 'torso' | 'head' | 'arms' | 'legs';
type ProjectRecord = Record<string, unknown>;
type Bounds = readonly [number, number];

export type LegacyProject = Record<ColorField, string> & Record<LegacyNumeric, number> & {
  version: 1;
  name: string;
  hair: HairStyle | 'bob';
  pose: Pose;
  yaw: number;
};
export type Project = Record<ColorField, string> & Record<NumericField, number> & {
  version: 2;
  name: string;
  eyeColor: string;
  lowerGarment: Garment;
  skirtSwing: number;
  hair: HairStyle;
  pose: Pose;
  yaw: number;
  legacySource?: LegacyProject;
};

export const garmentDefaults=Object.freeze({lowerGarment:'trousers',skirtSwing:0});
const zeroToOne=<K extends string>(fields: Record<K,number>)=>Object.fromEntries<Bounds>(Object.keys(fields).map(key=>[key,[0,1]])) as Record<K,Bounds>;
export const ranges: Readonly<Record<NumericField,Bounds>>=Object.freeze({
  height:[.9,1.1],build:[0,1],shoulders:[0,1],jaw:[0,1],nose:[0,1],eyes:[0,1],
  blinkLeft:[0,1],blinkRight:[0,1],gazeHorizontal:[-1,1],gazeVertical:[-1,1],
  ...zeroToOne(expressionDefaults), ...zeroToOne(faceDefaults)
});
export const defaults: Readonly<Project>=Object.freeze({version:2,name:'Juniper',height:1,build:.5,shoulders:.5,jaw:.5,nose:.5,eyes:.5,...faceDefaults,...eyeControlDefaults,...expressionDefaults,...garmentDefaults,skin:'#ba805e',outfit:'#d97842',pants:'#3b5550',hairColor:'#493226',eyeColor:'#786448',hair:'crop',pose:'relaxed',yaw:.32});
export const presets={
  explorer:{...defaults},
  pilot:{...defaults,name:'Orion',height:1.04,build:.6,shoulders:.65,jaw:.6,nose:.55,skin:'#805339',outfit:'#e3d0a7',pants:'#3b4c5e',hair:'none'},
  botanist:{...defaults,name:'Fern',height:.97,build:.4,shoulders:.4,jaw:.4,eyes:.6,skin:'#e0b492',outfit:'#5f8073',pants:'#c5b48f',hairColor:'#654334'},
  angular:{...defaults,name:'Vale',headWidth:.3,headHeight:.58,cheeks:.16,chin:.76,jaw:.82,noseWidth:.28,noseProjection:.82,eyeSpacing:.38,browHeight:.28,lips:.22},
  rounded:{...defaults,name:'Marlowe',headWidth:.82,headHeight:.22,cheeks:.86,chin:.24,jaw:.2,noseWidth:.7,noseProjection:.3,eyeSpacing:.7,browHeight:.64,lips:.8},
  long:{...defaults,name:'Ellis',headWidth:.2,headHeight:.88,cheeks:.4,chin:.82,jaw:.38,noseWidth:.4,noseProjection:.68,eyeSpacing:.28,browHeight:.82,lips:.42}
} satisfies Record<string, Project>;

const legacyRanges: Record<LegacyNumeric, Bounds>={height:[.75,1.3],shoulders:[.65,1.4],torso:[.65,1.35],head:[.7,1.35],arms:[.7,1.3],legs:[.7,1.3]};
const appearance=['skin','outfit','pants','hairColor'] as const satisfies readonly ColorField[];

function object(x: unknown): asserts x is ProjectRecord {
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Not a Persona Forge project.');
}
function number(x: ProjectRecord,key: string,a: number,b: number){
  const value=x[key];
  if(typeof value!=='number'||!Number.isFinite(value)||value<a||value>b)throw Error(`Invalid ${key} value.`);
}
function common(x: ProjectRecord,styles: readonly unknown[]){
  if(typeof x.name!=='string'||!x.name.trim()||x.name.length>60)throw Error('Character name must be 1–60 characters.');
  for(const k of appearance){
    const color=x[k];
    if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))throw Error(`Invalid ${k} color.`);
  }
  if(!styles.includes(x.hair))throw Error('Unknown hair style.');
  if(!(['relaxed','tpose','wave','stride'] as readonly unknown[]).includes(x.pose))throw Error('Unknown pose.');
}
function known(x: object,keys: readonly string[]){
  for(const k of Object.keys(x))if(!keys.includes(k))throw Error(`Unknown project field: ${k}.`);
}
function legacy(x: unknown): LegacyProject{
  object(x);
  if(x.version!==1)throw Error('Invalid legacy source.');
  common(x,['crop','bob','none']);
  for(const[k,[a,b]]of Object.entries(legacyRanges))number(x,k,a,b);
  if(x.yaw!==undefined)number(x,'yaw',-Number.MAX_VALUE,Number.MAX_VALUE);
  const clean: ProjectRecord={version:1,name:x.name};
  for(const k of [...Object.keys(legacyRanges),...appearance,'hair','pose'])clean[k]=x[k];
  clean.yaw=x.yaw??.32;
  // All fields above have been checked and unknown fields are not copied.
  return clean as LegacyProject;
}
export function validate(x: unknown): Project {
  object(x);
  if(x.version!==2)throw Error(Number(x.version)>2?'This project needs a newer version of Persona Forge.':'Expected a version 2 Persona Forge project.');
  known(x,[...Object.keys(defaults),'legacySource']);
  common(x,['crop','none']);
  const normalized={...x};
  for(const [key,value]of Object.entries({...faceDefaults,...eyeControlDefaults,...expressionDefaults,...garmentDefaults}))if(!Object.hasOwn(x,key))normalized[key]=value;
  for(const[k,[a,b]]of Object.entries(ranges))number(normalized,k,a,b);
  if(normalized.lowerGarment!=='trousers'&&normalized.lowerGarment!=='skirt')throw Error('Unknown lower garment.');
  number(normalized,'skirtSwing',-.12,.12);
  number(x,'yaw',-Number.MAX_VALUE,Number.MAX_VALUE);
  if(x.eyeColor!==undefined&&(typeof x.eyeColor!=='string'||!/^#[0-9a-f]{6}$/i.test(x.eyeColor)))throw Error('Invalid eyeColor color.');
  const p: ProjectRecord={...normalized,eyeColor:x.eyeColor??defaults.eyeColor,name:(x.name as string).trim()};
  if(x.legacySource!==undefined){
    known(x.legacySource as object,[...Object.keys(legacyRanges),...appearance,'version','name','hair','pose','yaw']);
    p.legacySource=legacy(x.legacySource);
  }
  // This is the format boundary: validation has checked every populated field.
  return structuredClone(p) as Project;
}
export const LEGACY_NOTICE='Version 1 project converted approximately. Original proportions are retained in the project, but geometry is not preserved. Rounded bob maps to crop.';
export function migrate(x: unknown): {project: Project; notice: string | null}{
  object(x);
  if(x.version===2)return{project:validate(x),notice:x.legacySource?LEGACY_NOTICE:null};
  if(x.version!==1)throw Error(Number(x.version)>2?'This project needs a newer version of Persona Forge.':'Not a supported Persona Forge project.');
  const source=legacy(x),clamp=(v: number,a: number,b: number)=>Math.max(a,Math.min(b,v));
  const project: Project={...defaults,name:source.name,height:clamp(source.height,.9,1.1),shoulders:clamp(.5+(source.shoulders-1)/.8,0,1),hair:source.hair==='bob'?'crop':source.hair,pose:source.pose,yaw:source.yaw,legacySource:source};
  for(const k of appearance)project[k]=source[k];
  return{project:validate(project),notice:LEGACY_NOTICE};
}
export function parseProject(text: string){
  if(new TextEncoder().encode(text).length>100000)throw Error('Project must be 100 KB or smaller.');
  return migrate(JSON.parse(text));
}
export class History {
  states: Project[];
  index: number;
  constructor(s: Project){this.states=[structuredClone(s)];this.index=0;}
  push(s: Project){if(JSON.stringify(this.states[this.index])===JSON.stringify(s))return;this.states=this.states.slice(0,this.index+1);this.states.push(structuredClone(s));if(this.states.length>41)this.states.shift();this.index=this.states.length-1;}
  undo(){if(this.index>0)this.index--;return structuredClone(this.states[this.index]);}
  redo(){if(this.index<this.states.length-1)this.index++;return structuredClone(this.states[this.index]);}
}
