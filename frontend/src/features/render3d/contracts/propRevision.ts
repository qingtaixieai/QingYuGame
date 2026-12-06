import type { RenderProp } from './frame';
import type { BlockedEdge } from '../../../types';
/** Only visible changes rebuild static instances. Deadlines belong to the clock scheduler. */
export function propRevision(sceneId: string, props: readonly RenderProp[], edges: readonly BlockedEdge[] = []) {
    return JSON.stringify([sceneId, props.map(p => [p.id, p.cell.q, p.cell.r, p.kind, p.label, p.offset?.x, p.offset?.z, p.depleted, p.footprint, p.interactive,p.open]), edges]);
}
