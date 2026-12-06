import type {Group} from 'three';
import type {RenderActor} from '../contracts/frame.ts';
import type {Rig} from './ActorRig.ts';
import {appearanceOf,equipmentVisual} from './appearance.ts';
import {restoreHeld,activityPose,actionPose} from './ActionClips.ts';
import {hexToGround} from '../picking/hex.ts';
import type {MotionSample} from './MotionTimeline';
type Point={x:number;z:number};
type State={actor:RenderActor;model:Group;point:Point;lastMove:number;sampleAt:number;lifeAt:number;fromLife:string;yaw:number;targetYaw:number;weight:number;guard:number;reaction?:{at:number;kind:string}};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
/** Baked rigid poses, fitted offline to the two real equipment grips; no runtime IK. */
function arm(rig:Rig,side:string,angles:readonly number[]){rig.joints[side+'Shoulder'].rotation.set(angles[0],0,angles[1]);rig.joints[side+'Elbow'].rotation.x=angles[2];}
export function stabilizeHeld(rig:Rig,a:RenderActor){
 if(rig.quadruped)return;const gear=appearanceOf(a),two=equipmentVisual(gear.mainHand,'mainHand').grip==='two'||equipmentVisual(gear.offHand,'offHand').grip==='two';
 for(const side of ['left','right'])if(two||side==='left'&&gear.offHand){
  rig.joints[side+'Hand'].quaternion.copy(rig.joints[side+'Shoulder'].quaternion).multiply(rig.joints[side+'Elbow'].quaternion).invert();
 }
}
export function restPose(rig:Rig,a:RenderActor){
 restoreHeld(rig);
 for(const joint of Object.values(rig.joints))joint.rotation.set(0,0,0);
 rig.pose.rotation.set(0,0,0);rig.pose.position.set(0,0,0);
 if(rig.quadruped)return;
 const gear=appearanceOf(a),j=rig.joints;
 if(gear.offHand&&equipmentVisual(gear.offHand,'offHand').grip==='two'){
  arm(rig,'left',[-.547,.506,-1.179]);arm(rig,'right',[-.547,-.506,-1.179]);
 }else if(gear.mainHand&&equipmentVisual(gear.mainHand,'mainHand').grip==='two'){
  if(equipmentVisual(gear.mainHand,'mainHand').family==='bow'){arm(rig,'left',[-.74,.53,-.7]);arm(rig,'right',[-.9,-.43,-.503]);}
  else{arm(rig,'left',[-1.064,.749,-1.17]);arm(rig,'right',[-.496,-.515,-.97]);}
 }
 if(a.shieldRaised&&gear.offHand){if(equipmentVisual(gear.offHand,'offHand').grip==='two'){j.leftShoulder.rotation.x-=.18;j.rightShoulder.rotation.x-=.18;}else{j.leftShoulder.rotation.x=-1.1;j.leftElbow.rotation.x=-.4;}}
 stabilizeHeld(rig,a);
}
/** Owns visual state, never translates the actor root or submits a game action. */
export class ActorAnimator{
 private states=new Map<string,State>();
 get size(){return this.states.size;}
 sync(actor:RenderActor,model:Group,p:Point,now:number){
  const old=this.states.get(actor.id);
  if(!old){this.states.set(actor.id,{actor,model,point:p,lastMove:-Infinity,sampleAt:now,lifeAt:-Infinity,fromLife:actor.life,yaw:0,targetYaw:0,weight:0,guard:Number(!!actor.shieldRaised)});return;}
  const dx=p.x-old.point.x,dz=p.z-old.point.z,d=Math.hypot(dx,dz);
  if(d>.0001&&d<=5&&actor.life==='alive'){old.lastMove=now;old.targetYaw=Math.atan2(dx,dz);}
  if(d>5){old.lastMove=-Infinity;old.weight=0;}
  if(actor.life!==old.actor.life){old.lifeAt=now;old.fromLife=old.actor.life;}
  old.actor=actor;old.model=model;old.point=p;
 }
 react(id:string,kind:string,now:number){const state=this.states.get(id);if(state)state.reaction={at:now,kind};}
 sample(id:string,now:number,reduced:boolean,motions:readonly MotionSample[]=[]){
  const s=this.states.get(id),rig=s?.model.userData.rig as Rig|undefined;if(!s||!rig)return;
  const dt=Math.max(0,Math.min(1000,now-s.sampleAt));s.sampleAt=now;
  const alive=s.actor.life==='alive',moving=alive&&!s.actor.aboard&&(!!s.actor.moving||now-s.lastMove<230);
  if(s.actor.aboard)s.targetYaw=0;
  const motion=motions.filter(m=>m.actorId===id).at(-1);
  if(alive&&motion?.cell){const target=hexToGround(motion.cell,'local'),from=hexToGround(s.actor,'local');if(Math.hypot(target.x-from.x,target.z-from.z)>.01)s.targetYaw=Math.atan2(target.x-from.x,target.z-from.z);}
  s.weight+=(Number(moving)-s.weight)*Math.min(1,dt/90);
  const angle=Math.atan2(Math.sin(s.targetYaw-s.yaw),Math.cos(s.targetYaw-s.yaw));s.yaw+=angle*(reduced?1:Math.min(1,dt/100));
  s.guard+=(Number(!!s.actor.shieldRaised)-s.guard)*(reduced?1:Math.min(1,dt/120));
  restPose(rig,{...s.actor,shieldRaised:false});rig.pose.rotation.y=s.yaw;
  const gear=appearanceOf(s.actor),two=equipmentVisual(gear.mainHand,'mainHand').grip==='two'||equipmentVisual(gear.offHand,'offHand').grip==='two';
  if(!rig.quadruped&&gear.offHand){if(equipmentVisual(gear.offHand,'offHand').grip==='two'){rig.joints.leftShoulder.rotation.x-=.18*s.guard;rig.joints.rightShoulder.rotation.x-=.18*s.guard;}else{rig.joints.leftShoulder.rotation.x+=(-1.1-rig.joints.leftShoulder.rotation.x)*s.guard;rig.joints.leftElbow.rotation.x+=(-.4-rig.joints.leftElbow.rotation.x)*s.guard;}}
  const seed=[...id].reduce((n,c)=>n+c.charCodeAt(0),0),phase=now*.014+seed;
  if(alive&&!reduced){
   const w=s.weight,swing=Math.sin(phase)*.55*w;
   rig.joints.leftHip.rotation.x=swing;rig.joints.rightHip.rotation.x=-swing;
   if(rig.quadruped){rig.joints.leftShoulder.rotation.x=-swing;rig.joints.rightShoulder.rotation.x=swing;}
   else{
    rig.joints.leftKnee.rotation.x=-Math.max(0,swing)*.7;rig.joints.rightKnee.rotation.x=-Math.max(0,-swing)*.7;
    if(!two){if(!gear.offHand)rig.joints.leftShoulder.rotation.x+=-.55*swing;rig.joints.rightShoulder.rotation.x+=.55*swing;}
   }
   rig.pose.position.y=Math.abs(Math.sin(phase))*.018*w+Math.sin(now*.0018+seed)*.004*(1-w);
   rig.joints.head.rotation.y=Math.sin(now*.0005+seed)*.025*(1-w);
  }
  if(alive){activityPose(rig,s.actor,now,reduced);if(motion)actionPose(rig,s.actor,motion,reduced);const reaction=s.reaction,age=reaction?now-reaction.at:1000;if(reaction&&age<220&&!reduced){const pulse=Math.sin(age/220*Math.PI);rig.joints.torso.rotation.z=(reaction.kind==='heal'?-.04:.12)*pulse;rig.joints.head.rotation.x+=.08*pulse;}}
  const down=s.actor.life==='down'||s.actor.life==='dead';
  const transition=reduced?1:clamp((now-s.lifeAt)/380);
  if(down){rig.pose.rotation.z=-Math.PI/2*transition;rig.pose.position.y=.43*transition;}
  else if(alive&&['down','dead'].includes(s.fromLife)&&transition<1){rig.pose.rotation.z=-Math.PI/2*(1-transition);rig.pose.position.y=.43*(1-transition);}
  else if(!alive&&s.actor.life==='soul'&&!reduced)rig.pose.position.y=.08+Math.sin(now*.002+seed)*.035;
  stabilizeHeld(rig,s.actor);
 }
 remove(id:string){this.states.delete(id);}
 clear(){this.states.clear();}
}
