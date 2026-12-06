import type {Rig} from './ActorRig';
import type {RenderActor} from '../contracts/frame';
import type {MotionSample} from './MotionTimeline';
import {appearanceOf,equipmentVisual} from './appearance.ts';
/** Equipment stays equipped; a spell or a drink moves the worn weapon to a back mount. */
export function restoreHeld(rig:Rig){
 const main=rig.pose.getObjectByName('equipment:mainHand');if(!main?.userData.homeMount)return;
 const home=rig.joints[main.userData.homeMount];if(home&&main.parent!==home){home.add(main);main.position.fromArray(main.userData.homePosition);main.quaternion.fromArray(main.userData.homeQuaternion);}
}
function stow(rig:Rig){const main=rig.pose.getObjectByName('equipment:mainHand');if(main){rig.joints.torso.add(main);main.position.set(.06,.1,-.27);main.rotation.set(.15,0,-.35);}}
function castArms(rig:Rig,a:RenderActor){
 const gear=appearanceOf(a);if(equipmentVisual(gear.offHand,'offHand').grip==='two')return;
 stow(rig);rig.joints.rightShoulder.rotation.set(-1.1,0,-.25);rig.joints.rightElbow.rotation.x=-.85;
 if(!gear.offHand){rig.joints.leftShoulder.rotation.set(-1.1,0,.25);rig.joints.leftElbow.rotation.x=-.85;}
}
export function activityPose(rig:Rig,a:RenderActor,now:number,reduced:boolean){
 const kind=a.activity;if(!kind||rig.quadruped)return;const j=rig.joints,wave=reduced?0:Math.sin(now*.012);
 if(kind==='chant'||kind==='ready'){castArms(rig,a);j.torso.rotation.x=kind==='chant'?.025*wave:0;}
 else if(kind==='chop'||kind==='mine'){
  const two=equipmentVisual(appearanceOf(a).mainHand,'mainHand').grip==='two';j.torso.rotation.x=.12+.12*wave;
  if(!two){j.rightShoulder.rotation.x=-.85-.65*wave;j.rightElbow.rotation.x=-.35;}
 }else if(kind==='craft'||kind==='skin'){
  stow(rig);j.torso.rotation.x=.18;j.rightShoulder.rotation.x=-.8-.18*wave;j.rightElbow.rotation.x=-.6;
 }else if(kind==='rest'){j.head.rotation.x=.08;j.torso.rotation.x=.05;}
}
export function actionPose(rig:Rig,a:RenderActor,motion:MotionSample,reduced:boolean){
 const t=Math.max(0,Math.min(1,motion.age/motion.duration)),wave=reduced?0:Math.sin(t*Math.PI),j=rig.joints;
 if(rig.quadruped){rig.pose.rotation.x=-.15*wave;if(motion.kind==='melee')j.head.rotation.x=-.2*wave;return;}
 if(motion.kind==='melee'){
  if(equipmentVisual(appearanceOf(a).mainHand,'mainHand').grip==='two'){j.torso.rotation.x=-.12*wave;j.torso.rotation.y=-.32*wave;}
  else{j.rightShoulder.rotation.x=-.4-1.1*wave;j.rightShoulder.rotation.z=.55-wave;j.rightElbow.rotation.x=-.3-.3*wave;}
 }else if(motion.kind==='shot'){
  j.rightShoulder.rotation.z-=.16*wave;j.rightElbow.rotation.x-=.12*wave;j.torso.rotation.y=-.1*wave;
 }else if(motion.kind==='cast'){castArms(rig,a);j.torso.rotation.x=-.1*wave;}
 else if(motion.kind==='drink'||motion.kind==='bandage'){
  if(equipmentVisual(appearanceOf(a).offHand,'offHand').grip!=='two'){stow(rig);j.rightShoulder.rotation.x=-1.8;j.rightElbow.rotation.x=-.8;j.head.rotation.x=-.08*wave;}
 }else if(motion.kind==='pickup'||motion.kind==='loot'){j.torso.rotation.x=.55*wave;j.rightShoulder.rotation.x=-.55*wave;}
 else if(motion.kind==='gesture'&&!appearanceOf(a).offHand){j.leftShoulder.rotation.z=.8+wave*.4;j.leftElbow.rotation.x=-1;}
 else if(motion.kind==='mark'){j.torso.rotation.y=-.1*wave;}
}
