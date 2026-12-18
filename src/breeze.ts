import * as T from 'three'
import {frame} from './track'
import {Batch} from './macro'

const wind={value:0}
export function windMaterial<M extends T.Material>(base:M,cloth=false){
 const m=base.clone()
 m.customProgramCacheKey=()=>cloth?'flutter':'sway'
 m.onBeforeCompile=s=>{
  s.uniforms.windTime=wind
  s.vertexShader='uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   ${cloth?`float drop=smoothstep(0.,3.8,-position.y);
   float wave=position.x*3.+position.y*1.5+windTime*6.+modelMatrix[3].x;
   transformed.z+=drop*(.33*sin(wave)+.17*sin(2.1*wave));
   transformed.y+=drop*.13*(1.+cos(wave));`:`float w=windTime*2.5+dot(instanceMatrix[3].xz,vec2(.17,.13));
   float flex=smoothstep(3.9,16.,position.y);
   transformed.x+=flex*(.57*sin(w)+.26*sin(w*1.62+.34*position.y));
   transformed.z+=flex*.38*cos(w+position.x*.37);`}`)
 }
 return m
}

export function breeze(scene:T.Scene){
 const petal=new T.BufferGeometry()
 petal.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,-.68,.35,.27,-.45,.87,.24,0,1,0,.45,.87,.24,.68,.35,.27,0,.24,-.15],3))
 petal.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
 const petals=new T.InstancedMesh(petal,new T.MeshBasicMaterial({side:T.DoubleSide}),72)
 petals.name='wind-petals';petals.frustumCulled=false;scene.add(petals)
 const dot=new T.Object3D(),color=new T.Color()
 for(let j=0;j<72;j++)petals.setColorAt(j,color.setHex([0xff6051,0xffaf27,0xffeabe,0xf57698][j%4]))
 // Wet trough follows the return lane. The water stays below the lowest legal flight.
 const bank=new Batch(),v:number[]=[],indices:number[]=[],surface=2.16
 const right=new T.Vector3()
 for(let i=0;i<=42;i++){
  const {p,q}=frame(852+i*2);right.set(1,0,0).applyQuaternion(q)
  const width=8.5*Math.min(1,i/4,(42-i)/4)
  for(const side of [-1,1]){
   const x=p.x+right.x*width*side,z=p.z+right.z*width*side
   v.push(x,surface,z)
   bank.add(new T.IcosahedronGeometry(1).scale(1.35,1.43+.25*Math.cos(i),1.7),[0x667674,0x819581,0x596960][i%3],x,1.02,z)
  }
  if(i){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(indices)
 const water=new T.Mesh(geo,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{wind},vertexShader:`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;uniform float wind;void main(){
 float a=sin(p.y*3.+wind*2.+sin(p.x*1.7))+sin(p.x*2.3-wind+p.y*1.2);
 vec3 water=mix(vec3(.025,.28,.34),vec3(.08,.63,.66),smoothstep(-1.,1.7,a));
 gl_FragColor=vec4(mix(water,vec3(.79,1.,.94),smoothstep(1.78,1.94,a)),1.);
 #include <colorspace_fragment>
 }`}))
 const rocks=bank.mesh(scene);scene.add(water)
 const spray=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial(),48)
 spray.name='skim-spray';spray.frustumCulled=false;scene.add(spray)
 for(let j=0;j<48;j++)spray.setColorAt(j,color.setHex(j%3?0xeaffff:0x62d9f4))
 const axis=new T.Vector3(),back=new T.Vector3()
 return (d:number,t:number,market:boolean,hero:T.Vector3,speed:number)=>{
  wind.value=t
  petals.visible=d< -40||d>12&&d<245||d>585&&d<1080
  if(petals.visible){
   petals.count=0
   const origin=Math.floor(d/4)
   for(let i=origin-1;i<origin+11;i++){
    const {p,q}=frame(i*4)
    for(let j=0;j<(market?2:6);j++){
     const n=i*6+j,phase=n*13.76,dist=i*4-d+1.86*Math.cos(phase)
     const scale=(.135+.07*Math.sin(n*2.67))*T.MathUtils.smoothstep(dist,-1,3)*(1-T.MathUtils.smoothstep(dist,30,40))
     if(scale<.01)continue
     const x=9*Math.sin(n*2.399)+2.2*Math.sin(t*1.65+phase)
     if(dist<5&&Math.abs(x)<1.3)continue
     const y=5.9*Math.sin(phase*.65-t*.31)+.55*Math.sin(t*3+phase)
     dot.position.set(x,y,-1.86*Math.cos(phase)).applyQuaternion(q).add(p)
     dot.rotation.set(t*3+n,t*2.3+phase,t*1.7+n);dot.scale.setScalar(scale);dot.updateMatrix();petals.setMatrixAt(petals.count++,dot.matrix)
    }
   }
   petals.instanceMatrix.needsUpdate=true
  }
  rocks.visible=water.visible=d>737&&d<958
  const power=(1-T.MathUtils.smoothstep(hero.y-surface,.85,2.55))*T.MathUtils.smoothstep(speed,5,26)
  spray.visible=d>862&&d<926&&power>.015
  if(!spray.visible)return
  const {q}=frame(d);axis.set(1,0,0).applyQuaternion(q);back.set(0,0,1).applyQuaternion(q)
  for(let j=0;j<48;j++){
   const u=(t*4.6+j*.618034)%1,side=j%2?1:-1,r=.65+.34*Math.sin(j*23)
   dot.position.copy(hero).addScaledVector(axis,side*(.24+u*(1.38+r))).addScaledVector(back,u*2.23)
   dot.position.y=surface+.06+u*(1-u)*r*power*7.8
   dot.rotation.set(.3,0,-side*(.4+u*1.6));dot.scale.setScalar(.115*(1-u)*power);dot.scale.y*=2.6;dot.updateMatrix();spray.setMatrixAt(j,dot.matrix)
  }
  spray.instanceMatrix.needsUpdate=true
 }
}
