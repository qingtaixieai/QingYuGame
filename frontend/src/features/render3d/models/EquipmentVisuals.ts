import {Group} from 'three';
import type {ModelLibrary} from './ModelLibrary.ts';
import type {RenderActor} from '../contracts/frame.ts';
import type {Rig} from '../animation/ActorRig.ts';
import {appearanceOf,equipmentVisual} from '../animation/appearance.ts';
export function weaponModel(lib:ModelLibrary,code:string){
 const g=new Group(),family=equipmentVisual(code,'mainHand').family,metal='#b1b9b2',wood='#8b6943';
 if(family==='bow'||family==='crossbow'){
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const limb=lib.part(g,wood,[.045,.15,.05],[.07+Math.sin((i+1)/3*1.1)*.13,.4+sign*(i+.5)*.13,0]);limb.rotation.z=-sign*(.2+i*.2);
  }
  lib.part(g,wood,[.07,.18,.07],[.07,.4,0]);lib.part(g,'#d7d2b6',[.012,.78,.012],[.22,.4,0]);
  if(family==='crossbow')lib.part(g,wood,[.55,.07,.09],[.05,.4,0]);
 }else if(family==='flail'){
  lib.part(g,wood,[.06,.45,.06],[0,.225,0]);
  for(let i=0;i<5;i++)lib.part(g,metal,[.04,.07,.035],[.025*i,.45+.055*i,0]);
  lib.part(g,'#929c97',[.13,.13,.13],[.13,.75,0],'sphere');
 }else if(family==='axe'||family==='pick'){
  lib.part(g,wood,[.06,.65,.06],[0,.325,0]);const blade=lib.part(g,metal,[family==='pick'?.49:.29,.19,.08],[.07,.57,0]);blade.rotation.z=-.12;
 }else if(family==='spear'){
  lib.part(g,wood,[.045,1.25,.045],[0,.57,0]);lib.part(g,metal,[.075,.23,.045],[0,1.29,0],'cone');
 }else if(family==='claw'){
  for(const x of [-.055,0,.055])lib.part(g,metal,[.02,.17,.03],[x,.07,.05]);
 }else if(family!=='none'&&family!=='unarmed'){
  lib.part(g,wood,[.07,.21,.07],[0,.08,0]);lib.part(g,'#b7a16c',[.24,.045,.08],[0,.19,0]);
  lib.part(g,metal,[.10,.46,.045],[0,.43,0]);lib.part(g,metal,[.055,.14,.035],[0,.71,0],'cone');
 }
 g.scale.setScalar(equipmentVisual(code,'mainHand').scale);return g;
}
export function shieldModel(lib:ModelLibrary,code:string){
 const g=new Group();if(equipmentVisual(code,'offHand').family==='tower'){
  lib.part(g,'#7d836b',[.53,1.03,.09],[0,.04,.11]);
  for(const x of [-.265,.265])lib.part(g,'#c8ba93',[.045,1.05,.13],[x,.04,.11]);
  for(const y of [-.48,.56])lib.part(g,'#c8ba93',[.55,.045,.13],[0,y,.11]);
  for(const x of [-.12,.12])lib.part(g,'#68583f',[.055,.17,.05],[x,.04,.035]);
 }else{
  const disk=lib.part(g,'#7e7656',[.24,.065,.24],[0,0,.10],'cylinder');disk.rotation.x=Math.PI/2;
  const rim=lib.part(g,'#c8ba93',[.255,.03,.255],[0,0,.145],'cylinder');rim.rotation.x=Math.PI/2;
  const inside=lib.part(g,'#7e7656',[.21,.035,.21],[0,0,.17],'cylinder');inside.rotation.x=Math.PI/2;
  lib.part(g,'#c8ba93',[.065,.065,.045],[0,0,.21],'sphere');
 }
 return g;
}
export function armorCore(lib:ModelLibrary){
 const armor=new Group();armor.name='equipment:body';
 lib.part(armor,'#697959',[.455,.31,.29],[0,.19,0]);lib.part(armor,'#97a078',[.16,.25,.035],[0,.2,.17]);
 lib.part(armor,'#8a7954',[.41,.07,.30],[0,-.025,0]);return armor;
}
export function armorPad(lib:ModelLibrary,parent:Group){return lib.part(parent,'#8c946d',[.19,.085,.23],[0,.015,0]);}
export function armorModel(lib:ModelLibrary){
 const armor=armorCore(lib);for(const sign of [-1,1]){const pad=new Group();pad.position.set(sign*.285,.28,0);armorPad(lib,pad);armor.add(pad);}return armor;
}
export function equipRig(lib:ModelLibrary,rig:Rig,actor:RenderActor){
 const gear=appearanceOf(actor);if(rig.quadruped)return;
 if(gear.mainHand&&!['none','unarmed'].includes(equipmentVisual(gear.mainHand,'mainHand').family)){
  const model=weaponModel(lib,gear.mainHand),visual=equipmentVisual(gear.mainHand,'mainHand');model.name='equipment:mainHand';
  if(visual.family==='bow'){model.position.set(0,-.4,.04);rig.joints.leftHand.add(model);}
  else{model.position.set(0,-.10,.04);if(visual.grip==='two'){model.rotation.z=.715;model.position.set(Math.sin(.715)*.1,-Math.cos(.715)*.1,0);}rig.joints.rightHand.add(model);}
  model.userData.homeMount=model.parent!.name;model.userData.homePosition=model.position.toArray();model.userData.homeQuaternion=model.quaternion.toArray();
 }
 if(gear.offHand){const model=shieldModel(lib,gear.offHand);model.name='equipment:offHand';if(equipmentVisual(gear.offHand,'offHand').grip==='two')model.position.x=.14;rig.joints.leftHand.add(model);}
 if(gear.body){
  rig.joints.torso.add(armorCore(lib));
  for(const side of ['left','right'])armorPad(lib,rig.joints[side+'Shoulder']).name='equipment:body:'+side;
 }
}
