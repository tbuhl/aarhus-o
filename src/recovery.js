import {el} from './ui.js'

export const supplies=[
 {id:21,key:'bandage',name:'Bandage',space:2,time:2.5,cap:75,amount:12,info:'+12 HP up to 75'},
 {id:22,key:'aid',name:'First aid kit',space:8,time:4.5,cap:75,amount:75,info:'Restore to 75 HP'},
 {id:23,key:'medkit',name:'Med kit',space:14,time:6,cap:100,amount:100,info:'Restore to 100 HP'},
 {id:24,key:'drink',name:'Energy drink',space:4,time:3,cap:100,amount:40,info:'+40 HP over 40 s'}
]
export const supply=id=>supplies[id-21]
export const volume=s=>supplies.reduce((n,o)=>n+(s.meds?.[o.id]||0)*o.space,0)
export function recovery(state,cfg,say,audio){
 const v=state.vitals
 const bar=el('recovery'),list=el('quickHeal')
 let boost=0,active=null,left=0,stamp=''
 for(const o of supplies){
   const item=document.createElement('span')
   item.innerHTML='<kbd data-key="'+o.key+'"></kbd>'+o.name+' <b>0</b>'
   list.append(item)
 }
 const show=()=>{
   if(boost>0)el('boostFill').style.transform='scaleX('+boost/supply(24).amount+')'
   const next=[v.live,Math.ceil(boost),active?.id,active&&left.toFixed(1),active&&cfg.bindings[active.key],...Object.values(state.meds)].join('/')
   if(stamp===next)return
   stamp=next
   bar.hidden=!active
   if(active){
     el('healAction').textContent=active.name+'   ·   '+left.toFixed(1)+' s'
     el('healBar').style.width=(1-left/active.time)*100+'%'
     el('cancelHeal').textContent='Press '+document.querySelector('#quickHeal [data-key='+active.key+']').textContent+' to cancel'
   }
   list.hidden=!v.live||!volume(state)
   if(!list.hidden)for(const [i,o] of supplies.entries()){
     const item=list.children[i],n=state.meds[o.id]
     item.hidden=!n
     if(n)item.lastElementChild.textContent='×'+n
   }
   el('boost').hidden=boost<=0
   if(boost>0)el('boostTime').textContent=Math.ceil(boost)+' s'
 }
 function cancel(){
   if(!active)return
   active=null;show();say('Healing cancelled')
 }
 function reset(){active=null;boost=0;show()}
 function use(id){
   const o=supply(id)
   if(active?.id===id){cancel();return false}
   if(active)return say('Finish or cancel '+active.name.toLowerCase()+' first')
   if(!state.meds[id])return say('No '+o.name.toLowerCase()+' in backpack')
   if(!v.live)return say('Use healing supplies during a match')
   if(id===24&&boost>0)return say('Energy drink already active')
   if(id!==24&&v.hp>=o.cap)return say(o.name+' heals up to '+o.cap+' HP')
   active=o;left=o.time;audio.fx('equip');show()
   return true
 }
 function update(dt){
   if(boost>0){
     const next=Math.max(0,boost-dt)
     v.hp=Math.min(100,v.hp+Math.ceil(boost)-Math.ceil(next))
     boost=next
   }
   if(active&&(left-=dt)<=0){
     const o=active
     active=null
     if(o.id===24||v.hp<o.cap){
       state.meds[o.id]--
       if(o.id===24)boost=o.amount
       else v.hp=Math.min(o.cap,v.hp+o.amount)
       audio.fx('equip')
     }
   }
   show()
 }
 return {reset,use,cancel,update,get dip(){return active?.9*Math.min(1,(active.time-left)*4,left*4):0},get active(){return active},get boost(){return boost},
   binding:code=>supplies.find(o=>cfg.bindings[o.key]===code)?.id}
}

