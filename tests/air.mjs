import assert from 'node:assert/strict'
import {current,Race} from '../src/race.ts'
const neutral={x:0,y:0,special:false,brake:false,bash:0,boost:false}
assert(current(275,-.15).tail>9&&current(275,5).tail===0)
assert(current(1170,0).lift>4&&current(672,5).lift<0)
assert(current(334,0).side>0&&current(559,0).side<0&&current(1008,0).side>0)
for(const [d,x,y] of [[395,2,-.5],[962,-2,1],[672,5.6,0],[1163,1.9,.2],[243,-2.35,.7],[594,-1.55,-.5],[851,2.35,-.85]]){
 for(const safe of [true,false]){
  const r=new Race(false,true),p=r.racers[0];Object.assign(p,{d:d-.1,x:safe?(x>0?-6:6):x,y});r.step(1/60,neutral);assert.equal(p.crash>0,!safe,`${d} ${safe}`)
 }
}
for(const bee of [true,false]){const race=new Race(bee,true),p=race.racers[0];Object.assign(p,{d:394.9,x:-.55,y:0,energy:14});race.step(1/60,neutral);assert(race.events.includes('Perfect dodge!')&&p.energy>=34)}
console.log('wind, steam, downwash, cloth, seven collision pairs, both perfect dodge rewards passed')