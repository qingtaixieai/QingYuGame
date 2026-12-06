import type {RenderProp,RenderAnnotation} from './frame';
export const gatherProp=(kind:string)=>/wood|tree|forest|stone|rock|ore/.test(kind);
/** A component id distinguishes multiple resources in one cell. Legacy annotations may use cell only. */
export function animatedPropIds(props:readonly RenderProp[],annotations:readonly RenderAnnotation[],now:number){
 const active=annotations.filter(a=>a.kind==='progress'&&a.dueAt!=null&&a.dueAt>now);
 return new Set(props.filter(p=>gatherProp(p.kind)&&active.some(a=>a.targetId?a.targetId===p.id:a.cell.q===p.cell.q&&a.cell.r===p.cell.r)).map(p=>p.id));
}
