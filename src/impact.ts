import * as T from 'three'
import {frame} from './track'
import type {Race} from './race'
export function impact(scene:T.Scene,camera:T.PerspectiveCamera){
 const sparks=new T.InstancedMesh(new T.ConeGeometry(.08,1,4),new T.MeshBasicMaterial(),32)
 const obj=new T.Object3D(),aim=new T.Vector3(),eye=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,1,0)
 for(let i=0;i<32;i++)sparks.setColorAt(i,new T.Color([0xff4123,0xffcf20,0xfff9dc][i%3]))
 sparks.frustumCulled=false;sparks.visible=false;scene.add(sparks)
 let id=-1,age=0,side=1,ready=0
 function reset(){id=-1;age=ready=0;sparks.visible=false}
 function hit(r:Race){if(r.time<ready||r.victim<1||r.finished)return false
  id=r.victim;age=0;side=Math.sign(r.racers[id].vx)||1;ready=r.time+2.1;return true}
 function update(dt:number){if(id<0)return 1;age+=dt;if(age>=.86){id=-1;sparks.visible=false;return 1}return age<.08?.025:age<.62?.17:.17+.83*((age-.62)/.24)**2}
 function shoot(r:Race,hero:T.Group,victim:T.Group){
  const t=age/.86,p=r.racers[0],q=frame(p.d).q
  const cut=T.MathUtils.smoothstep(t,0,.11)*(1-T.MathUtils.smoothstep(t,.65,1))
  victim.rotateZ(side*t*7);victim.rotateX(-t*4);victim.position.y+=Math.sin(t*Math.PI)*1.38
  aim.copy(hero.position).lerp(victim.position,.58)
  eye.set(-side*(2.4+t*1.9),.45+1.5*t,4.1-t*3.7).applyQuaternion(q).add(aim)
  camera.position.lerp(eye,cut);normal.set(0,0,-5).applyQuaternion(camera.quaternion).add(camera.position)
  camera.lookAt(normal.lerp(aim,cut));camera.rotateZ(-side*.21*cut);camera.fov=T.MathUtils.lerp(camera.fov,55+13*t,cut);camera.updateProjectionMatrix()
  sparks.visible=t<.75
  if(sparks.visible){sparks.position.copy(aim);sparks.quaternion.copy(q)
   for(let i=0;i<32;i++){const a=i*2.4;normal.set(Math.cos(a),Math.sin(a),.44*Math.sin(17*i)).normalize();obj.position.copy(normal).multiplyScalar(.42+Math.sqrt(t)*(2+i%6));obj.quaternion.setFromUnitVectors(up,normal);obj.scale.setScalar((.75-t)*1.35);obj.updateMatrix();sparks.setMatrixAt(i,obj.matrix)}sparks.instanceMatrix.needsUpdate=true}
  return cut
 }
 return {hit,reset,update,shoot,get id(){return id}}
}
