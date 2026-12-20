import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('qa-output',{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
const c=await p.context().newCDPSession(p),errors=[]
p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
await p.addInitScript(()=>{let t=0,q=[];window.requestAnimationFrame=f=>q.push(f);window.step=(n=1)=>{if(!t)t=performance.now();while(n--){let a=q;q=[];for(const fn of a)fn(t);t+=1000/12}return buzz.state()}})
await p.goto('http://127.0.0.1:5179/');await p.evaluate(async()=>{step(2);await document.fonts.ready})
const tick=n=>p.evaluate(n=>step(n),n),tap=async s=>{const a=await p.locator(s).first().boundingBox();assert(a,s);await p.touchscreen.tap(a.x+a.width/2,a.y+a.height/2);return tick(2)}
const shot=async name=>{await p.waitForTimeout(230);await p.screenshot({path:`qa-output/phone-${name}.jpg`,quality:90})}
for(const [width,height] of [[320,568],[667,320],[844,390],[390,844]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(120);await tick(3);await shot('menu'+width)
 console.log(width,await p.evaluate(()=>{const a=document.querySelector('.bz-home-panel');return [a.scrollHeight,a.clientHeight,document.querySelector('.bz-home [data-act=start]').getBoundingClientRect().bottom]}))
}
assert((await tap('[data-act=bee]')).selected==='bee');assert((await tap('[data-act=pasar]')).market)
assert.equal((await tap('.bz-home [data-act=start]')).mode,'race');await tick(40);await shot('portrait')
const point=async(key,id)=>{const a=await p.locator(`[data-pad=${key}]`).boundingBox();return {x:a.x+a.width/2,y:a.y+a.height/2,id}}
const send=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints})
const s=await point('stick',1),boost=await point('boost',2)
await send('Start',s);await send('Start',s,boost);await send('Move',{...s,x:s.x+36,y:s.y-36},boost)
let r=await tick(4);console.log('multi',r.x,r.y,r.boosting);assert(r.x>0&&r.y>0&&r.boosting)
await send('Cancel');assert(!(await tick(2)).boosting)
r=await tap('[data-pad=special]');console.log('skill',r.cooldown,r.crash);assert(r.cooldown>0);assert((await tap('[data-pad=left]')).bashCooldown>0)
assert((await tap('[data-act=camera]')).pov);await tap('[data-act=camera]')
await p.setViewportSize({width:844,height:390});await p.waitForTimeout(160);await tick(6);await shot('wide')
const paused=await tap('[data-act=pause]');assert.equal(paused.mode,'pause');await shot('pause');assert.equal((await tick(5)).time,paused.time)
assert.equal((await tap('[data-act=resume]')).mode,'race');await p.waitForTimeout(200);await tap('[data-act=pause]');await p.waitForTimeout(200);assert.equal((await tap('.bz-pause [data-act=home]')).mode,'home');await p.waitForTimeout(200);await tap('[data-act=kebun]');await tap('[data-act=solo]');await tap('.bz-home [data-act=start]');await tick(42);await shot('solo');
const speed=(await tick(2)).speed
await send('Start',await point('brake',3));r=await tick(5);console.log('brake',speed,r.speed);assert(r.speed<speed);await send('End')
for(const [width,height] of [[320,568],[768,1024],[844,390]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(120);await tick(2)
 const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('.pad button,.bz-util button,[data-pad=stick]')).filter(a=>{const r=a.getBoundingClientRect();return r.width<44||r.height<44||r.right>innerWidth||r.bottom>innerHeight||!a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).map(a=>a.outerHTML.slice(0,70)))
 console.log('targets',width,bad);assert.deepEqual(bad,[])
}
assert.deepEqual(errors,[])
if(process.argv.includes('--finish')){const end=await p.evaluate(()=>{for(let i=0;i<3200&&buzz.state().mode==='race';i++)step();return buzz.state()});console.log(end.mode,end.time);assert.equal(end.mode,'result');await shot('finish');assert.equal((await tap('.bz-result [data-act=start]')).mode,'race')}
}finally{await b.close()}
