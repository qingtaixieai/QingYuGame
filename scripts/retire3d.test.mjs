import test from 'node:test';import assert from 'node:assert/strict';
import {RetiringActors} from '../frontend/src/features/render3d/animation/RetiringActors.ts';
const actor={id:'a',life:'alive',q:0,r:0};
test('death departure waits for confirmed hit frame then collapses; scene changes do not replay ghosts',()=>{
 const t=new RetiringActors();t.sync('x',[actor],0,[]);t.sync('x',[],10,[{targetId:'a',amount:4,meteorId:'m'}]);
 assert.equal(t.sample(100)[0].actor.life,'alive');assert.equal(t.sample(800)[0].actor.life,'dead');assert.equal(t.sample(1200).length,0);
 t.sync('x',[actor],1300,[]);t.sync('other',[],1400,[]);assert.equal(t.sample(1401).length,0);
});
test('new snapshot resurrected/reappeared actor cancels retirement and memory expires',()=>{
 const t=new RetiringActors();t.sync('x',[actor],0,[]);t.sync('x',[],10,[]);assert.equal(t.sample(20).length,0);
 t.sync('x',[{...actor,life:'down'}],30,[]);t.sync('x',[],40,[{targetId:'a',amount:5}]);t.sync('x',[actor],50,[]);assert.equal(t.sample(500).length,0);
});
