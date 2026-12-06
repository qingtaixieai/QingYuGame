import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from '../frontend/node_modules/three/build/three.module.js';
import {appearanceOf,appearanceKey,equipmentVisual} from '../frontend/src/features/render3d/animation/appearance.ts';
import {actorModel} from '../frontend/src/features/render3d/models/ActorModel.ts';
import {ModelLibrary} from '../frontend/src/features/render3d/models/ModelLibrary.ts';
import {ActorAnimator} from '../frontend/src/features/render3d/animation/ActorAnimator.ts';
const actor={id:'a',name:'A',q:0,r:0,color:'#b18a52',life:'alive',hp:20,maxHp:20,weapon:'axe',offhand:'buckler',body:'light_armor'};
test('authoritative three-slot appearance and versioned key include actual gear but not HP or coordinates',()=>{
 assert.deepEqual(appearanceOf({...actor,appearance:{mainHand:null,offHand:'tower_shield',body:null}}),{mainHand:null,offHand:'tower_shield',body:null});
 assert.equal(appearanceKey(actor),appearanceKey({...actor,hp:1,q:9}));
 for(const change of [{offhand:null},{body:null},{weapon:'spear'},{shieldRaised:true},{life:'soul'}])assert.notEqual(appearanceKey(actor),appearanceKey({...actor,...change}));
 assert.equal(equipmentVisual('unknown','body').family,'armor');assert.equal(equipmentVisual('tower_shield','offHand').grip,'two');assert.equal(equipmentVisual('short_bow','mainHand').grip,'two');for(const code of ['spear','flail','pickaxe'])assert.equal(equipmentVisual(code,'mainHand').grip,'two');
});
test('new humanoid has true joint mounts, grounded shoes and persistent equipped shield/armor',()=>{
 const lib=new ModelLibrary(),m=actorModel(lib,actor,2,false),rig=m.userData.rig;
 assert(rig?.joints.leftElbow&&rig.joints.rightKnee&&rig.joints.head);assert(m.getObjectByName('equipment:offHand'));assert(m.getObjectByName('equipment:body'));
 const bounds=new Box3().setFromObject(m);assert(bounds.min.y>=-.025);assert(bounds.max.y>1.2&&bounds.max.y<1.9);
 const empty=actorModel(lib,{...actor,offhand:null,body:null,weapon:null},2,false);assert(!empty.getObjectByName('equipment:offHand'));assert(!empty.getObjectByName('equipment:body'));
 const tower=actorModel(lib,{...actor,appearance:{mainHand:null,offHand:'tower_shield',body:null}},2,false);assert(!tower.getObjectByName('equipment:mainHand'));assert(tower.getObjectByName('equipment:offHand'));
 lib.dispose();
});
test('walking only follows confirmed displacement, is stable on identical snapshots and stops; no root motion',()=>{
 const lib=new ModelLibrary(),m=actorModel(lib,actor,2,false),anim=new ActorAnimator();
 anim.sync(actor,m,{x:0,z:0},0);anim.sample(actor.id,100,false);const root=m.position.clone();
 anim.sync({...actor,q:1},m,{x:1,z:0},200);anim.sample(actor.id,240,false);const walking=m.userData.rig.joints.leftHip.rotation.x;assert(Math.abs(walking)>.01);assert(m.position.equals(root));
 anim.sync({...actor,q:1},m,{x:1,z:0},250);anim.sample(actor.id,270,false);assert(Math.abs(m.userData.rig.joints.leftHip.rotation.x)>.01);
 anim.sample(actor.id,1200,false);assert(Math.abs(m.userData.rig.joints.leftHip.rotation.x)<.01);
 anim.sync({...actor,q:20},m,{x:20,z:0},1300);anim.sample(actor.id,1310,false);assert(Math.abs(m.userData.rig.joints.leftHip.rotation.x)<.01);
 anim.remove(actor.id);assert.equal(anim.size,0);lib.dispose();
});
test('guard/down/soul states sample with reset and reduced motion without corrupting shared assets',()=>{
 const lib=new ModelLibrary(),m=actorModel(lib,actor,2,true),anim=new ActorAnimator();anim.sync(actor,m,{x:0,z:0},0);
 anim.sync({...actor,shieldRaised:true},m,{x:0,z:0},100);anim.sample(actor.id,600,true);assert(m.userData.rig.joints.leftShoulder.rotation.x<-.3);
 anim.sync({...actor,life:'down'},m,{x:0,z:0},700);anim.sample(actor.id,1500,true);assert(Math.abs(m.userData.rig.pose.rotation.z)>1);
 anim.sync(actor,m,{x:0,z:0},1600);anim.sample(actor.id,2300,true);assert(Math.abs(m.userData.rig.pose.rotation.z)<.01);assert.equal(m.userData.rig.pose.position.y,0);
 lib.dispose();
});

test('world place markers leave visible room for the actor without changing the cell',async()=>{const {actorPoint}=await import('../frontend/src/features/render3d/animation/actorPoint.ts');const a={q:0,r:0};const p=actorPoint(a,'world',[{cell:a,kind:'town'}]);assert.equal(p.x,0);assert.ok(p.z>.65&&p.z<.9);assert.deepEqual(a,{q:0,r:0});assert.deepEqual(actorPoint(a,'local',[{cell:a,kind:'town'}]),{x:0,z:0});});

test('two-handed shield stays upright and both hands reach equipment grips',()=>{
 const lib=new ModelLibrary(),tower=actorModel(lib,{...actor,weapon:null,offhand:'tower_shield'},2,true);tower.updateMatrixWorld(true);const shield=tower.getObjectByName('equipment:offHand');
 const origin=shield.localToWorld(new Vector3(0,0,0)),up=shield.localToWorld(new Vector3(0,1,0)).sub(origin).normalize();assert.ok(up.y>.98,'tower shield must not become a horizontal plank');
 const hand=tower.userData.rig.joints.rightHand.getWorldPosition(new Vector3()),grip=shield.localToWorld(new Vector3(.12,.04,.035));assert.ok(hand.distanceTo(grip)<.08);
 const bow=actorModel(lib,{...actor,weapon:'short_bow',offhand:null},2,true);bow.updateMatrixWorld(true);const main=bow.getObjectByName('equipment:mainHand'),stringGrip=main.localToWorld(new Vector3(.22,.4,0));assert.ok(bow.userData.rig.joints.rightHand.getWorldPosition(new Vector3()).distanceTo(stringGrip)<.05);
 lib.dispose();
});

test('two-handed shield guard has distinct raised position while remaining upright',()=>{const lib=new ModelLibrary(),a={...actor,weapon:null,offhand:'tower_shield'},low=actorModel(lib,a,2,true),high=actorModel(lib,{...a,shieldRaised:true},2,true);low.updateMatrixWorld(true);high.updateMatrixWorld(true);const p=m=>m.getObjectByName('equipment:offHand').getWorldPosition(new Vector3());assert.ok(p(high).y-p(low).y>.03);lib.dispose();});
