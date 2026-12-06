import {battleMotion} from './features/render3d/animation/AnimationEvents';
import {ModelPreview} from './features/render3d/previews/ModelPreview';
import type {LootContainer} from './types';
import {SceneCanvas,scenePoint as xy,type DrawScene} from './SceneCanvas';
import type {RenderFrame} from './features/render3d/contracts/frame';
import {edgeKey} from './sceneGeometry';
import {battleCells,drawBattleGround,drawBattleHighlights,drawBattleOverlay,drawSharedWithdrawal,matches} from './battleScene';
import {QyChoice} from './components/QyControls';
import {arrangeInteractions,paintInteractionPins} from './cellInteractions';
import {BattlePlaceActions} from './features/battle/BattlePlaceActions';
import './combatLog.css';
import {MapTools} from './MapTools';
import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {SkipForward,LogOut,LocateFixed,Plus,Minus,Maximize,X,ShieldOff,PackageOpen,MousePointer2} from 'lucide-react';
import {BattleInventory} from './BattleInventory';
import {combatNumbers} from './features/battle/vfx/combatNumbers';
import {Hotbar} from './Hotbar';
import {itemSupported,targetReason} from './battleInventoryRules';
import {attackCells,hexDistance,retainsAttack} from './combatRules';
import {api} from './api';
import {groundColor,sceneKey} from './sceneGeometry';
import type {BattleState,Hex,Item} from './types';
const distance=(a:Hex,b:Hex)=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r));
const sides=(h:Hex,r:number)=>[h.q,h.q+h.r,h.r,-h.q,-h.q-h.r,-h.r].flatMap((n,i)=>n===r?[i]:[]);
function tiles(radius:number){const result:Hex[]=[];for(let r=-radius;r<=radius;r++)for(let q=-radius;q<=radius;q++)if(distance({q:0,r:0},{q,r})<=radius)result.push({q,r});return result;}
function Sprite({color='#b87855',monster=false,species=null}:{color?:string;monster?:boolean;species?:string|null}){if(monster&&species==='archer')return <g shapeRendering="crispEdges"><ellipse cy="14" rx="16" ry="5" fill="#384636" opacity=".3"/><path d="M-10-10h20v22h-20M-8 11h6v7h-6M3 11h6v7H3" fill="#3e6670"/><path d="M-8-25H8v15H-8" fill="#dfc69b"/><path d="M-11-30h22v8h-22M-11-24h5v12h-5" fill="#53624a"/><path d="M-5-19h2v3h-2M3-19h2v3H3" fill="#344438"/><path d="M14-20l6 8v17l-6 8M14-20v33" stroke="#b78c51" strokeWidth="3" fill="none"/><path d="M-5 0h28M20-3l4 3-4 3" stroke="#dfe4cc" strokeWidth="2" fill="none"/></g>;if(monster)return species==='claw'?<g shapeRendering="crispEdges"><ellipse cy="14" rx="16" ry="5" fill="#384636" opacity=".3"/><rect x="-13" y="-8" width="26" height="15" fill="#5c6b3d"/><rect x="-8" y="-4" width="16" height="10" fill="#77854e"/><rect x="-16" y="-9" width="6" height="10" fill="#4c5934"/><rect x="10" y="-9" width="6" height="10" fill="#4c5934"/><rect x="-15" y="-8" width="4" height="2" fill="#8fa35c"/><rect x="11" y="-6" width="3" height="2" fill="#8fa35c"/><rect x="-18" y="-8" width="5" height="16" fill="#4c5934"/><rect x="13" y="-8" width="5" height="16" fill="#4c5934"/><rect x="-11" y="6" width="8" height="9" fill="#3f4a30"/><rect x="3" y="6" width="8" height="9" fill="#3f4a30"/><rect x="-13" y="13" width="11" height="3" fill="#2f3826"/><rect x="2" y="13" width="11" height="3" fill="#2f3826"/><rect x="-18" y="7" width="2" height="5" fill="#ede1bc"/><rect x="-16" y="7" width="2" height="5" fill="#ede1bc"/><rect x="-14" y="7" width="2" height="5" fill="#ede1bc"/><rect x="12" y="7" width="2" height="5" fill="#ede1bc"/><rect x="14" y="7" width="2" height="5" fill="#ede1bc"/><rect x="16" y="7" width="2" height="5" fill="#ede1bc"/><rect x="-7" y="-19" width="14" height="10" fill="#6c7a48"/><rect x="-9" y="-23" width="4" height="5" fill="#4c5934"/><rect x="5" y="-23" width="4" height="5" fill="#4c5934"/><rect x="-5" y="-16" width="3" height="3" fill="#ffce69"/><rect x="2" y="-16" width="3" height="3" fill="#ffce69"/><rect x="-5" y="-11" width="10" height="2" fill="#3a2a22"/><rect x="-4" y="-10" width="2" height="3" fill="#ede1bc"/><rect x="2" y="-10" width="2" height="3" fill="#ede1bc"/></g>:<g shapeRendering="crispEdges"><ellipse cy="13" rx="18" ry="5" fill="#384636" opacity=".3"/><path d="M-13-10h26v23h-26M-18-8h7v18h-7M11-8h7v18h-7" fill="#a83c34"/><path d="M-10-26h20v18h-20" fill="#c96a56"/><path d="M-14-33h6v12h-6M8-33h6v12H8" fill="#ede1bc"/><path d="M-6-21h4v4h-4M3-21h4v4H3" fill="#ffce69"/><path d="M-11 10h8v7h-8M3 10h8v7H3" fill="#4a3a31"/></g>;return <g shapeRendering="crispEdges"><ellipse cy="13" rx="15" ry="5" fill="#253b38" opacity=".23"/><path d="M-10-9h20v22H-10z" fill="#34483f"/><path d="M-9-8h18v17H-9z" fill={color}/><path d="M-6-7h4V6h-4z" fill="#ffffff" opacity=".25"/><path d="M-9 8h7v8h-7zm12 0h7v8H3z" fill="#394039"/><path d="M-8-25H8v18H-8z" fill="#efd4a4"/><path d="M-9-27H8v5H-9zM-11-23h6v9h-6zM5-23h5v5H5z" fill="#67513d"/><path d="M-3-18h2v3h-2zm7 0h2v3H4z" fill="#3b4037"/><path d="M-13-6h5v11h-5z" fill="#efd4a4"/><path d="M12-14h3v21h-3z" fill="#e9e8cb"/><path d="M9 4h9v3H9z" fill="#a58a51"/><path d="M-8 3H8v3H-8z" fill="#795c3d"/></g>;}
export type SceneBattleControls={drawHighlights:DrawScene;drawOverlay:DrawScene;onSelect:(h:Hex)=>void;onHover:(h:Hex|null)=>void;canSelect:(h:Hex)=>boolean;selectionMode:string;renderFrame:RenderFrame};
export type SceneBattleMap={setControls:(controls:SceneBattleControls|null)=>void;locate:(h:Hex)=>void;zoom:(factor:number)=>void;fit:()=>void};
export type BattleViewProps={chestViews?:Record<string,import('./types').ChestView>;loot:LootContainer[];onLoot:(id?:string)=>void;battle:Extract<BattleState,{active:true}>;me:string;items:Item[];revision:number;connected:boolean;clock:number;onChanged:()=>Promise<void>;onMessage:(message:string)=>void;sharedMap?:SceneBattleMap};
export const BattleView=memo(function BattleView({chestViews,loot,onLoot,battle,me,items,revision,connected,clock,onChanged,onMessage,sharedMap}:BattleViewProps){
 const [entering,setEntering]=useState(true);
 useEffect(()=>{const timer=setTimeout(()=>setEntering(false),280);return()=>clearTimeout(timer);},[]);
 const [inspected,setInspected]=useState<string|null>(null),[highlightIntent,setHighlightIntent]=useState<string|null>(null);
 const [hover,setHover]=useState<Hex|null>(null);
 const [inventoryOpen,setInventoryOpen]=useState(false);
 const [inventoryTab,setInventoryTab]=useState<'equipment'|'items'>('equipment');
 const [targetItemCode,setTargetItemCode]=useState<string|null>(null),[lastItemCode,setLastItemCode]=useState<string|null>(null);
 const commandPending=useRef(false),itemTurn=useRef(''),returnToInventory=useRef(false);
 const [mode,setMode]=useState('inspect');
 const [lootChoice,setLootChoice]=useState<string|null>(null);
 const lootPins=useMemo(()=>arrangeInteractions(loot.flatMap(item=>item.battleQ==null||item.battleR==null?[]:[{id:item.id,kind:'loot' as const,label:item.name,cell:{q:item.battleQ,r:item.battleR}}])),[loot]);
 const [selected,setSelected]=useState<Hex|null>(null),[movePreview,setMovePreview]=useState<Hex|null>(null),[busy,setBusy]=useState(false),[zoom,setZoom]=useState(()=>window.matchMedia('(max-height:600px) and (orientation:landscape)').matches?(battle.sceneLevel===3?1.05:1.7):1),[center,setCenter]=useState({x:0,y:0});
 const activeLootId=loot.filter(item=>selected&&item.battleQ===selected.q&&item.battleR===selected.r).find(item=>item.id===lootChoice)?.id??loot.find(item=>selected&&item.battleQ===selected.q&&item.battleR===selected.r)?.id??null;
 const board=useRef<HTMLDivElement>(null);
 const own=battle.actors.find(a=>a.accountId===me),current=battle.actors.find(a=>a.accountId===battle.turnAccountId);
 const target=selected?battle.actors.find(a=>a.q===selected.q&&a.r===selected.r):undefined;
 const myTurn=battle.turnAccountId===me&&!!own&&own.entryRound<=battle.round;
 const reachable=useMemo(()=>{
   const out=new Map<string,Hex[]>();if(!own||!myTurn)return out;
   const walls=new Set(battle.blockedEdges?.map(e=>edgeKey(e.from,e.to)));
   const occupied=new Set(battle.actors.filter(a=>a.accountId!==me).map(a=>`${a.q},${a.r}`));
   const terrain=battle.cells?new Set(battle.cells.filter(c=>c.walkable).map(sceneKey)):null;
   const queue:Hex[]=[own];out.set(`${own.q},${own.r}`,[]);
   for(let i=0;i<queue.length;i++){const from=queue[i],path=out.get(`${from.q},${from.r}`)!;if(path.length>=battle.turnPoints)continue;
     for(const [dq,dr] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){const next={q:from.q+dq,r:from.r+dr},k=`${next.q},${next.r}`;
       if(distance({q:0,r:0},next)<=battle.radius&&(!terrain||terrain.has(k))&&!occupied.has(k)&&!walls.has(edgeKey(from,next))&&!out.has(k)){out.set(k,[...path,next]);queue.push(next);}}
   }out.delete(`${own.q},${own.r}`);return out;
 },[battle.actors,battle.turnPoints,battle.radius,battle.cells,battle.blockedEdges,myTurn,me]);
 useEffect(()=>{setMode('inspect');setSelected(null);setMovePreview(null);},[battle.turnAccountId,battle.round]);
 useEffect(()=>{if(movePreview&&!reachable.has(`${movePreview.q},${movePreview.r}`)){setMovePreview(null);setSelected(null);}},[movePreview,reachable]);
 const [visual,setVisual]=useState<Record<string,Hex>>(()=>Object.fromEntries(battle.actors.map(a=>[a.accountId,a])));
 const paths=useRef(new Map<string,Hex[]>()),seenEvent=useRef(Math.max(0,...battle.events.map(e=>e.id)));
 useEffect(()=>{
   const fresh=battle.events.filter(e=>e.id>seenEvent.current);seenEvent.current=Math.max(seenEvent.current,...battle.events.map(e=>e.id));
   for(const a of battle.actors){const steps=fresh.filter(e=>e.kind==='move'&&e.actorId===a.accountId).map(e=>({q:e.q!,r:e.r!}));if(steps.length)paths.current.set(a.accountId,[...(paths.current.get(a.accountId)||[]),...steps]);else if(!paths.current.has(a.accountId))setVisual(v=>matches(v[a.accountId]??null,a)?v:{...v,[a.accountId]:a});}
 },[battle.actors,battle.events]);
 useEffect(()=>{const timer=setInterval(()=>{for(const [id,path] of paths.current){const next=path.shift();if(next)setVisual(v=>({...v,[id]:next}));if(!path.length)paths.current.delete(id);}},110);return()=>clearInterval(timer);},[]);
 const enabled=connected&&myTurn&&!busy&&own?.character.life==='alive';
 const targetItem=items.find(i=>i.code===targetItemCode&&i.quantity>0);
 function cancelItemTarget(){if(commandPending.current)return;setTargetItemCode(null);setMode('inspect');setSelected(null);setInventoryTab('items');setInventoryOpen(returnToInventory.current);}
 useEffect(()=>{if(!targetItemCode||commandPending.current)return;const reason=!connected?'连接中断，已取消道具选取':!myTurn||itemTurn.current!==`${battle.round}:${battle.turnAccountId}`?'回合已结束，已取消道具选取':own?.character.life!=='alive'?'当前无法行动':!targetItem?'道具已耗尽':battle.turnPoints<targetItem.attack_cost?'行动点不足':'';if(reason){setTargetItemCode(null);setMode('inspect');setSelected(null);setInventoryTab('items');setInventoryOpen(returnToInventory.current);onMessage(reason);}},[targetItemCode,targetItem,connected,myTurn,own?.character.life,battle.turnPoints,battle.round,battle.turnAccountId,busy,onMessage]);
 useEffect(()=>{if(!targetItemCode)return;const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();cancelItemTarget();}};window.addEventListener('keydown',cancel);return()=>window.removeEventListener('keydown',cancel);},[targetItemCode]);
 useEffect(()=>{if(mode==='inspect'||targetItemCode)return;const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!commandPending.current){e.preventDefault();setMode('inspect');setMovePreview(null);setSelected(null);}};window.addEventListener('keydown',cancel);return()=>window.removeEventListener('keydown',cancel);},[mode,targetItemCode]);
 const weapon=own?.weapon;
 const canAttack=!!own?.actions.includes('attack');
 useEffect(()=>{setMode('inspect');setMovePreview(null);setSelected(null);},[own?.character.weapon,own?.character.offhand]);
 const selectable=useCallback((h:Hex)=>{
   if(!canAttack||!own||!weapon)return false;
   const shape=attackCells(weapon,own,h);
   return shape.length>0&&shape.every(c=>hexDistance({q:0,r:0},c)<=battle.radius);
 },[canAttack,own,weapon,battle.radius]);
 const sharedOption=battle.actionOptions?.find(o=>o.definition.id===mode);
 const sharedCell=useCallback((h:Hex)=>!!sharedOption&&(sharedOption.cells.some(c=>c.q===h.q&&c.r===h.r)||battle.actors.some(a=>a.q===h.q&&a.r===h.r&&sharedOption.targets.includes(a.accountId))),[sharedOption,battle.actors]);
 const pendingAttack=battle.intents.find(i=>i.attackerId===me);
 const previewPath=movePreview?reachable.get(`${movePreview.q},${movePreview.r}`):undefined;
 const exitSides=useCallback((h:Hex)=>battle.exitCells?.find(c=>matches(c.hex,h))?.directions??(battle.exitCells?[]:[...(battle.sceneLevel===3?[]:sides(h,battle.radius)),...battle.edges.filter(e=>e.cell?.q===h.q&&e.cell?.r===h.r).map(e=>e.direction)]),[battle.exitCells,battle.sceneLevel,battle.radius,battle.edges]);
 const ownEdges=own?exitSides(own):[];
 const choosingWithdrawal=mode==='withdraw'||mode==='force-withdraw'||(mode==='inspect'&&!!own&&matches(selected,own));
 const notice=[...battle.events].reverse().find(e=>clock-e.happenedAt<5000&&['withdraw-interrupted','withdraw-blocked','attack','miss'].includes(e.kind));
 const noticeText=notice?(notice.kind==='withdraw-interrupted'?`${battle.actors.find(a=>a.accountId===notice.actorId)?.username||'旅人'} 的撤离被攻击打断`:notice.kind==='withdraw-blocked'?'目的地暂时无法进入，撤离已取消':notice.kind==='miss'?'预设攻击落空':'攻击已执行'):'';
 const seconds=Math.max(0,Math.ceil((battle.turnDeadline-clock)/1000));
 const span=Math.max(630,battle.radius*130+110);
 async function command(path:string,body:object){if(path==='potion'||path==='throw-stone'||path==='antidote'){body={...body,actionId:path};path='action';}if(commandPending.current)return;commandPending.current=true;setBusy(true);try{if(path==='rescue')await api('/character/action',{action:'rescue',...body});else await api('/battle/'+path,path==='equipment'||path==='bandage'?body:{battleId:battle.id,...body});await onChanged();return true;}catch(e){setSelected(null);setMovePreview(null);onMessage((e as Error).message);await onChanged().catch(()=>{});return false;}finally{commandPending.current=false;setBusy(false);}}
 function useItem(item:Item){if(!enabled||!own||!itemSupported(item)||battle.turnPoints<item.attack_cost)return;setLastItemCode(item.code);if(item.target_mode==='self'){const reason=targetReason(item,own,own);if(reason){onMessage(reason);return;}void command(item.use_action!,{targetId:own.accountId}).then(ok=>{if(ok)setInventoryOpen(false);});return;}setInventoryOpen(false);itemTurn.current=`${battle.round}:${battle.turnAccountId}`;setTargetItemCode(item.code);setMode('item');setSelected(null);setMovePreview(null);if(sharedMap)sharedMap.locate(own);else setCenter(xy(own));}
 function choose(h:Hex){
   if(mode==='inspect')setHighlightIntent(null);
   if(mode==='item'&&targetItem&&own){if(!enabled||commandPending.current)return;const patient=battle.actors.find(a=>a.q===h.q&&a.r===h.r);const reason=targetReason(targetItem,own,patient);if(reason){onMessage(reason);return;}void command(targetItem.use_action!,{targetId:patient!.accountId}).then(ok=>{if(ok){setTargetItemCode(null);setMode('inspect');setSelected(null);}});return;}
   if(sharedOption){if(!enabled)return;const person=battle.actors.find(a=>a.q===h.q&&a.r===h.r);if(sharedOption.disabledReason){onMessage(sharedOption.disabledReason);return;}if(!sharedCell(h)){onMessage('请选择高亮范围内的有效目标');return;}void command('action',{actionId:mode,targetId:person?.accountId,q:h.q,r:h.r}).then(ok=>{if(ok)setMode('inspect');});return;}
   if(mode==='move'){
     if(movePreview){
       if(enabled&&movePreview.q===h.q&&movePreview.r===h.r&&reachable.has(`${h.q},${h.r}`)){
         setMovePreview(null);setSelected(h);void command('step',h);
       }else{setMovePreview(null);setSelected(null);}
       return;
     }
     setSelected(h);
     if(enabled&&reachable.has(`${h.q},${h.r}`))setMovePreview(h);
     return;
   }
   setSelected(h);
   if(!enabled)return;
   if(mode==='rescue'&&own){const patient=battle.actors.find(a=>a.q===h.q&&a.r===h.r);if(patient?.character.life==='down'&&patient.character.kind==='player'&&distance(own,patient)===1)void command('rescue',{targetId:patient.accountId}).then(ok=>{if(ok)setMode('inspect');});}
   if(mode==='attack'&&own&&selectable(h)&&battle.turnPoints>=own.weapon.cost){void command('attack',h).then(ok=>{if(ok)setMode('inspect');});}
 }
 const moveTriggers=!!pendingAttack&&pendingAttack.kind!=='aim'&&!!previewPath&&previewPath.some(h=>!retainsAttack(pendingAttack,h));
 function locate(h:Hex){
   setSelected(h);
   if(sharedMap){sharedMap.locate(h);return;}
   setCenter(xy(h));setZoom(1.5);
 }
 function changeZoom(factor:number){
   if(sharedMap){sharedMap.zoom(factor);return;}
   setZoom(z=>factor>1?Math.min(2.8,z*factor):Math.max(.65,z*factor));
 }
 function fit(){
   if(sharedMap){sharedMap.fit();return;}
   setCenter({x:0,y:0});setZoom(.8);
 }
 const cells=useMemo(()=>battleCells(battle),[battle.cells,battle.radius]);
 const ground=useCallback((layer:Parameters<typeof drawBattleGround>[0])=>drawBattleGround(layer,battle,cells,exitSides),
   [cells,battle.edges,battle.sceneId,battle.sceneLevel,battle.blockedEdges,battle.radius,battle.worldQ,battle.worldR]);
 const shared=!!sharedMap;
 const highlightHover=mode==='attack'||mode==='aim'?hover:null;
 const highlights=useCallback<DrawScene>(layer=>{
   if(shared&&choosingWithdrawal)drawSharedWithdrawal(layer,battle,cells,exitSides);
   const marks:Parameters<typeof drawBattleHighlights>[1]['marks']=[];
   for(const cell of cells){
     const path=mode==='move'?reachable.get(`${cell.q},${cell.r}`):null;
     if(path)marks.push({cell,color:0xffffe0,alpha:.07+.28*path.length/Math.max(1,battle.turnPoints)});
     if(mode==='attack'&&enabled&&selectable(cell))marks.push({cell,color:0xe7a766,alpha:.24});
     if(mode==='item'&&targetItem&&own&&distance(own,cell)<=(targetItem.use_range??0)){
       const reason=targetReason(targetItem,own,battle.actors.find(a=>matches(a,cell)));
       marks.push({cell,color:reason?0xb2a190:0x77d3b7,alpha:.25});
     }
     if(sharedOption&&sharedCell(cell))marks.push({cell,color:0x77d3b7,alpha:.25});
   }
   for(const intent of battle.intents)for(const cell of intent.cells)
     marks.push({cell,color:intent.attackerId===highlightIntent&&mode==='inspect'?0xffe493:intent.kind==='aim'?0xe98453:0xe34c42,alpha:.25,width:3});
   if(mode==='attack'&&highlightHover&&own&&weapon&&selectable(highlightHover))
     for(const cell of attackCells(weapon,own,highlightHover))marks.push({cell,color:0xffa07b,alpha:.38});
   if(mode==='aim'&&highlightHover&&sharedCell(highlightHover))
     for(const cell of cells.filter(h=>distance(h,highlightHover)<=1))marks.push({cell,color:0xe98453,alpha:.3});
   drawBattleHighlights(layer,{intents:battle.intents,marks,route:previewPath,own,selected});
 },[shared,choosingWithdrawal,battle,cells,exitSides,mode,reachable,enabled,selectable,targetItem,own,sharedOption,sharedCell,highlightIntent,highlightHover,weapon,previewPath,selected]);
 const moving=mode==='move';
 const overlay=useCallback<DrawScene>(layer=>{
   drawBattleOverlay(layer,{actors:battle.actors,relations:battle.relations,visual,loot,me,moving,shared});
   if(mode==='inspect')paintInteractionPins(layer,lootPins,xy,activeLootId);
 },[battle.actors,battle.relations,visual,loot,me,moving,shared,mode,lootPins,activeLootId]);
 const canSelect=useCallback((h:Hex)=>{
   if(!cells.some(cell=>matches(cell,h)))return false;
   if(mode==='inspect')return true;
   if(!enabled)return false;
   const target=battle.actors.find(actor=>matches(actor,h));
   if(mode==='move')return reachable.has(sceneKey(h));
   if(mode==='item')return !!own&&!!targetItem&&!targetReason(targetItem,own,target);
   if(mode==='rescue')return !!own&&!!target&&target.character.kind==='player'&&target.character.life==='down'&&distance(own,target)===1;
   if(mode==='attack')return selectable(h);
   return !!sharedOption&&!sharedOption.disabledReason&&sharedCell(h);
 },[cells,mode,enabled,battle.actors,reachable,own,targetItem,selectable,sharedOption,sharedCell]);
 const effectsClock=useRef(clock);effectsClock.current=clock;
 const numbers=useMemo(()=>combatNumbers(battle.events,effectsClock.current,battle.actors),[battle.events,battle.actors]);
 const meteors=useMemo(()=>battle.events.flatMap(e=>e.kind==='meteor'&&e.q!=null&&e.r!=null&&effectsClock.current-e.happenedAt<=1800
   ?[{id:'battle:'+e.id,cell:{q:e.q,r:e.r}}]:[]),[battle.events]);
 const chooseRef=useRef(choose);chooseRef.current=choose;
 const onSelect=useCallback((h:Hex)=>{if(cells.some(c=>matches(c,h)))chooseRef.current(h);},[cells]);
 const onHover=useCallback((h:Hex|null)=>setHover(old=>h&&matches(old,h)?old:h),[]);
 const motion=useMemo(()=>battleMotion(battle.events,battle.actors.map(a=>({id:a.accountId,weapon:a.loadout?.weapon?.code??a.character.weapon}))),[battle.events,battle.actors]);
 const renderFrame=useMemo<RenderFrame>(()=>({id:battle.id,motion,clock:effectsClock.current,layout:'local',level:battle.sceneLevel??2,cells,blockedEdges:battle.blockedEdges,actors:battle.actors.map(a=>({id:a.accountId,name:a.username,q:a.q,r:a.r,color:a.color,hp:a.character.hp,maxHp:a.character.maxHp,life:a.character.life,kind:a.character.kind,species:a.character.species,weapon:a.loadout?.weapon?.code??a.weapon?.code??a.character.weapon,offhand:a.loadout?.offHand??a.character.offhand,body:a.loadout?.body??a.character.body,activity:motion.activities[a.accountId],statuses:battle.statuses?.[a.accountId]?.map(s=>s.code),shieldRaised:a.shieldRaised,relation:battle.relations?.[a.accountId]??(a.accountId===me?'ally':'neutral')})),props:loot.flatMap(l=>l.battleQ==null||l.battleR==null?[]:[{id:l.id,cell:{q:l.battleQ,r:l.battleR},kind:l.kind,label:l.name}]),selected,route:previewPath,ranges:mode==='inspect'?[]:cells.filter(canSelect),danger:battle.intents.flatMap(i=>i.cells)}),[motion,battle.statuses,battle.id,battle.sceneLevel,battle.blockedEdges,battle.actors,battle.relations,battle.intents,cells,loot,me,selected,previewPath,mode,canSelect]);
 useLayoutEffect(()=>()=>sharedMap?.setControls(null),[sharedMap]);
 useLayoutEffect(()=>{sharedMap?.setControls({drawHighlights:highlights,drawOverlay:overlay,onSelect,onHover,canSelect,selectionMode:mode,renderFrame});},[sharedMap,highlights,overlay,onSelect,onHover,canSelect,mode,renderFrame]);
 return <section className={`battle-surface${sharedMap?' battle-surface-shared':''}${entering?' battle-entering':''}`} aria-label="局部战场">
 {!battle.sceneId&&loot.length>0&&<div className="battle-resources" role="group" aria-label="战场物资">
 <QyChoice className="loot-battle-open" disabled={!connected||busy||own?.character.life!=='alive'} onClick={()=>{setMode('inspect');setTargetItemCode(null);setInventoryOpen(false);onLoot();}}><PackageOpen size={18} aria-hidden="true"/>尸体与遗留物 <b>{loot.length}</b></QyChoice>
 </div>}
 {inspected&&<section className="participant-info"><button onClick={()=>setInspected(null)}>关闭</button>{battle.actors.filter(a=>a.accountId===inspected).map(a=><div key={a.accountId}><h3>{a.username}</h3><p>生命 {a.character.hp}/{a.character.maxHp} · {a.character.life==='down'?'倒地':'存活'}</p><p>{a.accountId===me?`力量 ${a.character.strength} · 敏捷 ${a.character.agility} · 体魄 ${a.character.constitution} · 智识 ${a.character.intellect} · 感知 ${a.character.perception} · 意志 ${a.character.willpower}`:'属性与装备数值：未知'}</p>{battle.statuses?.[a.accountId]?.map(s=><p key={s.code}>{s.name} · 剩余{s.remaining}次 · {s.description}</p>)}</div>)}</section>}
 {mode==='inspect'&&selected&&battle.intents.some(i=>i.cells.some(c=>c.q===selected.q&&c.r===selected.r))&&<section className="intent-info"><strong>覆盖此格的预设</strong>{battle.intents.filter(i=>i.cells.some(c=>c.q===selected.q&&c.r===selected.r)).map(i=><button key={i.attackerId} onClick={()=>setHighlightIntent(i.attackerId)}>{battle.actors.find(a=>a.accountId===i.attackerId)?.username} · {i.kind==='aim'?'瞄准：就绪后主动发射':'近战：离开触发或下次行动结算'}</button>)}</section>}
 <div className="battle-grain" aria-hidden="true"/>
 <div className="initiative-shell"><div className="initiative-caption"><span>第 {battle.round} 轮</span><b>{myTurn?'轮到你行动':`${current?.username||'旅人'} 的回合`}</b><span>{seconds} 秒 · {battle.turnPoints}/6 行动点</span></div>
 <div className="initiative-strip" aria-label="本轮行动顺序">{battle.actors.map((a,i)=>{const waiting=a.entryRound>battle.round,active=a.accountId===battle.turnAccountId,acted=!waiting&&a.initiative<(current?.initiative??0);return <button key={a.accountId} className={'initiative-portrait '+(active?'current ':'')+(acted?'acted ':'')+(!a.online?'offline ':'')+(waiting?'reinforcement':'')} onClick={()=>{locate(a);setInspected(a.accountId);}} title={`查看 ${a.username}${a.accountId===me?` · 先攻 ${a.initiativeRoll}＋${a.initiativeScore-a.initiativeRoll}＝${a.initiativeScore}`:" · 属性未知"}`} aria-label={`定位 ${a.username}${active?'，当前回合':''}`}><span className="portrait-order">{i+1}{a.accountId===me?` · ⚄${a.initiativeScore}`:""}</span><ModelPreview className="initiative-preview" spec={{kind:'actor',code:a.accountId,actor:{...a.character,color:a.color,weapon:a.loadout?.weapon?.code??a.weapon?.code??a.character.weapon,offhand:a.loadout?.offHand??a.character.offhand,body:a.loadout?.body??a.character.body,shieldRaised:a.shieldRaised}}} fallback={<svg viewBox="-25 -33 50 54"><Sprite color={a.color} monster={a.character.kind==='monster'} species={a.character.species}/></svg>}/><strong>{a.username}{a.accountId===me?' · 你':''}</strong><small>{a.character.life==='down'?'倒地':a.withdrawDirection!=null?'正在撤离':waiting?`第${a.entryRound}轮加入`:!a.online?'离线':active?'行动中':acted?'已行动':'待行动'}</small></button>;})}</div></div>
 {!sharedMap&&<SceneCanvas renderFrame={renderFrame} host={board} camera={{center,zoom,span}} onCamera={next=>{setCenter(next.center);setZoom(next.zoom);}}
   className="battle-board" exitRing={battle.exitCells} entryPulse={{id:battle.id,cell:own??{q:0,r:0}}} label="六边形战场" onSelect={onSelect}
   onHover={onHover} canSelect={canSelect} numbers={numbers} meteors={meteors} selectionMode={mode} drawGround={ground} drawHighlights={highlights} drawOverlay={overlay}/>}
 <MapTools className="battle-tools" onMessage={onMessage}><button title="放大战场" aria-label="放大战场" onClick={()=>changeZoom(1.2)}><Plus size={18}/></button><button title="缩小战场" aria-label="缩小战场" onClick={()=>changeZoom(1/1.2)}><Minus size={18}/></button><button title="查看全场" aria-label="查看全场" onClick={fit}><Maximize size={18}/></button><button title="定位自己" aria-label="定位自己" onClick={()=>own&&locate(own)}><LocateFixed size={18}/></button></MapTools>
 <Hotbar portrait={renderFrame.actors.find(a=>a.id===me)} character={own?{name:own.username,hp:own.character.hp,maxHp:own.character.maxHp}:undefined} signature={JSON.stringify([battle,items,revision])} connected={connected} busy={busy||mode==='item'} mode={mode} points={myTurn?battle.turnPoints:null} armor={own?.loadout.armor??0} onMessage={onMessage} onEdit={()=>{if(targetItemCode){cancelItemTarget();return;}setMode('inspect');setMovePreview(null);setSelected(null);}} onAction={action=>{
   setMovePreview(null);setSelected(null);
   const shared=battle.actionOptions?.find(o=>o.definition.id===action.id);
   if(shared){if(shared.disabledReason){onMessage(shared.disabledReason);return;}if(['heal_self','cure_self','fireball-chant'].includes(shared.definition.effect)){void command('action',{actionId:action.id,targetId:me});setMode('inspect');}else setMode(m=>m===action.id?'inspect':action.id);return;}
   const item=items.find(i=>i.code===action.id&&i.use_action===action.command&&i.quantity>0);
   if(action.source==='item'){if(!item||!itemSupported(item)){onMessage('道具已耗尽或暂未开放使用');return;}returnToInventory.current=false;useItem(item);}
   else if(action.command==='equipment'){setMode('inspect');setInventoryTab('equipment');setInventoryOpen(true);}
   else if(action.command==='guard'){setMode('inspect');void command('guard',{});}
   else setMode(m=>m===action.command?'inspect':action.command);
 }} commands={<><button className="end-turn" disabled={!enabled} onClick={()=>{setMovePreview(null);setMode('inspect');void command('end-turn',{});}}><SkipForward/><span>结束回合</span></button>{<button aria-pressed={mode==='inspect'} aria-label={targetItemCode?(returnToInventory.current?'取消选目标，返回背包':'取消选目标'):mode==='inspect'?'查看 / 交互':'取消动作选择'} title={targetItemCode?(returnToInventory.current?'返回背包':'取消选目标'):mode==='inspect'?'查看 / 交互':'取消动作选择'} disabled={busy} onClick={()=>{if(targetItemCode){cancelItemTarget();return;}setMode('inspect');setMovePreview(null);setSelected(null);}}>{mode==='inspect'?<MousePointer2/>:<X/>}</button>}{own?.shieldRaised&&<button aria-label="取消举盾" title="取消举盾，不返还行动点" disabled={!enabled} onClick={()=>void command('cancel-guard',{})}><ShieldOff/></button>}</>}/>
 <BattlePlaceActions selected={selected} choice={activeLootId} onChoose={setLootChoice} loot={loot} own={own} me={me} clock={clock} connected={connected} busy={busy} mode={mode} myTurn={myTurn} points={battle.turnPoints} chestViews={chestViews} onLoot={id=>onLoot(id)} onClose={()=>setSelected(null)} summary={sharedOption?`${sharedOption.definition.name} · ${sharedOption.definition.cost} 行动点${sharedOption.definition.damage>0?' · 减免前 '+sharedOption.definition.damage+' 伤害，目标防御未知；按当前状态估算':''} · 选择高亮目标`:mode==='item'&&targetItem?`${targetItem.name} · 选择目标 · ${targetItem.attack_cost} 行动点`:own?.withdrawDirection!=null?'正在等待撤离':own&&own.entryRound>battle.round?'下一轮开始行动':mode==='move'?previewPath?`路线 ${previewPath.length} 格 · 消耗 ${previewPath.length} 点 · 余 ${battle.turnPoints-previewPath.length} 点${moveTriggers?' · 途中触发原红格攻击':''}${battle.intents.some(i=>i.attackerId!==me&&i.kind==='melee'&&[own!,...previewPath].some((p,k,arr)=>k<arr.length-1&&i.cells.some(c=>c.q===p.q&&c.r===p.r)))?' · 路径可能受到借机攻击':''}；再点同一格移动，点其他格取消`:`选择白色范围内的空格预览路线 · 剩余 ${battle.turnPoints} 点`:mode==='attack'?`${weapon?.name} · 选择攻击方向/格子 · 减免前 ${weapon?.damage} 伤害 · 防御未知，实际伤害可能变化 · ${weapon?.cost} 点`:selected?`${target?.username||'草地'} · ${selected.q}, ${selected.r}`:'点击格子查看物件，或先选择下方动作'}>
 {mode==='rescue'&&<p>选择相邻倒地旅人</p>}
 {choosingWithdrawal&&ownEdges.length>0&&<div className="withdraw-options">{ownEdges.map(d=>{const e=battle.edges.find(edge=>edge.direction===d);if(!e)return null;return <div className="withdraw-row" key={d}><span><b>{e.name} → {e.destination}</b><small>{!e.walkable?'此方向不可通行':e.battleId?'注意：将进入另一场战斗':e.cell?'通过对应门离场':'返回相邻大世界格'}</small></span><button disabled={!enabled||!e.walkable} onClick={()=>void command('withdraw',{direction:d,force:false})}><LogOut size={13}/>准备撤离</button><button disabled={!enabled||!e.walkable||!battle.turnStartEdge||battle.turnPoints!==6} onClick={()=>void command('withdraw',{direction:d,force:true})}>强制撤离 · 6 点</button></div>;})}</div>}
 <div className="battle-feedback" role="status" aria-live="polite">{noticeText}</div><div className="battle-quiet">{ownEdges.length?'普通撤离会立即结束本回合；强制撤离需回合开始已在外圈。':'红格：进入不触发，离开或攻击到期时结算'}</div></BattlePlaceActions>
 {inventoryOpen&&own&&<BattleInventory revision={revision} initialTab={inventoryTab} initialItem={lastItemCode} own={own} actors={battle.actors} items={items} enabled={!!enabled} points={battle.turnPoints} busy={busy} onClose={()=>setInventoryOpen(false)} onCommand={command} onUse={item=>{returnToInventory.current=true;useItem(item);}}/>}
 </section>;
});
