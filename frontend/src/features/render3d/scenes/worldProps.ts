import type { World, ResourceNode } from '../../../types';
import type { RenderProp } from '../contracts/frame';
/** Pure presentation. Stable variation does not mutate the saved map or create resources. */
export function worldProps(world: Pick<World, 'seed' | 'tiles'>, resources: readonly ResourceNode[], now: number): RenderProp[] {
    const reserved = new Set(resources.map(r => `${r.q},${r.r}`));
    const result: RenderProp[] = [];
    for (const tile of world.tiles) {
        const id = `tile:${tile.q},${tile.r}`, seed = Math.abs(Math.imul(tile.q + world.seed, 73856093) ^ Math.imul(tile.r, 19349663));
        if (tile.place) {
            result.push({ id, cell: tile, kind: tile.place.type, label: tile.place.name });
            continue;
        }
        if (reserved.has(`${tile.q},${tile.r}`))
            continue;
        if (tile.terrain === 'forest')
            for (let i = 0; i < 2 + (seed % 2); i++)
                result.push({ id: id + ':' + i, cell: tile, kind: 'tree', offset: { x: (i % 2 ? 1 : -1) * .28, z: (i - 1) * .3 } });
        else if (tile.terrain === 'mountain' || tile.terrain === 'hill' || tile.terrain === 'bridge')
            result.push({ id, cell: tile, kind: tile.terrain });
        else if ((tile.terrain === 'plain' || tile.terrain === 'beach') && seed % 7 === 0 && !tile.road)
            result.push({ id, cell: tile, kind: seed % 2 ? 'flowers' : 'pebble', offset: { x: .25, z: -.2 } });
    }
    for (const resource of resources)
        result.push({ id: resource.id, cell: resource, kind: resource.kind, depleted: resource.readyAt > now, readyAt: resource.readyAt });
    return result;
}
