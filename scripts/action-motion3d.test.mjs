import test from 'node:test';
import assert from 'node:assert/strict';
import {battleMotion,sceneMotion} from '../frontend/src/features/render3d/animation/AnimationEvents.ts';
import {MotionTimeline} from '../frontend/src/features/render3d/animation/MotionTimeline.ts';
const actor={id:'a',name:'A',q:0,r:0,color:'#a08050',hp:20,maxHp:20,life:'alive',weapon:'axe'};
const e=(id,kind,more={})=>({id,kind,actorId:'a',targetId:null,q:1,r:0,happenedAt:1000,...more});
test('one trigger animates once across multiple victims; later trigger retains distinct impact bindings',()=>{
 const result=battleMotion([e(1,'attack-trigger'),e(2,'attack',{targetId:'b',amount:3}),e(3,'attack',{targetId:'c',amount:3}),e(4,'mark'),e(5,'attack-trigger',{happenedAt:1100}),e(6,'attack',{happenedAt:1100,targetId:'b',amount:2})],[actor]);
 assert.equal(result.actions.filter(a=>a.kind==='melee').length,2);assert.equal(result.impacts['number:2'],result.impacts['number:3']);assert.notEqual(result.impacts['number:2'],result.impacts['number:6']);
});
test('actual chant events restore static state without inventing life values or private aim direction',()=>{
 const result=battleMotion([e(1,'chant-start'),e(2,'chant-ready'),e(3,'aim')],[actor]);assert.equal(result.activities.a,'ready');
 assert.equal(battleMotion([e(1,'chant-start'),e(2,'chant-interrupted',{actorId:'b',targetId:'a'})],[actor]).activities.a,undefined);
 assert.equal(battleMotion([e(1,'chant-start'),e(2,'meteor')],[actor]).activities.a,undefined);
});
test('scene action hits produce stable per-recipient ids and a shared action for multiple victims',()=>{
 const r=sceneMotion([{id:'s',kind:'attack',actorId:'a',weapon:'axe',sceneId:'city',q:1,r:0,happenedAt:1000,hits:[{targetId:'b',q:1,r:0,amount:3},{targetId:'c',q:1,r:1,amount:2}]}]);assert.equal(r.actions.length,1);assert.equal(r.numbers.length,2);assert.equal(r.numbers[0].actionId,r.numbers[1].actionId);
});
test('timeline ignores initial history and stale feed, deduplicates snapshots and schedules two rapid swings',()=>{
 const t=new MotionTimeline(),a={id:'1',actorId:'a',kind:'melee',happenedAt:1000,cell:{q:1,r:0}};
 t.feed([],0,1000);t.feed([a],10,1000);assert.equal(t.sample(20).length,1);t.feed([a],30,1020);assert.equal(t.sample(40)[0].at,10);
 const b={...a,id:'2',happenedAt:1050};t.feed([a,b],60,1050);assert.ok(t.impactAt('2')>t.impactAt('1'));assert.equal(t.sample(220).at(-1).id,'2');
 const late=new MotionTimeline();late.feed([a],0,1000);assert.equal(late.sample(1).length,0);late.feed([{...a,id:'old',happenedAt:0}],10,5000);assert.equal(late.sample(11).length,0);
});

test('resolved actions drive articulated poses without root motion; chanting and impacts use real state',async()=>{
 const {ActorAnimator}=await import('../frontend/src/features/render3d/animation/ActorAnimator.ts'),{actorModel}=await import('../frontend/src/features/render3d/models/ActorModel.ts'),{ModelLibrary}=await import('../frontend/src/features/render3d/models/ModelLibrary.ts');
 const lib=new ModelLibrary(),m=actorModel(lib,actor,2,true),anim=new ActorAnimator();anim.sync(actor,m,{x:0,z:0},0);
 anim.sample('a',100,false,[{id:'hit',actorId:'a',kind:'melee',happenedAt:1000,family:'axe',at:0,age:100,duration:340,hitAt:120,cell:{q:1,r:0}}]);assert.ok(Math.abs(m.userData.rig.joints.rightShoulder.rotation.x)>.2);assert.equal(m.position.length(),0);
 anim.sync({...actor,activity:'chant'},m,{x:0,z:0},200);anim.sample('a',300,false);assert.ok(m.userData.rig.joints.rightShoulder.rotation.x<-.4);
 anim.react('a','hurt',400);anim.sample('a',460,false);assert.ok(Math.abs(m.userData.rig.joints.torso.rotation.z)>.01);lib.dispose();
});
