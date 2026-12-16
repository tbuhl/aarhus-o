import {supplies,supply,volume} from './recovery.js'
import * as T from 'three'
import {scene} from './geometry.js'
import {el} from './ui.js'
import {gearSlot,gearNames,tier,labels,types} from './equipment.js'

export const packSize=id=>id?[0,150,225,320][tier(id)]:80
export const limit=s=>packSize(s.gear[0]?.id)
export const used=s=>s.stock[8]+s.stock[9]+s.owned.size*8+volume(s)
export const quantity=o=>o.rounds??(o.id===8?32:22)
// Game tier values from https://pubg.wiki.gg/wiki/Helmet and /wiki/Vests.
export const durability=id=>(gearSlot(id)===1?[0,80,150,230]:[0,200,220,250])[tier(id)]
export const protection=(id,remaining=durability(id))=>remaining>0?[0,.30,.40,.55][tier(id)]:gearSlot(id)===2?.2:0
export function absorb(state,slot,amount){
 const item=state.gear[slot]
 if(!item||slot===0||!(amount>0))return amount
 // The item still protects at its current tier on the hit that breaks it.
 const blocked=Math.round(amount*protection(item.id,item.durability))
 item.durability=Math.max(0,item.durability-amount)
 if(!item.durability&&slot===1)state.gear[slot]=null
 return amount-blocked
}

// Render a small product view from the same models used by the world.
function thumbnails(renderer,models){
 const studio=new T.Scene(),eye=new T.OrthographicCamera(-1,1,.5,-.5,.01,12)
 const sun=new T.DirectionalLight(0xffefd7,4.1)
 sun.position.set(1,4,3);eye.position.z=4
 studio.add(sun,new T.HemisphereLight(0xe4f0ff,0xa9aea4,2.4))
 studio.environment=scene.environment
 const out=document.createElement('canvas'),g=out.getContext('2d')
 out.width=256;out.height=128
 const target=new T.WebGLRenderTarget(256,128,{samples:0})
 target.texture.colorSpace=T.SRGBColorSpace
 const prev=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),color=renderer.getClearColor(new T.Color())
 renderer.setRenderTarget(target);renderer.setClearColor(0,0)
 const image=g.createImageData(256,128),data=new Uint8Array(256*128*4)
 const result=[]
 for(let id=0;id<models.length;id++){
   const mesh=models[id].clone()
   if(id>=12&&id!==24&&gearSlot(id)!==1)mesh.rotation.set(1.31,-.23,-.1,'ZYX')
   else mesh.rotation.set(id<8?.21:.49,id<8?1.32:-.55,id<8?-.06:0,'ZYX')
   const box=new T.Box3().setFromObject(mesh,true),sz=box.getSize(new T.Vector3())
   const scale=Math.min(1.9/sz.x,.91/sz.y)
   mesh.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
   mesh.scale.setScalar(scale)
   studio.add(mesh);renderer.setRenderTarget(target);renderer.render(studio,eye)
   renderer.readRenderTargetPixels(target,0,0,256,128,data)
   for(let j=0;j<128;j++)image.data.set(data.subarray(1024*j,1024*(j+1)),1024*(127-j))
   g.putImageData(image,0,0);result.push(out.toDataURL());studio.remove(mesh)
 }
 renderer.setRenderTarget(prev);renderer.setClearColor(color,alpha);target.dispose()
 return result
}
export function inventory({renderer,models,state,player,loot,pickup,switchTo,swapPrimaries,equip,discard,canvas,heal,care,pause}){
 const thumbs=thumbnails(renderer,models)
 const menu=el('inventory')
 const level=o=>o?tier(o.id):0
 function meter(n){return '<div class="meter"><i style="width:'+Math.min(100,n*100)+'%"></i></div>'}
 function row(dest,o,detail,buttons=[],title='',progress=null){
   const r=document.createElement('div')
   r.className='invRow'
   if(o){
     const img=document.createElement('img');img.src=thumbs[o.id];img.alt=''
     r.append(img)
     if(supply(o.id))r.dataset.level='med'
     else if(o.id>=12)r.dataset.level=level(o)
   }
   const name=document.createElement('div')
   name.className='itemName'
   name.innerHTML='<strong>'+(title||labels[o.id])+'</strong><small>'+detail+'</small>'+(progress===null?'':meter(progress))
   r.append(name)
   for(const [text,fn,tag,disabled,selected] of buttons){
     const btn=document.createElement('button')
     btn.textContent=text;btn.dataset.action=tag
     btn.disabled=!!disabled
     if(selected!==undefined)btn.setAttribute('aria-pressed',selected)
     btn.onclick=()=>{el('invFeedback').textContent='';fn();if(!menu.hidden)render()}
     r.append(btn)
   }
   dest.append(r)
   return r
 }
 function detail(o){
   const id=o.id
   const med=supply(id)
   if(med)return med.info+' · '+med.time+' s · '+med.space+' space'
   if(id<8)return types[id]+(o.rounds===undefined?'':' · '+o.rounds+' loaded')
   if(id<10)return quantity(o)+' rounds'
   if(id<12)return 'Primary sight · 8 space'
   if(gearSlot(id)===0)return packSize(id)+' capacity'
   const hp=o.durability??durability(id)
   return (hp?'':'Broken · ')+Math.round(100*protection(id,hp))+'% reduction · '+hp+'/'+durability(id)+' durability'
 }
 function preview(){
   el('protection').hidden=!state.gear[1]&&!state.gear[2]
   const amount=Number(el('trial').value),copy={gear:state.gear.map(item=>item&&{...item})}
   el('trialAmount').textContent=amount+' damage'
   el('trialResult').textContent=[1,2].filter(i=>copy.gear[i]).map(i=>{
     const remaining=absorb(copy,i,amount)
     return gearNames[i]+' absorbs '+(amount-remaining)+' · '+remaining+' gets through'
   }).join('   /   ')
 }
 el('trial').oninput=preview
 function render(){
   preview()
   const ground=el('groundList'),bag=el('bagList'),worn=el('equippedList'),arms=el('weaponsList')
   const top=ground.scrollTop
   for(const node of [ground,bag,worn,arms])node.replaceChildren()
   const choices=loot.around(player,state.owned,4)
   el('groundCount').textContent=choices.length
   let source
   for(const {item:o,d} of choices){
     if(source!==o.crate){
       source=o.crate
       const label=document.createElement('div')
       label.className='crateLabel'
       label.textContent=source?'Loot crate '+source.number+'  ·  '+source.contents.length+' left':'On the ground'
       ground.append(label)
     }
     if(state.owned.has(o.id)){row(ground,o,'Already carried');continue}
     const wearing=o.id>=12&&state.gear[gearSlot(o.id)]
     if(o.id<8){
       row(ground,o,detail(o)+' · '+d.toFixed(1)+' m',[1,2].map(i=>[(state.slots[i]?'Swap ':'Take ')+i,()=>pickup(o,i),'take-'+o.id+'-'+i]))
       continue
     }
     const what=wearing?'Swap':o.id>=12&&!supply(o.id)?'Wear':'Take'
     row(ground,o,detail(o)+' · '+d.toFixed(1)+' m',[[what,()=>pickup(o),'take-'+o.id]])
   }
   if(!choices.length)row(ground,null,'Move closer to a loot marker.',[],'No items within 4 m')
   ground.scrollTop=top
   el('capacity').innerHTML=used(state)+' / '+limit(state)+meter(used(state)/limit(state))
   const v=state.vitals
   el('invHealth').textContent=v.live?v.hp+' HP'+(care.boost?'   ·   Recovery active':''):'Ready for next match'
   for(const id of state.owned){
     const where=state.optics.indexOf(id)
     const detail=where>0?'Slot '+where+' · '+labels[state.slots[where].id]:'In backpack'
     const buttons=[1,2].map(i=>[where===i?'Remove '+i:'Equip '+i,()=>equip(where===i?0:id,i),
       'sight-'+id+'-'+i,!state.slots[i],where===i])
     buttons.push(['Drop',()=>discard({id}),'drop-'+id])
     row(bag,{id},detail,buttons).classList.add('sightRow')
   }
   for(const o of supplies){
     const n=state.meds[o.id],id=o.id
     if(!n)continue
     const key=document.querySelector('#quickHeal [data-key='+o.key+']').textContent
     row(bag,o,detail(o),[[care.active===o?'Cancel':'Use '+key,()=>{if(heal(id))toggle(false)},'heal-'+id],
       ['Drop',()=>discard({id}),'drop-'+id]],o.name+' ×'+n)
   }
   for(const id of [8,9]){
     const n=state.stock[id]
     if(n)row(bag,{id},n+' rounds',[['Drop '+Math.min(20,n),()=>discard({id,rounds:Math.min(20,n)}),'drop-'+id]])
   }
   if(!used(state))row(bag,null,'Collect supplies, ammo and sights here.',[],'Empty')
   el('swapPrimaries').disabled=!state.slots[1]&&!state.slots[2]
   for(const i of [1,2,0]){
     const o=state.slots[i]
     const title=i?'Primary '+i:'3 · Sidearm'
     if(!o){row(arms,null,'Pick up a primary to fill this slot.',[],title);continue}
     const sight=state.optics[i]?labels[state.optics[i]]:'Standard'
     row(arms,o,title+' · '+o.rounds+' loaded · '+sight+(state.active===i?' · Active':''),state.active===i?[]:[['Use',()=>switchTo(i),'slot-'+i]])
   }
   for(let i=0;i<3;i++){
     const o=state.gear[i]
     if(!o)row(worn,null,i?'No protection':'Base capacity · 80',[],gearNames[i])
     else row(worn,o,detail(o),[['Drop',()=>discard(o),'drop-'+o.id]],'',i?o.durability/durability(o.id):null)
   }
 }
 function toggle(show=menu.hidden){
   if(show===!menu.hidden)return
   pause();menu.hidden=!show
   if(show){
     document.exitPointerLock?.();el('invFeedback').textContent='';render();el('invClose').focus()
   }else{
     canvas.focus()
     if(document.pointerLockElement!==canvas)canvas.requestPointerLock?.()?.catch(()=>{})
   }
 }
 el('swapPrimaries').onclick=()=>{swapPrimaries();render()}
 el('invClose').onclick=()=>toggle(false)
 el('packButton').onclick=()=>toggle(true)
 return {toggle,render,thumbnail:id=>thumbs[id]}
}
