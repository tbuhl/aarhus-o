import {supplies} from './recovery.js'
import {el} from './ui.js'

const actions={
 forward:['Forward','KeyW'],back:['Backward','KeyS'],left:['Move left','KeyA'],right:['Move right','KeyD'],
 run:['Run / hold breath (4×)','ShiftLeft'],jump:['Jump / exit / deploy','Space'],crouch:['Toggle crouch','ControlLeft'],vault:['Vault / climb','KeyX'],map:['Island map','KeyM'],settings:['Settings','KeyP'],
 hud:['Toggle HUD','KeyH'],fullscreen:['Fullscreen','KeyF'],reset:['Return to start','Home'],sound:['Mute sound','KeyV'],
 lookLeft:['Look left','ArrowLeft'],lookRight:['Look right','ArrowRight'],lookUp:['Look up','ArrowUp'],lookDown:['Look down','ArrowDown'],
 focus:['Zoom in (hold)','KeyZ'],
 pickup:['Interact / loot / zip line','KeyE'],reload:['Reload','KeyR'],primary:['Primary 1','Digit1'],secondary:['Primary 2','Digit2'],sidearm:['Sidearm','Digit3'],
 optic:['Cycle sight','KeyQ'],fire:['Fire (also LMB)','KeyB'],aim:['Aim (also RMB)','KeyC'],inventory:['Inventory (also Tab)','KeyI'],mode:['Game modes','KeyG']
}
supplies.forEach((o,i)=>actions[o.key]=['Use '+o.name.toLowerCase(),'Digit'+(i+4)])
const controls=[
 ['sensitivity','Mouse sensitivity',100,10,300,'%'],
 ['fov','Field of view',67,50,100,'°'],
 ['bob','Head movement',100,0,150,'%'],
 ['resolution','Render scale',100,50,150,'%'],
 ['volume','Master volume',60,0,100,'%'],
 ['stepsVolume','Opponent footsteps',100,0,150,'%'],
 ['shotsVolume','Opponent shots and hits',100,0,150,'%'],
 ['headphones','3D headphone audio',true],
 ['toggleAds','Toggle aim (standard / red dot)',false],
 ['toggleScope','Toggle aim (4× scope)',false],
 ['invert','Invert vertical look',false],
 ['muted','Mute sound',false]
]
const id='aarhus-o.settings.v1'
function defaults(){
 const bindings=Object.fromEntries(Object.entries(actions).map(([k,a])=>[k,a[1]]))
 return {bindings,...Object.fromEntries(controls.map(([k,,v])=>[k,v]))}
}
function keyName(code){
 return code.replace(/^Key|^Digit/,'').replace('Arrow','').replace('ShiftLeft','Shift').replace('ShiftRight','R Shift').replace('ControlLeft','Ctrl').replace('ControlRight','R Ctrl')
}
const allowed=code=>/^(Key[A-Z]|Digit[0-9]|Shift(Left|Right)|Control(Left|Right)|Arrow(Left|Right|Up|Down)|Numpad(\d|Add|Subtract|Multiply|Divide|Enter|Decimal)|Space|Enter|Backspace|Home|End|PageUp|PageDown|Insert|Delete|Comma|Period|Slash|Semicolon|Quote|Backquote|Backslash|BracketLeft|BracketRight|Minus|Equal)$/.test(code)
export function preferences(){
 const cfg=defaults()
 try{
   const saved=JSON.parse(localStorage.getItem(id))
   if(saved){
     for(const [k,,v,lo,hi] of controls)if(typeof saved[k]===typeof v&&(typeof v==='boolean'||saved[k]>=lo&&saved[k]<=hi))cfg[k]=saved[k]
     // Older profiles only contain movement bindings. Preserve their swaps,
     // then fill any unassigned actions with unique keys.
     if(saved.bindings&&!saved.bindings.sidearm&&saved.bindings.secondary){
       saved.bindings.sidearm=saved.bindings.secondary==='Digit2'?'Digit3':saved.bindings.secondary
       delete saved.bindings.secondary
     }
     const taken=new Set()
     for(const k of Object.keys(actions)){
       let code=saved.bindings?.[k]
       if(k==='reset'&&code==='KeyR'&&!saved.bindings.reload)code='Home'
       if(allowed(code)&&!taken.has(code)){cfg.bindings[k]=code;taken.add(code)}
       else delete cfg.bindings[k]
     }
     for(const k of Object.keys(actions))if(!cfg.bindings[k]){
       const code=[actions[k][1],...Object.values(actions).map(a=>a[1])].find(c=>!taken.has(c))
       cfg.bindings[k]=code;taken.add(code)
     }
   }
 }catch{}
 return cfg
}
export function settings(cfg,onChange,pause,audio){
 const menu=el('settings'),hint=el('feedback')
 let capture=null,keyboard=false,local=true,recapture=false
 const buttons={},inputs={}
 const code=k=>keyName(cfg.bindings[k])
 const help=()=>keyboard?'Select an action, then press a key. Duplicate keys swap places.':'Changes are saved on this browser.'
 function refresh(message){
   document.querySelectorAll('[data-key]').forEach(b=>b.textContent=code(b.dataset.key))
   for(const row of document.querySelectorAll('.slotRow')){
     const key=row.querySelector('.slotKey')
     key.dataset.number=row.dataset.slot
     key.classList.toggle('changed',key.textContent!==row.dataset.slot)
   }
   el('moveKeys').textContent=['forward','left','back','right'].map(code).join('')
   el('close').querySelector('kbd').textContent=code('map')
   document.querySelector('#map .shortcuts').textContent=code('fullscreen')+'  Fullscreen  ·  '+code('hud')+'  HUD  ·  '+code('sound')+'  Sound  ·  '+code('reset')+'  Start'
   for(const [k,b] of Object.entries(buttons)){
     b.textContent=capture===k?'Press key…':code(k)
     b.classList.toggle('active',capture===k)
   }
   for(const [k,,,lo,,suffix] of controls){
     const input=inputs[k]
     if(lo===undefined)input.checked=cfg[k]
     else{input.value=cfg[k];input.nextElementSibling.textContent=cfg[k]+suffix}
   }
   hint.textContent=!local?'Local storage unavailable. Changes last for this session.':message||help()
 }
 function save(message){
   try{localStorage.setItem(id,JSON.stringify(cfg))}catch{local=false}
   refresh(message);onChange()
 }
 for(const [k,label,,lo,hi] of controls){
   const row=document.createElement('label'),input=document.createElement('input')
   row.className='option';row.textContent=label;inputs[k]=input;input.id='pref-'+k
   row.append(input)
   if(lo===undefined)input.type='checkbox'
   else{input.type='range';input.min=lo;input.max=hi;row.append(document.createElement('output'))}
   input.oninput=()=>{cfg[k]=lo===undefined?input.checked:Number(input.value);save()}
   const sound=['volume','muted','stepsVolume','shotsVolume','headphones'].includes(k)
   el(sound?'audioOptions':'prefs').append(row)
 }
 el('prefs').append(el('errorLog'))
 for(const [k,[label]] of Object.entries(actions)){
   const row=document.createElement('div'),b=document.createElement('button')
   row.className='bind';row.textContent=label;buttons[k]=b;b.id='bind-'+k;b.setAttribute('aria-label','Bind '+label)
   b.onclick=()=>{capture=k;refresh('Press a key for '+label.toLowerCase()+'. Escape cancels.')}
   row.append(b);el('bindings').append(row)
 }
 function tab(id){
   keyboard=id==='controls';capture=null
   for(const [name,body] of [['general','prefs'],['controls','bindings'],['audioTab','audioPanel']]){
     el(body).hidden=id!==name
     el(name).setAttribute('aria-pressed',String(id===name))
   }
   refresh()
 }
 for(const button of el('directionTest').querySelectorAll('button')){
   button.onclick=()=>{
     const [x,z]=button.dataset.direction.split(',').map(Number)
     hint.textContent=audio.demo(x,z)||'Playing footsteps · '+button.textContent
     button.classList.remove('listening')
     void button.offsetWidth
     button.classList.add('listening')
   }
 }
 function toggle(show=menu.hidden){
   pause();menu.hidden=!show;capture=null
   if(show){recapture=document.pointerLockElement===el('view');document.exitPointerLock?.();tab('general');const body=menu.querySelector('section');body.tabIndex=-1;body.focus();body.scrollTop=0}
   else{
     const canvas=el('view')
     canvas.focus()
     if(recapture&&!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
     recapture=false
   }
 }
 for(const id of ['general','controls','audioTab'])el(id).onclick=()=>tab(id)
 el('gear').onclick=()=>toggle(true);el('done').onclick=el('dismiss').onclick=()=>toggle(false)
 el('reset').onclick=()=>{capture=null;Object.assign(cfg,defaults());save('Default settings restored.')}
 menu.onclick=e=>{if(e.target===menu)toggle(false)}
 function handle(e){
   if(menu.hidden)return false
   if(e.code==='Tab'){
     const list=[...menu.querySelectorAll('button,input')].filter(n=>n.offsetParent)
     if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1).focus()}
     else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus()}
     return true
   }
   if(capture){
     e.preventDefault()
     if(e.repeat)return true
     if(e.code==='Escape'){capture=null;refresh();return true}
     if(!allowed(e.code)){refresh('Choose a letter, number, arrow, Shift, Ctrl, Space or punctuation key.');return true}
     const old=cfg.bindings[capture],dupe=Object.keys(actions).find(a=>cfg.bindings[a]===e.code)
     if(dupe)cfg.bindings[dupe]=old
     const label=actions[capture][0];cfg.bindings[capture]=e.code;capture=null
     save(label+' assigned to '+keyName(e.code)+(dupe&&old!==e.code?' · '+actions[dupe][0]+' moved to '+keyName(old):''))
   }else if(!e.repeat&&(e.code==='Escape'||e.code===cfg.bindings.settings&&!(e.code==='Space'||e.code==='Enter'))){e.preventDefault();toggle(false)}
   return true
 }
 refresh()
 return {toggle,handle,save,refresh}
}
