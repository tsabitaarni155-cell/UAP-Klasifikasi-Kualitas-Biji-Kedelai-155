import * as T from 'three'
export function plant(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setSize(420,420,false)
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,20)
 camera.position.z=4.5
 const mesh=new T.Mesh(new T.SphereGeometry(1,32,24),new T.MeshBasicMaterial({color:0x889d42,wireframe:true}))
 mesh.scale.set(1.22,.92,.85)
 mesh.rotation.z=.55
 scene.add(mesh)
 function update(x){mesh.rotation.y=x;renderer.render(scene,camera)}
 update(.3)
 canvas.onpointermove=e=>update(e.offsetX/110)
 return ()=>{mesh.geometry.dispose();mesh.material.dispose();renderer.dispose()}
}
