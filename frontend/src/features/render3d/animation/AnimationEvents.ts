import type {BattleEvent} from '../../../types';
import type {CombatNumber} from '../../battle/vfx/combatNumbers';
import type {RenderActor} from '../contracts/frame';
import type {MotionEvent,MotionKind} from './MotionTimeline';
import {appearanceOf,equipmentVisual} from './appearance.ts';
export type VisualNumber=CombatNumber&{actionId?:string;guard?:boolean};
export type MotionFeed={actions:MotionEvent[];impacts:Record<string,string>;activities:Record<string,string>};
function attackKind(family:string):MotionKind{return family==='bow'||family==='crossbow'?'shot':'melee';}
export function battleMotion(events:readonly BattleEvent[],actors:readonly (Pick<RenderActor,'id'> & Partial<RenderActor>)[]):MotionFeed{
 const actions:MotionEvent[]=[],impacts:Record<string,string>={},activities:Record<string,string>={},sources=new Map<string,{id:string;at:number}>(),byId=new Map(actors.map(a=>[a.id,a]));
 for(const e of events){
  const id='battle-action:'+e.id,actor=e.actorId,profile=actor?byId.get(actor):undefined,family=equipmentVisual(profile?appearanceOf(profile).mainHand:null,'mainHand').family;
  if(e.kind==='chant-start'&&actor)activities[actor]='chant';
  if(e.kind==='chant-ready'&&actor)activities[actor]='ready';
  if(e.kind==='chant-interrupted'&&e.targetId)delete activities[e.targetId];
  if(e.kind==='meteor'&&actor)delete activities[actor];
  if(['down','death'].includes(e.kind)&&e.targetId)delete activities[e.targetId];
  let kind:MotionKind|undefined;
  if(e.kind==='attack-trigger')kind=attackKind(family);
  else if(e.kind==='meteor')kind='cast';
  else if(e.kind==='potion'||e.kind==='status-cured')kind='drink';
  else if(e.kind==='bandage')kind='bandage';
  else if(e.kind==='mark')kind='mark';
  else if(e.kind==='guard'||e.kind==='guard-cancel')kind='guard';
  else if(e.kind==='loot'||e.kind==='handover')kind='loot';
  if(kind&&actor){actions.push({id,actorId:actor,kind,happenedAt:e.happenedAt,family,cell:e.q!=null&&e.r!=null?{q:e.q,r:e.r}:undefined,meteorId:e.kind==='meteor'?'battle:'+e.id:undefined});sources.set(actor,{id,at:e.happenedAt});}
  if((e.kind==='attack'||e.kind==='potion'||e.kind==='bandage')&&actor){
   const source=sources.get(actor);if(source?.at===e.happenedAt)impacts['number:'+e.id]=source.id;
   else if(e.kind==='attack'){
    // Some action producers emit only a resolved attack. Group same-actor, same-time victims.
    actions.push({id,actorId:actor,kind:attackKind(family),happenedAt:e.happenedAt,family,cell:e.q!=null&&e.r!=null?{q:e.q,r:e.r}:undefined});sources.set(actor,{id,at:e.happenedAt});impacts['number:'+e.id]=id;
   }
  }
 }
 return {actions,impacts,activities};
}
export type SceneMotionEffect={id:string;kind:string;actorId?:string;weapon?:string|null;sceneId:string;q:number;r:number;happenedAt:number;hits?:{targetId:string;q:number;r:number;amount:number}[]};
export function sceneMotion(effects:readonly SceneMotionEffect[]):MotionFeed&{numbers:VisualNumber[]}{
 const actions:MotionEvent[]=[],numbers:VisualNumber[]=[],impacts:Record<string,string>={},activities:Record<string,string>={};
 for(const e of effects){
  if(!e.actorId)continue;
  if(e.kind==='chant-start'){activities[e.actorId]='chant';continue;}
  if(!['attack','meteor','pickup','interact'].includes(e.kind))continue;
  const family=equipmentVisual(e.weapon,'mainHand').family,id='scene-action:'+e.id;
  actions.push({id,actorId:e.actorId,kind:e.kind==='meteor'?'cast':e.kind==='attack'?attackKind(family):e.kind==='pickup'?'pickup':'loot',happenedAt:e.happenedAt,family,cell:{q:e.q,r:e.r},meteorId:e.kind==='meteor'?'scene:'+e.id:undefined});
  for(const hit of e.hits??[]){const key='scene-hit:'+e.id+':'+hit.targetId;impacts[key]=id;numbers.push({id:key,cell:hit,targetId:hit.targetId,amount:hit.amount,heal:false,actionId:id,meteorId:e.kind==='meteor'?'scene:'+e.id:undefined});}
 }
 return {actions,numbers,impacts,activities};
}

export function resultMotion(results:readonly import('../../../shared/protocol').ActionResult[]):MotionEvent[]{
 return results.filter(r=>r.outcome==='success'&&['gather','craft','skin','rest'].includes(r.kind)).map(r=>({id:'result-action:'+r.id,actorId:r.actor,kind:r.kind==='gather'?'pickup':'loot',happenedAt:r.happenedAt}));
}
