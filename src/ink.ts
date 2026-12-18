import * as T from 'three'
import {LIGNE_PRESETS} from './yono/presets.js'
const preset=LIGNE_PRESETS.chaland540
const rgb=(hex:string)=>`vec3(${new T.Color(hex).toArray().map(v=>v.toFixed(5)).join(',')})`
// Pabrik Cerita's semantic ink treatment adapted to one color/depth render.
export function ink(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
 const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),minFilter:T.LinearFilter})
 const uniforms={paper:{value:rt.texture},depthMap:{value:rt.depthTexture},pixel:{value:new T.Vector2()},rush:{value:0},time:{value:0},hit:{value:0}}
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D paper,depthMap;uniform vec2 pixel;uniform float rush,time,hit;
 float z(vec2 uv){return .12/(1.-texture2D(depthMap,uv).r*.999707317);}
 void main(){
 vec2 delta=v-.5;vec2 uv=v-delta*dot(delta,delta)*rush*.055;vec3 c=texture2D(paper,uv).rgb;
 float d=z(uv);vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
 float jump=max(max(z(uv+x),z(uv-x)),max(z(uv+y),z(uv-y)))-d;
 float edge=smoothstep(.026,.096,jump/max(1.,d));
 vec3 pen=mix(${rgb(preset.inkColor)},${rgb(preset.farInkColor)},smoothstep(18.,105.,d));
 c=mix(c,pen,edge*.89*(1.-smoothstep(85.,160.,d)));
 vec2 u=v-vec2(.5,.53);float r=length(u);float a=floor(atan(u.y,u.x)*89.);
 float seed=fract(sin(a*45.127)*3451.3);float stroke=fract(r*1.9-time*(1.8+seed)+seed*87.);
 float line=smoothstep(.31,.58,r)*smoothstep(.78,.99,stroke)*step(.70,seed);
 c=mix(c,vec3(1.,.94,.63),line*rush);
 c*=1.+hit*.16;
 if(abs(u.y+.03)>.5-.074*hit)c=vec3(.008,.013,.019);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false
 return (time:number,rush:number,hit:number)=>{
  const {width,height}=renderer.domElement
  if(rt.width!==width||rt.height!==height){rt.setSize(width,height);uniforms.pixel.value.set(preset.linePx/width,preset.linePx/height)}
  uniforms.rush.value=rush;uniforms.time.value=time;uniforms.hit.value=hit
  renderer.info.reset();renderer.info.autoReset=false
  renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(quad,ortho)
 }
}
export const evening={value:0}
export const flyerShadow=new T.Vector3(0,-100,0)
export function flatPaint(scene:T.Scene){
 const data=new Uint8Array(256*256*4)
 let seed=17
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  const k=(j*256+i)*4,u=i*Math.PI/128,v=j*Math.PI/128
  seed=(Math.imul(seed,1664525)+0x3c6ef35f)>>>0
  data[k]=seed>>>24;data[k+1]=128+70*Math.cos(19*v+2*Math.sin(u)+Math.sin(3*u+v))+45*Math.sin(7*v+Math.cos(2*u))
  data[k+2]=128+49*Math.sin(3*u+Math.sin(v)*4)+44*Math.sin(6*v+Math.cos(5*u))+31*Math.cos(7*u-9*v);data[k+3]=255
 }
 const grain=new T.DataTexture(data,256,256);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true
 const seen=new Set<T.Material>()
 scene.traverse(o=>{if(!(o instanceof T.Mesh))return
  for(const m of [o.material].flat() as T.Material[]){if(seen.has(m)||m.transparent||!(m instanceof T.MeshStandardMaterial||m instanceof T.MeshLambertMaterial||m instanceof T.MeshPhongMaterial))continue
   seen.add(m);const paint=m.onBeforeCompile,cache=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>cache+'-aplat'
   m.onBeforeCompile=function(s,r){paint.call(this,s,r);s.uniforms.evening=evening;s.uniforms.printMap={value:grain};s.uniforms.flyer={value:flyerShadow}
   s.vertexShader='varying vec3 paperPos;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    paperPos=(vec4(mvPosition.xyz,1.)*viewMatrix).xyz;paperPos+=cameraPosition;`)
   s.fragmentShader='uniform float evening;uniform vec3 flyer;uniform sampler2D printMap; varying vec3 paperPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
    float lightBand=smoothstep(.19,.31,dot(worldNormal,normalize(vec3(-.65,.84-.49*evening,.42))));
    vec3 wp=paperPos;float station=-wp.z;
   vec2 tex=wp.xz+wp.y*vec2(.62,.93);
   vec3 grain=texture2D(printMap,tex*.12).rgb;
   float oak=step(diffuseColor.g*1.5,diffuseColor.r)*step(.22,diffuseColor.r)*step(.25,worldNormal.y);
   float fibre=(grain.r-.5)*.115+(grain.g-.5)*oak*.31;
   float fabric=step(307.,station)*step(station,357.)*step(wp.x,-8.)+step(297.,station)*step(station,340.)*step(50.,wp.x);
   vec2 thread=fract(tex*5.);fibre+=fabric*.09*(step(.5,thread.x)+step(.5,thread.y)-1.)*(1.-smoothstep(.045,.15,length(fwidth(tex))));
   float floorMask=1.-smoothstep(1.,5.,wp.y);
   float room=max(step(300.,station)*step(station,560.)*step(abs(wp.x),48.),step(522.,station)*step(station,590.)*step(abs(wp.x-107.),21.));
   float leaf=smoothstep(.38,.51,texture2D(printMap,tex*.015).b);
   vec2 windowUV=fract(vec2(wp.x*.044,station*.033)+wp.y*.019+vec2(station*.014,.0));
   vec2 pane=abs(windowUV-.5);float shaft=(1.-smoothstep(.32,.36,max(pane.x,pane.y)))*smoothstep(.012,.028,min(pane.x,pane.y));
   float shadeMask=mix(.35*leaf*floorMask,.39-.45*shaft,room);
   shadeMask+=.28*floorMask*(1.-smoothstep(.85,1.,max(abs(wp.x-6.)/17.,abs(station-374.)/12.)));
   shadeMask+=.21*step(170.,station)*step(station,212.)*step(abs(wp.x-80.),30.)*step(wp.y,26.);
   float shadeLane=step(50.,wp.x)*step(295.,station)*step(station,595.);
   float slat=smoothstep(.11,.17,abs(fract((station+wp.x*.36+wp.y*.6)*.092)-.5));
   shadeMask+=.34*shadeLane*slat+.18*room*(1.-shaft);
   shadeMask=min(.82,shadeMask);
   float alt=flyer.y-wp.y;
   vec2 gap=(wp.xz-flyer.xz-vec2(.06,-.025)*alt)*vec2(.79,1.);
   shadeMask+=.82*step(.25,alt)*step(.65,worldNormal.y)*(1.-smoothstep(0.,16.,alt))*(1.-smoothstep(.045,.39+alt*.043,dot(gap,gap)));
   vec3 sun=mix(vec3(.62,.73,.85),vec3(1.12,1.02,.89),lightBand);
   sun=mix(sun,mix(vec3(.53,.58,.88),vec3(1.27,.88,.62),lightBand),evening*.72);
   outgoingLight=diffuseColor.rgb*sun*(1.+fibre)*mix(vec3(1.),vec3(.13,.32,.55),min(.98,shadeMask))+totalEmissiveRadiance;
   vec3 heroOffset=wp-flyer;
   float hero=1.-smoothstep(1.25,4.,dot(heroOffset,heroOffset));
   float rim=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight+=hero*smoothstep(.52,.91,rim)*(.1+.38*lightBand)*vec3(1.,.72,.35);
    #include <opaque_fragment>`)}
  }
 })
}