import * as T from 'three'
import {windMaterial} from './breeze'
import {soil,streetProps} from './scenery'
import {Batch} from './macro'
import {frame} from './track'
import {approach,hazardAt,type Hazard} from './race'
import {roamingBird} from './obstacles'
const jade=0x126967,wood=0x924326,gold=0xffb92f,red=0xd73526,cream=0xffedc6,navy=0x23304b
const greens=[0x175345,0x438635,0x8eae35,0x29a36e]
const paper=[red,jade,0xe67623,navy]
function leaf(b:Batch,x:number,y:number,z:number,a:number,r:number,c:number){
 for(const side of [-1,1]){
  const v:number[]=[]
  for(let i=0;i<=4;i++){
   const u=i/4,h=r*(2*u-1),w=Math.sin(u*Math.PI)*Math.min(1.88,r*.42),bend=r*(.19-.72*(u-.54)**2)
   v.push(0,h,bend,side*w,h-.09*w,bend-w*.42)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex([0,3,2,2,3,4,3,5,4,4,5,6,5,7,6,6,7,8]);g.computeVertexNormals()
  b.add(g,side<0?c:new T.Color(c).multiplyScalar(1.42).getHex(),x,y,z,a)
 }
}
function model(kind:number){
 const b=new Batch()
 if(kind<3){
  for(let j=-2;j<=2;j++){
   const x=j*1.5,z=Math.cos(j)*2,h=10+5*Math.sin(j*4)
   b.add(new T.CylinderGeometry(.29,.45,35,6),0x3c6538,x,-2,z)
   for(let k=0;k<4;k++)leaf(b,x,h-k*2.1,z+.5,k%2?-.78:.62,4.9,greens[(j+k+4)%4])
   if(kind===0){for(let k=0;k<7;k++){
    const a=k*Math.PI*2/7+j
    b.add(new T.IcosahedronGeometry(1).scale(.91,1.46,.47),j%2?0xff6147:0xffbe37,x-1.52*Math.sin(a),h+1.52*Math.cos(a),z+1.45,a)
   }b.add(new T.IcosahedronGeometry(.94),j%2?gold:wood,x,h,z+1.94)}
   if(kind===1)for(let k=0;k<5;k++)b.add(new T.IcosahedronGeometry(1.17),k%2?red:0xf9981a,x+Math.sin(k)*1.6,5+Math.cos(k)*1.7,z+1.3)
   if(kind===2)for(let k=0;k<6;k++)b.add(new T.CylinderGeometry(.47,.49,.44,6),0xaec046,x,k*4-6,z)
  }
 }else if(kind<7){
  const tint=paper[kind-3]
  b.box(wood,0,-11,0,8,22,13);b.box(0xe9ac64,0,-.26,0,8.6,.7,14)
  for(const s of [-1,1]){
   b.box(wood,0,6,6*s,.51,14,.51);b.box(0xc87b3b,s*3.93,.35,0,.36,.77,13.9)
   b.box(cream,s*3.93,.8,0,.39,.13,13.95);b.box(0x622722,0,.33,s*6.82,8,.82,.31)
   b.box(tint,s*4.03,-2,0,.17,2.92,12.8)
  }
  for(let j=-3;j<=3;j++){
   b.box(j%2?tint:cream,0,12.8,j*2,10,.38,2);b.box(j%2?tint:cream,0,11.7,j*2,9.7,2,1.96)
   for(let k=-1;k<=1;k++){
    if(kind===5 && j%2===0){b.tube(k?0x76341c:jade,k*2.32,2.13,j*1.84,.83,4.2);b.tube(gold,k*2.32,4.42,j*1.84,.68,.57);b.tube(cream,k*2.32,1.74,j*1.84,.86,1.34)}
    else b.add(new T.IcosahedronGeometry(1.26).scale(1,kind===6?1.65:1,1),[red,0xffb438,0x549b43,0x80ae39][kind-3],k*2.26,1.16+(k===0?1.25:0),j*1.86)
   }
  }
 }else if(kind===7){
  for(const s of [-1,1]){b.tube(jade,s*10,3,0,.42,34);b.box(0x8abbb3,s*5,10,0,11,.33,3,-s*.39)}
  b.box(jade,0,7.5,0,22,.58,.52)
 }else if(kind===8){
  for(const s of [-1,1]){b.tube(wood,s*11,0,0,.33,28);b.tube(cream,s*11,7,0,.5,1.5)}
  b.box(navy,0,8.6,0,23,.16,.17)
  for(let j=-5;j<=5;j++)b.add(new T.ConeGeometry(.91,2.35,3).rotateZ(Math.PI),paper[(j+5)%4],j*2,7.43,0)
 }else if(kind===9){
  b.box(0xe8b974,0,0,0,9,49,15)
  for(let j=0;j<14;j++)b.box(j%4?jade:wood,0,j*1.45-4,0,9.6,1.28,14.8)
  b.box(0xbb4829,0,18,0,11,1.55,16)
 }else if(kind===10){
  b.box(wood,0,-11,0,8,22,9);b.tube(0xc94c29,0,1,0,4,5);b.tube(0xf68538,0,3.5,0,4.25,.7)
  for(let j=-3;j<=3;j++)leaf(b,0,5,j,j*.36,6.5,greens[(j+4)%4])
 }else if(kind===11){
  for(let j=-2;j<=2;j++){b.tube(0x395653,j*3,8,0,.08,3);b.add(new T.SphereGeometry(1,8,5).scale(1.4,1.55,1.41),0xff5426,j*3,6.8,0);b.tube(gold,j*3,6.84,0,1.44,.34);b.tube(gold,j*3,5.1,0,.25,.82)}
  b.box(wood,0,9.43,0,26,.38,.33);for(const s of [-1,1])b.tube(wood,12*s,-4,0,.32,27)
 }else if(kind===12){
  b.tube(wood,0,-1,0,.95,30)
  for(let j=-3;j<=3;j++)leaf(b,0,11,j*1.8,j*.49,9,greens[(j+4)%4])
 }else{
  b.box(wood,0,-6,0,9,28,10)
  for(let j=0;j<8;j++)b.box(j%2?0xffdb8d:0xa44823,0,7-j*2,0,9.5,1.7,10.25)
  b.box(0x622b20,0,8,0,10,.45,11)
 }
 return b
}
export function district(scene:T.Scene){
 const templates=Array.from({length:14},(_,i)=>{
  const mesh=model(i).mesh(new T.Group()),pool=new T.InstancedMesh(mesh.geometry,i<3||i===10||i===12?windMaterial(mesh.material):mesh.material,64);pool.frustumCulled=false;pool.count=0;scene.add(pool);return pool
 })
 const props=streetProps(scene),maps=[soil(false),soil(true)]
 const ground=new T.Mesh(new T.PlaneGeometry(720,4600).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:maps[0]}));ground.position.set(0,-.3,2280);scene.add(ground)
 const dot=new T.Object3D(),right=new T.Vector3(),up=new T.Vector3(0,1,0)
 let last=-999,lastMarket=false
 function update(d:number,market:boolean,items:Hazard[]){
  const index=Math.floor(d/14)
  if(last===index&&market===lastMarket)return
  last=index;lastMarket=market
  for(const m of templates)m.count=0
  ground.visible=d<120;ground.material.map=maps[+market];props.reset()
  for(let i=index-2;i<=Math.min(index+12,-2);i++){
   const at=i*14,zone=Math.max(0,Math.floor((at+approach)/700)),{p,q}=frame(at)
   const yaw=Math.atan2(right.set(1,0,0).applyQuaternion(q).z*-1,right.x)
   function put(id:number,x:number,y:number,scale=1){const m=templates[id];dot.position.copy(p).addScaledVector(right,x);dot.position.y+=y;dot.quaternion.setFromAxisAngle(up,yaw);dot.scale.setScalar(scale);dot.updateMatrix();m.setMatrixAt(m.count++,dot.matrix);if(x)props.place(id,dot)}
   const clear=items.some(h=>Math.abs(at-h.d)<11&&(h.kind==='paw'||h.kind==='spray'))
   for(const s of [-1,1]){
    const seed=Math.floor(5000*Math.abs(Math.sin(i*19.813+s*8.28+zone*1.39))),n=seed%5
    if(market){
     put(9,s*(24+n),-6+Math.sin(i)*4)
     const id=[[3,4,6],[13,5,13],[4,10,3],[5,6,5],[10,13,6],[3,4,5]][zone][seed%3]
     if(!clear)put(id,s*(14+n*.77),-3+Math.sin(seed)*2,.88+n*.045)
    }else{
     put(seed%3===0?12:2,s*(24+n),-6,1.25)
     const id=[[0,10,0],[1,1,10],[2,12,2],[10,1,0],[12,0,12],[13,10,1]][zone][seed%3]
     if(!clear)put(id,s*(14+n*.62),-5+Math.sin(i)*1.8,.88+n*.05)
    }
   }
   if(market&&i%3===0)put(zone%2===0?8:11,0,0)
   if(!market&&((zone===1||zone===3)&&i%2===0||i%7===0))put(zone===5?8:7,0,0)
  }
  props.finish()
  for(const m of templates){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
 }
 const bird=roamingBird(scene)
 const can=new Batch(),shell=new T.Group();scene.add(shell);shell.name='repellent'
 can.tube(0x0b4848,0,-6,0,2.84,10);can.tube(0xb8e441,0,-5.4,0,2.9,6.55);can.tube(cream,0,-1.06,0,2.95,.48);can.tube(red,0,-.25,0,1.74,1.44);can.tube(navy,-1.77,0,0,.51,1.6,Math.PI/2)
 can.ring(red,0,-5,2.82,1.76,.27);can.box(red,0,-5,3.17,.42,4.1,.22,-.78);can.ball(navy,0,-5,2.96,.32,1.14,.17,.45)
 for(const s of [-1,1])can.ball(cream,.68*s,-4.86,2.97,.42,.88,.16,.88*s)
 can.box(wood,0,-15,0,6.1,8,6);can.mesh(shell)
 const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xc5ff71,transparent:true,opacity:.41,depthWrite:false}),67);spray.frustumCulled=false;shell.add(spray)
 const pendulum=[false,true].map(m=>{
  const b=new Batch();b.ball(m?red:0xe59016,0,0,0,1.96,2.08,1.96)
  if(m){for(const y of [-1.51,0,1.51])b.tube(gold,0,y,0,y?1.46:2.01,.19);b.tube(gold,0,-2.35,0,.31,1.37)}else{leaf(b,.85,2,0,-1.04,1.44,0x408849);b.ball(cream,-.65,.72,1.66,.28,.48,.1,-.56)}
  return b.mesh(scene)
 })
 const hook=new Batch();hook.box(wood,0,12,0,27,.43,.49);for(const s of [-1,1])hook.tube(wood,12*s,-5,0,.32,34);const brace=hook.mesh(scene)
 const rope=new T.Mesh(new T.CylinderGeometry(.083,.083,1,6),new T.MeshBasicMaterial({color:wood}));scene.add(rope)
 const anchor=new T.Vector3()
 return (d:number,time:number,market:boolean,items:Hazard[])=>{
  update(d,market,items);brace.visible=shell.visible=rope.visible=false;pendulum[0].visible=pendulum[1].visible=bird.root.visible=false
  for(const h of items){const gap=h.d-d;if(gap>93)break;if(gap< -3)continue
   if(h.kind==='bird'&&h.d<0){const f=frame(h.d);bird.root.visible=true;bird.root.position.copy(f.p);bird.root.quaternion.copy(f.q);Object.assign(bird.hazard,h);bird.update(time)}
   if(h.kind==='spray'){
    const f=frame(h.d),s=Math.sign(h.x);shell.visible=true;shell.position.set(s*10.9,h.y,0).applyQuaternion(f.q).add(f.p);shell.quaternion.copy(f.q);shell.scale.x=s
    const power=T.MathUtils.smoothstep(44-gap,0,31);spray.visible=power>0
    if(power>0)for(let j=0;j<67;j++){
     const u=(time*1.67+j*.618)%1,a=j*2.4,r=u*1.54*(.54+.44*Math.sin(4*j)),size=(.18+.61*u)*power
     dot.position.set(-2.5-u*9.7*power,Math.cos(a)*r,Math.sin(a)*r);dot.scale.set(size*1.7,size,size);dot.quaternion.identity();dot.updateMatrix();spray.setMatrixAt(j,dot.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
   }
   if(h.kind==='swing'){
    const f=frame(h.d),pos=hazardAt(h,time),m=pendulum[+market];brace.visible=true;brace.position.copy(f.p);brace.quaternion.copy(f.q);m.visible=rope.visible=true;m.position.set(pos.x,pos.y,0).applyQuaternion(f.q).add(f.p);m.quaternion.copy(f.q)
    anchor.set(h.x,12,0).applyQuaternion(f.q).add(f.p);rope.position.lerpVectors(anchor,m.position,.5);anchor.sub(m.position);rope.scale.y=anchor.length();rope.quaternion.setFromUnitVectors(up,anchor.normalize())
   }
  }
 }
}