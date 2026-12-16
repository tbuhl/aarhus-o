// A match code describes the initial layout. Each system owns a sequence,
// so adding a new drop cannot change the route or move the final circle.
export function matchCode(){
 return crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0').toUpperCase()
}
export function stream(code,name){
 if(!code)return Math.random
 let state=parseInt(code,16)
 for(const c of name)state=Math.imul(state^c.charCodeAt(0),16777619)
 // Mulberry32
 return ()=>{
   state=(state+0x6d2b79f5)|0
   let x=Math.imul(state^(state>>>15),state|1)
   x^=x+Math.imul(x^(x>>>7),x|61)
   return ((x^(x>>>14))>>>0)/4294967296
 }
}
