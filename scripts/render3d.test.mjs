import test from 'node:test';
import assert from 'node:assert/strict';
import {OrthographicCamera,Vector3} from '../frontend/node_modules/three/build/three.module.js';
import {hexToGround,groundToHex,pickGround,screenPoint,dragIsClick} from '../frontend/src/features/render3d/picking/hex.ts';
import {AssetPool} from '../frontend/src/features/render3d/assets/AssetPool.ts';
import {PointerIntent} from '../frontend/src/features/render3d/picking/PointerIntent.ts';
import {ModelLibrary} from '../frontend/src/features/render3d/models/ModelLibrary.ts';
import {CameraMemory} from '../frontend/src/features/render3d/camera/CameraMemory.ts';

for(const layout of ['world','local']){
 test(`${layout}: grid centers preserve axial coordinates and six neighbors`,()=>{
  for(let q=-12;q<=12;q++)for(let r=-12;r<=12;r++)assert.deepEqual(groundToHex(hexToGround({q,r},layout),layout),{q,r});
  const origin=hexToGround({q:0,r:0},layout);
  for(const [q,r] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
   const p=hexToGround({q,r},layout);assert.ok(Math.abs(Math.hypot(p.x-origin.x,p.z-origin.z)-Math.sqrt(3))<1e-10);
  }
 });
 test(`${layout}: projected picking survives camera yaw, pitch, zoom and canvas offset`,()=>{
  const rect={left:143,top:67,width:844,height:390};
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const pitch of [.6,.85,1.1])for(const zoom of [.6,2.5]){
   const camera=new OrthographicCamera(-20,20,12,-12,.1,200);
   camera.position.set(Math.sin(yaw)*30*Math.cos(pitch),30*Math.sin(pitch),Math.cos(yaw)*30*Math.cos(pitch));
   camera.zoom=zoom;camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   for(const h of [{q:0,r:0},{q:2,r:-1},{q:-1,r:2}]){
    const p=hexToGround(h,layout),ndc=new Vector3(p.x,0,p.z).project(camera);
    const client={x:rect.left+(ndc.x+1)*rect.width/2,y:rect.top+(1-ndc.y)*rect.height/2};
    const hit=pickGround(camera,screenPoint(client,rect));assert.ok(hit);assert.deepEqual(groundToHex(hit,layout),h);
   }
  }
 });
}
test('outside canvas and invalid dimensions do not select; drags do not become clicks',()=>{
 assert.equal(screenPoint({x:0,y:0},{left:10,top:20,width:100,height:50}),null);
 assert.equal(screenPoint({x:10,y:20},{left:10,top:20,width:0,height:50}),null);
 assert.equal(dragIsClick({x:0,y:0},{x:2,y:2}),true);
 assert.equal(dragIsClick({x:0,y:0},{x:14,y:0}),false);
});
test('shared asset is released only after its final owner; cleanup is idempotent',()=>{
 const pool=new AssetPool();let disposals=0;
 const a=pool.acquire('tree',()=>({dispose(){disposals++;}}));
 const b=pool.acquire('tree',()=>{throw Error('must reuse');});
 assert.equal(a.value,b.value);a.release();a.release();assert.equal(disposals,0);
 b.release();assert.equal(disposals,1);assert.equal(pool.size,0);
 const c=pool.acquire('rock',()=>({dispose(){disposals++;}}));pool.dispose();c.release();assert.equal(disposals,2);
 assert.throws(()=>pool.acquire('late',()=>({dispose(){}})),/disposed/);
});
test('dragging out and back, cancelled input, and two fingers never commit a grid click',()=>{
 const intent=new PointerIntent();
 const event=(id,x,y,button=0)=>({pointerId:id,clientX:x,clientY:y,button});
 intent.down(event(1,0,0));intent.move(event(1,20,0));intent.move(event(1,0,0));assert.equal(intent.up(event(1,0,0)),false);
 intent.down(event(1,0,0));intent.down(event(2,5,5));assert.equal(intent.up(event(2,5,5)),false);assert.equal(intent.up(event(1,0,0)),false);
 intent.down(event(3,0,0));intent.cancel(event(3,0,0));assert.equal(intent.up(event(3,0,0)),false);
 intent.down(event(4,0,0));assert.equal(intent.up(event(4,2,2)),true);
 intent.down(event(5,0,0,2));assert.equal(intent.up(event(5,0,0,2)),false);
});
test('model library reuses bounded assets across rebuilds and disposes them once',()=>{
 const library=new ModelLibrary(),geometries=new Set(),materials=new Set();
 for(const child of library.create('tree').children){geometries.add(child.geometry);materials.add(child.material);}const geometryCount=geometries.size,materialCount=materials.size;
 for(let i=0;i<100;i++)for(const child of library.create('tree').children){geometries.add(child.geometry);materials.add(child.material);}
 assert.equal(geometries.size,geometryCount);assert.equal(materials.size,materialCount);
 let disposed=0;for(const resource of [...geometries,...materials])resource.addEventListener('dispose',()=>disposed++);
 library.dispose();assert.equal(disposed,geometryCount+materialCount);library.dispose();assert.equal(disposed,geometryCount+materialCount);
});
test('per-scene camera memory restores values without leaking mutable references',()=>{
 const memory=new CameraMemory(2),state={position:[1,2,3],target:[0,0,0],zoom:1.5};
 memory.save('town',state);state.position[0]=100;assert.equal(memory.get('town').position[0],1);
 const restored=memory.get('town');restored.target[0]=200;assert.equal(memory.get('town').target[0],0);
 memory.save('inn',{position:[4,5,6],target:[1,0,1],zoom:2});memory.get('town');memory.save('world',state);
 assert.equal(memory.get('inn'),undefined);assert.equal(memory.get('town').zoom,1.5);
});


test('local camera keeps located actor above HUD at every zoom and viewport',async()=>{
 const {cameraBounds}=await import('../frontend/src/features/render3d/camera/projection.ts');
 for(const [width,height] of [[1280,800],[844,390]])for(const zoom of [.35,1,3,6]){
  const bounds=cameraBounds(width,height,true,zoom),camera=new OrthographicCamera(bounds.left,bounds.right,bounds.top,bounds.bottom,.1,500);
  camera.position.set(12,20,20);camera.lookAt(0,0,0);camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const p=new Vector3(0,0,0).project(camera),expected=height<600?.4:.2;
  assert.ok(Math.abs(p.y-expected)<1e-8,`located actor NDC ${p.y} at zoom ${zoom}`);
  assert.ok(Math.abs(p.x)<1e-8);
 }
});
