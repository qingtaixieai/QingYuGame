import test from 'node:test';import assert from 'node:assert/strict';
import {actorAppearance,weaponModel,actorModel} from '../frontend/src/features/render3d/models/ActorModel.ts';
import {ModelLibrary} from '../frontend/src/features/render3d/models/ModelLibrary.ts';
test('HP/coordinates do not invalidate actor appearance; weapon/life/stance do',()=>{
 const actor={id:'a',q:0,r:0,name:'A',color:'#69806a',hp:20,maxHp:20,life:'alive',weapon:'spear'};
 assert.equal(actorAppearance(actor,2,true),actorAppearance({...actor,hp:1,q:3},2,true));
 for(const change of [{weapon:'flail'},{life:'down'},{shieldRaised:true}])assert.notEqual(actorAppearance(actor,2,true),actorAppearance({...actor,...change},2,true));
});
test('equipment and species models share the same owned asset library',()=>{
 const library=new ModelLibrary();const before=library.create('actor-unarmed','#69806a');assert(before.children.length>0);
 for(const weapon of ['spear','axe','flail','bow','crossbow','pickaxe','sword'])assert(weaponModel(library,weapon).children.length>0);
 const boar=actorModel(library,{id:'m',q:0,r:0,name:'野猪',kind:'monster',species:'boar',life:'alive',hp:10,maxHp:10,color:'#927457'},2,true);let meshes=0;boar.traverse(n=>{if(n.isMesh)meshes++;});assert(meshes>4);
 library.dispose();
});
test('soul translucency never mutates living actors shared materials',()=>{const library=new ModelLibrary(),base={id:'a',q:0,r:0,name:'A',kind:'player',color:'#69806a',hp:20,maxHp:20,life:'alive'};const mesh=m=>{let first;m.traverse(n=>{if(n.isMesh&&!first)first=n;});return first;};const alive=actorModel(library,base,2,true),livingMaterial=mesh(alive).material;const soul=actorModel(library,{...base,id:'s',life:'soul'},2,true),ghostMaterial=mesh(soul).material;assert.equal(livingMaterial.opacity,1);assert.equal(ghostMaterial.opacity,.38);assert.notEqual(livingMaterial,ghostMaterial);let released=0;ghostMaterial.addEventListener('dispose',()=>released++);library.dispose();assert.equal(released,1);});
