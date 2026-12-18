import {Race} from '../src/race.ts'
import assert from 'node:assert/strict'
for(const bee of [true,false]){
 const ranks=[]
 for(const x of [-1,0,1])for(const y of [-1,0,1]){
 const r=new Race(bee,false);while(!r.finished&&r.time<80)r.step(1/60,{x,y,boost:true,brake:false,bash:0,special:false});assert(r.finished);ranks.push(r.rank)}
 console.log({bee,ranks});assert(Math.min(...ranks)>1,'fixed input victory')
 const r=new Race(bee,false);while(!r.finished&&r.time<80){const p=r.racers[0];r.step(1/60,{x:0,y:Math.max(-1,Math.min(1,(-2.4-p.y)*4)),boost:true,brake:false,special:p.cooldown===0,bash:0})}console.log('controlled',r.rank,r.time);assert.equal(r.rank,1)
}