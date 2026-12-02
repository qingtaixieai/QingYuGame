import type {ReactNode} from 'react';
import {PlaceActions,PlaceComponents} from '../../PlaceActions';
import {QyButton} from '../../components/QyButton';
import {arrangeInteractions} from '../../cellInteractions';
import {lootInteraction} from '../../shared/lootInteraction';
import type {ChestView,Hex,LootContainer} from '../../types';

type Props={selected:Hex|null;choice:string|null;onChoose:(id:string)=>void;loot:LootContainer[];own?:Hex&{character:{life:string}};me:string;clock:number;connected:boolean;busy:boolean;mode:string;myTurn:boolean;points:number;chestViews?:Record<string,ChestView>;summary:ReactNode;onLoot:(id:string)=>void;onClose:()=>void;children?:ReactNode};
export function BattlePlaceActions({selected,choice,onChoose,loot,own,me,clock,connected,busy,mode,myTurn,points,chestViews,summary,onLoot,onClose,children}:Props){
 const sources=mode==='inspect'&&selected?loot.filter(item=>item.battleQ===selected.q&&item.battleR===selected.r):[];
 const item=sources.find(item=>item.id===choice)??sources[0];
 const state=item?lootInteraction(item,{connected,busy,sameCell:!!own&&own.q===item.battleQ&&own.r===item.battleR,alive:own?.character.life==='alive',clock,me,viewerId:chestViews?.[item.id]?.viewerId,battle:true,myTurn,points}):null;
 const choices=arrangeInteractions(sources.map(item=>({id:item.id,kind:'loot' as const,label:item.name,cell:selected!})));
 return <PlaceActions className="battle-context" title={item?.name??(mode==='inspect'?'查看 / 交互':'选择行动目标')}
  subtitle={state?.hint} onClose={selected?onClose:undefined}
  primary={item&&state?<QyButton disabled={!state.canOpen} onClick={()=>onLoot(item.id)}>{state.label}</QyButton>:undefined}
  choices={<PlaceComponents items={choices} selected={item?.id} onSelect={onChoose}/>}
  progress={!item?<div className="battle-selection" aria-live="polite">{summary}</div>:undefined}>
  {state&&<p>{state.hint}</p>}{children}
 </PlaceActions>;
}
