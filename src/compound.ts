import * as T from 'three'
import {Batch} from './macro'
import {frame} from './track'
const cream=0xffebba,red=0xc4492b,blue=0x147a77,teak=0x8e421e,amber=0xe0913c,black=0x253238,tile=0xe3b783
const green=[0x356c3e,0x78ae38,0x238457,0x487d26,0x8eb947]
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
function hose(b:Batch,c:number,r:number,...path:number[][]){b.add(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(([x,y,z])=>v(x,y,z))),12,r,6),c,0,0,0)}
function leaf(b:Batch,x:number,y:number,z:number,a:number,l:number,h:number,w:number,c:number){
 const vertices:number[]=[]
 function point(i:number,k:number){const t=i/6,s=w*Math.sin(t*Math.PI)*k;return v(x+Math.sin(a)*l*t+Math.cos(a)*s,y+h*t+Math.sin(t*Math.PI)*l*.29-Math.abs(s)*.38,z+Math.cos(a)*l*t-Math.sin(a)*s)}
 for(let i=0;i<6;i++)for(const k of [-1,1])for(const p of [point(i,0),point(i+1,0),point(i,k),point(i,k),point(i+1,0),point(i+1,k)])vertices.push(p.x,p.y,p.z)
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();b.add(g,c,0,0,0)
}
function plant(b:Batch,x:number,z:number,n:number,h:number){
 b.add(new T.CylinderGeometry(7,4.9,h,16),n%2?red:0xd07241,x,h/2,z);b.tube(teak,x,h,z,7.5,2);b.tube(amber,x,h-.9,z,7.55,.42);b.tube(0x513223,x,h+1,z,6.8,.3)
 for(let j=0;j<14;j++)leaf(b,x,h+1,z,j*2.4+n,9+j%6,9+(j*7)%15,2+j%3,green[j%5])
 for(let i=0;i<6;i++)b.ball(0xf2583e,x+2*Math.cos(i*1.047),h+15+2*Math.sin(i*1.047),3,1.75,2.1,1,i);b.ball(gold,x,h+15,4,1.55,1.55,1)
}
const gold=0xffc03e
function mug(b:Batch,x:number,z:number,c:number){
 b.tube(c,x,8,z,6,16);b.tube(cream,x,14,z,6.05,1.1);b.tube(black,x,16,z,6.16,.66);b.tube(0x512814,x,16.36,z,5.72,.15)
 b.ring(c,x+Math.sign(x)*6,8,z,4.6,1.26);b.tube(gold,x,20,z,.51,16,.25);for(let i=0;i<4;i++)b.ball(cream,x+Math.sin(i*1.7)*2,16.6,z+Math.cos(i*1.7)*2,1.4,.29,1.3)
}
function stool(b:Batch,y:number,c:number){
 for(const s of [-1,1])for(const k of [-1,1]){b.box(c,s*10.2,y/2,k*8,2.5,y,2,-s*.072);b.box(0x344846,s*10.9,.86,k*8,2.8,1.7,2.35)}
 b.box(c,0,y,0,24,2.2,20);for(let i=-5;i<=5;i++)b.box(cream,i*2,y+1.17,0,1.7,.24,19)
 for(const s of [-1,1])b.box(c,s*10.3,y*.34,0,1.8,2,17)
}
function chairWheel(b:Batch,x:number){
 for(const z of [-19,19]){
  const wheel=new Batch();wheel.ring(black,z,16,0,15,1.47);wheel.ring(cream,z,16,0,13.73,.44);wheel.tube(black,z,16,0,1.45,3)
  for(let i=0;i<12;i++)wheel.box(0x869493,z,16,0,.17,27,.17,i*Math.PI/12)
  for(const g of wheel.parts){g.rotateY(-Math.PI/2);g.translate(x,0,0);b.parts.push(g)}
 }
 hose(b,red,.94,[x,16,19],[x,36,12],[x,19,0],[x,16,-19],[x,32,-7],[x,36,12]);hose(b,red,.94,[x,19,0],[x,35,-7]);b.ball(black,x,36,-7,2.5,1.15,5);b.tube(black,x,40,13,.83,14,Math.PI/2)
}
export function makeWorld(scene:T.Scene){
 const sector:{mesh:T.Mesh;lo:number;hi:number}[]=[]
 function place(b:Batch,d:number,name:string,range=145){
  const {p,q}=frame(d),m=b.mesh(scene,p.x,0,p.z),f=v(0,0,-1).applyQuaternion(q);m.rotation.y=Math.atan2(-f.x,-f.z);m.name=name;sector.push({mesh:m,lo:d-range,hi:d+30})
 }
 const yard=new Batch();yard.box(0xbb8b5c,25,-1.1,-320,600,2,1050)
 for(let i=0;i<38;i++)for(let j=0;j<13;j++)yard.box([tile,0xdeb37e,0xd5a871,0xe5bd8f][(i*j+i+j*3)%4],j*17-69,-.18,-i*18,16.87,.36,17.84)
 for(const x of [-62,142]){
  yard.box(cream,x,16,-350,3,32,668);yard.box(red,x,32,-350,4,2,670);yard.box(blue,x,4,-350,3.3,8,668)
  for(let i=0;i<19;i++){yard.box(0xf4d599,x,17,-35-i*35,5,34,5);yard.box(teak,x,34,-35-i*35,6,1,6)}
 }
 yard.box(cream,38,17,-671,208,34,3);yard.box(blue,38,5,-669,208,10,1);yard.box(red,38,34,-671,212,2,5)
 for(const x of [-19,14,46,78,110])plant(yard,x,-659,x,13)
 for(let i=0;i<27;i++){const x=-63+i*7.8;if(Math.abs(x-10)<15)continue;yard.box(teak,x,13,-44+Math.sin(i)*2,7.3,26,2);yard.box(amber,x,13,-42+Math.sin(i)*2,.42,25,.4)}
 // The centre of the entrance stays open. The fence on the far side is seen only on the return.
 yard.mesh(scene).name='courtyard';
 const deck=new Batch();for(const s of [-1,1]){
  deck.box(cream,s*39,22,-164,2,44,246);deck.box(blue,s*39,6,-164,2.4,12,246)
  for(let j=0;j<7;j++){const z=-70-j*33;deck.box(teak,s*37,21,z,2.8,42,2.9);deck.box(amber,s*37,8,z,3,1.4,3.2);deck.box(teak,s*37,26,z-15,2,24,21);for(let k=0;k<8;k++)deck.box(blue,s*35,17+k*2.65,z-15,1.7,2.35,18)}
 }
 deck.box(teak,0,40,-205,81,2,181);for(let i=0;i<10;i++)deck.box(0x69321e,0,37,-120-i*18,79,3,2.3)
 for(let j=0;j<8;j++)deck.box(0xe6974d,0,37,-115-j*18,3,2,2)
 const veranda=deck.mesh(scene);sector.push({mesh:veranda,lo:-140,hi:331})
 const garden=new Batch();for(const s of [-1,1]){
  for(let i=0;i<15;i++){const n=i*2+(s>0?1:0);const d=i*7+1;const p=frame(d).p;const x=p.x+s*(10.4+(i%3)*1.2);for(let k=0;k<10;k++)leaf(garden,x,0,-d,k*2.39,2+(k%5)*.48,6+(k*7+n)%14,.6+k%3*.25,green[(k+n)%5]);if(i%4===0)plant(garden,p.x+s*20,-d,n,13+i%5)}
 }
 for(let i=0;i<26;i++)garden.ball(0x8b5e37,Math.sin(i*24)*8+7,.12,-3-i*3,.56,.21,.76)
 for(let i=0;i<6;i++){const x=i%2===0?-11:29;leaf(garden,x,14,-14-i*14,x<0?1.54:-1.54,24,5,5,green[i%5])}
 const grass=garden.mesh(scene);sector.push({mesh:grass,lo:-140,hi:130})
 const slipper=new Batch();for(const s of [-1,1]){const x=15*s;slipper.ball(0xe0d093,x,1.25,0,6,1.35,15);slipper.ball(blue,x,2.05,0,6,1.1,14.9);for(const a of [-1,1])hose(slipper,red,.89,[x,2.5,-8],[x+a*2.1,6,-5],[x+a*4.8,5,1],[x+a*5,2,4])}place(slipper,105,'sandal-jepit')
 const seat=new Batch();stool(seat,17,red);place(seat,143,'bangku')
 const rack=new Batch();for(let i=-1;i<=1;i++){rack.box(teak,17,9+i*8,0,14,1,33);for(let j=-1;j<=1;j++){rack.ball(i>0?red:blue,16,11+i*8,j*10,6,2.7,4.1);rack.ball(cream,16,9.97+i*8,j*10,6.6,1.2,4.3)}}place(rack,186,'rak-sepatu')
 const porch=new Batch();stool(porch,26,teak);mug(porch,-15,22,blue);plant(porch,18,-18,1,19);place(porch,240,'meja-teras')
 const threshold=new Batch();for(const s of [-1,1]){threshold.box(blue,s*12,14,0,6,28,3);for(let i=0;i<13;i++)threshold.box(0x264f49,s*12,i*2.1,1.6,5.2,.65,.55)}threshold.box(teak,0,7,0,22,1.7,3);place(threshold,297,'kusen')
 const lounge=new Batch();mug(lounge,15,0,red);place(lounge,333,'teh-manis')
 const books=new Batch();for(let i=0;i<6;i++){books.box(i%2?red:teak,-16,1.1+i*2.2,0,13,2.2,18);books.box(cream,-15.7,1.1+i*2.2,.3,13,1.65,18)}place(books,379,'buku')
 const tin=new Batch();for(const s of [-1,1]){const x=16*s;tin.tube(s<0?blue:red,x,11,0,6.4,22);tin.tube(gold,x,22,0,6.8,1.5);tin.tube(cream,x,10,0,6.47,7);tin.ball(cream,x,23.6,0,1.8,1.5,1.8)}place(tin,491,'toples')
 for(const d of [584,617,722,835,917,984,1065]){const b=new Batch();plant(b,d%2?18:-18,0,d,14+d%6);place(b,d,'pot-keladi')}
 const tub=new Batch();for(const s of [-1,1]){const x=s*18;tub.add(new T.CylinderGeometry(8,6,15,16),s<0?red:blue,x,7.5,0);tub.tube(cream,x,15,0,8.3,1);tub.tube(0x55cdd9,x,15.53,0,7.72,.15);tub.ring(black,x,15,0,7.8,.42)}place(tub,602,'ember')
 const wash=new Batch();for(const s of [-1,1]){wash.box(blue,s*12,10,0,6,20,22);for(let k=0;k<8;k++)wash.box(cream,s*12,12,k*2.8-10,6.25,16,.18)}place(wash,766,'bak-cuci')
 const side=new Batch();side.box(cream,114,16,-409,3,32,215);side.box(blue,113,4,-409,3,8,215);side.box(red,114,32,-409,5,2,215)
 for(let i=0;i<12;i++){const z=-313-i*16;side.box(teak,54,15,z,2,30,2);side.box(amber,54,21,z,3,1,3);side.box(0x964621,66,30,z,39,2,1.8)}side.box(0xc65f36,66,32,-401,39,2,201)
 const alley=side.mesh(scene);sector.push({mesh:alley,lo:680,hi:1080})
 const bike=new Batch();chairWheel(bike,0);const cycle=bike.mesh(scene,56,0,-449);cycle.name='sepeda';sector.push({mesh:cycle,lo:757,hi:949})
 const gate=new Batch();stool(gate,18,blue);place(gate,946,'bangku-cuci')
 const towels:T.Mesh[]=[];for(const s of [-1,1]){const line=new Batch();for(let k=0;k<8;k++){line.box(k%2?0xeac871:0xeb7849,s*(10.3+Math.sin(k)*.6),16,k*3-11,1.6,24,3.3);line.box(cream,s*(10.3+Math.sin(k)*.6),7,k*3-11,1.76,1,3.34)}place(line,1036,'batik');towels.push(sector.at(-1)!.mesh)}
 const last=new Batch();plant(last,-19,0,3,12);mug(last,16,0,red);place(last,1111,'warung')
 // Build each cluster once in its own track frame; the fast turns reverse world X.
 const clusters=new Map<number,Batch>()
 function dress(d:number,b:Batch){
  const {p,q}=frame(d),k=Math.floor(d/70),group=clusters.get(k)??new Batch()
  for(const g of b.parts)group.parts.push(g.applyQuaternion(q).translate(p.x,p.y,p.z))
  clusters.set(k,group)
 }
 for(const d of [82,167,222,277,588,623,697,733,814,858,921,988,1073,1123]){
  const b=new Batch(),s=d%2?1:-1,x=s*11.8,h=frame(d).p.y
  b.add(new T.CylinderGeometry(3.7,2.7,h+1,12),0xb55130,x,(1-h)/2,0)
  b.tube(0xe58145,x,1,0,4,.81);b.tube(0x592d22,x,1.42,0,3.6,.12)
  for(let j=0;j<9;j++)leaf(b,x,1.45,0,s*.69+j*.21,3+j%5,3+j%4*2,1.6,green[j%5])
  for(let j=0;j<3;j++){
   const y=6+j*1.9
   hose(b,0x345737,.16,[x,1,0],[x,y,0],[s*7.9,y+1,j-1])
   leaf(b,s*8,y+1,j-1,-s*1.55,6+j*2,-1,1.6,green[(d+j)%5])
  }
  dress(d,b)
 }
 const swings:{d:number,m:T.Mesh}[]=[]
 for(const d of [152,255,564,611,651,748,793,839,904,996,1056]){
  const b=new Batch(),s=d%2?1:-1,h=frame(d).p.y
  const color=[0x176873,0xb32035,0x253359,0xe28328][d%4]
  hose(b,0x482827,.115,[-21,11,0],[-9,8,0],[0,7.3,0],[10,8,0],[21,11,0])
  for(const side of [s,-s]){
   const full=side===s,depth=full?Math.min(h+6,16):2.7
   const start=full?7.95:1.8
   for(let j=0;j<8;j++){
    const x=(start+j*1.15)*side,z=Math.sin(j*1.62)*.43,y=7.26+x*x*.008
    b.box(j%2?color:full?0x882439:0xe29036,x,y-depth/2,z,1.18,depth,.91)
    for(const a of [.48,1.02])b.box(cream,x,y-depth+a,z,1.19,.17,.98)
    if(j===1||j===6){b.box(amber,x,y,z+.5,.33,1.85,.32,.13);b.box(black,x,y+.12,z+.69,.36,.24,.1)}
   }
  }
  if([255,611,748,793,904,1056].includes(d)){
   const {p,q}=frame(d),pivot=new T.Group();pivot.position.copy(v(0,7.4,0).applyQuaternion(q).add(p));pivot.quaternion.copy(q);scene.add(pivot)
   const m=b.mesh(pivot);m.geometry.translate(0,-7.4,0);m.name='wind-linen';swings.push({m,d})
  }else dress(d,b)
 }
 for(const d of [136,202,318,365,413,442,478,506,543,718,784,826,878,932,1020,1095]){
  const b=new Batch(),h=frame(d).p.y,s=d%3?1:-1,x=11.45*s
  if(d>425&&d<560){
   const top=6.4
   b.box(teak,x,top,0,8,.84,9)
   b.box(teak,x+s*5.1,top-h*.4,0,3,h*2+6,9)
   b.box(amber,x,top-.25,.64,8,.14,.18)
   for(const k of [-1,0,1]){
    const a=k*2.1
    b.tube(amber,x+a,3.6,0,.19,5.1);b.ring(black,x+a,5.6,0,.36,.12)
    if(k<1){b.ball(0xb0ced2,x+a,.21,0,.93,1.56,.32);b.ball(0x568292,x+a,.21,.23,.67,1.22,.16)}
    else for(let j=-2;j<=2;j++)b.box(cream,x+a+j*.29,.46,0,.19,2.12,.25)
   }
  }else{
   const y=4.7-h*.48
   b.add(new T.CylinderGeometry(4.1,3.2,h+y,12),0x64311e,x,(y-h)/2,0)
   for(let j=0;j<13;j++){
    const u=j/12,r=3.3+u*.9
    b.add(new T.CylinderGeometry(r,r,(h+y)/16,12),j%4?0xd48538:0x963817,x,-h+(h+y)*u,0)
   }
   for(let j=0;j<12;j++){const a=j*Math.PI/6;b.box(0xffb854,x+3.82*Math.sin(a),(y-h)/2,3.82*Math.cos(a),.28,h+y,.28)}
   b.tube(teak,x,y,0,4.28,.57)
   for(let j=0;j<4;j++)b.ball([blue,cream,red,amber][j],x+Math.sin(j*5)*1.32,y+.4+j*.67,j%2,2.55,1.16,2.35,.24*j)
  }
  dress(d,b)
 }
 for(const [k,b] of clusters){const mesh=b.mesh(scene);mesh.name=`close-${k}`;sector.push({mesh,lo:k*70-124,hi:k*70+94})}
 const hinge=new T.Group(),opening=frame(560).p;hinge.position.set(opening.x+11.5,0,opening.z-1);scene.add(hinge)
 const panel=new Batch();panel.box(teak,10,12,0,20,24,1.2);for(const h of [6,17]){panel.box(amber,10,h,.66,17,9,.3);panel.box(blue,10,h,.9,15.5,7.5,.32)}panel.ball(gold,18,10,1.5,.85,.85,.9);panel.mesh(hinge)
 return (t:number,d:number)=>{
  for(const {m,d:at} of swings){
   const gap=at-d;m.visible=gap<113&&gap> -19
   if(m.visible)m.rotation.x=.105*Math.sin(t*3+at)-.31*Math.exp(-((gap-6)**2)/70)
  }
  hinge.visible=d>429&&d<580;hinge.rotation.y=1.36-.94*T.MathUtils.smoothstep(d,539,565)
  towels.forEach((m,i)=>{m.rotation.z=(i?1:-1)*(.038*Math.sin(t*3.4+i)+.082*Math.sin((d-1031)*.34)*Math.max(0,1-Math.abs(d-1031)/18))})
  for(const {mesh,lo,hi} of sector)mesh.visible=d>=lo&&d<=hi}
}