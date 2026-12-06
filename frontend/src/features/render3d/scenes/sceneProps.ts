import type { RenderProp } from '../contracts/frame';
type Hex = {
    q: number;
    r: number;
};
type Cell = Hex & {
    terrain: string;
    walkable: boolean;
    art?: string;
};
type Input = {
    level: number;
    cells: readonly Cell[];
    doors: readonly {
        id: string;
        cell: Hex;
        name: string;
        open: boolean;
    }[];
    objects: readonly (Hex & {
        id: string;
        code: string;
        depleted: boolean;
    })[];
    loot: readonly {
        id: string;
        name: string;
        kind: string;
        battleQ: number | null;
        battleR: number | null;
    }[];
    interactions?: readonly {
        id: string;
        offset: {
            x: number;
            y: number;
        };
    }[];
    entry?: Hex;
    chestViews?:Record<string,unknown>;
};
const key = (h: Hex) => `${h.q},${h.r}`;
const neighbors = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const distance = (a: Hex, b: Hex) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
/** Shared town/interior assembly, grounded in existing server-authored cells. */
export function sceneProps(input: Input): RenderProp[] {
    const { cells, doors, objects, loot, level } = input, result: RenderProp[] = [];
    const building = new Map(cells.filter(c => !c.walkable && c.terrain === 'building').map(c => [key(c), c])), visited = new Set<string>();
    const radius = cells.reduce((r, c) => Math.max(r, distance(c, { q: 0, r: 0 })), 0);
    for (const cell of building.values()) {
        if (visited.has(key(cell)))
            continue;
        const cluster: Cell[] = [cell];
        visited.add(key(cell));
        for (let i = 0; i < cluster.length; i++)
            for (const [q, r] of neighbors) {
                const next = building.get(key({ q: cluster[i].q + q, r: cluster[i].r + r }));
                if (next && !visited.has(key(next))) {
                    visited.add(key(next));
                    cluster.push(next);
                }
            }
        if (cluster.length > 16 && cluster.some(c => distance(c, { q: 0, r: 0 }) >= radius - 1)) {
            for (const c of cluster)
                result.push({ id: 'cell:' + key(c), cell: c, kind: 'wall' });
            continue;
        }
        const door = doors.map(d => ({ door: d, distance: Math.min(...cluster.map(c => distance(c, d.cell))) })).sort((a, b) => a.distance - b.distance)[0];
        result.push({ id: 'building:' + key(cell), cell, kind: 'building-cluster', footprint: cluster.map(c => ({ q: c.q, r: c.r })), label: door && door.distance <= 2 ? door.door.name.split('·').at(-1)?.trim() : undefined });
    }
    for (const cell of cells) {
        if (!cell.walkable && ['wall', 'bed', 'shelf', 'furniture', 'inn-counter'].includes(cell.terrain))
            result.push({ id: 'cell:' + key(cell), cell, kind: cell.terrain });
        else if (cell.art === 'plaza-mark')
            result.push({ id: 'plaza:' + key(cell), cell, kind: cell.walkable ? 'plaza-inlay' : 'well' });
    }
    if (level === 3) {
        const rug = cells.find(c => c.art === 'lounge-rug' && c.q === -2 && c.r === 1) ?? cells.find(c => c.art === 'lounge-rug');
        if (rug)
            result.push({ id: 'lounge-rug', cell: rug, kind: 'rug' });
    }
    if (level === 2 && doors.length && input.entry)
        result.push({ id: 'town-gate', cell: input.entry, kind: 'town-gate', label: '城门' });
    if (level === 2) {
        const reserved = new Set([...doors.map(d => key(d.cell)), ...objects.map(key)]);
        for (const cell of cells) {
            if (reserved.has(key(cell)))
                continue;
            const seed = Math.abs(cell.q * 73856093 ^ cell.r * 19349663);
            if (cell.terrain === 'forest')
                result.push({ id: 'forest:' + key(cell), cell, kind: 'tree', offset: { x: .32, z: -.25 } });
            else if (cell.walkable && cell.terrain === 'grass' && seed % 9 === 0)
                result.push({ id: 'flowers:' + key(cell), cell, kind: 'flowers', offset: { x: .25, z: .15 } });
        }
    }
    for (const door of doors)
        result.push({ id: door.id, cell: door.cell, kind: door.open ? 'doorway' : 'doorway-closed',open:door.open, label: level === 3 ? '返回街道' : door.name.split('·').at(-1)?.trim() });
    const offsets = new Map(input.interactions?.map(i => [i.id, { x: i.offset.x / 36, z: i.offset.y / 36 }]));
    for (const object of objects)
        result.push({ id: object.id, cell: object, kind: object.code, depleted: object.depleted, offset: offsets.get(object.id), interactive: true });
    for (const item of loot)
        if (item.battleQ != null && item.battleR != null)
            result.push({ id: item.id, cell: { q: item.battleQ, r: item.battleR }, kind: item.kind,open:!!input.chestViews?.[item.id], label: item.name, offset: offsets.get(item.id) });
    return result;
}
