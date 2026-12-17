import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('./',import.meta.url);
await mkdir(new URL('dist/',root),{recursive:true});
for(const name of ['index.html','app.js','style.css','features.js'])await copyFile(new URL(`public/${name}`,root),new URL(`dist/${name}`,root));
await copyFile(new URL('../../LICENSE.md',root),new URL('dist/LICENSE.md',root));
console.log(`Built v2.4.0 · Build 9BB26EC4.016 at ${fileURLToPath(new URL('dist/',root))}`);
