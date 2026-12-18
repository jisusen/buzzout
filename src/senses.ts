import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch} from './macro'
import {frame} from './track'
import {current,hazards} from './race'

const dark=0x222334
function shell(species:string){
 const bee=species==='bee'
 const group=new T.Group(),b=new Batch(),trim=species==='dragonfly'?0x06dcc3:species==='hornet'?0xff7014:bee?0xffb61b:0xe94329
 b.ball(species==='hornet'||species==='dragonfly'?trim:bee?0xdf8a16:dark,0,-.73,-1,.53,.35,.33)
 for(const s of [-1,1]){
  b.ball(0x102336,s*.375,-.6,-1,.187,.193,.15,-s*.42)
  b.ball(0x448890,s*.39,-.509,-.91,.104,.083,.069)
  b.ball(0xb6f9e5,s*.37,-.46,-.89,.039,.027,.034)
  const stem=new T.CatmullRomCurve3([new T.Vector3(.21*s,-.46,-1),new T.Vector3(.28*s,-.34,-1.08),new T.Vector3(.45*s,-.24,-1.16),new T.Vector3(.57*s,-.21,-1.22)])
  b.add(new T.TubeGeometry(stem,10,bee?.019:.012,6),dark,0,0,0)
  b.ball(dark,.57*s,-.21,-1.22,bee?.046:.027,.035,.047)
  b.ball(trim,.568*s,-.198,-1.19,.022,.015,.018)
  for(let i=0;i<3;i++)b.ball(trim,s*(.22-i*.048),-.43-i*.015,-.91,.028,.015,.027)
 }
 const body:T.Mesh=b.mesh(group);body.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,depthTest:true,depthWrite:true});body.renderOrder=90
 const wing=new T.Mesh(new T.SphereGeometry(1,14,6),new T.MeshBasicMaterial({transparent:true,opacity:.26,color:0xd7fffb,depthWrite:false,depthTest:false}));wing.scale.set(.51,.066,.03);const wings=[wing,wing.clone()];group.add(...wings)
 return {group,wings}
}
export function senses(scene:T.Scene,camera:T.PerspectiveCamera){
 const shells=['mosquito','bee','hornet','dragonfly'].map(shell);scene.add(camera);for(const s of shells)camera.add(s.group)
 const ice=new Batch();ice.add(new RoundedBoxGeometry(2.4,5.2,2.2,2,.36),0x83d8ec,0,0,0);ice.box(0xe9fcff,-.79,.26,1.1,.21,3.65,.04);ice.box(0xe9fcff,-.24,2,1.1,1.2,.22,.04)
 const drip=new Batch();drip.ball(0x56bccf,0,0,0,1.24,3.65,1.22);drip.ball(0xcffffa,-.45,.6,.95,.22,1.27,.21)
 const falling=[drip,ice].map((b,i)=>{const at=i?1163:672,base=frame(at),m=b.mesh(scene);return {at,base,m}})
 const mist=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({transparent:true,opacity:.53,color:0xffefbf,depthWrite:false}),60);mist.frustumCulled=false;scene.add(mist)
 const obj=new T.Object3D(),bubbles=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial({transparent:true,opacity:.29,color:0x96f7ff,depthWrite:false}),24);scene.add(bubbles);bubbles.frustumCulled=false
 const foam=frame(671).p
 const crumbs=new Batch();for(let j=0;j<84;j++){const s=.11+(j%8)*.04;crumbs.add(new T.DodecahedronGeometry(s),j%3?0xf5bc53:0xfff5d9,80+Math.sin(j*17)*8,4.45+s*.82,-191+Math.cos(3.71*j)*19,j)}const rice=crumbs.mesh(scene)
 const gusts=new Batch();for(const h of hazards)if(h.kind==='fan')for(const side of [-1,1])for(let j=0;j<4;j++){
  const p=frame(h.d+3+j*2),g=new T.ConeGeometry(.065,1.25,4).rotateX(-Math.PI/2).applyQuaternion(p.q);const loc=new T.Vector3(h.x+side*(h.w+.9),h.y+.47*Math.sin(j*2),0).applyQuaternion(p.q).add(p.p);gusts.add(g,0xf9fff0,loc.x,loc.y,loc.z)
 }
 const gust:T.Mesh=gusts.mesh(scene);gust.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.58,depthWrite:false})
 return (d:number,t:number,x:number,bee:boolean,pov:boolean,bank:number,speed:number,index=Number(bee))=>{
  for(const [i,s] of shells.entries()){
   s.group.visible=pov&&i===index;if(!s.group.visible)continue
   const k=Math.tan(camera.fov*Math.PI/360);s.group.scale.set(k/.62,k/.62,1);s.group.rotation.z=bank*.105;s.group.position.y=Math.sin(t*33)*.004
   s.wings.forEach((w,j)=>{const side=j?1:-1;w.position.set(side*(camera.aspect*.62+.21),-.24+.13*Math.sin(t*(bee?51:72)), -1);w.rotation.z=side*(.31+.18*Math.cos(t*51))})
  }
  rice.visible=d>1070;gust.visible=hazards.some(h=>h.kind==='fan'&&Math.abs(h.d-d)<65)
  for(const {m,at,base} of falling){const delta=at-d;m.visible=delta<54&&delta>-8;if(!m.visible)continue
   const cube=at===1163;m.position.set(cube?1.9+Math.min(12,Math.max(0,delta)*.79):5.6,(cube?.2:0)+Math.min(cube?13:5,delta*(cube?.89:1.3)),0).applyQuaternion(base.q).add(base.p);m.quaternion.copy(base.q);if(cube)m.rotateZ(.08+delta*.078)
  }
  const air=current(d,x),jet=air.tail>1,swat=[127,395,460,708,962,1142].some(a=>Math.abs(d-a)<6),base=frame(d)
  for(let j=0;j<60;j++){
   const a=j*2.4+t*.2,r=1.35+(j%17)*.52,depth=(j*7.91+d)%32
   obj.position.set(Math.cos(a)*r,Math.sin(a)*r,-depth).applyQuaternion(base.q).add(base.p);obj.quaternion.copy(base.q);obj.scale.setScalar(swat?.065:.026);obj.scale.z=jet?.62:swat?.22:speed>39?.12:.032;obj.updateMatrix();mist.setMatrixAt(j,obj.matrix)
  }mist.instanceMatrix.needsUpdate=true
  bubbles.visible=d>578&&d<710;if(bubbles.visible){for(let j=0;j<24;j++){obj.position.copy(foam);obj.position.x+=Math.cos(j*7)*11;obj.position.y+=((t*2+j*7)%19)-8;obj.position.z+=Math.sin(j*3)*10;obj.scale.setScalar(.15+j%6*.11);obj.updateMatrix();bubbles.setMatrixAt(j,obj.matrix)}bubbles.instanceMatrix.needsUpdate=true}
 }
}