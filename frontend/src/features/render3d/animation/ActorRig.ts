import {Group} from 'three';
import type {ModelLibrary} from '../models/ModelLibrary.ts';
export type Rig={pose:Group;joints:Record<string,Group>;quadruped:boolean};
function joint(parent:Group,joints:Record<string,Group>,name:string,x:number,y:number,z:number){const g=new Group();g.name=name;g.position.set(x,y,z);parent.add(g);joints[name]=g;return g;}
/** Rigid modular joints, all meshes share the library's owned geometry/materials. */
export function humanoidRig(lib:ModelLibrary,color:string){
 const root=new Group(),joints:Record<string,Group>={},pose=new Group();pose.name='pose';root.add(pose);
 const skin='#dfbd8c',cloth=color,hair='#644c35',boot='#6e5138';
 const torso=joint(pose,joints,'torso',0,.62,0);
 lib.part(torso,cloth,[.42,.32,.26],[0,.18,0]);lib.part(torso,cloth,[.36,.15,.24],[0,-.02,0]);
 lib.part(torso,'#7d6345',[.39,.065,.265],[0,-.02,0]);lib.part(torso,'#c7ac72',[.07,.065,.035],[0,-.02,.145]);
 lib.part(torso,'#dbccb0',[.23,.07,.21],[0,.365,0]);lib.part(torso,skin,[.085,.09,.085],[0,.41,0],'cylinder');
 const head=joint(pose,joints,'head',0,1.2,0);
 lib.part(head,skin,[.225,.23,.21],[0,0,0],'sphere');
 lib.part(head,hair,[.252,.17,.235],[0,.15,-.015],'sphere');
 for(const x of [-.155,-.05,.065]){const bang=lib.part(head,hair,[.13,.1,.1],[x,.12,.175]);bang.rotation.z=x*1.4;}
 for(const x of [-.228,.228])lib.part(head,skin,[.035,.065,.035],[x,-.01,0],'sphere');
 for(const x of [-.083,.083])lib.part(head,'#302c22',[.025,.035,.02],[x,.005,.197],'sphere');
 lib.part(head,'#d3ab7c',[.035,.04,.035],[0,-.055,.21]);lib.part(head,'#8d7155',[.05,.012,.018],[0,-.115,.179]);
 for(const [side,sign] of [['left',-1],['right',1]] as const){
  const shoulder=joint(torso,joints,side+'Shoulder',sign*.285,.28,0);
  lib.part(shoulder,cloth,[.15,.17,.18],[0,-.065,0]);lib.part(shoulder,skin,[.105,.16,.105],[0,-.155,0]);
  const elbow=joint(shoulder,joints,side+'Elbow',0,-.225,0);
  lib.part(elbow,skin,[.105,.17,.11],[0,-.075,0]);lib.part(elbow,'#d5c4a0',[.13,.05,.13],[0,-.145,0]);
  const hand=joint(elbow,joints,side+'Hand',0,-.195,0);
  lib.part(hand,skin,[.13,.115,.13],[0,0,.015]);lib.part(hand,skin,[.045,.065,.065],[-sign*.06,0,.06]);
  const hip=joint(pose,joints,side+'Hip',sign*.115,.535,0);
  lib.part(hip,'#535240',[.16,.235,.19],[0,-.105,0]);
  const knee=joint(hip,joints,side+'Knee',0,-.235,0);
  lib.part(knee,'#535240',[.135,.175,.16],[0,-.07,0]);
  lib.part(knee,boot,[.16,.125,.19],[0,-.185,.01]);lib.part(knee,boot,[.18,.09,.26],[0,-.245,.045]);
 }
 lib.shadow(root);const rig:Rig={pose,joints,quadruped:false};root.userData.rig=rig;return root;
}
export function beastRig(lib:ModelLibrary,species:string){
 const root=new Group(),pose=new Group(),joints:Record<string,Group>={};root.add(pose);const fur=/wolf/.test(species)?'#8e9993':'#927457';
 const torso=joint(pose,joints,'torso',0,.47,0);lib.part(torso,fur,[.34,.25,.47],[0,0,0],'sphere');
 const head=joint(pose,joints,'head',0,.51,.43);lib.part(head,fur,[.21,.19,.25],[0,0,.03],'sphere');lib.part(head,'#5c4c3b',[.13,.11,.1],[0,-.04,.25],'sphere');
 for(const x of [-.12,.12]){lib.part(head,fur,[.08,.19,.09],[x,.18,0],'cone');lib.part(head,'#302c22',[.025,.025,.025],[x,.04,.22],'sphere');}
 for(const [name,x,z] of [['leftHip',-.22,-.29],['rightHip',.22,-.29],['leftShoulder',-.22,.28],['rightShoulder',.22,.28]] as const){const leg=joint(pose,joints,name,x,.34,z);lib.part(leg,'#605440',[.095,.3,.11],[0,-.15,0]);}
 lib.shadow(root);const rig:Rig={pose,joints,quadruped:true};root.userData.rig=rig;return root;
}
