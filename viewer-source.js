import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const mount=document.querySelector('#model')
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
mount.append(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.01,100)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enablePan=false
controls.minDistance=1.5
controls.maxDistance=12
const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('./draco/'))
const fill=new T.HemisphereLight(0xfffaff,0x93a4c7,2)
const key=new T.DirectionalLight(0xfff9ea,2.4)
key.position.set(3,5,4)
const rim=new T.DirectionalLight(0xaccdff,2)
rim.position.set(-4,1,-2)
scene.add(key,fill,rim)
const render=()=>renderer.render(scene,camera)
controls.addEventListener('change',render)
let group,seq=0
function fit(){
 if(!mount.clientWidth||!mount.clientHeight)return
 camera.aspect=mount.clientWidth/mount.clientHeight
 renderer.setSize(mount.clientWidth,mount.clientHeight)
 camera.updateProjectionMatrix()
 reset()
}
export function reset(){
 camera.position.set(0,.15,4/Math.min(1,camera.aspect))
 controls.target.set(0,0,0);controls.update();render()
}
new ResizeObserver(fit).observe(mount)
fit()
function dispose(root){
 root?.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [].concat(o.material)){m.map?.dispose();m.dispose()}}})
}
export function clear(){
 seq++
 if(group){scene.remove(group);dispose(group);group=null}
 render()
}
export async function show(item,base){
 clear()
 const id=seq
 const url=p=>new URL(p,base).href
 const gltf=item.game==='co'?{scene:await new OBJLoader().loadAsync(url(item.model))}:await loader.loadAsync(url(item.model))
 const root=gltf.scene
 if(id!==seq){dispose(root);return}
 let map
 try{if(item.texture)map=await new T.TextureLoader().loadAsync(url(item.texture))}catch(e){dispose(root);throw e}
 if(id!==seq){dispose(root);map?.dispose();return}
 if(map){map.flipY=false;map.colorSpace=T.SRGBColorSpace}
 const meshes=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  if(item.mesh!=null&&gltf.parser.associations.get(o)?.meshes!==item.mesh){o.visible=false;return}
  if(map)o.material=new T.MeshStandardMaterial({map,roughness:.72,side:T.DoubleSide})
  meshes.push(o)
 })
 if(!meshes.length){dispose(root);throw Error('Missing mesh')}
 root.updateMatrixWorld(true)
 const bounds=()=>meshes.reduce((b,m)=>b.expandByObject(m,true),new T.Box3())
 const dim=bounds().getSize(new T.Vector3())
 if(dim.z>dim.x&&dim.z>dim.y)root.rotation.y=Math.PI/2
 root.updateMatrixWorld(true)
 const box=bounds(),size=box.getSize(new T.Vector3())
 const scale=2/Math.max(size.x/Math.min(1.38,Math.max(1,camera.aspect)),size.y,size.z)
 if(!Number.isFinite(scale))throw Error('Empty model')
 group=new T.Group()
 root.position.sub(box.getCenter(new T.Vector3()))
 group.add(root);group.scale.setScalar(scale)
 scene.add(group);reset()
}
