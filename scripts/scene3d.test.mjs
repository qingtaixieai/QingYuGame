import test from 'node:test';import assert from 'node:assert/strict';
import {sceneProps} from '../frontend/src/features/render3d/scenes/sceneProps.ts';
import {captionLayout} from '../frontend/src/features/render3d/overlays/captionLayout.ts';
test('connected building footprints preserve L-shaped occupied cells and do not claim street cells',()=>{
 const cells=[{q:0,r:0,terrain:'building',walkable:false},{q:1,r:0,terrain:'building',walkable:false},{q:0,r:1,terrain:'building',walkable:false},{q:1,r:1,terrain:'street',walkable:true},{q:2,r:0,terrain:'street',walkable:true}];
 const doors=[{id:'inn',cell:{q:2,r:0},name:'旅店',open:true}],before=JSON.stringify(cells);
 const props=sceneProps({level:2,cells,doors,objects:[],loot:[]}),buildings=props.filter(p=>p.kind==='building-cluster');assert.equal(buildings.length,1);assert.equal(buildings[0].footprint.length,3);
 assert.equal(buildings[0].footprint.some(h=>h.q===1&&h.r===1),false);assert.equal(JSON.stringify(cells),before);assert.equal(props.find(p=>p.id==='inn').kind,'doorway');
});
test('names and entrance labels stack without covering each other or falling outside the viewport',()=>{
 const items=[{id:'actor',x:100,y:100,width:100,height:20,priority:0},{id:'door',x:100,y:97,width:80,height:18,priority:2},{id:'neighbor',x:120,y:100,width:80,height:20,priority:1}],before=JSON.stringify(items);
 const result=captionLayout(items,200,200),actors=result.find(i=>i.id==='actor'),door=result.find(i=>i.id==='door');assert.equal(actors.y,100);assert.ok(door.y<actors.y-20);assert.equal(result.some(i=>i.hidden),false);assert.equal(JSON.stringify(items),before);
});
test('indoor walls, blocked furniture and same-cell components keep distinct models and IDs',()=>{
 const cells=[{q:0,r:0,terrain:'wall',walkable:false},{q:1,r:0,terrain:'bed',walkable:false},{q:0,r:1,terrain:'floor',walkable:true}];
 const props=sceneProps({level:3,cells,doors:[],objects:[{id:'wood',q:0,r:1,code:'wood',depleted:false},{id:'table',q:0,r:1,code:'workbench',depleted:false}],loot:[],interactions:[{id:'wood',offset:{x:-8,y:5}},{id:'table',offset:{x:8,y:5}}]});
 assert.equal(props.find(p=>p.id==='cell:0,0').kind,'wall');assert.equal(props.find(p=>p.id==='cell:1,0').kind,'bed');assert.notDeepEqual(props.find(p=>p.id==='wood').offset,props.find(p=>p.id==='table').offset);
});
