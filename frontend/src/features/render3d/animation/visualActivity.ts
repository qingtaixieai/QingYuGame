import type {VisualAction} from '../../../shared/protocol';
/** Continuous poses follow authoritative tasks; private recipes never enter this view. */
export function visualActivity(task?:VisualAction):string|undefined{
 if(!task)return;
 if(task.kind==='gather')return task.code==='wood'?'chop':task.code==='stone'?'mine':'pickup';
 return ['craft','skin','rest'].includes(task.kind)?task.kind:undefined;
}
