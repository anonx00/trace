import {mkdir,copyFile,writeFile,readFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist');
// Start clean so stale releases never accumulate in dist/.
await rm(dist,{recursive:true,force:true});
const files=['index.html','fonts.css','node-symbols.js','assets/fonts/dm-sans-latin.woff2','assets/fonts/space-grotesk-latin.woff2','assets/fonts/dm-sans-OFL.txt','assets/fonts/space-grotesk-OFL.txt','assets/fonts/SOURCES.txt','knowledge-graph.js','story-player.js','mind.css','reader.css','reader-experience.js','research-home.js','research-home.css','universe-field.js','universe.css','observatory.css','home-layout.css','cyber.css','universe.js','news-intel.js','catalog.js','security-data.js','defensive-commands.js','community-detections.js','hacktricks-data.js','scenario-data.js','s3-notes.js','data.js','favicon.svg','generated/docs.json','generated/news.json','docs/cybersecurity-attack-dataset-review.md'];
files.push('research-index.js','coverage-view.js','research-experience.css','route-utils.js','evidence-data.js','evidence-view.js','workspace.css');
files.push('first-trace.js','first-trace.css','atlas-graphics.js','atlas-design.css','polish.css');
files.push('cheatsheet-data.js','field-counters.js','rulehound.js','generated/rulehound-aws.json','refine.css');
for(const file of files){const target=path.join(dist,file);await mkdir(path.dirname(target),{recursive:true});await copyFile(path.join(root,file),target);}
await writeFile(path.join(dist,'.nojekyll'),'');
// The page needs section titles and cross-service references from docs.json,
// not each guide's outbound link list (63% of the file), so the published copy
// drops it and its whitespace. The checked-in index is unchanged.
const docsIndex=JSON.parse(await readFile(path.join(root,'generated/docs.json'),'utf8'));
for(const doc of docsIndex.documents)delete doc.links;
await writeFile(path.join(dist,'generated/docs.json'),JSON.stringify(docsIndex));

// One stylesheet: the sources are concatenated in the order index.html lists
// them, so the cascade is unchanged. Comments and whitespace are dropped; nothing
// inside declarations is rewritten.
const html=await readFile(path.join(root,'index.html'),'utf8');
const stylesheetTag=/^[ \t]*<link rel="stylesheet" href="\.\/([\w-]+\.css)">\r?\n?/gm;
const cssOrder=[...html.matchAll(stylesheetTag)].map(match=>match[1]);
const minify=css=>css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ').replace(/\s*([{};])\s*/g,'$1').trim();
const bundle=(await Promise.all(cssOrder.map(file=>readFile(path.join(root,file),'utf8')))).map(minify).join('\n')+'\n';

// Every module and the stylesheet get one content-derived suffix per release. A
// fresh HTML document can never pair a new navigation bar with a cached old router.
const modules=files.filter(file=>file.endsWith('.js'));
const contents=Object.fromEntries(await Promise.all(modules.map(async file=>[file,await readFile(path.join(root,file),'utf8')])));
contents['trace.css']=bundle;
const versioned=Object.keys(contents);
const release=createHash('sha256').update(versioned.map(file=>contents[file]).join('\n')).digest('hex').slice(0,12);
const manifest=Object.fromEntries(versioned.map(file=>[file,file.replace(/\.(js|css)$/,`.${release}.$1`)]));
function rewrite(text){
  return text.replace(/(['"])(\.\/)?([\w-]+\.(?:js|css))\1/g,(match,quote,prefix,file)=>manifest[file]?`${quote}${prefix||''}${manifest[file]}${quote}`:match);
}
for(const file of versioned)await writeFile(path.join(dist,manifest[file]),rewrite(contents[file]));

// Preload every module the router imports, so the browser fetches the whole
// graph in parallel instead of discovering it one import level at a time.
const graph=[],seen=new Set(['universe.js']),queue=['universe.js'];
while(queue.length){
  const file=queue.shift();
  for(const match of contents[file].matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([\w-]+\.js)['"]/g)){
    if(!seen.has(match[1])&&contents[match[1]]){seen.add(match[1]);graph.push(match[1]);queue.push(match[1]);}
  }
}
const preloads=[
  ...['dm-sans-latin','space-grotesk-latin'].map(font=>`<link rel="preload" href="./assets/fonts/${font}.woff2" as="font" type="font/woff2" crossorigin>`),
  '<link rel="preload" href="./generated/docs.json" as="fetch" crossorigin>',
  ...graph.map(file=>`<link rel="modulepreload" href="./${manifest[file]}">`),
];
let firstStylesheet=true;
const page=rewrite(html.replace(stylesheetTag,()=>{if(!firstStylesheet)return '';firstStylesheet=false;return '  <link rel="stylesheet" href="./trace.css">\n';}))
  .replace('</head>',`  ${preloads.join('\n  ')}\n  <meta name="trace-release" content="${release}">\n</head>`);
await writeFile(path.join(dist,'index.html'),page);
await writeFile(path.join(dist,'release.json'),JSON.stringify({release,stylesheets:cssOrder,preloadedModules:graph.length,assets:manifest},null,2));
console.log(`Built ${files.length} static assets. Release ${release}: ${cssOrder.length} stylesheets in one ${Math.round(bundle.length/1024)} KB bundle, ${graph.length} preloaded modules.`);
