type Point = {
    x: number;
    z: number;
};
type Motion = {
    from: Point;
    to: Point;
    at: number;
};
/** Visual interpolation between confirmed snapshots; never predicts a legal move. */
export class ActorMotion {
    private entries = new Map<string, Motion>();
    sync(points: readonly (Point & {
        id: string;
    })[], now: number) {
        const ids = new Set(points.map(p => p.id));
        for (const id of this.entries.keys())
            if (!ids.has(id))
                this.entries.delete(id);
        for (const p of points) {
            const current = this.entries.get(p.id);
            if (current && current.to.x === p.x && current.to.z === p.z)
                continue;
            const previous = this.sample(p.id, now) ?? p;
            const teleport = Math.hypot(previous.x - p.x, previous.z - p.z) > 5;
            this.entries.set(p.id, { from: teleport ? p : previous, to: { x: p.x, z: p.z }, at: now });
        }
    }
    sample(id: string, now: number) {
        const entry = this.entries.get(id);
        if (!entry)
            return;
        const t = Math.max(0, Math.min(1, (now - entry.at) / 130));
        return { x: entry.from.x + (entry.to.x - entry.from.x) * t, z: entry.from.z + (entry.to.z - entry.from.z) * t };
    }
}
