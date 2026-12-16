import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 const snap=async label=>{await page.waitForTimeout(380);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 const sea=await page.evaluate(()=>{
   const {keys,cfg,player:p,valid,advance,teleport,round,world}=testWorld
   const walk=t=>{for(let i=0;i<60*t;i++)advance(1/60)}
   const press=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}))
   const go=()=>{keys.add('KeyW');keys.add('ShiftLeft')}
   teleport(513,-62,90,0);go();walk(42)
   if(!p.swimming||!valid.swim.wet(p.x,p.z)||valid.swim.within(p.x+.12,p.z))throw Error('Missing swim limit '+p.x)
   let limit=Infinity
   for(const poly of [...world.islands,...world.piers,...world.bath])for(const ring of poly)ring.forEach(([x,z],i)=>{
     const [a,b]=ring[(i+1)%ring.length],u=a-x,v=b-z
     const f=Math.max(0,Math.min(1,((p.x-x)*u+(p.z-z)*v)/(u*u+v*v)))
     limit=Math.min(limit,Math.hypot(p.x-x-u*f,p.z-z-v*f))
   })
   p.h=-Math.PI/2;walk(36);keys.clear()
   if(!valid.swim.exit())throw Error('Quay climb unavailable')
   press('KeyX');walk(1.2)
   if(!p.grounded||p.swimming||!valid(p.x,p.z))throw Error('Quay climb failed')
   if(!teleport(327,50,90,0))throw Error('Channel start')
   go();press('Space');walk(2)
   if(!p.swimming||p.air)throw Error('Channel jump failed '+JSON.stringify(p))
   walk(10);keys.clear()
   if(!valid.swim.exit())throw Error('Opposite bank '+JSON.stringify(p))
   const old=cfg.bindings.vault
   cfg.bindings.vault='KeyU'
   press('KeyX')
   if(!p.swimming)throw Error('Hard-coded climb key')
   press('KeyU');cfg.bindings.vault=old;walk(1.1)
   if(!valid(p.x,p.z)||p.x<358||!p.grounded||p.swimming)throw Error('Channel exit failed '+JSON.stringify(p))
   const across=p.x
   Object.assign(p,{x:345,z:50,h:Math.PI/2,y:14,grounded:false})
   round.drop.redeploy(1,0,15,{x:320,y:15,z:50})
   for(let j=0;j<600&&p.air;j++)round.update(.025)
   if(p.air||!p.swimming||p.rooftop||!valid.swim.wet(p.x,p.z))throw Error('Wet canopy landing '+JSON.stringify(p))
   return {limit,across,landing:[p.x,p.z]}
 })
 console.log('Harbour',sea)
 assert(Math.abs(sea.limit-100)<.1)
 await snap('swim')
 const court=await page.evaluate(()=>{
   const {world,valid,teleport,keys,player:p,advance}=testWorld
   const yards=new Set()
   for(const [i,room] of world.rooms.entries())for(const [,,w,x,z,a,ring] of room.doors){
     if(!ring)continue
     yards.add(i+'-'+ring)
     if(!teleport(x-Math.sin(a),z+Math.cos(a),a*180/Math.PI,0))throw Error('Interior blocked '+i)
     keys.add('KeyW')
     for(let j=0;j<90;j++)advance(1/60)
     keys.clear()
     if(!valid(p.x,p.z)||valid.building(p.x,p.z)||p.y!==0)throw Error('Courtyard blocked '+i)
   }
   return yards.size
 })
 assert.equal(court,6)
 await snap('courtyard')
 const building=await page.evaluate(()=>{
   const {practice,game,player:p,keys,advance,valid,places,teleport,camera,cfg}=testWorld
   const angle=-.294,c=Math.cos(angle),s=Math.sin(angle)
   const wp=(u,v)=>[-589.31+u*c-v*s,1289.62+u*s+v*c]
   const sprint=n=>{keys.add('KeyW');keys.add('ShiftLeft');for(let j=0;j<n;j++)advance(1/60);keys.clear()}
   for(let i=0;i<4;i++){
     const a=i*Math.PI/2
     if(!teleport(...wp(-49*Math.sin(a),49*Math.cos(a)),(angle+a)*180/Math.PI,0))throw Error('Terrace')
     sprint(120)
     if(p.y!==6.9||Math.hypot(p.x+589.31,p.z-1289.62)>39)throw Error('Library entrance '+i)
   }
   teleport(...places[11].slice(1));sprint(580)
   if(!p.grounded||Math.abs(p.y-9.9)>.1)throw Error('Ramp '+JSON.stringify(p))
   teleport(...wp(0,74),-16.845+180,0);sprint(100)
   const wall=Math.hypot(p.x+589.31,p.z-1289.62)
   if(wall<77||wall>77.5)throw Error('Wall '+wall)
   teleport(...places[10].slice(1));practice.update(.01)
   const center=t=>t.disc.getWorldPosition(camera.position.clone())
   const tests=practice.targets.map(center)
   practice.update(.35)
   const movers=practice.targets.filter((t,i)=>center(t).distanceTo(tests[i])>.001)
   if(!movers.length||movers.some(t=>!t.kind))throw Error('Target motion')
   const kinds=new Set()
   for(const t of practice.targets){
     const n=camera.position.clone().set(0,0,1).transformDirection(t.rig.matrixWorld),at=center(t)
     const start=at.clone().addScaledVector(n,1),end=at.clone().addScaledVector(n,-1)
     if(!practice.intercept(start,end)||practice.intercept(start,end))throw Error('Target feedback '+t.kind)
     kinds.add(t.kind)
   }
   const total=practice.score
   practice.update(1)
   const t=practice.targets.find(t=>t.kind===0&&t.rig.position.y===6.9)
   camera.position.copy(center(t));camera.position.z+=2;camera.lookAt(center(t))
   game.press(cfg.bindings.fire);game.update(.016)
   if(practice.score<=total)throw Error('Missing scoring integration')
   const item=game.state.slots[0],stock=game.state.stock[8],empty=item.rounds
   game.press(cfg.bindings.reload)
   for(let j=0;j<90;j++)game.update(1/60)
   if(item.rounds<=empty||game.state.stock[8]!==stock)throw Error('Training refill')
   teleport(...places[11].slice(1))
   return {targets:practice.targets.length,moving:movers.length,kinds:kinds.size,wall,total}
 })
 console.log('Dokk1 and courtyard access',court,building)
 assert.equal(building.kinds,4)
 await snap('library')
 await page.keyboard.press('Home')
 await page.waitForFunction(()=>document.getElementById('training').hidden)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
