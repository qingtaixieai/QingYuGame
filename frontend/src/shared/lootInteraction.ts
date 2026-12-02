import type {LootContainer} from './protocol';

type Context={connected:boolean;busy:boolean;sameCell:boolean;alive:boolean;clock:number;me:string;viewerId?:string;battle:boolean;myTurn:boolean;points:number};
/** Presentation only: opening is free; taking is still validated by the server. */
export function lootInteraction(item:Pick<LootContainer,'id'|'kind'|'expiresAt'>,context:Context){
 const {connected,busy,sameCell,alive,clock,me,viewerId,battle,myTurn,points}=context;
 const reason=!connected?'连接已断开':!alive?'当前无法互动':!sameCell?'需移动到此格'
  :item.expiresAt!=null&&item.expiresAt<=clock?'已到期消失'
  :item.kind==='chest'&&viewerId&&viewerId!==me?'有人正在查看，请稍后再试':busy?'正在处理…':'';
 const taking=!myTurn?'等待本人回合拿取':points<2?`拿取需 2 点，当前 ${points} 点`:'可拿取 · 消耗 2 点';
 return {canOpen:!reason,hint:reason||(battle?`查看免费 · ${taking}`:'当前格 · 可查看'),label:item.kind==='chest'?'打开货箱':'查看遗留物'};
}
