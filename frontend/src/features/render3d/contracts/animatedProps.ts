import type { RenderProp, RenderAnnotation } from './frame';
export const gatherProp = (kind: string) => /wood|tree|forest|stone|rock|ore/.test(kind);
/** Idle resources can be instanced; only an actively gathering cell needs a mutable root. */
export function animatedPropIds(props: readonly RenderProp[], annotations: readonly RenderAnnotation[], now: number) {
    const cells = new Set(annotations.filter(a => a.kind === 'progress' && a.dueAt != null && a.dueAt > now).map(a => `${a.cell.q},${a.cell.r}`));
    return new Set(props.filter(p => gatherProp(p.kind) && cells.has(`${p.cell.q},${p.cell.r}`)).map(p => p.id));
}
