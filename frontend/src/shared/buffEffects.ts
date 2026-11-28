import type {Status} from './status';

/** Presentation counters explicitly retain their units; they are not client-side timers. */
export type BuffIcon='poison'|'guard'|'effect';
export type BuffEffect={id:string;name:string;icon:BuffIcon;count:number;unit:'次'|'点';description:string;paused:boolean;tone:'harmful'|'protective'|'neutral'};
export type GuardState={shieldRaised:boolean;reactionPoints:number};
type StatusPresentation={icon:BuffIcon;tone:BuffEffect['tone']};
const presentations:Readonly<Record<string,StatusPresentation>>={poison:{icon:'poison',tone:'harmful'}};
export function persistentBuffs(statuses:readonly Status[],paused:boolean):BuffEffect[]{
 return statuses.filter(status=>status.remaining>0).map(status=>({id:'status:'+status.code,name:status.name,...(presentations[status.code]??{icon:'effect' as const,tone:'neutral' as const}),count:status.remaining,unit:'次',description:status.description+' 剩余 '+status.remaining+' 次自身行动开始结算。',paused}));
}
export function guardBuffs(guard?:GuardState|null):BuffEffect[]{
 if(!guard?.shieldRaised||guard.reactionPoints<=0)return [];
 return [{id:'combat:guard',name:'格挡',icon:'guard',tone:'protective',count:guard.reactionPoints,unit:'点',paused:false,description:'举盾生效：每次实际减伤消耗1点格挡点；耗尽、取消举盾或本人下次回合开始时移除。'}];
}
