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
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const result=await page.evaluate(()=>{
   const {game,scene,camera,teleport,player,valid}=testWorld
   const vector=()=>camera.position.clone()
   function sample(p,n){
     const a=p.clone().addScaledVector(n,.13),b=p.clone().addScaledVector(n,-.13)
     const check=()=>game.trace(a,b)
     const hit=check()
     if(!hit?.pane||hit.point.distanceTo(p)>.01)return
     return {hit,check,a,b,p,n}
   }
   function ground(m,j){
     const at=i=>vector().fromBufferAttribute(m.geometry.attributes.position,j+i)
     const p=at(0).lerp(at(2),.5)
     const n=at(3).sub(at(0)).cross(at(1).sub(at(0))).normalize()
     return sample(p,n)
   }
   const glazing=scene.children.find(m=>m.userData.solidGlass)
   let window,neighbor
   for(let j=0;j<glazing.geometry.attributes.position.count&&!window;j+=16){
     const pane=ground(glazing,j),other=ground(glazing,j+8)
     if(!pane||!other)continue
     for(const side of [1,-1]){
       const {p,n}=pane,eye=p.clone().addScaledVector(n,side*2.35)
       const near=p.clone().addScaledVector(n,side),inside=p.clone().addScaledVector(n,-side)
       if(!valid(eye.x,eye.z)||valid.building(eye.x,eye.z)||!valid(near.x,near.z)||valid.building(near.x,near.z)||
         !valid(inside.x,inside.z)||!valid.building(inside.x,inside.z))continue
       if(game.trace(eye,p.clone().addScaledVector(n,-side*.05))?.pane!==pane.hit.pane)continue
       if(teleport(eye.x,eye.z,Math.atan2(-side*n.x,side*n.z)*180/Math.PI,-5)){
         window=pane;neighbor=other;break
       }
     }
   }
   if(!window)throw Error('Missing street panes')
   let upper,car
   for(const m of scene.children){
     if(!m.isMesh)continue
     const g=m.geometry
     if(!upper&&m.material.userData.panes&&!m.material.userData.panes.band){
       const {position,uv}=g.attributes
       for(let j=0;j<position.count&&!upper;j+=4){
         const at=i=>vector().fromBufferAttribute(position,j+i)
         const u=(.5-uv.getX(j))/(uv.getX(j+3)-uv.getX(j))
         const v=(Math.ceil(uv.getY(j))+.5-uv.getY(j))/(uv.getY(j+1)-uv.getY(j))
         if(!(v>0&&v<1&&u>0&&u<1))continue
         const left=at(0).lerp(at(1),v),right=at(3).lerp(at(2),v)
         upper=sample(left.lerp(right,u),at(3).sub(at(0)).cross(at(1).sub(at(0))).normalize())
       }
     }
     if(!car&&m.material.userData.carGlass){
       const mat=m.matrixWorld.clone()
       for(let i=0;i<m.count&&!car;i++){
         m.getMatrixAt(i,mat)
         for(let j=0;j<g.attributes.position.count&&!car;j+=3){
           if(!g.attributes.glassPart.getX(j))continue
           const at=k=>vector().fromBufferAttribute(g.attributes.position,j+k).applyMatrix4(mat)
           car=sample(at(0).add(at(1)).add(at(2)).multiplyScalar(1/3),at(1).sub(at(0)).cross(at(2).sub(at(0))).normalize())
         }
       }
     }
   }
   if(!upper||!car)throw Error('Missing upper pane or car')
   globalThis.traverse=()=>{
     const {advance,keys}=testWorld
     const {p,n}=window
     const angle=Math.atan2(p.x-player.x,player.z-p.z)
     const go=code=>{
       globalThis.dispatchEvent(new KeyboardEvent('keydown',{code}));keys.clear()
       const started=!!player.crossing
       for(let i=0;i<80;i++)advance(1/60)
       return [started,player.grounded,!!valid.building(player.x,player.z),valid(player.x,player.z)]
     }
     const side=Math.sign((player.x-p.x)*n.x+(player.z-p.z)*n.z)
     if(!teleport(p.x+side*n.x,p.z+side*n.z,angle*180/Math.PI,0))throw Error('Approach obstructed')
     if(valid.building(player.x,player.z))throw Error('Start is inside')
     const enter=go('Space')
     player.h=angle+Math.PI
     const exit=go('KeyX')
     return [enter,exit]
   }
   const shot={p:window.a.clone(),origin:window.a.clone(),velocity:window.b.clone().sub(window.a).multiplyScalar(60),age:0,power:10,m:{}}
   game.shots.push(shot);game.update(1/60)
   if(game.shots.length)throw Error('Glass failed to stop initial contact')
   game.decals.add(upper.hit);game.decals.add(car.hit)
   globalThis.recheck=()=>[window,neighbor,upper,car].map(o=>o.check()?.pane??null)
   const damage=recheck()
   const armor=[]
   for(let tier=0;tier<3;tier++){
     game.state.gear[1]={id:15+tier,durability:1}
     game.state.gear[2]={id:18+tier,durability:1}
     armor.push([game.absorb(1,100),game.absorb(2,100),game.absorb(1,100),game.absorb(2,100)])
   }
   game.state.gear[1]={id:17,durability:230}
   game.state.gear[2]={id:20,durability:250}
   const yaw=player.h,pitch=player.p
   game.state.aim=1
   const first={...game.sway()}
   game.update(.1);game.state.aim=1
   const second={...game.sway()}
   game.state.aim=0
   const idle=game.sway()
   return {damage,armor,sway:first.pitch!==second.pitch&&first.yaw!==second.yaw&&
     idle.pitch===0&&idle.yaw===0&&player.h===yaw&&player.p===pitch}
 })
 console.log(result)
 await page.waitForTimeout(500)
 await page.screenshot({path:'checks/glass.jpg',quality:94})
 const crossing=await page.evaluate(()=>traverse())
 console.log('Jump in and vault out',crossing)
 assert.deepEqual(crossing,[[true,true,true,true],[true,true,false,true]])
 const reset=await page.evaluate(()=>{testWorld.game.newRound();return recheck()})
 const intact=await page.evaluate(()=>traverse())
 assert.equal(intact[0][0],false)
 assert.equal(intact[0][2],false)
 assert.deepEqual(errors,[])
 assert(result.sway&&reset.every(id=>id>0)&&new Set(reset).size===4)
 assert.deepEqual(result.damage,[null,reset[1],0,null])
 assert.deepEqual(result.armor,[[70,70,100,80],[60,60,100,80],[45,45,100,80]])
 console.log('Window isolation, pass-through, reset, armor breakage and aim drift checks passed.')
}finally{await browser.close()}
