const clamp=(v:number)=>Math.min(1,Math.max(-1,v))
const directions=['KeyD','KeyA','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
export function controls(active:()=>boolean){
 const held=new Set<string>()
 let tx=0,ty=0,aim=false,buttons=0,bash=0,pulse=false
 const owners=new Map<string,number>()
 let stickX=0,stickY=0,knob:HTMLElement|null=null
 function release(key:string){
  owners.delete(key)
  document.querySelector(`[data-pad="${key}"]`)?.classList.remove('pressed')
  if(key==='stick'){stickX=stickY=0;if(knob)knob.style.transform=''}
 }
 function mountTouch(){
  if(!navigator.maxTouchPoints)return
  document.documentElement.classList.add('touch')
  knob=document.querySelector('[data-pad="stick"] i')
  document.querySelectorAll<HTMLElement>('[data-pad]').forEach(el=>{
   const key=el.dataset.pad!
   let cx=0,cy=0,r=1
   function steer(e:PointerEvent){
    if(key!=='stick'||owners.get(key)!==e.pointerId)return
    const dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy)
    const gain=Math.max(0,Math.min(1,(len/r-.1)/.9))/Math.max(1,len)
    stickX=dx*gain;stickY=-dy*gain
    if(knob)knob.style.transform=`translate(${stickX*r}px,${-stickY*r}px)`
   }
   el.onpointerdown=e=>{
    if(!active()||owners.has(key))return
    e.preventDefault();el.setPointerCapture(e.pointerId);owners.set(key,e.pointerId);el.classList.add('pressed')
    if(key==='stick'){
     aim=false;const box=el.getBoundingClientRect();cx=box.left+box.width/2;cy=box.top+box.height/2;r=box.width*.34;steer(e)
    }else if(key==='special')pulse=true
    else if(key==='left'||key==='right')bash=key==='left'?-1:1
   }
   el.onpointermove=steer
   el.onpointerup=el.onpointercancel=el.onlostpointercapture=(e:PointerEvent)=>{if(owners.get(key)===e.pointerId)release(key)}
  })
  addEventListener('resize',reset)
 }
 function reset(){owners.forEach((_,key)=>release(key));held.clear();buttons=bash=0;aim=pulse=false}
 function move(e:PointerEvent){
  if(owners.has('stick')||!active()||e.pointerType!=='mouse'||(e.target as Element)?.closest?.('button'))return
  buttons=e.buttons
  if(e.clientX<0||e.clientY<0)return
  if(directions.some(k=>held.has(k)))return
  tx=6*clamp((e.clientX/innerWidth-.5)*2.42);ty=3*clamp((.5-e.clientY/innerHeight)*2.42);aim=true
 }
 addEventListener('pointermove',move)
 addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||!active()||(e.target as Element)?.closest?.('button'))return;buttons=e.buttons;if(e.button===2)pulse=true})
 addEventListener('pointerup',e=>{if(e.pointerType==='mouse')buttons=e.buttons})
 addEventListener('contextmenu',e=>{if(active())e.preventDefault()})
 document.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;buttons=0;aim=false;pulse=false})
 addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')reset()});addEventListener('blur',reset);document.addEventListener('visibilitychange',reset)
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
  const input={x:owners.has('stick')?stickX:x,y:owners.has('stick')?stickY:y,brake:owners.has('brake')||held.has('KeyB'),boost:owners.has('boost')||held.has('Space')||!!(buttons&1),special:pulse||!!(buttons&2)||!!down('ShiftLeft','ShiftRight'),bash}
  bash=0;pulse=false;return input
 }
 return {read,reset,mountTouch}
}