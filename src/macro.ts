import {portraits} from './cast/heads'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mangkukMieAyam} from './yono/mangkuk-mie-ayam-v1.js'
import {frame} from './track'
const ink=0x252333,cream=0xffedc5,red=0xd44232,teal=0x196c6e,gold=0xffb62e,skin=0xefad79,wood=0xb96230,white=0xfff9eb
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export class Batch {
 parts:T.BufferGeometry[]=[]
 add(g:T.BufferGeometry,c:number,x:number,y:number,z:number,a=0){
  if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');g.rotateZ(a).translate(x,y,z)
  const col=new T.Color(c),rgb=new Float32Array(3*g.attributes.position.count)
  for(let i=0;i<rgb.length;i+=3)col.toArray(rgb,i)
  g.setAttribute('color',new T.BufferAttribute(rgb,3));this.parts.push(g)
 }
 box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0){this.add(new T.BoxGeometry(w,h,d),c,x,y,z,a)}
 ball(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0){this.add(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z,a)}
 tube(c:number,x:number,y:number,z:number,r:number,h:number,a=0){this.add(new T.CylinderGeometry(r,r,h,16),c,x,y,z,a)}
 ring(c:number,x:number,y:number,z:number,r:number,w:number){this.add(new T.TorusGeometry(r,w,5,20),c,x,y,z)}
 mesh(parent:T.Object3D,x=0,y=0,z=0){const m=new T.Mesh(mergeGeometries(this.parts),mat);parent.add(m);m.position.set(x,y,z);return m}
}
function sleeve(parent:T.Object3D,color:number,r:number,x:number,y:number,z:number){
 const b=new Batch();b.tube(color,0,.5,0,r,1);const arm=b.mesh(parent,x,y,z)
 const up=new T.Vector3(0,1,0),delta=new T.Vector3()
 return (a:number,b:number,c:number)=>{delta.set(a-x,b-y,c-z);arm.scale.y=delta.length();arm.quaternion.setFromUnitVectors(up,delta.normalize())}
}
function shirt(b:Batch,c:number){
 const profile=[[0,-16],[6.3,-16],[6.1,-9],[6.6,-7],[6.2,-5.1],[4.8,-4.1],[2.2,-3.7],[0,-3.7]]
 b.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20).scale(1,1,.73),c,0,0,0)
 b.tube(skin,0,-3.2,0,2.05,4);b.tube(c,0,-4,0,2.48,.62)
}
function shade(b:Batch,x:number,y:number,z:number,w:number,d:number){b.ball(0x704532,x,y,z,w,.045,d)}
export function macro(scene:T.Scene){
 const portrait=portraits(),step=T.MathUtils.smoothstep
 const zones:{root:T.Group;lo:number;hi:number}[]=[]
 function zone(d:number,x:number,lo:number,hi:number){const root=new T.Group();root.position.set(x,0,-d);scene.add(root);zones.push({root,lo,hi});return root}
 const meal=zone(191,80,1000,1201),table=new Batch();meal.rotation.y=Math.PI
 for(let i=-3;i<=3;i++)table.box(i%2?0xd88443:0xe69950,0,3.54,i*6,59,1.8,5.96)
 for(const s of [-1,1]){
  table.box(teal,s*24,1.5,0,3,3,37);table.box(teal,s*31,9,0,5,18,42)
  const person=new Batch(),color=s<0?0xfa722c:0x88415c
  shirt(person,color)
  for(const k of [-1,1]){
   person.ball(color,k*5.85,-7,0,2.2,3.15,2.48,k*.27)
   if(s<0){
    person.ball(teal,k*4.35,-8,.9,1.03,4.6,3.05,k*.12)
    person.box(0x163743,k*1.44,-6.83,4.6,.46,6.6,.36,k*.43)
   }else person.box(0xc46973,k*1.36,-7.9,4.58,.32,7.3,.28,k*.35)
  }
  if(s<0){
   person.box(white,0,-10.7,4.7,3.9,3.1,.3);person.box(teal,0,-9.75,4.91,3.9,1.1,.23)
   for(let i=-1;i<=1;i++)person.box(ink,i*.7,-11,4.93,.49,.68,.17)
   person.ball(skin,-6,-9,2.2,1.65,2.1,3.4);person.tube(ink,-5.3,-6.65,5,.54,6,-.17)
   person.box(teal,-4.97,-4.52,5,2.46,1.65,2);person.ball(ink,-4.73,-2.85,5,1.39,1.51,1.38)
   person.ball(skin,-5.68,-7.8,5.15,1.6,1.84,1.55)
   for(let i=0;i<3;i++)person.ball(skin,-5.68,-7.1-i*.65,6.38,1.24,.43,.46)
  }else{
   person.box(cream,0,-8,4.33,2.25,7,.41);person.ball(gold,0,-7,4.71,.43,.59,.21)
   person.ball(skin,-6,-10,3,1.63,1.56,4);person.ball(skin,-6,-10,6.5,1.79,1.44,2.34)
  }
  person.mesh(meal,s*22.5,21,-10).rotation.y=-s*.32
  shade(table,s*12.65,4.47,0,8.5,7.8)
 }
 const press=portrait(meal,0,25,-22,21,-6),girl=portrait(meal,1,24,22,21,-6)
 const sticks=new Batch(),strands=new Batch()
 for(const k of [-1,1])sticks.tube(k<0?0x742f18:wood,k*.55,4,0,.22,12,-k*.09)
 sticks.ball(skin,0,6,-.88,1.83,2.21,1.69)
 for(let i=0;i<3;i++)sticks.ball(skin,.14,5+i*.68,.5,1.42,.42,.52)
 sticks.ball(skin,-1.29,6.28,.32,.62,1.35,.57,.56)
 for(let i=-2;i<=2;i++){
  const line=Array.from({length:9},(_,j)=>new T.Vector3(i*.36+.24*Math.sin(j*1.7+i),j/8,.27*Math.cos(j*2+i)))
  strands.add(new T.TubeGeometry(new T.CatmullRomCurve3(line),16,.15,5),i%2?gold:0xffdf74,0,0,0)
 }
 const lift=sticks.mesh(meal,-11.25,11,1),noodles=strands.mesh(meal,-11.25,10.25,1)
 const grasp=sleeve(meal,skin,1.42,-16.4,12,-11),carry=sleeve(meal,0x88415c,1.7,28,13,-7)
 for(let i=-6;i<=6;i++){
  const c=i%2?red:cream;table.box(c,i*5,34,0,5,1,48);table.box(c,i*5,31,23,5,6,.65);table.ball(c,i*5,28,23,2.5,1.9,.35)
 }
 for(const s of [-1,1]){table.tube(teal,s*30,17,21,.58,34);table.tube(teal,s*30,17,-21,.58,34)}
 for(const side of [-1,1]){
  const x=side*7.55
  for(const z of [-13,13]){
   table.tube(side>0?0x9d2818:0x462322,x,8.44,z,2.98,8)
   table.tube(cream,x,8.67,z,3.02,3.4);table.tube(red,x,9,z,3.04,.65)
   table.add(new T.CylinderGeometry(1.12,2.98,2.6,16),side>0?red:0x482322,x,13.72,z)
   table.tube(gold,x,15.55,z,1.24,1.26)
  }
 }
 // The finish spans a third serving. Its two noodle curtains meet the broth.
 for(let j=4;j<=6;j++)table.box(j%2?red:0xe69950,0,3.54,-6*j,59,1.8,5.96)
 shade(table,0,4.48,-25,10.7,10.7)
 for(const side of [-1,1]){
  for(let j=0;j<5;j++){
   const points=Array.from({length:17},(_,k)=>new T.Vector3(side*(4.98+j*.34+.19*Math.sin(k*1.27+j)+Math.pow(1-k/16,6)*1.46),8.43+k*.765,-25+.35*Math.cos(j*2+k*.97)))
   table.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),22,.17,6,false),j%2?0xffb824:0xffdf63,0,0,0)
  }
  table.tube(0x802419,side*7,15,-25,.23,14,-side*.135)
  for(const y of [19.5,21,21.55])table.tube(gold,side*(7+(y-15)*.136),y,-25,.25,.19,-side*.135)
 }
 for(const z of [-25.46,-24.59])table.tube(red,0,20.65,z,.23,18,Math.PI/2)
 table.box(ink,0,19.95,-24.54,15.6,1.3,.2)
 for(let j=0;j<24;j++)table.box(cream,(j-11.5)*.65,19.625+(j%2)*.65,-24.42,.65,.65,.07)
 table.mesh(meal)
 const food=mangkukMieAyam({chopsticks:false});food.sample(0,{steam:0});const bowl=new Batch()
 food.root.traverseVisible(o=>{if(o instanceof T.Mesh)bowl.add(o.geometry.clone(),o.material.color.getHex(),o.position.x,o.position.y,o.position.z)})
 const right=bowl.mesh(meal,12.65,4.5,0);right.scale.setScalar(22);const left=right.clone();left.position.x=-12.65;meal.add(left)
 const finish=right.clone();finish.name='Mie Ayam Finish';finish.scale.set(29,15,29);finish.position.set(0,4.5,-25);meal.add(finish)
 const fx=food.root.children.filter(o=>/^(ice|steam|splash)-/.test(o.name))
 for(const o of [...food.root.children])if(!fx.includes(o))food.root.remove(o)
 food.root.position.copy(right.position);food.root.scale.copy(right.scale);meal.add(food.root)
 const particles=['steam-','splash-'].map(prefix=>{
  const sources=fx.filter(o=>o.name.startsWith(prefix)) as T.Mesh[]
  const instances=new T.InstancedMesh(sources[0].geometry,sources[0].material,sources.length)
  food.root.remove(...sources);food.root.add(instances)
  instances.frustumCulled=false
  return ()=>{
   let n=0
   for(const o of sources)if(o.visible){o.updateMatrix();instances.setMatrixAt(n++,o.matrix)}
   instances.count=n;instances.visible=n>0;instances.instanceMatrix.needsUpdate=true
  }
 })
 const tray=new Batch();tray.box(0x44b6d4,4,0,0,9,1.6,6);tray.box(0x9ce7ed,4,.92,0,9.4,.5,6.5)
 tray.box(0x147895,4,-.58,0,9.1,.46,6.12)
 tray.ball(skin,5,-1.35,0,2.64,1.43,2.49)
 for(let i=0;i<4;i++)tray.ball(skin,3.3+i*.89,-.52,2.83,.51,1.19,.57,-.28)
 const pour=tray.mesh(meal),wrist=new T.Vector3(),ice=fx.filter(o=>o.name.startsWith('ice-'))
 const lounge=zone(345,-10,235,367),bed=new Batch();bed.box(wood,-6,2,0,16,3.6,37);bed.box(teal,-6,4,0,16,1.3,37)
 for(let j=-8;j<=8;j++)bed.box(0xf0aa56,-6,4.68,j*2,16,.1,.3)
 bed.ball(cream,-5,6,9,7,2,6);bed.ball(skin,-2.7,10.5,5,2.24,2.56,2.55);bed.ball(0xe86c36,-5,8,-1,5.6,4,8);bed.ball(0x2b485a,-5,7,-11,5.4,2.4,7.5)
 for(let i=0;i<6;i++)bed.box(gold,-5,9.35,-7-i*1.8,8,.15,.38)
 bed.ball(skin,-1,9,2,1.45,3.5,1.7,-.32);bed.mesh(lounge)
 const head=portrait(lounge,2,21,-2.1,11,6.6)
 const fan=new Batch();fan.ball(skin,0,0,0,1.5,1.4,1.4);fan.tube(wood,0,3,0,.32,7);fan.ball(gold,0,7,0,3.9,4,.39);fan.ring(wood,0,7,.06,3.8,.23)
 for(let i=-3;i<=3;i++)fan.box(wood,i*.49,6.9,.43,.11,6,.14,-i*.16)
 const waving=fan.mesh(lounge,.4,12,2)
 const run=zone(135,-31,32,174),child=new T.Group();run.add(child)
 const kid=portrait(child,3,18,0,0,2),body=new Batch()
 body.ball(teal,0,-7,0,4.4,5,3.4);body.tube(cream,0,-4,0,2.2,1.2)
 body.box(0x324969,0,-8,3.17,5.15,4.31,.48);body.box(0x324969,0,-11,0,7.75,3.4,5.25)
 for(const k of [-1,1]){body.box(0x324969,2.06*k,-5.44,2.58,1.02,4.13,1.14,k*.19);body.ball(gold,2*k,-6.51,3.6,.43,.43,.23)}
 body.box(0x527993,0,-8.43,3.57,3.52,1.93,.33);body.mesh(child)
 const toy=new Batch();toy.ball(cream,0,0,0,2.65,2.65,2.65)
 for(let i=0;i<6;i++){const a=i*Math.PI/3;toy.ball(i%2?red:teal,2.4*Math.cos(a),2.4*Math.sin(a),0,.38,1.16,1.2,a)}
 for(const s of [-1,1])toy.ball(red,0,0,s*2.44,1.21,1.21,.32)
 const ball=toy.mesh(run),shadow=new Batch();shade(shadow,0,0,0,2.66,2.73);const contact=shadow.mesh(run)
 const limbs:{s:number;leg:T.Mesh;arm:T.Mesh}[]=[];for(const s of [-1,1]){const leg=new Batch();leg.tube(skin,0,-3,0,1,6);leg.ball(red,0,-6,.8,1.6,1.35,2.5);leg.box(cream,0,-6.9,.8,3,.51,4.5);const arm=new Batch();arm.tube(skin,0,-2.4,0,.87,5);arm.ball(teal,0,-.8,0,1.45,1.85,1.5);arm.ball(skin,0,-5,.6,1.12,1.24,1.15);limbs.push({s,leg:leg.mesh(child,s*2,-11,0),arm:arm.mesh(child,s*4,-5,0)})}
 child.rotation.y=.54;child.scale.setScalar(.85)
 const wash=zone(-frame(672).p.z,frame(672).p.x,505,697),tap=new Batch(),silver=0x91b8c4
 wash.rotation.y=-1.73
 tap.tube(silver,-12,11,0,2.05,22);tap.tube(silver,-3,22,0,2.35,18,Math.PI/2);tap.ball(silver,-12,22,0,2.35,2.35,2.35);tap.ball(silver,6,22,0,2.35,2.35,2.35);tap.tube(silver,6,20,0,2.32,4)
 for(const y of [5,15,19])tap.tube(teal,-12,y,0,2.58,1.4)
 tap.tube(0x456678,6,17.85,0,2.55,1.15);tap.tube(white,6,18.53,0,2.52,.35);tap.tube(cream,-6,26,0,1.12,7);tap.ball(red,-6,29,0,6,.96,1.65);tap.tube(red,-6,29,0,1.65,2.3);tap.tube(white,-6,30.25,0,.95,.32)
 tap.box(teal,0,1,0,36,2,29);tap.box(0x65ced6,0,2.05,0,32,.25,26);tap.box(cream,15,8,0,4,16,30);tap.box(cream,-16,8,0,3,16,30);tap.mesh(wash)
 const water=new Batch();for(let i=0;i<4;i++)water.ball(i%2?0x65dbf5:0xcdf8ff,i*.32,0,0,.52,1.4,.56);const drops=water.mesh(wash,6,11,0)
 const room=zone(556,107,585,835),b=new Batch();room.rotation.y=Math.PI
 b.box(cream,0,31,0,43,2,70);b.box(0xe1b777,0,.48,0,43,.9,70)
 for(const s of [-1,1]){
  b.box(cream,21*s,15,0,1,30,70);b.box(teal,s*19,5,0,4,10,68)
  const z=s*34,x=0,y=frame(775-z).p.y
  for(const k of [-1,1]){b.box(cream,x+k*19,15,z,17,31,1.6);b.box(teal,x+k*10.5,15,z+1,1,30,1);b.box(wood,x+15*k,13,z+1.4,7,22,.7);for(let i=0;i<12;i++)b.box(teal,x+15*k,3+i*1.75,z+1.9,6.7,1.2,.55)}
  b.box(cream,x,(y+37)/2,z,22,23-y,2);b.box(teal,x,y+7,z+1,22,1,1)
  for(let j=0;j<13;j++)b.box(j%2?red:cream,(j-6)*3.6,29,z,3.6,2,9)
  for(let i=-2;i<=2;i++){const px=s*16;b.box(wood,px,23,i*12,9,1,11.95);b.tube(i%2?teal:red,px,25.7,i*12,2.38,5);b.tube(gold,px,28.2,i*12,2.62,.62)}
 }
 for(let i=-3;i<=3;i++)b.box(wood,0,29,i*10,41,2,1.5)
 b.mesh(room)
 return (d:number,t:number,x=0,y=0)=>{
  for(const z of zones)z.root.visible=d>z.lo&&d<z.hi
  if(meal.visible){
   finish.visible=d>1110;left.visible=right.visible=d<1190
   const notice=step(d,1112,1144),shock=step(d,1143,1153),relax=step(d,1173,1198)
   press(d<1119?0:d<1122?1:d<1144?2:3,.12-.26*shock+x*.009,notice+.55*shock-relax,-shock)
   girl(d<1129?0:d<1132?1:d<1151?2:3,-.14+.29*notice+x*.012,1.15*shock-y*.06,-2.65*notice)
   const tug=step(d,1105,1141)-.52*relax
   lift.position.y=12+5.85*tug;lift.rotation.z=-.28-.12*shock
   noodles.scale.y=lift.position.y-10.14;noodles.position.x=-11.61+.16*Math.sin(6*t)
   grasp(-11.25-6*Math.sin(lift.rotation.z),lift.position.y+5.7,.2)
   const tip=step(d,1119,1144)-step(d,1160,1181),drop=step(d,1135,1159)
   pour.rotation.z=.04+.59*tip;pour.position.set(16.85-.7*tip,14.4+3.6*tip,3.8)
   wrist.set(5,-1.35,0).applyQuaternion(pour.quaternion).add(pour.position);carry(wrist.x,wrist.y,wrist.z)
   food.sample(t,{drop,steam:.65-.46*tip,iceIn:drop===1?1:0})
   for(const update of particles)update()
   // Keep each episode cube seated in the hand until it slides over the lip.
   for(let i=0;i<ice.length;i++){
    const cube=ice[i],u=Math.max(0,(drop-i*.07)/(1-i*.07))
    wrist.set((1+i*2.7)*(1-step(d,1127+i*2,1141+i*2)),2.45,0).applyQuaternion(pour.quaternion).add(pour.position).sub(right.position).divideScalar(22)
    cube.position.x=T.MathUtils.lerp(wrist.x,cube.position.x,u);cube.position.z=T.MathUtils.lerp(wrist.z,cube.position.z,u)
    cube.position.y+=(wrist.y-1.1)*(1-u*u);cube.visible=true;cube.scale.setScalar(1)
    if(!drop)cube.position.copy(wrist)
   }
  }
  if(lounge.visible){
   const wake=step(d,299,315)-step(d,346,363)
   waving.rotation.z=-.46+.56*Math.sin(t*5)*(1-wake)-.85*wake
   head(wake<.22?1:wake<.68?2:3,-.44+.55*wake,.12*Math.sin(t*2)+wake*(2.7+y*.09),wake*(2+x*.08))
  }
  if(run.visible){
   const chase=step(d,58,141),startle=step(d,96,116),phase=chase*20
   child.position.set(0,15.45+.73*Math.abs(Math.sin(phase)),-13+26*chase);child.rotation.y=.24
   kid(d<92?0:d<95?1:d<107?2:3,.12-.32*startle,.55*startle,.42*startle)
   for(const l of limbs){l.leg.rotation.x=l.s*Math.sin(phase)*.84;l.arm.rotation.x=-l.leg.rotation.x-.5*startle;l.arm.rotation.z=l.s*.4*startle}
   ball.position.set(1.2+1.3*chase,2.76+3.42*Math.abs(Math.sin(phase*.56)),child.position.z+7+3*chase)
   ball.rotation.x=ball.position.z/2.65;contact.position.set(ball.position.x,.14,ball.position.z)
  }
  if(wash.visible){const f=(t*1.9)%1;drops.position.set(6+f*3.5,16-f*f*13,0);drops.scale.y=.55+f}
 }
}