// Positive load means a right turn. The pilot leads, the camera swings wide and settles.
export class TurnLoad {
 roll=0; velocity=0; force=0; lean=0; drop=0
 step(dt:number,speed:number,bend:number,bank:number,reset=false){
  if(reset){this.roll=this.velocity=this.force=this.lean=this.drop=0;return}
  const path=Math.tanh(bend*speed*speed/23)
  const input=-bank*Math.min(1.25,speed/33)
  const demand=Math.tanh(path*.94+input*1.15)
  this.lean+=(path*.74-this.lean)*(1-Math.exp(-14*dt))
  this.force+=(demand-this.force)*(1-Math.exp(-12*dt))
  this.drop+=(this.force*this.force*.62-this.drop)*(1-Math.exp(-7*dt))
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n
  for(let i=0;i<n;i++){
   this.velocity+=((this.force*.105-this.roll)*158-this.velocity*16)*h
   this.roll+=this.velocity*h
  }
 }
}