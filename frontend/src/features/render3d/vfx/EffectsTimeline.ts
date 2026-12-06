import type { RenderEffects } from '../contracts/effects';
import type { VisualNumber } from '../animation/AnimationEvents';
import { MotionTimeline } from '../animation/MotionTimeline.ts';
import { METEOR_FALL_MS, METEOR_END_MS, HIT_FLASH_MS, COMBAT_NUMBER_MS, PENDING_IMPACT_MS } from '../../battle/vfx/timing.ts';
import { exitRingOffset } from '../../battle/vfx/exitRing.ts';
type Meteor = {
    id: string;
    cell: {
        q: number;
        r: number;
    };
    at: number;
};
/** Stateful presentation clock, deliberately independent of GL, DOM and game settlement. */
export class EffectsTimeline {
    private motion=new MotionTimeline();
    private seen = new Map<string, number>();
    private live = new Set<string>();
    private meteors = new Map<string, Meteor>();
    private landed = new Map<string, number>();
    private pending = new Map<string, {
        event: VisualNumber;
        at: number;
    }>();
    private numbers = new Map<string, {
        event: VisualNumber;
        at: number;
    }>();
    private flashes = new Map<string, number>();
    feed(feed: RenderEffects, now: number) {
        this.motion.feed(feed.actions??[],now,feed.clock??Date.now());
        this.live = new Set([...(feed.meteors ?? []).map(e => 'm:' + e.id), ...(feed.numbers ?? []).map(e => 'n:' + e.id)]);
        for (const event of feed.meteors ?? []) {
            const key = 'm:' + event.id;
            const action=feed.actions?.find(a=>a.meteorId===event.id);
            if (!this.seen.has(key)&&(!action||this.motion.has(action.id)))
                this.meteors.set(event.id, { ...event, at: now });
            this.seen.set(key, now);
        }
        for (const event of feed.numbers ?? []) {
            const key = 'n:' + event.id;
            if (!this.seen.has(key)&&(!event.actionId||this.motion.has(event.actionId)))
                this.pending.set(event.id, { event, at: now });
            this.seen.set(key, now);
        }
        for (const [id, at] of this.seen)
            if (!this.live.has(id) && now - at > 10000)
                this.seen.delete(id);
    }
    impactAt(id:string){return this.motion.impactAt(id);}
    actions(now:number){return this.motion.sample(now);}
    sample(now: number, reduced = false) {
        for (const [id, event] of this.meteors) {
            const age = now - event.at;
            if (reduced || age >= METEOR_FALL_MS)
                this.landed.set(id, now);
            if (age >= METEOR_END_MS)
                this.meteors.delete(id);
        }
        for (const [id, item] of this.pending) {
            if (now - item.at > PENDING_IMPACT_MS) {
                this.pending.delete(id);
                continue;
            }
            if (item.event.meteorId && !this.landed.has(item.event.meteorId))
                continue;
            if(!reduced&&item.event.actionId&&now<(this.motion.impactAt(item.event.actionId)??0))continue;
            this.numbers.set(id, { event: item.event, at: now });
            this.pending.delete(id);
            if (!item.event.heal && item.event.amount > 0 && item.event.targetId)
                this.flashes.set(item.event.targetId, now);
        }
        for (const [id, item] of this.numbers)
            if (now - item.at >= COMBAT_NUMBER_MS)
                this.numbers.delete(id);
        for (const [id, at] of this.flashes)
            if (now - at >= HIT_FLASH_MS)
                this.flashes.delete(id);
        for (const [id, at] of this.landed)
            if (!this.live.has('m:' + id) && now - at > 10000)
                this.landed.delete(id);
        return { meteors: [...this.meteors.values()].map(e => ({ ...e, age: now - e.at, fall: reduced ? 1 : Math.max(0, Math.min(1, (now - e.at) / METEOR_FALL_MS)) })), numbers: [...this.numbers.values()].map(e => ({ ...e.event, age: now - e.at })), flashes: [...this.flashes].map(([id, at]) => ({ id, age: now - at, opacity: .65 * (1 - (now - at) / HIT_FLASH_MS) })) };
    }
}
export function retreatPose(age: number, index: number, closing: boolean, reduced: boolean) {
    const state = exitRingOffset(age, index, reduced);
    return { y: -(closing ? 24 - state.lift : state.lift) / 36, opacity: .25 * (closing ? state.lift / 24 : state.alpha) };
}
