import {Vector3,Euler,Box3} from '../frontend/node_modules/three/build/three.module.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {boatPose,aboardPoint} from '../frontend/src/features/render3d/animation/EnvironmentMotion.ts';
import {EnvironmentAnimator} from '../frontend/src/features/render3d/animation/EnvironmentAnimator.ts';
import {ModelLibrary} from '../frontend/src/features/render3d/models/ModelLibrary.ts';
test('boat motion and passenger deck offsets share the same transform and reduced motion stays still',()=>{
 const p=boatPose(1000,true,false,Math.PI/2),v=aboardPoint({x:4,z:6},p,0);
 const expected=new Vector3(.39,.35,-.3).applyEuler(new Euler(p.pitch,p.yaw,p.roll,'YXZ')).add(new Vector3(4,p.y,6));assert.ok(Math.abs(v.x-expected.x)<1e-10&&Math.abs(v.y-expected.y)<1e-10&&Math.abs(v.z-expected.z)<1e-10);
 const still=boatPose(1000,true,true,0);assert.equal(still.roll,0);assert.equal(still.pitch,0);assert.equal(still.y,0);
 assert.notEqual(boatPose(1200,true,false,0).roll,boatPose(1600,true,false,0).roll);
});
test('environment shaders share clocks and clones without mutating original library assets',()=>{
 const e=new EnvironmentAnimator(),lib=new ModelLibrary(),base=lib.material('#496f50'),a=e.material(base,'wind'),b=e.material(base,'wind');
 assert.equal(a,b);assert.notEqual(a,base);assert.equal(base.userData.environment,undefined);
 e.tick(1000,false);assert.equal(e.motion.value,1);e.tick(1100,true);assert.equal(e.motion.value,0);
 let disposed=0;a.addEventListener('dispose',()=>disposed++);e.dispose();assert.equal(disposed,1);assert.notEqual(base.userData.environment,'disposed');lib.dispose();
});

test('two passenger shoulder silhouettes no longer overlap and their feet stay on the visible deck',()=>{
 const lib=new ModelLibrary(),boat=lib.create('boat'),box=new Box3().setFromObject(boat.getObjectByName('deck')),pose=boatPose(0,false,true,0);
 const a=aboardPoint({x:0,z:0},pose,0),b=aboardPoint({x:0,z:0},pose,1);assert.ok(Math.abs(a.x-b.x)>.72);
 for(const p of [a,b])assert.ok(p.x-.205>=box.min.x&&p.x+.205<=box.max.x);
 lib.dispose();
});

test('shared vessel rotation preserves passenger separation for multiple headings and tilts',()=>{
 for(const yaw of [0,.5,Math.PI/2,Math.PI])for(const roll of [-.025,0,.025])for(const pitch of [-.017,0,.017]){
  const pose={yaw,roll,pitch,y:.02},a=aboardPoint({x:4,z:7},pose,0),b=aboardPoint({x:4,z:7},pose,1);
  const distance=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);assert.ok(Math.abs(distance-.78)<1e-10);
 }
});
