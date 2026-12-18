import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {gerobakMieAyam} from './yono/gerobak-mie-ayam-v1.js'
import {mangkukMieAyam} from './yono/mangkuk-mie-ayam-v1.js'
import {frame} from './track'

export function warung(scene:T.Scene){
 const cart=gerobakMieAyam(),bowl=mangkukMieAyam()
 cart.sample(0,{steam:0});bowl.sample(0,{steam:0});bowl.root.position.set(.58,2.86,.39);cart.root.add(bowl.root)
 const parts:T.BufferGeometry[]=[]
 cart.root.updateMatrixWorld(true)
 cart.root.traverseVisible((obj:T.Object3D)=>{
  if(!(obj instanceof T.Mesh))return
  const g:T.BufferGeometry=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
  g.applyMatrix4(obj.matrixWorld);for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
  if(!g.attributes.normal)g.computeVertexNormals()
  const rgb=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<rgb.length;i+=3)obj.material.color.toArray(rgb,i)
  g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g)
 })
 const shop=new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 const {p}=frame(1199);shop.position.set(p.x-18,0,p.z);shop.scale.setScalar(3.6);shop.rotation.y=Math.PI-.62
 scene.add(shop);return (d:number)=>{shop.visible=d>1000&&d<1196}
}
