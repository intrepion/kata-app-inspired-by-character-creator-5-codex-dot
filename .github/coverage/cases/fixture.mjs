import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
 if(s==='./human-renderer.js'&&c.parentURL===file('./src/app.ts'))return next(file('./preview.mjs'),c);
 return next(s==='../vendor/three.module.min.js'&&[file('./src/human-framing.ts'),file('./src/expression-rig.ts')].includes(c.parentURL)?file('./vector.mjs'):s,c);
}});
const file=n=>new URL(n,import.meta.url).href;
registerHooks({resolve(s,c,next){
 if(s==='./human-renderer.js'&&c.parentURL===file('./src/app.ts'))return next(file('./preview.mjs'),c);
 return next(s==='../vendor/three.module.min.js'&&[file('./src/human-framing.ts'),file('./src/expression-rig.ts')].includes(c.parentURL)?file('./vector.mjs'):s,c);
}});
