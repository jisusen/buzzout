import {Vector3,Quaternion,Matrix4} from 'three'
export const length=1200
// Station, east, altitude, north. The return leg runs alongside the same east wall.
const keys=[[-60,-8,8],[0,0,7],[35,10,5.5],[68,9,9],[100,-3,12],[150,-20,7],[193,-23,6],[231,-7,18],[264,1,16],[290,0,14],[310,0,14],[348,9,9],[378,4,8],[422,-9,19],[456,-6,14],[498,9,11],[535,2,18],[552,0,14],[570,0,14],[611,7,6,610],[650,39,8,636],[680,68,12,634],[708,93,16,618],[741,107,8,590],[775,107,12,556],[809,107,18,522],[850,81,10,490],[880,65,6,464],[910,66,7,434],[946,84,11,404],[979,81,7,373],[1010,64,14,346],[1050,68,8,306],[1080,86,6,282],[1110,92,8,254],[1145,80,14,221],[1160,80,11.9,206],[1175,80,12.2,191],[1189,80,14.05,177],[1200,80,14,166],[1220,80,13.8,146],[1300,80,8,66]].map(k=>[k[0],k[1],k[2],k[3]??k[0]])
let market=false
export function chooseRoute(next:boolean){market=next}
function approachPos(d:number){
 const f=Math.min(1,Math.max(0,(-d-30)/130)),u=f*f*(3-2*f)
 const x=market?28*Math.sin(d*.014)+13*Math.sin(d*.041)+7*Math.sin(.064*d):42*Math.sin(d*.016)+9*Math.sin(d*.038)
 const y=market?12+4*Math.sin(.028*d)+2.1*Math.sin(.063*d):13+6*Math.sin(.024*d)+2*Math.cos(.055*d)
 const link=pos(Math.max(d,-60));return new Vector3(link.x*(1-u)+x*u,link.y*(1-u)+y*u,-d)
}
function pos(d:number){let i=0;while(i<keys.length-2&&keys[i+1][0]<d)i++
 const a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],e=keys[Math.min(keys.length-1,i+2)],l=c[0]-b[0],t=(d-b[0])/l
 function axis(k:number){const m=(c[k]-a[k])*l/(c[0]-a[0]),n=(e[k]-b[k])*l/(e[0]-b[0]);return b[k]+(c[k]-b[k])*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*n)}
 return new Vector3(axis(1),axis(2),-axis(3))
}
const up=new Vector3(0,1,0),mat=new Matrix4()
const samples=Array.from({length:2642},(_,i)=>{const d=i/2-30,p=pos(d);return {p,q:new Quaternion().setFromRotationMatrix(mat.lookAt(pos(d-.1),pos(d+.1),up))}})
export function frame(d:number){
 if(d< -30){const p=approachPos(d);return {p,q:new Quaternion().setFromRotationMatrix(mat.lookAt(approachPos(d-.1),approachPos(d+.1),up))}}
 const f=2*(Math.min(1290,Math.max(-30,d))+30),i=Math.floor(f),a=samples[i],b=samples[i+1];return {p:a.p.clone().lerp(b.p,f-i),q:a.q.clone().slerp(b.q,f-i)}}