export type MotionKind='melee'|'shot'|'cast'|'drink'|'bandage'|'mark'|'guard'|'loot'|'pickup'|'gesture';
export type MotionEvent={id:string;actorId:string;kind:MotionKind;happenedAt:number;cell?:{q:number;r:number};family?:string;meteorId?:string};
export type MotionSample=MotionEvent&{at:number;age:number;duration:number;hitAt:number};
export function clipTiming(kind:MotionKind){return kind==='cast'?{duration:420,hit:760}:kind==='shot'?{duration:340,hit:220}:kind==='melee'?{duration:340,hit:120}:{duration:320,hit:100};}
/** A bounded presentation queue. It never delays backend settlement or input. */
export class MotionTimeline{
 private initialized=false;
 private seen=new Map<string,number>();
 private tracks=new Map<string,MotionSample>();
 feed(events:readonly MotionEvent[],now:number,serverNow:number){
  if(!this.initialized){this.initialized=true;for(const e of events)this.seen.set(e.id,now);return;}
  for(const e of events){
   if(this.seen.has(e.id))continue;this.seen.set(e.id,now);
   if(serverNow-e.happenedAt>2000||e.happenedAt-serverNow>2000)continue;
   let at=now;for(const other of this.tracks.values())if(other.actorId===e.actorId&&other.at+160>at)at=other.at+160;
   const timing=clipTiming(e.kind);this.tracks.set(e.id,{...e,at,age:0,duration:timing.duration,hitAt:at+timing.hit});
  }
  while(this.seen.size>1024)this.seen.delete(this.seen.keys().next().value!);
  for(const [id,t] of this.tracks)if(now>Math.max(t.at+t.duration,t.hitAt)+2000)this.tracks.delete(id);
 }
 sample(now:number):MotionSample[]{return [...this.tracks.values()].filter(t=>now>=t.at&&now<t.at+t.duration).map(t=>({...t,age:now-t.at}));}
 impactAt(id:string){return this.tracks.get(id)?.hitAt;}
 has(id:string){return this.tracks.has(id);}
}

export function projectileProgress(m:Pick<MotionSample,'at'|'hitAt'|'age'>){return Math.max(0,Math.min(1,(m.age-35)/Math.max(1,m.hitAt-m.at-35)));}
