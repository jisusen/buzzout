import * as T from 'three'
function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D,rand:()=>number)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 let seed=382
 draw(canvas.getContext('2d')!,()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
export function soil(market:boolean){
 const map=paint(1024,1024,(c,r)=>{
  c.fillStyle=market?'#84544b':'#c7aa62';c.fillRect(0,0,1024,1024)
  if(market)for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
   const x=i*128+(j%2)*64,y=j*64
   c.fillStyle='#eeb778';c.beginPath();c.roundRect(x+1,y+1,125,61,6);c.fill()
   c.fillStyle=['#ca805e','#d99170','#d78a63','#c47b5a'][Math.floor(r()*4)];c.beginPath();c.roundRect(x+2,y+4,124,58,5);c.fill()
   if(r()<.09){c.fillStyle='#573f3d';c.fillRect(x+7,y+7,114,50);for(let k=0;k<9;k++){c.fillStyle='#987766';c.fillRect(x+10+k*12,y+9,6,46)}}
  }
  for(let i=0;i<2100;i++){
   const x=r()*1024,y=r()*1024,a=r()*6.28,s=i<100?10+r()*48:1+r()*7
   c.fillStyle=i<100?(market?'#7f3c2412':'#566d2b26'):i%2?'#ffe99e80':'#55362544'
   for(const dx of [0,x<64?1024:-1024])for(const dy of [0,y<64?1024:-1024]){
    if((dx&&x>64&&x<960)||(dy&&y>64&&y<960))continue
    c.beginPath();c.ellipse(x+dx,y+dy,s,s*.52,a,0,6.29);c.fill()
   }
  }
  for(let i=0;i<(market?37:116);i++){
   c.save();c.translate(44+r()*936,44+r()*936);c.rotate(r()*6.28);const s=.25+r()*.78;c.scale(s,s)
   c.fillStyle='#61352148';c.beginPath();c.ellipse(3,6,34,14,.05,0,6.29);c.fill()
   c.fillStyle=['#e85b32','#989a35','#f6b029','#6d8c32'][i%4];c.beginPath();c.moveTo(-33,0);c.quadraticCurveTo(-7,-29,33,0);c.quadraticCurveTo(-7,29,-33,0);c.fill()
   c.fillStyle='#783b203e';c.fill();c.fillStyle='#ffe38a65';c.beginPath();c.moveTo(-33,0);c.quadraticCurveTo(-7,-29,33,0);c.fill()
   c.strokeStyle='#ffda86';c.lineWidth=2;c.beginPath();c.moveTo(-40,0);c.lineTo(25,0);for(let k=-16;k<12;k+=10){c.moveTo(k,0);c.lineTo(k+9,-9)}c.stroke();c.restore()
  }
 });map.repeat.set(18,115);map.anisotropy=2;return map
}
export function clouds(){
 return paint(2048,512,(c,r)=>{
  for(let i=0;i<26;i++){
   const x=r()*2048,y=165+r()*86,w=43+r()*116
   for(let j=-4;j<=4;j++){
    const size=(.1+r()*.14)*w*(1.3-Math.abs(j)*.16)
    for(const dx of [-2048,0,2048]){
     c.fillStyle='#ffffff';c.beginPath();c.ellipse(x+dx+j*w*.19,y-size*.5,size*1.65,size*.63,0,0,6.29);c.fill()
    }
   }
  }
 })
}
export function streetProps(scene:T.Scene){
 function pool(map:T.Texture,geo:T.BufferGeometry,alpha=false){
  const m=new T.InstancedMesh(geo,new T.MeshBasicMaterial({map,transparent:alpha,depthWrite:!alpha,side:T.FrontSide}),64)
  m.frustumCulled=false;scene.add(m);return m
 }
 const shade=pool(paint(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#2f1b2ac0');g.addColorStop(.52,'#35233788');g.addColorStop(1,'#35233700');c.fillStyle=g;c.fillRect(0,0,64,64)
 }),new T.PlaneGeometry(25,25).rotateX(-Math.PI/2),true)
 const boards=['APEL','JERUK','KECAP','MANGGA'].map((label,i)=>pool(paint(512,128,c=>{
  c.fillStyle=['#ad2927','#146860','#543333','#207051'][i];c.fillRect(0,0,512,128);c.strokeStyle='#ffcc67';c.lineWidth=6;c.strokeRect(8,8,496,112)
  c.font='italic 900 86px Arial';c.textAlign='center';c.fillStyle='#fff5ce';c.fillText(label,256,94,446)
 }),new T.PlaneGeometry(8.8,2.2)))
 const all=[shade,...boards],temp=new T.Object3D()
 function stamp(m:T.InstancedMesh){temp.updateMatrix();m.setMatrixAt(m.count++,temp.matrix)}
 return {
  reset(){for(const m of all)m.count=0},
  place(id:number,dot:T.Object3D){
   temp.position.copy(dot.position);temp.position.y=-.24;temp.quaternion.copy(dot.quaternion);temp.scale.copy(dot.scale);stamp(shade)
   if(id>=3&&id<=6){temp.position.set(0,11.68,7.08).applyMatrix4(dot.matrix);stamp(boards[id-3])}
  },
  finish(){for(const m of all){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}}
 }
}
