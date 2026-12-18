const clamp=(v:number)=>Math.min(1,Math.max(-1,v))
const directions=['KeyD','KeyA','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
export function controls(active:()=>boolean){
 const held=new Set<string>()
 let tx=0,ty=0,aim=false,buttons=0,bash=0,pulse=false
 function reset(){held.clear();buttons=bash=0;aim=pulse=false}
 function move(e:PointerEvent){
  if(!active()||e.pointerType!=='mouse'||(e.target as Element)?.closest?.('button'))return
  buttons=e.buttons
  if(e.clientX<0||e.clientY<0)return
  if(directions.some(k=>held.has(k)))return
  tx=6*clamp((e.clientX/innerWidth-.5)*2.42);ty=3*clamp((.5-e.clientY/innerHeight)*2.42);aim=true
 }
 addEventListener('pointermove',move)
 addEventListener('pointerdown',e=>{if(!active()||(e.target as Element)?.closest?.('button'))return;buttons=e.buttons;if(e.button===2)pulse=true})
 addEventListener('pointerup',e=>{buttons=e.buttons})
 addEventListener('contextmenu',e=>{if(active())e.preventDefault()})
 document.addEventListener('pointerleave',()=>{buttons=0;aim=false;pulse=false})
 addEventListener('pointercancel',reset);addEventListener('blur',reset);document.addEventListener('visibilitychange',reset)
 addEventListener('keydown',e=>{if(!active()||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  held.add(e.code);if(directions.includes(e.code))aim=false
  if(e.code==='KeyE'||e.code==='KeyQ')bash=e.code==='KeyE'?1:-1
  if(e.code.startsWith('Shift'))pulse=true
 })
 addEventListener('keyup',e=>held.delete(e.code))
 const down=(a:string,b:string)=>+(held.has(a)||held.has(b))
 function read(p:{x:number,y:number,bee:boolean,turn:number,vx:number,vy:number}){
  const turn=p.turn
  const x=aim?clamp((tx-p.x-p.vx*.031)*8.8/turn):down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
  const y=aim?clamp((ty-p.y-p.vy*.028)*9.6/(turn*.88)):down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
  const input={x,y,brake:held.has('KeyB'),boost:held.has('Space')||!!(buttons&1),special:pulse||!!(buttons&2)||!!down('ShiftLeft','ShiftRight'),bash}
  bash=0;pulse=false;return input
 }
 return {read,reset}
}