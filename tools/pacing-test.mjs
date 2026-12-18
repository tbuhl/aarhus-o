import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Sample real loot interactions through movement and pickup controls. Isolate
// layout coverage from combat so each approach starts with an empty bag.
const pacing=process.argv.includes('--matches')
const all=!pacing&&process.argv.includes('--all')
const name=pacing?'pacing':all?'all-landings':'landings'
const count=Number(process.argv.find(s=>/^\d+$/.test(s))||30)
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[],results=[]
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 for(let i=0;i<count;i++){
   const row=await page.evaluate(async({i,pacing,all})=>{
     const {player:p,world,places,valid,teleport,game,keys,round:r,advance,cfg,camera}=testWorld
     const areas=(all?[0,1,2,3,4,5,6,7,8]:[0,1,2,3,7]).map(index=>{
       const [name,x,z]=places[index]
       return {name,x,z}
     })
     for(const j of all?valid.lines.keys():[3,5,6,9,12]){
       const {name,top}=valid.lines[j]
       areas.push({name:name+' roof',...top})
     }
     const code=(Math.imul(i+1,0x9e3779b1)>>>0).toString(16).padStart(8,'0').toUpperCase()
     const difficulty=Math.floor(i/10)%3
     const begin=async()=>{
       r.choose(true);r.select(difficulty)
       document.getElementById('matchCode').value=code
       await r.start()
       if(!r.status.live)throw Error('Failed to start '+code)
     }
     await begin()
     const row={code,difficulty,items:game.loot.items.length}
     if(!pacing){
       const doors=world.rooms.flatMap(room=>room.doors)
       let blocked=0,inaccessible=0
       for(const item of game.loot.items){
         const {x,y,z}=item,X=Math.round(x),Z=Math.round(z)
         if(doors.some(([,,w,a,b])=>(x-a)**2+(z-b)**2<(w+.85)**2)||
            valid.lines.some(({base:b})=>(x-b.x)**2+(z-b.z)**2<4.7**2))blocked++
         const end=camera.position.clone().set(x,y+.19,z)
         const obstacle=game.trace(end.clone().set(X,1.53,Z),end)
         if(!valid(X,Z)||!valid(x,z)||z>805||valid.building(x,z)||obstacle&&obstacle.point.distanceTo(end)>.19)inaccessible++
       }
       Object.assign(row,{blocked,inaccessible,areas:[]})
     }
     const tick=()=>{
       advance(1/60)
       if(pacing)r.update(1/60)
     }
     for(const area of pacing?[areas[i%10]]:areas){
       if(pacing){
         // Start the descent over the chosen area, then use ordinary flight
         // and movement. Early deployment avoids freefall drift.
         Object.assign(p,{x:area.x,z:area.z})
         r.drop.jump();r.drop.jump()
         for(let j=0;j<600&&p.air;j++)r.update(.1)
         if(p.air||!!p.rooftop!==!!area.y)throw Error('Landing failed '+area.name)
       }else{
         if(!teleport(...places[0].slice(1)))throw Error('Reset failed')
         if(area.y){
           // On a narrow roof the post itself can be too near the parapet
           // for a parachute. Find a legal touchdown still in boarding range.
           let pad
           for(let d=0;d<1.9&&!pad;d+=.25)for(let k=0;k<16;k++){
             const spot=valid.roofs.pad(area.x+d*Math.cos(k*Math.PI/8),area.z+d*Math.sin(k*Math.PI/8))
             if(spot&&Math.abs(spot.y-area.y)<.22){pad=spot;break}
           }
           if(!pad)throw Error('No safe pad by '+area.name)
           Object.assign(p,pad,{rooftop:true})
         }else if(!teleport(area.x,area.z,0,0))throw Error('Invalid start '+area.name)
       }
       let frames=0
       if(p.rooftop){
         dispatchEvent(new KeyboardEvent('keydown',{code:cfg.bindings.pickup}))
         keys.clear()
         if(!p.crossing?.zip)throw Error('No way down '+area.name)
         while(p.crossing&&frames<1200){tick();frames++}
         if(p.rooftop||!p.grounded)throw Error('Still on roof')
       }
       const distance=o=>Math.hypot(o.x-p.x,o.z-p.z)
       const targets=game.loot.items.filter(o=>o.id<8&&distance(o)<34).sort((a,b)=>distance(a)-distance(b))
       function clear(a,b){
         const d=Math.hypot(b.x-a.x,b.z-a.z)
         for(let t=0;t<d;t+=.05)if(!valid(a.x+(b.x-a.x)*t/d,a.z+(b.z-a.z)*t/d))return false
         return true
       }
       let target=targets.find(o=>clear(p,o)),turn
       // Compare direct and one-turn walking distances. A nearby item just
       // around a post can be much quicker than a long straight approach.
       let best=target?distance(target):Infinity
       for(let d=1;d<=8&&best>distance(targets[0]||p)+.3;d++)for(let j=0;j<24;j++){
         const a=j*Math.PI/12,q={x:p.x+d*Math.cos(a),z:p.z+d*Math.sin(a)}
         if(!clear(p,q)||!valid(q.x,q.z))continue
         for(const o of targets){
           const cost=d+Math.hypot(q.x-o.x,q.z-o.z)+.3
           if(cost<best&&clear(q,o)){best=cost;turn=q;target=o}
         }
       }
       if(!target)throw Error('No walkable primary '+area.name+' '+code+' '+JSON.stringify(targets.map(({x,z})=>[x,z])))
       keys.add(cfg.bindings.forward)
       let found
       if(turn){
         while(distance(turn)>.08&&frames<1200){
           p.h=Math.atan2(turn.x-p.x,p.z-turn.z)
           tick();frames++
         }
         keys.clear()
         for(let k=0;k<12;k++){tick();frames++}
         keys.add(cfg.bindings.forward)
       }
       while(frames<=1200){
         p.h=Math.atan2(target.x-p.x,p.z-target.z)
         // Check actual interaction range and line of sight from the approach.
         found=game.loot.around(p,game.state.owned).some(o=>o.item===target)
         if(found)break
         tick();frames++
       }
       keys.clear()
       if(!found)throw Error('Unreachable '+area.name+' '+code+' '+JSON.stringify({turn,frames,x:p.x,z:p.z,y:p.y,d:distance(target),swim:p.swimming,tx:target.x,tz:target.z,targets:targets.map(o=>[o.x,o.z])}))
       if(!pacing)row.areas.push({area:area.name,seconds:+(frames/60).toFixed(2),id:target.id})
       else{
         game.press(cfg.bindings.pickup)
         if(r.status.pacing.firstPickup==null)throw Error('Missed interaction')
         row.area=area.name
       }
     }
     if(pacing){
       // A controlled late-game probe, not a balance or win-rate simulation.
       // Give the player health so all six phases can be observed. Move to
       // the final point once at 60 seconds. Leave bot health and AI intact.
       let moved=false
       for(let n=0;n<6100&&r.status.live;n++){
         const {end}=r.status.zone
         if(!moved&&r.status.pacing.elapsed>=60){
           if(!teleport(end.x,end.z,30,0))throw Error('Unreachable endpoint')
           moved=true
         }
         r.status.hp=100
         r.update(.1)
       }
       if(r.status.live)throw Error('Clock overrun')
       Object.assign(row,r.status.pacing)
     }
     r.leave()
     return row
   },{i,pacing,all})
   results.push(row)
   console.log(i+1,row.code,row.items,pacing?[row.firstPickup,row.firstContact,row.survivors,row.tiebreak]:[row.inaccessible,row.blocked,Math.max(...row.areas.map(a=>a.seconds))])
   writeFileSync('checks/'+name+'.json',JSON.stringify(results,null,2))
   assert(row.items>2000)
   if(!pacing)assert(!row.blocked&&!row.inaccessible&&row.areas.length===(all?25:10))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
