import * as T from 'three'
import {clouds} from './scenery'
import {frame} from './track'
import {ink,evening} from './ink'
import {TurnLoad} from './load'

export function stage(){
 const renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'})
 document.body.prepend(renderer.domElement)
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(66,1,.12,410)
 scene.fog=new T.FogExp2(0xb5dcdf,.0078)
 const key=new T.DirectionalLight(0xffdfaa,2.05);key.position.set(-65,84,42)
 scene.add(new T.HemisphereLight(0xfff8ed,0xffc293,1.76),key)
 const dusk=evening
 const sky=new T.Mesh(new T.SphereGeometry(365,32,18),new T.ShaderMaterial({uniforms:{dusk,clouds:{value:clouds()}},side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec2 skyUV;varying vec3 v;void main(){skyUV=uv;v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D clouds;varying vec2 skyUV;uniform float dusk;varying vec3 v;void main(){vec3 d=normalize(v);float y=smoothstep(-.08,.65,d.y);float s=max(0.,dot(d,normalize(vec3(-.54,.31,-.85))));vec3 c=mix(vec3(1.,.87,.61),vec3(.055,.52,.86),pow(y,.51)); c=mix(c,mix(vec3(1.,.36,.095),vec3(.15,.075,.29),pow(y,.68)),dusk);
 float cloud=texture2D(clouds,skyUV).a;
 c=mix(c,mix(vec3(1.,.965,.81),vec3(1.,.53,.29),dusk),cloud*.68);
 c+=vec3(1.,.67,.33)*(.65*pow(s,18.)+.85*pow(s,180.)+smoothstep(.998,.999,s));gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}));scene.add(sky)
 let scale=1,elapsed=0,slow=0,fast=0,lastFov=0
 function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();const r=Math.min(devicePixelRatio,Math.sqrt(1600000/(w*h)))*scale;renderer.setSize(Math.round(w*r),Math.round(h*r),false)}
 addEventListener('resize',resize);resize()
 function adapt(ms:number){if(document.hidden)return;elapsed++;if(ms>20)slow++;if(ms<17.5)fast++;if(elapsed>=120){const next=slow>22?Math.max(.7,scale-.1):fast>116?Math.min(1,scale+.05):scale;if(next!==scale){scale=next;resize()}elapsed=fast=slow=0}}
 const focus=new T.Vector3(),eye=new T.Vector3(),load=new TurnLoad()
 const forward=new T.Vector3(),up=new T.Vector3(0,1,0),basis=new T.Matrix4(),view=new T.Quaternion()
 let pull=0,followX=0,followY=0,climb=0
 function chase(r:{d:number,x:number,y:number,vy:number,bank:number,boosting:boolean,speed:number},dt:number,snap=false,pov=false,t=0,kick=0){
  const {p,q}=frame(r.d),ahead=frame(r.d+6)
  const prev=frame(r.d-6).p
  const bend=offsetBend.set(1,0,0).applyQuaternion(q).dot(prev.add(ahead.p).addScaledVector(p,-2))/36
  load.step(dt,r.speed,bend,r.bank,snap)
  // Dampen lateral pursuit in track coordinates, never the forward travel.
  const smooth=(v:number,to:number,k:number)=>snap?to:T.MathUtils.damp(v,to,k,dt)
  followX=smooth(followX,r.x,13);followY=smooth(followY,r.y,16);climb=smooth(climb,r.vy,11)
  const x=pov?r.x:followX*.72+r.x*.09,y=pov?r.y:followY*.64+r.y*.18
  forward.copy(frame(r.d+11).p).sub(frame(r.d-5).p).normalize()
  view.setFromRotationMatrix(basis.lookAt(origin,forward,up))
  const dive=T.MathUtils.smoothstep(-forward.y,0,.42),ground=Math.max(0,-r.y/3)
  pull=smooth(pull,.57*T.MathUtils.smoothstep(r.speed,32,45)-.35*Math.abs(r.bank)-.16*Math.abs(load.lean),6)
  const boom=pov?.04:4.34+pull
  eye.set(x,y,0).applyQuaternion(q).add(p).addScaledVector(forward,-boom)
  const reveal=pov?0:T.MathUtils.smoothstep(r.d,1165,1191)
  eye.y+=pov?.35:.93+load.drop*.18+reveal*1.48
  focus.copy(eye).addScaledVector(forward,10)
  focus.y+=pov?-.09+climb*.054:-.20+climb*.021-reveal*2.82
  focus.add(offsetBend.set(pov?-r.bank*.85:load.force*.22,0,0).applyQuaternion(view))
  camera.position.copy(eye);camera.lookAt(focus);camera.rotateZ(-load.roll*(pov?.65:1)+Math.sin(t*49)*kick*.018)
  camera.rotateX(.011*kick*Math.cos(t*60)-.012*dive)
  const fov=(pov?62:51)+Math.max(0,1-camera.aspect)*32+dive*3+ground*2+kick*4+Math.min(12,r.speed*.34)+(r.boosting?5:0);camera.fov=T.MathUtils.damp(camera.fov,fov,8,dt);if(snap||Math.abs(lastFov-camera.fov)>.025||Math.abs(camera.projectionMatrix.elements[5]-1/Math.tan(camera.fov*Math.PI/360))>.001){camera.updateProjectionMatrix();lastFov=camera.fov}
 }
 const origin=new T.Vector3(),offsetBend=new T.Vector3(),paint=ink(renderer,scene,camera)
 function draw(time=0,rush=0,hit=0,market=false){dusk.value=market?1:0;scene.fog!.color.setHex(market?0xf6ac83:0xb5dcdf);sky.position.copy(camera.position);paint(time,rush,hit)}
 return {scene,camera,renderer,adapt,chase,draw,load}
}