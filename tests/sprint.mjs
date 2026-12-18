import assert from 'node:assert/strict'
import {frame} from '../src/track.ts'
import {Race} from '../src/race.ts'
for(let i=0;i<=1200;i+=.25){const a=frame(i),b=frame(i+.25);assert(a.p.distanceTo(b.p)<.38&&a.p.y>5&&a.q.angleTo(b.q)<.025);if(i>845&&i<1040)assert(a.p.x>60&&a.p.z<b.p.z)}
for(const d of [300,560]){const {p}=frame(d);console.log('window',p);assert(Math.abs(p.x)<.5&&Math.abs(p.y-14)<.5)}
for(const bee of [true,false]){const race=new Race(bee,false);const p=race.racers[0];Object.assign(race.racers[1],{x:1.2,y:0,d:.6});race.step(1/60,{x:1,y:0,boost:true,brake:false,bash:0,special:false});assert.equal(race.victim,1);assert(race.events.includes('Takedown'));assert(race.racers[1].crash>0&&!p.crash)}
console.log('sprint and clipping contact pass')