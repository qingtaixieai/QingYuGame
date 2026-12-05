import type { FerryState } from '../../../types';
import { ferryRouteProgress } from '../../../ferryMotion.ts';
import { hexToGround } from '../picking/hex.ts';
export function ferryGroundPoint(ferry: FerryState, now: number) {
    const route = ferry.route;
    if (!route.length)
        return hexToGround(ferry, 'world');
    const index = Math.max(0, route.findIndex(h => h.q === ferry.q && h.r === ferry.r));
    const progress = ferryRouteProgress(ferry, index, route.length, now), low = Math.floor(progress), high = Math.min(route.length - 1, low + 1), fraction = progress - low;
    const a = hexToGround(route[low], 'world'), b = hexToGround(route[high], 'world');
    return { x: a.x + (b.x - a.x) * fraction, z: a.z + (b.z - a.z) * fraction };
}
