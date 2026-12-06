import {hexToGround,type GridLayout} from '../picking/hex.ts';
/** Visual footing inside a world tile, keeping settlement markers from hiding the actor. */
export function actorPoint(actor:{q:number;r:number},layout:GridLayout,props:readonly {cell:{q:number;r:number};kind:string}[]){
 const p=hexToGround(actor,layout);
 if(layout==='world'&&props.some(v=>v.cell.q===actor.q&&v.cell.r===actor.r&&['town','city','village','ruin','building'].includes(v.kind)))p.z+=.78;
 return p;
}
