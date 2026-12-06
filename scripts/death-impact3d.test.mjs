import test from 'node:test';import assert from 'node:assert/strict';
import {RetiringActors} from '../frontend/src/features/render3d/animation/RetiringActors.ts';
test('removed victim follows the final queued action impact, including ranged travel time',()=>{
 const t=new RetiringActors(),actor={id:'x',life:'alive',q:0,r:0};t.sync('a',[actor],0,[]);
 t.sync('a',[],10,[{targetId:'x',amount:2,actionId:'first'},{targetId:'x',amount:5,actionId:'last'}],id=>id==='last'?330:130);
 assert.equal(t.sample(250)[0].actor.life,'alive');assert.equal(t.sample(340)[0].actor.life,'dead');
});
