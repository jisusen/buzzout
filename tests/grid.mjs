import {Race,mounts,spec} from '../src/race.ts'
import assert from 'node:assert/strict'
for(const market of [false,true])for(const m of mounts){const times=[],ranks=[];for(let i=0;i<6;i++){
 const r=new Race(m,false,market),p=r.racers[0];assert.equal(new Set(r.racers.slice(1).map(x=>x.mount)).size,4);const active=new Set()
 while(!r.finished&&r.time<240){r.step(1/60,{x:Math.min(1,Math.max(-1,(Math.sin(r.time*.82+i)*i*.46-p.x)*1.5)),y:Math.min(1,Math.max(-1,(-2.4-p.y)*4)),boost:true,special:!p.cooldown,brake:false,bash:0});for(const a of r.racers){if(a.ability>0)active.add(a.mount)}}
 assert.equal(active.size,4);assert(r.finished&&r.time>=120);times.push(+r.time.toFixed(2));ranks.push(r.rank)
}console.log(market,m,times,ranks,'mean',+(times.reduce((a,b)=>a+b)/times.length).toFixed(2))}
for(const m of mounts){const r=new Race(m,true,false),p=r.racers[0];r.obstacles.splice(0,r.obstacles.length,{kind:'hand',d:0,x:0,y:0,w:6,h:6});p.d=-.15;r.step(1/60,{x:0,y:0,boost:false,brake:false,bash:0,special:true});assert.equal(p.crash===0,m==='bee');assert(r.events.includes(spec[m].skill))}
