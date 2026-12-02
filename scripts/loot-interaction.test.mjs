import test from 'node:test';
import assert from 'node:assert/strict';
import {lootInteraction} from '../frontend/src/shared/lootInteraction.ts';
const context={connected:true,busy:false,sameCell:true,alive:true,clock:100,me:'self',battle:true,myTurn:true,points:6};
const chest={id:'box',kind:'chest',expiresAt:Number.MAX_SAFE_INTEGER};
test('viewing is free outside own turn and at zero AP',()=>{
 for(const options of [{myTurn:false},{points:0}]){
  const result=lootInteraction(chest,{...context,...options});
  assert.equal(result.canOpen,true);assert.match(result.hint,/查看免费/);assert.match(result.hint,options.myTurn===false?/本人回合/:/当前 0 点/);
 }
});
test('other viewer blocks opening; own viewer does not',()=>{
 assert.equal(lootInteraction(chest,{...context,viewerId:'other'}).canOpen,false);
 assert.match(lootInteraction(chest,{...context,viewerId:'other'}).hint,/有人正在查看/);
 assert.equal(lootInteraction(chest,{...context,viewerId:'self'}).canOpen,true);
});
test('distance, disconnect, death and expiration block viewing',()=>{
 for(const options of [{sameCell:false},{connected:false},{alive:false},{clock:Number.MAX_SAFE_INTEGER}])
  assert.equal(lootInteraction(chest,{...context,...options}).canOpen,false);
});
test('exploration has no AP wording; piles do not inherit chest locks',()=>{
 assert.doesNotMatch(lootInteraction(chest,{...context,battle:false}).hint,/行动点|2 点/);
 assert.equal(lootInteraction({...chest,kind:'pile'},{...context,viewerId:'other'}).canOpen,true);
});
