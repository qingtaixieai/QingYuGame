import {Mesh} from 'three';
import type {RenderActor} from '../contracts/frame.ts';
import type {ModelLibrary} from './ModelLibrary.ts';
import {appearanceKey} from '../animation/appearance.ts';
import {humanoidRig,beastRig} from '../animation/ActorRig.ts';
import {restPose} from '../animation/ActorAnimator.ts';
import {equipRig} from './EquipmentVisuals.ts';
export {weaponModel} from './EquipmentVisuals.ts';
export function actorAppearance(actor:RenderActor,_level:number,_battle:boolean){return appearanceKey(actor);}
/** One rig/equipment builder for live players, NPCs, portraits and codex previews. */
export function actorModel(lib:ModelLibrary,actor:RenderActor,_level:number,_battle:boolean){
 const beast=actor.kind==='monster'&&/boar|wolf|rat|beast|claw/.test(actor.species??'');
 const root=beast?beastRig(lib,actor.species??'boar'):humanoidRig(lib,actor.color);
 const rig=root.userData.rig;equipRig(lib,rig,actor);restPose(rig,actor);
 if(actor.life==='down'||actor.life==='dead'){rig.pose.rotation.z=-Math.PI/2;rig.pose.position.y=.43;}
 if(actor.life==='soul'){
  root.scale.setScalar(.85);root.userData.soul=true;
  root.traverse(node=>{if(node instanceof Mesh)node.material=Array.isArray(node.material)?node.material.map(m=>lib.ghostMaterial(m)):lib.ghostMaterial(node.material);});
 }
 return root;
}
