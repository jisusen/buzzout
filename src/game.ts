import {breeze} from './breeze'
import {district} from './district'
import {macro} from './macro'
import {impact} from './impact'
import {warung} from './warung'
import {makeHouse} from './house'
import {wildlife} from './wild'
import {senses} from './senses'
import {flyerShadow,flatPaint} from './ink'
import {controls} from './controls'
import * as T from 'three'
import {stage} from './stage'
import {frame,chooseRoute} from './track'
import {Race,approach,grid,mounts,type Mount} from './race'
import {makeWorld} from './compound'
import {makeRider} from './rider'
import {RaceAudio} from './audio'

type Mode='home'|'race'|'pause'|'result'
type Sample=[number,number,number,number]
type View={mount:Mount,turn:number,active:number,market:boolean,mode:Mode,bee:boolean,solo:boolean,muted:boolean,time:number,rank:number,d:number,energy:number,speed:number,boosting:boolean,cooldown:number,message:string,best:number,board:string}
export function boot(ui:(act:(a:string)=>void)=>(s:View)=>void,obstacles:(scene:T.Scene)=>(time:number,d:number)=>void,submit:(ms:number,market:boolean)=>Promise<string>){
 const {scene,camera,renderer,draw,chase,adapt,load}=stage(),world=makeWorld(scene),hazards=obstacles(scene),audio=new RaceAudio()
 const rigs=[...grid,'bee','hornet','dragonfly'].map((m,i)=>makeRider(m==='bee',[0xf22c19,0x009999,0xe64582,0x904af3,0x4382ef,0xf79800,0xa6da12,0x1c2e52,0xff5122,0xd73812,0x087c98][i],i===0||i>=8,m))
 let mount:Mount='mosquito',heroIndex=0,turn=0,hold=0,lastSign=-Infinity
 const lateral=new T.Vector3()
 const ghost=makeRider(false,0x00ffff,false),glass=new T.MeshBasicMaterial({color:0x77ffff,transparent:true,opacity:.23,depthWrite:false})
 ghost.root.traverse(o=>{if(o instanceof T.Mesh)o.material=glass});scene.add(ghost.root,...rigs.map(r=>r.root))
 const shield=new T.Mesh(new T.IcosahedronGeometry(1.54,1),new T.MeshBasicMaterial({color:0xffdf2e,transparent:true,opacity:.27,depthWrite:false}));scene.add(shield)
 let mode:Mode='home',bee=false,solo=false,muted=false,race=new Race(false,false),message='',board='',until=0,count=0,clock=0,tick=0,acc=0,best=0,trace:Sample[]=[],record:Sample[]=[],snap=true
 let market=false,key='',circuitKey='',circuitBest=0
 function select(next:boolean){
  market=next;chooseRoute(next);best=circuitBest=0;trace=[];board=''
  key='buzzout:v7:solo:'+Number(next);circuitKey='buzzout:v7:race:'+Number(next)
  try{
   const data=JSON.parse(localStorage.getItem(key)||'null')
   if(data&&Number.isFinite(data.best)&&Array.isArray(data.trace)&&data.trace.every((a:unknown)=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite))){best=data.best;trace=data.trace}
   const v=Number(localStorage.getItem(circuitKey));if(v>0&&Number.isFinite(v))circuitBest=v
  }catch{}
 }
 select(false)
 const road=district(scene),air=breeze(scene)
 const steering=controls(()=>mode==='race'),cut=impact(scene,camera),shop=warung(scene),house=makeHouse(scene)
 const neighborhood=macro(scene),sense=senses(scene,camera),animals=wildlife(scene)
 let pov=false,kick=0
 flatPaint(scene)
 let normalFov=65,pitch=0
 const previous=race.racers.map(r=>({...r}))
 function remember(){race.racers.forEach((r,i)=>Object.assign(previous[i],r))}
 function act(a:string){
  if(a==='camera'&&mode==='race'){pov=!pov;snap=true;message=pov?'Rider POV':'Chase cam';until=race.time+.65;return}
  if(a==='mute'){muted=!muted;audio.mute(muted||mode==='pause');return}
  if(a==='pause'&&mode==='race'){steering.reset();mode='pause';audio.mute(true);return}
  if(a==='resume'&&mode==='pause'){mode='race';audio.mute(muted);return}
  if(a==='home'){cut.reset();mode='home';audio.mute(true);message='';board='';steering.reset();return}
  if(a==='start'&&mode!=='race'){
   audio.setMount(bee||mount==='hornet',mount);turn=hold=0;lastSign=-Infinity;audio.unlock();audio.mute(muted);audio.cue('tick');race=new Race(mount,solo,market);remember();mode='race';snap=true;count=3;kick=0;clock=tick=acc=0;cut.reset();record=[];board=message='';until=0;steering.reset();return
  }
  if(mode!=='home')return
  if(a==='kebun'||a==='pasar')select(a==='pasar')
  if(mounts.includes(a as Mount)){mount=a as Mount;bee=mount==='bee';heroIndex=[0,8,9,10][mounts.indexOf(mount)]}
  if(a==='solo'||a==='circuit')solo=a==='solo'
 }
 const display=ui(act)
 steering.mountTouch()
 ghost.root.scale.setScalar(.54)
 addEventListener('keydown',e=>{
  if(mode!=='race'&&e.target instanceof HTMLElement&&e.target.closest('button,summary')&&(e.code==='Enter'||e.code==='Space'))return
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  if(e.repeat)return

  switch(e.code){case 'KeyC':act('camera');break;case 'KeyM':act('mute');break;case 'Escape':act(mode==='pause'?'resume':'pause');break;case 'Enter':act(mode==='pause'?'resume':'start');break}
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)act('pause')});addEventListener('blur',()=>{steering.reset();act('pause')})
 function finish(){steering.reset();mode='result';audio.update(0,false);audio.cue('finish');message='';if(!solo){
   if(!circuitBest||race.time<circuitBest){circuitBest=race.time;try{localStorage.setItem(circuitKey,String(circuitBest))}catch{}}
   return
  }
  if(!best||race.time<best){best=race.time;trace=record;try{localStorage.setItem(key,JSON.stringify({best,trace}))}catch{}}
  const run=race;board='Checking standings…';submit(Math.round(1000*race.time),market).then(s=>{if(run===race)board=s}).catch(()=>{if(run===race)board='Local time only'})
 }
 function step(){
  const p=race.racers[0],was=p.boosting,rank=race.rank
  if(solo&&tick%3===0)record.push([p.d,p.x,p.y,p.bank]);tick++
  remember()
  race.step(1/60,steering.read(p))
  for(const h of race.obstacles){
   if(h.d>p.d+32)break
   if(h.d===395||h.kind!=='paw'&&h.kind!=='spray')continue
   const cue=h.d-(h.kind==='spray'?28:16)
   if(previous[0].d<cue&&p.d>=cue)audio.incoming(h.kind,h.x,p.x)
  }
  if(race.graze)audio.wingtip(race.graze)
  if(tick%5===0&&race.time>hold&&p.d-lastSign>62){
   const at=p.d+Math.max(21,p.speed*.86),a=frame(at-17),b=frame(at+17)
   const bend=lateral.set(0,0,-1).applyQuaternion(b.q).applyQuaternion(a.q.invert()).x
   turn=Math.abs(bend)>.61?Math.sign(bend):0
   if(turn){hold=race.time+.76;lastSign=p.d}
  }else if(race.time>hold)turn=0
  const shot=cut.hit(race)
  if(previous[0].d<166&&p.d>=166||previous[0].d<185&&p.d>=185||previous[0].d<560&&p.d>=560)kick=.38
  if(!was&&p.boosting)audio.cue('boost');if(race.rank<rank)audio.cue('pass')
  for(const e of race.events){if(/dodge|Near miss|Crash|Bounce/.test(e))kick=e==='Crash'?1:.62;if(e==='Crash'||e==='Bounce')audio.cue('crash');if(e!=='Slipstream'||until<=race.time){message=e;until=race.time+.72}}
  if(shot){audio.cue('takedown');message='TAKEDOWN!';until=race.time+.47}
  race.events.length=0
 }
 const offset=new T.Vector3(),aim=new T.Vector3()
 function place(rig:typeof ghost,d:number,x:number,y:number,bank:number,boost:boolean,crash=0){const {p,q}=frame(d);rig.root.visible=true;rig.root.position.copy(p).add(offset.set(x,y,0).applyQuaternion(q));rig.root.quaternion.copy(q);if(crash)rig.root.rotateZ(2*Math.PI*crash/.62);rig.update(clock,-bank,boost)}
 let prev=performance.now(),frames=0
 function loop(now:number){const raw=now-prev;prev=now;const dt=Math.min(.1,raw*.001);frames++
  if(mode!=='pause'&&mode!=='result')clock+=dt
  if(mode==='race'){
   if(count>0){const old=Math.ceil(count);count=Math.max(0,count-dt);if(old!==Math.ceil(count)){audio.cue(count?'tick':'go');if(!count){message='GO!';until=.52}}}
   else{acc+=dt*cut.update(dt);while(acc>=1/60&&!race.finished){step();acc-=1/60}adapt(raw)}
  }
  const p=race.racers[0],hero=rigs[heroIndex]
  if(mode!=='pause'&&mode!=='result'||snap){
   let hit=0
   rigs.forEach(r=>r.root.visible=false);ghost.root.visible=shield.visible=false
   hero.root.scale.setScalar(mode==='home'?1:.54)
   if(mode==='home'){
    const {p:pos,q}=frame(23),compact=innerWidth<740&&!(navigator.maxTouchPoints&&innerWidth>innerHeight)
    place(hero,23,0,.08*Math.sin(clock*2),0,false);hero.root.rotateY(2.18+.24*Math.sin(clock*.65))
    const radius=compact?Math.max(7.25,4.22/camera.aspect):Math.max(3.96,5.75/camera.aspect)
    camera.position.copy(pos).add(offset.set(0,.53,radius).applyQuaternion(q));camera.fov=43;camera.updateProjectionMatrix()
    camera.lookAt(aim.copy(pos).add(offset.set(0,.02,0).applyQuaternion(q)))
    if(compact)camera.projectionMatrix.elements[9]=-.64
    else camera.projectionMatrix.elements[8]=-Math.min(.46,Math.max(350,Math.min(490,innerWidth*.38))/innerWidth)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();hazards(0,23)
   }else{
    const alpha=race.finished?1:Math.min(1,acc*60)
    const renderPilot={...p,vy:T.MathUtils.lerp(previous[0].vy,p.vy,alpha),bank:T.MathUtils.lerp(previous[0].bank,p.bank,alpha),d:T.MathUtils.lerp(previous[0].d,p.d,alpha),x:T.MathUtils.lerp(previous[0].x,p.x,alpha),y:T.MathUtils.lerp(previous[0].y,p.y,alpha)}
    kick*=Math.exp(-dt*7)
    const stun=p.crash/.62
    const slap=stun*Math.sin((1-stun)*Math.PI*2.2)
    if(!pov&&stun)renderPilot.y+=(p.strikeY-renderPilot.y)*Math.min(.56,stun)
    camera.fov=snap?(pov?74:65):normalFov;chase(renderPilot,dt,snap,pov,clock,kick);normalFov=camera.fov
    if(stun){camera.rotateX(-slap*(pov?.29:.07));camera.rotateZ(p.strikeSide*slap*(pov?.19:.049))}
    race.racers.forEach((r,i)=>{
     const gap=r.d-p.d
     if(i&&i!==cut.id&&(gap>125||gap<-.6||(pov&&gap<.94&&Math.abs(r.x-p.x)<.9)||(gap<0&&Math.abs(r.x-p.x)<1.5)))return
     const a=previous[i],d=T.MathUtils.lerp(a.d,r.d,alpha),x=T.MathUtils.lerp(a.x,r.x,alpha),y=T.MathUtils.lerp(a.y,r.y,alpha)
     const rig=i?rigs[i]:hero
     rig.root.scale.setScalar(.54)
     place(rig,d,x,y,i?r.bank:r.bank-load.lean,r.boosting,i?r.crash:0)
     if(!i)pitch=snap?0:T.MathUtils.damp(pitch,renderPilot.vy*.029,16,dt)
     rig.root.rotateY(i?r.bank*.17:renderPilot.bank*.29-load.lean*.09)
     rig.root.rotateX(i?r.vy*.022:pitch)
    if(!i&&stun){
     rig.root.rotateZ(p.strikeSide*slap*1.5)
     rig.root.rotateX(-.69*slap)
     rig.root.scale.y*=1-.49*Math.max(0,1-(1-stun)*7)
    }

    })
    if(stun&&!pov&&cut.id<0){
     camera.updateMatrixWorld()
     const screenY=aim.copy(hero.root.position).project(camera).y
     const tan=Math.tan(camera.fov*Math.PI/360)
     if(screenY<-.46)camera.rotateX(Math.atan(screenY*tan)+Math.atan(.46*tan))
    }
    if(solo&&trace.length){const k=Math.floor(tick/3),a=trace[k],b=trace[k+1];if(a&&b&&Math.abs(p.d-a[0])>.85){const v=(j:number)=>T.MathUtils.lerp(a[j],b[j],tick%3/3);place(ghost,v(0),v(1),v(2),v(3),false)}}
    if(p.ability&&(bee||mount==='dragonfly')){shield.visible=true;shield.material.color.setHex(bee?0xffbf14:0x10e4da);shield.scale.set(.59,bee?.54:.19,.59);shield.position.copy(hero.root.position)}

    if(cut.id>0)hit=cut.shoot(race,hero.root,rigs[cut.id].root)
    if(pov&&cut.id<0)hero.root.visible=shield.visible=false
    hazards(race.time,p.d);audio.update(count||race.finished?0:p.speed,p.boosting)
    if(!count&&!race.finished){
     let nearest=999,otherX=0,otherBee=false,dist=900
     for(let i=1;i<race.racers.length;i++){
      const r=race.racers[i],gap=r.d-p.d,sq=gap*gap+(r.x-p.x)**2+(r.y-p.y)**2
      if(sq<dist&&!r.crash){dist=sq;nearest=gap;otherX=r.x;otherBee=r.bee||r.mount==='hornet'}
     }
     audio.environment(p.d,race.time,p.x,otherX,nearest,otherBee)
    }
   }
   const station=mode==='home'?23:p.d
   flyerShadow.copy(hero.root.position)
   sense(station,clock,p.x,bee,pov&&mode==='race'&&cut.id<0,p.bank,p.speed,mounts.indexOf(mount))
   road(station,race.time,market,race.obstacles)
   air(mode==='home'?300:station,race.time,market,flyerShadow,p.speed)
   const paw=race.obstacles.find(h=>h.kind==='paw'&&h.d>=station-18&&h.d<=station+68)
   animals(station,race.time,p.x,p.y,paw)
   neighborhood(station,race.time,p.x,p.y);shop(station);house(clock,station);world(clock,station);draw(clock,mode==='home'||count?0:p.boosting?.94:Math.min(.36,p.speed*.009),hit,market);snap=false
  }
  if(mode==='race'&&race.finished)finish()
  display({mount,turn:cut.id<0?turn:0,active:p.ability,market,mode,bee,solo,muted,time:race.time,rank:race.rank,d:mode==='home'?0:p.d+approach,energy:p.energy,speed:p.speed,boosting:p.boosting,cooldown:p.cooldown,message:count?String(Math.ceil(count)):race.time<until?message:'',best:solo?best:circuitBest,board})
  requestAnimationFrame(loop)
 }
 function heroPoint(){return rigs[heroIndex].root.position.clone().project(camera).toArray()}
 if(import.meta.env.DEV)Object.assign(window,{buzz:{act,view:()=>({eye:camera.position.toArray(),q:camera.quaternion.toArray(),ndc:heroPoint(),pitch,roll:load.roll}),state:()=>({market,mode,frames,pov,heroVisible:rigs[heroIndex].root.visible,victim:cut.id,sign:turn,opponents:race.racers.slice(1).map(r=>r.mount),selected:mount,selectedBee:bee,solo,time:race.time,rank:race.rank,best,ghost:ghost.root.visible,...race.racers[0],...renderer.info.render,...renderer.info.memory})}})
 document.getElementById('boot')?.remove();requestAnimationFrame(loop)
}