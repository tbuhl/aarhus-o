import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
const assets=readdirSync('assets').filter(f=>/\.(jpg|hdr)$/.test(f))
const imports=assets.map((f,i)=>'import f'+i+' from "./assets/'+f+'"').join('\n')
const outputs=assets.map((f,i)=>JSON.stringify(f)+':f'+i).join(',')
const filesModule=imports+'\nexport default {'+outputs+'}'
const result=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',write:false,minify:true,loader:{'.jpg':'binary','.hdr':'binary'},plugins:[{
 name:'include-assets',setup(b){
 b.onResolve({filter:/^game-files$/},()=>({path:'files',namespace:'game'}))
 b.onLoad({filter:/.*/,namespace:'game'},()=>({contents:filesModule,resolveDir:process.cwd()}))
 }}]})
const code=result.outputFiles[0].text
const page=read('src/index.html','utf8').replace('TITLEFONT',read('fonts/title.ttf').toString('base64')).replace('UIFONT',read('fonts/ui.ttf').toString('base64')).replace('GAMECODE',()=>code)
const notices=['Three.js',read('node_modules/three/LICENSE','utf8'),'Barlow and Barlow Condensed',read('fonts/OFL.txt','utf8'),'Map data © OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright','Sky and material maps from Poly Haven, CC0. https://polyhaven.com/license'].join('\n')
write('Aarhus-O.html',page+'\n<!--\n'+notices+'\n-->')

