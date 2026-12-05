import test from 'node:test';import assert from 'node:assert/strict';
import {worldProps} from '../frontend/src/features/render3d/scenes/worldProps.ts';
import {ferryGroundPoint} from '../frontend/src/features/render3d/actors/ferry.ts';
import {ActorMotion} from '../frontend/src/features/render3d/actors/ActorMotion.ts';
import {propRevision} from '../frontend/src/features/render3d/contracts/propRevision.ts';
test('world decoration is deterministic and never changes authoritative tiles or reserves over resources',()=>{
 const world={seed:4,tiles:[{q:0,r:0,terrain:'forest',place:null},{q:1,r:0,terrain:'plain',place:{type:'town',name:'白石城'}},{q:2,r:0,terrain:'ocean',place:null}]};
 const before=JSON.stringify(world);const resource={q:0,r:0,id:'wood',kind:'wood',readyAt:0};
 const a=worldProps(world,[resource],0),b=worldProps(world,[resource],0);assert.deepEqual(a,b);assert.equal(JSON.stringify(world),before);
 assert.equal(a.filter(p=>p.cell.q===0&&p.cell.r===0).length,1);assert.equal(a.find(p=>p.id==='wood').kind,'wood');assert.equal(a.some(p=>p.cell.q===2),false);assert.equal(a.find(p=>p.label==='白石城').kind,'town');
});
test('actor interpolation follows confirmed positions and identical snapshots do not restart it',()=>{
 const motion=new ActorMotion();motion.sync([{id:'a',x:0,z:0}],0);motion.sync([{id:'a',x:1,z:0}],10);
 assert.equal(motion.sample('a',75).x,.5);motion.sync([{id:'a',x:1,z:0}],75);assert.equal(motion.sample('a',140).x,1);
 motion.sync([{id:'a',x:20,z:0}],150);assert.equal(motion.sample('a',150).x,20);
 motion.sync([],200);assert.equal(motion.sample('a',201),undefined);
});
test('prop revision depends on visible state, not absolute recovery time; moved props invalidate it',()=>{
 const p={id:'a',kind:'wood',cell:{q:0,r:0},readyAt:1000,depleted:true};
 const before=propRevision('world',[p],[]);assert.equal(before,propRevision('world',[{...p,readyAt:2000}],[]));
 assert.notEqual(before,propRevision('world',[{...p,depleted:false}],[]));
 assert.notEqual(before,propRevision('world',[{...p,cell:{q:1,r:0}}],[]));
});
test('3D ferry follows the established route continuously and clamps at its dock',()=>{
 const ferry={q:0,r:0,built:true,phase:'outbound',travelMs:2000,nextAt:1000,route:[{q:0,r:0},{q:1,r:0},{q:2,r:0}],passengerIds:[]};
 const before=ferryGroundPoint(ferry,990),after=ferryGroundPoint({...ferry,q:1,nextAt:2000},1010);
 assert.ok(after.x>before.x);assert.ok(after.x-before.x<.1);
 assert.equal(ferryGroundPoint(ferry,100000).x,Math.sqrt(3)*2);
 const docked=ferryGroundPoint({...ferry,phase:'mainland'},100000);assert.equal(docked.x,0);
 assert.equal(ferryGroundPoint({...ferry,route:[]},1000).x,0);
});

import {animatedPropIds} from '../frontend/src/features/render3d/contracts/animatedProps.ts';
test('idle resource deadlines do not prevent batching; only active gathering cells animate',()=>{const props=[{id:'tree',kind:'wood',cell:{q:0,r:0},readyAt:5000},{id:'stone',kind:'stone',cell:{q:1,r:0},readyAt:0}];assert.deepEqual([...animatedPropIds(props,[],100)],[]);const annotations=[{id:'gather',kind:'progress',cell:{q:1,r:0},dueAt:200}];assert.deepEqual([...animatedPropIds(props,annotations,100)],['stone']);assert.deepEqual([...animatedPropIds(props,annotations,201)],[]);});
