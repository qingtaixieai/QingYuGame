import type {Group,Object3D} from 'three';
type State={node:Object3D;value:number;from:number;target:number;at:number};
/** Component identity, not its cell, owns an open/close transition. No game writes. */
export class PropAnimator{
 private states=new Map<string,State>();
 get size(){return this.states.size;}
 sync(id:string,model:Group,open:boolean,now:number){
  const node=model.getObjectByName('hinge');if(!node)return;
  const target=open?-1.15:0,old=this.states.get(id);
  if(!old){node.rotation[node.userData.axis==='y'?'y':'x']=target;this.states.set(id,{node,value:target,from:target,target,at:now});return;}
  old.node=node;
  if(old.target!==target){old.from=old.value;old.target=target;old.at=now;}
  node.rotation[node.userData.axis==='y'?'y':'x']=old.value;
 }
 sample(now:number,reduced:boolean){for(const s of this.states.values()){const t=reduced?1:Math.min(1,Math.max(0,(now-s.at)/240));s.value=s.from+(s.target-s.from)*(1-(1-t)**3);s.node.rotation[s.node.userData.axis==='y'?'y':'x']=s.value;}}
 removeMissing(ids:Set<string>){for(const id of this.states.keys())if(!ids.has(id))this.states.delete(id);}
 clear(){this.states.clear();}
}
