import * as T from 'three'

// One texture source, independent UV windows. Keep the alpha cutouts in the depth pass for ink.
export function portraits(){
 const atlas=new T.TextureLoader().load(`${import.meta.env.BASE_URL}cast/human-v1.webp`)
 atlas.colorSpace=T.SRGBColorSpace
 return (parent:T.Object3D,row:number,size:number,x:number,y:number,z:number)=>{
  const map=atlas.clone();map.repeat.set(.25,.25)
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:false,alphaTest:.48}))
  sprite.name=['Yono V15','Sarah','Ucan','Bimo'][row];sprite.scale.set(size,size,1);sprite.position.set(x,y,z);parent.add(sprite)
  return (expression:number,tilt:number,lift:number,lean=0)=>{
   map.offset.set(expression*.25,(3-row)*.25);sprite.material.rotation=tilt
   sprite.position.set(x+lean,y+lift,z)
  }
 }
}