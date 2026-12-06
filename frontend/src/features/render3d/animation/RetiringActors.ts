import type {RenderActor} from '../contracts/frame';
import type {VisualNumber} from './AnimationEvents';
/** Removed recipients can finish their confirmed hit/collapse; never remain selectable. */
export class RetiringActors{
 private scene='';private previous=new Map<string,RenderActor>();private retiring=new Map<string,{actor:RenderActor;deathAt:number;until:number}>();
 sync(scene:string,actors:readonly RenderActor[],now:number,numbers:readonly VisualNumber[],impactAt?:(id:string)=>number|undefined){
  if(scene!==this.scene){this.scene=scene;this.previous.clear();this.retiring.clear();}
  const next=new Map(actors.map(a=>[a.id,a]));
  for(const [id,a] of this.previous)if(!next.has(id)){
   const hit=[...numbers].reverse().find(n=>n.targetId===id&&!n.heal&&n.amount>0);
   if(hit){const deathAt=(hit.actionId?impactAt?.(hit.actionId):undefined)??now+(hit.meteorId?760:120);this.retiring.set(id,{actor:a,deathAt,until:deathAt+380});}
  }
  for(const id of next.keys())this.retiring.delete(id);
  this.previous=next;
 }
 sample(now:number){
  for(const [id,s] of this.retiring)if(now>=s.until)this.retiring.delete(id);
  return [...this.retiring.values()].map(s=>({actor:now>=s.deathAt?{...s.actor,life:'dead'}:s.actor,deathAt:s.deathAt}));
 }
 clear(){this.previous.clear();this.retiring.clear();}
}
