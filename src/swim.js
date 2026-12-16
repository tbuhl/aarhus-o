import {edges} from './geometry.js'

// Group crossings by metre of latitude. Each polygon retains its own holes
// so overlapping bridge decks don't cancel one another.
function index(polys){
 const rows=new Map()
 for(const [id,poly] of polys.entries())for(const ring of poly)edges(ring,([a,b],[c,d])=>{
   if(b===d)return
   const line={a,b,d,slope:(c-a)/(d-b),id}
   for(let j=Math.floor(Math.min(b,d));j<=Math.floor(Math.max(b,d));j++){
     if(!rows.has(j))rows.set(j,[])
     rows.get(j).push(line)
   }
 })
 return (x,z)=>{
   const lines=rows.get(Math.floor(z))
   if(!lines)return false
   let current=-1,inside=false
   for(const {a,b,d,slope,id} of lines){
     if(id!==current&&inside)return true
     current=id
     if((b>z)!==(d>z)&&x<a+(z-b)*slope)inside=!inside
   }
   return inside
 }
}
export function swimming(world,p,valid,game,audio,surface){
 const wet=index(world.sea),lip=index(world.lip),deck=index(world.bridges),within=index(world.swimLimit)
 let phase=0,stroke=0,warning=0
 const open=(x,z)=>wet(x,z)&&!deck(x,z)&&!valid.building(x,z)
 const entry=(x,z)=>!deck(x,z)&&(lip(x,z)||open(x,z))
 function enter(){
   Object.assign(p,{swimming:true,rooftop:false,grounded:false,crouched:false,duck:0,tuck:0,
     crossing:null,vy:0,y:surface-1.29})
   phase=stroke=warning=0
   game.pause();game.recovery.cancel()
   audio.fx('splash')
   game.say('Swimming  ·  Face a quay or pier to climb out')
 }
 function move(dt,right,forward,fast){
   const speed=(fast?3.15:1.97)/Math.max(1,Math.hypot(right,forward))
   const sn=Math.sin(p.h),cs=Math.cos(p.h)
   const dx=(right*cs+forward*sn)*speed*dt,dz=(right*sn-forward*cs)*speed*dt
   const x=p.x,z=p.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07))
   warning-=dt
   for(let i=0;i<n;i++){
     const X=p.x+dx/n,Z=p.z+dz/n
     if(wet(X,Z)){p.x=X;p.z=Z}
     else{
       if(!within(X,Z)&&warning<=0){game.say('100 m swim limit  ·  Turn back toward the island');warning=1.5}
       if(wet(X,p.z))p.x=X
       if(wet(p.x,Z))p.z=Z
     }
   }
   const d=Math.hypot(p.x-x,p.z-z)
   phase+=dt*2.35+d*1.52
   stroke+=d
   if(stroke>1.82){stroke-=1.82;audio.fx('stroke')}
   p.y=surface-1.29+Math.sin(phase)*.046+Math.sin(phase*1.58)*.021
   return d/dt
 }
 function exit(){
   if(!p.swimming||deck(p.x,p.z))return
   for(const offset of [0,.28,-.28,.6,-.6,.95,-.95,1.35,-1.35]){
     const dx=Math.sin(p.h+offset),dz=-Math.cos(p.h+offset)
     let edge=0
     for(let t=.08;t<2.35;t+=.08){
       const x=p.x+dx*t,z=p.z+dz*t
       if(deck(x,z))break
       if(wet(x,z)){if(edge)break;continue}
       if(!edge){
         if(!lip(x,z)||t>1.46)break
         edge=t
       }
       if(t-edge>.91)break
       if(t-edge>=.52&&valid(x,z)&&!valid.building(x,z)&&valid(x+.14*dx,z+.14*dz)){
         return {x,z,y:valid.floor(x,z),span:t,edge,climb:true,fromWater:true}
       }
     }
   }
 }
 function climb(){
   const plan=exit()
   if(!plan){game.say('Move closer and face a clear bank');return}
   p.swimming=false
   p.crossing={...plan,x0:p.x,y0:p.y,z0:p.z,high:plan.y+.12,duration:.96,time:0}
   audio.fx('splash')
 }
 return {surface,open,wet,lip,entry,within,move,enter,exit,climb}
}
