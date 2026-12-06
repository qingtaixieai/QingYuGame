import {sceneMotion,resultMotion} from './features/render3d/animation/AnimationEvents';
import {visualActivity} from './features/render3d/animation/visualActivity';
import {QyButton} from './components/QyButton';
import {lootInteraction} from './shared/lootInteraction';
import {createActionFeedback} from './components/ActionFeedback';
import {productionProgress,actionProgress} from './shared/actionProgress';
import type {VisualAction,ActionResult,ChestView} from './shared/protocol';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Container,Graphics} from 'pixi.js';
import {api} from './api';
import {Hotbar} from './Hotbar';
import {BattleView,type BattleViewProps,type SceneBattleControls,type SceneBattleMap} from './BattleView';
import {arrangeInteractions,hitInteraction,interactionOffsets,paintInteractionPins,type CellInteraction} from './cellInteractions';
import {PlaceActions,PlaceComponents,ActionProgressCard} from './PlaceActions';
import {terrainModules} from './sceneModules';
import {MapChrome} from './MapChrome';
import {SceneCanvas,sceneActor,actorSpriteLabel,cellKey,hexShape,sceneLabel,scenePoint,type DrawScene,type DrawSceneActivity} from './SceneCanvas';
import {combatNumbers,type CombatNumber} from './features/battle/vfx/combatNumbers';
import {attackCells} from './combatRules';
import {createCellSelection} from './sceneSelection';
import {drawWorldActor} from './worldArt';
import {drawEmoteBubble} from './emotes';
import {drawSceneScenery,localMarker,localRoute,localTerrain,type LocalCell} from './localSceneArt';
import {drawDistrictBuilding,drawDistrictGround,drawWhiteStoneTown,loadWhiteStoneAtlas} from './districtArt';
import {sceneArtCells} from './sceneArtLayout';
import type {RenderFrame,RenderAnnotation} from './features/render3d/contracts/frame';
import {sceneProps} from './features/render3d/scenes/sceneProps';
import {is3D} from './features/render3d/core/mode';
import type {Renderer3D} from './features/render3d/core/Renderer';
import {scenePath,sceneSides} from './sceneGeometry';
import type {BlockedEdge,Emote,Hex,LootContainer,Player,SceneEffect,Weapon,BattleEvent,BattleExitCell} from './types';
import type {ProductionState,SceneObject} from './ProductionPanel';
import './scene.css';

export type ScenePosition=Hex&{characterId:string;sceneId:string};
export type SceneResident=import('./shared/scene').SceneResident;
export type SceneDoor={id:string;name:string;cell:Hex;destinationScene:string;destination:Hex;open:boolean};
type SceneMap={level:number;id:string;worldVersion:string;generationVersion?:number;name:string;radius:number;owner:Hex;cells:LocalCell[];blockedEdges:BlockedEdge[]};
type Props={
  visualActions?:VisualAction[];
  results?:ActionResult[];carriedCorpses?:LootContainer[];chestViews?:Record<string,ChestView>;chestRestocks?:Record<string,number>;
  position:ScenePosition;doors:SceneDoor[];service:string|null;onShop:()=>void;onRest:()=>void;
  objects:SceneObject[];onFacility:(o:SceneObject)=>void;residents:SceneResident[];players:Player[];loot:LootContainer[];
  onLoot:(id:string)=>void;moving:boolean;connected:boolean;me:string;onMessage:(s:string)=>void;onBattle:(id:string)=>void;
  emotes:Emote[]; worldName:string; production:ProductionState|null; clock:number; lifeBusy:boolean; onCancelRest:()=>void;
  battleView?:BattleViewProps; hidden?:boolean;
  closingBattle?:{id:string;cell:Hex;exitCells:BattleExitCell[];events:BattleEvent[]};
  explorationCollapsed:boolean; onToggleExploration:()=>void; onTrade:(id:string)=>void; onSocialHost:(element:HTMLElement|null)=>void; equippedTool?:string;
  weapon:Weapon|null; sceneEffects:SceneEffect[]; fireballPreparation?:string; hotbarRevision:number; onEquipment:()=>void;
};
const same=(a:Hex,b:Hex)=>a.q===b.q&&a.r===b.r;
const distance=(a:Hex,b:Hex)=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r));
const shortName=(name:string)=>name.split(' · ').at(-1)??name;
const isWhiteStoneSample=(map:SceneMap|null)=>map?.level===2&&map.generationVersion===4&&map.owner.q===7&&map.owner.r===-5;
function openingView(map:SceneMap,position:Hex,doors:SceneDoor[]){
  if(is3D()){
    if(map.level===3){const points=map.cells.filter(c=>c.walkable).map(scenePoint);return {center:points.length?{x:(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,y:(Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2}:scenePoint(position),zoom:window.matchMedia('(max-height:600px) and (orientation:landscape)').matches?1.3:1.15};}
    const nearest=doors.reduce<SceneDoor|undefined>((best,door)=>!best||distance(door.cell,position)<distance(best.cell,position)?door:best,undefined);
    if(nearest){const a=scenePoint(position),b=scenePoint(nearest.cell),span=Math.hypot(b.x-a.x,b.y-a.y)/36;return {center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},zoom:Math.max(.65,Math.min(1.6,20/(span+8)))};}
    return {center:scenePoint(position),zoom:1.5};
  }
  const origin={q:0,r:0};
  const shortScreen=window.matchMedia('(max-height:600px) and (orientation:landscape)').matches;
  if(map.level===3){
    return {center:{x:0,y:shortScreen?32:0},zoom:shortScreen ? .68 : .84};
  }
  if(map.level===2&&doors.length){
    const authored=isWhiteStoneSample(map);
    const plaza=sceneArtCells(map.cells,map.level,doors,map.name,map.blockedEdges,position,authored).find(cell=>cell.art==='plaza-mark');
    const inn=doors.find(door=>shortName(door.name)==='旅店');
    const landmarks=authored?doors.map(door=>door.cell):[inn?.cell??doors[0].cell];
    const points=[position,plaza??origin,...landmarks].map(scenePoint);
    const left=Math.min(...points.map(p=>p.x))-85,right=Math.max(...points.map(p=>p.x))+85;
    const top=Math.min(...points.map(p=>p.y))-152,bottom=Math.max(...points.map(p=>p.y))+40;
    const width=window.innerWidth,height=window.innerHeight;
    const usableHeight=shortScreen&&authored?height*.47:height*.62;
    const scale=Math.min(width*.56/(right-left),usableHeight/(bottom-top));
    return {center:{x:(left+right)/2+(shortScreen?width*.065:0)/scale,
      y:(top+bottom)/2+(shortScreen&&authored?height*.06:0)/scale},
      zoom:Math.min(2.1,scale*Math.max(580,map.radius*130+80)/Math.min(width,height))};
  }
  const nearDoor=doors.find(door=>distance(door.cell,position)<=1);
  const route=map.level===2?scenePath(map.cells,position,origin,new Set(),map.blockedEdges):[];
  const focus=nearDoor?.cell??route[Math.min(4,route.length-1)]??origin;
  const a=scenePoint(position),b=scenePoint(focus);
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  return {center,zoom:2.1};
}
const names=['东','东南','西南','西','西北','东北'];
const empty:LocalCell[]=[];
const attackSelectionStyle={fill:0xeb7664,stroke:0xfab099};
const spellSelectionStyle={fill:0xf7aa60,stroke:0xffcb83};
export function SceneView(props:Props){
  const {fireballPreparation,hotbarRevision,onEquipment}=props;
  const [explorationTarget,setExplorationTarget]=useState<string|null>(null);
  const {position,doors,service,onShop,onRest,objects,onFacility,residents,players,loot,onLoot,moving,connected,me,onMessage,onBattle,
    worldName,production,clock,emotes,lifeBusy,onCancelRest,battleView,hidden}=props;
  const [map,setMap]=useState<SceneMap|null>(null),[error,setError]=useState('');
  const [townAtlas,setTownAtlas]=useState<Awaited<ReturnType<typeof loadWhiteStoneAtlas>>|null>(null);
  const authored=isWhiteStoneSample(map);
  useEffect(()=>{
    if(!authored)return;
    let live=true;
    void loadWhiteStoneAtlas().then(atlas=>{if(live)setTownAtlas(atlas);}).catch(()=>{});
    return ()=>{live=false;};
  },[authored]);
  const [componentId,setComponentId]=useState<string|null>(null);
  const [selected,setSelected]=useState<Hex|null>(null),[busy,setBusy]=useState(false);
  const [preview,setPreview]=useState<Hex[]>([]),[planning,setPlanning]=useState(false),[planError,setPlanError]=useState('');
  const [walking,setWalking]=useState<Hex[]>([]),[reload,setReload]=useState(0);
  const [entry,setEntry]=useState<Hex|null>(null);
  const [combat,setCombat]=useState<SceneBattleControls|null>(null);
  const inBattle=!!battleView;
  useEffect(()=>{if(inBattle)setExplorationTarget(null);},[inBattle]);
  useEffect(()=>{setExplorationTarget(null);},[position.sceneId]);
  useEffect(()=>{if(props.closingBattle||props.explorationCollapsed)setExplorationTarget(null);},[props.closingBattle,props.explorationCollapsed]);
  const alive=residents.some(resident=>resident.id===me&&resident.life==='alive');
  const [center,setCenter]=useState(()=>scenePoint(position)),[zoom,setZoom]=useState(1);
  const host=useRef<HTMLDivElement>(null),pending=useRef(false);
  const renderer3d=useRef<Renderer3D|null>(null);
  const [rendererZoom,setRendererZoom]=useState<number|null>(null);
  const renderReady=useCallback((renderer:Renderer3D|null)=>{renderer3d.current=renderer;},[]);
  const latest=useRef({position,doors,selected,onMessage});latest.current={position,doors,selected,onMessage};
  useEffect(()=>{
    const sceneId=position.sceneId;let cancelled=false;
    setMap(null);setError('');setSelected(null);setComponentId(null);setWalking([]);
    void api<{active:boolean;map?:SceneMap;position?:ScenePosition}>('/scene').then(result=>{
      if(cancelled)return;
      if(result.map?.id!==sceneId){setError('场景状态已变化，请重试。');return;}
      setMap(result.map);
      const current=latest.current;
      const landed=result.position?.sceneId===sceneId?result.position:current.position;
      setEntry(landed);
      const opening=openingView(result.map,landed,current.doors);
      setCenter(opening.center);
      setZoom(opening.zoom);
    }).catch(e=>{if(!cancelled)setError(e.message);});
    return ()=>{cancelled=true;};
  },[position.sceneId,reload]);
  const cells=map?.id===position.sceneId?map.cells:empty;
  const index=useMemo(()=>new Map(cells.map(c=>[cellKey(c),c])),[cells]);
  const interactions=useMemo(()=>{
    const items:CellInteraction[]=[
      ...doors.map(door=>({id:door.id,kind:'door' as const,cell:door.cell,label:map?.level===3?'返回街道':shortName(door.name),order:0})),
      ...objects.map(object=>({id:object.id,kind:object.kind,cell:object,label:object.name,order:1})),
      ...loot.flatMap(item=>item.battleQ==null||item.battleR==null?[]:[{id:item.id,kind:'loot' as const,cell:{q:item.battleQ,r:item.battleR},label:item.name,order:2}]),
    ];
    const keeper=residents.find(resident=>resident.kind==='service'&&resident.life==='alive');
    if(keeper&&service)items.push({id:`service:${keeper.id}`,kind:'service',cell:keeper,label:service==='inn'?'旅店休整':'商店交易',order:3});
    return arrangeInteractions(items);
  },[doors,objects,loot,residents,service,map?.level]);
  const interactionById=useMemo(()=>new Map(interactions.map(item=>[item.id,item])),[interactions]);
  const cellComponents=selected?interactions.filter(item=>same(item.cell,selected)):[];
  const chosenComponent=cellComponents.find(item=>item.id===componentId)??cellComponents[0];
  const selectedDoor=doors.find(door=>selected&&same(door.cell,selected)&&(!chosenComponent||chosenComponent.id===door.id));
  const artCells=useMemo(()=>sceneArtCells(cells,map?.level,doors,map?.name,map?.blockedEdges,entry??undefined,authored),[cells,map,doors,entry,authored]);
  const shownTerrain=useMemo(()=>new Map(artCells.map(c=>[cellKey(c),c.terrain])),[artCells]);
  const selectedTerrain=selected?shownTerrain.get(cellKey(selected)):undefined;
  const ownDoor=doors.find(door=>same(door.cell,position));
  const counterSelected=service==='inn'&&(!chosenComponent||chosenComponent.kind==='service')&&['inn-counter','reception'].includes(selectedTerrain??'');
  const facilitySelected=objects.some(o=>o.kind==='facility'&&selected&&same(o,selected)&&(!chosenComponent||chosenComponent.id===o.id));
  const adjacentTarget=facilitySelected||counterSelected&&selectedTerrain==='inn-counter';
  const closedDoor=selectedDoor?.open===false;
  useEffect(()=>{
    setPreview([]);setPlanError('');setPlanning(false);
    if(!selected||!map||map.id!==position.sceneId||!connected||!alive||inBattle||moving||same(latest.current.position,selected))return;
    if(!index.get(cellKey(selected))?.walkable&&!adjacentTarget)return;
    if(closedDoor)return;
    let current=true;
    setPlanning(true);
    const params=new URLSearchParams({version:map.worldVersion,q:String(selected.q),r:String(selected.r),adjacent:String(adjacentTarget)});
    void api<{path:Hex[]}>('/scene/route?'+params).then(result=>{
      if(current)setPreview(result.path);
    }).catch(e=>{if(current)setPlanError(e.message);}).finally(()=>{if(current)setPlanning(false);});
    return ()=>{current=false;};
  },[selected,map,position.sceneId,position.q,position.r,connected,alive,moving,index,adjacentTarget,closedDoor,inBattle,componentId]);
  const route=useMemo(()=>moving?walking.slice(Math.max(0,walking.findIndex(h=>same(h,position))+1)):[],[moving,walking,position.q,position.r]);
  const doorClearance=useMemo(()=>artCells.filter(cell=>doors.some(door=>distance(cell,door.cell)<=1)).map(cellKey),[artCells,doors]);
  const reservedKeys=[...doorClearance,...objects.map(cellKey)].sort().join(';');
  const sceneryReserved=useMemo(()=>new Set(reservedKeys.split(';')),[reservedKeys]);
  const previousResources=useRef<{sceneId:string;objects:SceneObject[]}|null>(null);
  const [stonePulses,setStonePulses]=useState<{sceneId:string;startedAt:Map<string,number|null>}|null>(null);
  useEffect(()=>{
    const previous=previousResources.current,sceneId=position.sceneId;
    previousResources.current={sceneId,objects};
    if(previous?.sceneId!==sceneId){setStonePulses(null);return;}
    const ready=new Set(previous.objects.filter(o=>o.code==='stone'&&!o.depleted).map(o=>o.id));
    const picked=objects.filter(o=>o.depleted&&ready.has(o.id));
    if(picked.length)setStonePulses({sceneId,startedAt:new Map(picked.map(o=>[o.id,null]))});
  },[position.sceneId,objects]);
  const ground=useCallback<DrawScene>(layer=>{
    localTerrain(layer,artCells,undefined,map?.blockedEdges,{exploration:true});
    if(map)drawDistrictGround(layer,artCells,map.level,map.blockedEdges??[]);
    if(map)drawSceneScenery(layer,artCells,map.id,map.radius,sceneryReserved,doors.length>0&&map.level===2,map.level===3);
    if(authored&&townAtlas)drawWhiteStoneTown(layer,townAtlas,artCells,doors,map?.blockedEdges??[]);
    else if(map?.level===2)for(const door of doors){
      if(index.has(cellKey(door.cell)))drawDistrictBuilding(layer,door.cell,door.name);
    }
    const g=new Graphics();layer.addChild(g);
    for(const door of doors){
      if(!index.has(cellKey(door.cell)))continue;
      localMarker(g,door.cell,'door');const {x,y}=scenePoint(door.cell);
      sceneLabel(layer,map?.level===3?'返回街道':shortName(door.name),x,y+(map?.level===2?20:33));
    }
  },[artCells,map,doors,index,sceneryReserved,authored,townAtlas]);
  const progress=map?productionProgress(production?.task,{me,version:map.worldVersion,world:map.owner,sceneId:position.sceneId,actor:position,objects,loot:[...loot,...(props.carriedCorpses??[])]}):null;
  const rememberedLoot=useRef<{scene:string;items:Map<string,LootContainer>}>({scene:position.sceneId,items:new Map()});
  if(rememberedLoot.current.scene!==position.sceneId)rememberedLoot.current={scene:position.sceneId,items:new Map()};
  for(const item of [...loot,...(props.carriedCorpses??[])])rememberedLoot.current.items.set(item.id,item);
  while(rememberedLoot.current.items.size>128)rememberedLoot.current.items.delete(rememberedLoot.current.items.keys().next().value!);
  const rememberedTargets=useRef<{scene:string;items:Map<string,typeof interactions[number]>}>({scene:position.sceneId,items:new Map()});
  if(rememberedTargets.current.scene!==position.sceneId)rememberedTargets.current={scene:position.sceneId,items:new Map()};
  for(const item of interactions)rememberedTargets.current.items.set(item.id,item);
  while(rememberedTargets.current.items.size>128)rememberedTargets.current.items.delete(rememberedTargets.current.items.keys().next().value!);
  const feedbackFrame=useRef({clock,at:performance.now(),progress,results:props.results??[]});
  feedbackFrame.current={clock,at:performance.now(),progress,results:props.results??[]};
  const drawActivity=useCallback<DrawSceneActivity>(layer=>{
    const motion=!inBattle&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pulses=stonePulses?.sceneId===position.sceneId?stonePulses:null;
    const started=performance.now();
    const animated:{sprite:Graphics;pulseId?:string}[]=[];
    const idle=layer.addChild(new Graphics());
    for(const object of objects){
      const pulseStart=pulses?.startedAt.get(object.id);
      const pulse=motion&&pulseStart!==undefined&&(pulseStart===null||started-pulseStart<230);
      if(!index.has(cellKey(object))||object.depleted&&!pulse)continue;
      const shaking=motion&&object.kind==='resource'&&(object.inUse||pulse);
      const sprite=shaking?layer.addChild(new Graphics()):idle;
      const pin=interactionById.get(object.id);
      localMarker(sprite,object,object.code,pin?.visible?pin.offset:interactionOffsets[object.id]);
      if(shaking)animated.push({sprite,pulseId:pulse?object.id:undefined});
    }
    const feedback=createActionFeedback(layer.addChild(new Container()),scenePoint);
    return now=>{
      const latest=feedbackFrame.current;
      const activeFeedback=!inBattle&&map?feedback({clock:latest.clock+now-latest.at,progress:latest.progress,results:latest.results,me,version:map.worldVersion,world:map.owner,sceneId:position.sceneId,actor:position,loot:[...rememberedLoot.current.items.values()],targets:[...rememberedTargets.current.items.values()]}):false;
      let active=activeFeedback;
      for(const {sprite,pulseId} of animated){
        let until=Infinity;
        if(pulseId&&pulses){
          const start=pulses.startedAt.get(pulseId)??now;
          pulses.startedAt.set(pulseId,start);
          until=start+230;
        }
        sprite.visible=now<until;
        if(sprite.visible){sprite.x=Math.sin(now/65)*1.6;active=true;}
      }
      return active;
    };
  },[inBattle,stonePulses,position.sceneId,position.q,position.r,objects,index,interactions,interactionById,map,me,progress?.id,props.results]);
  const profiles=useMemo(()=>new Map(players.map(player=>[player.id,player])),[players]);
  const overlay=useCallback<DrawScene>(layer=>{
    const g=new Graphics();layer.addChild(g);
    const marked=selected??ownDoor?.cell;
    if(marked&&index.has(cellKey(marked)))hexShape(g,marked,33).fill({color:0xf1dc94,alpha:.2}).stroke({color:0x4c6244,width:4}).stroke({color:0xffebad,width:2});
    localRoute(g,position,route);
    const markedDoor=selectedDoor??(!selected?ownDoor:undefined);
    if(map?.level===2&&markedDoor){
      const {x,y}=scenePoint(markedDoor.cell);
      const shortSide=Math.min(host.current?.clientWidth??800,host.current?.clientHeight??800);
      const span=(map.radius*130+80);
      const labelSize=Math.min(48,Math.max(18,11*span/Math.max(1,shortSide*zoom)));
      sceneLabel(layer,shortName(markedDoor.name),x,y+37,labelSize);
    }
    for(const item of loot)if(item.battleQ!=null&&item.battleR!=null){
      const pin=interactionById.get(item.id);
      localMarker(g,{q:item.battleQ,r:item.battleR},item.kind,pin?.visible?pin.offset:undefined);
    }
    const visible=residents.filter(p=>p.life!=='dead'&&index.has(cellKey(p))).sort((a,b)=>scenePoint(a).y-scenePoint(b).y);
    for(const p of visible){
      const actor=sceneActor(layer,p.id,p),sprite=new Graphics({label:actorSpriteLabel});actor.addChild(sprite);
      const profile=profiles.get(p.id);
      drawWorldActor(sprite,{color:profile?.color??'#628aa0',online:profile?.online??true,kind:p.kind,species:profile?.species??null},p.id===me);
      sprite.scale.set(1.25);
      if(p.life==='down')sprite.rotation=Math.PI/2;
      const emote=emotes.find(item=>item.accountId===p.id&&item.expiresAt>clock);
      if(emote){
        const bubble=actor.addChild(new Graphics());
        bubble.y=-68;
        drawEmoteBubble(bubble,emote.code);
      }
      sceneLabel(actor,p.id===me?`${p.username} · 你`:p.username,0,p.id===me&&route.length?20:-34);
    }
    paintInteractionPins(layer,interactions,scenePoint,componentId);
  },[interactions,interactionById,componentId,selected,selectedDoor,ownDoor,index,position.q,position.r,route,loot,residents,profiles,me,emotes,clock,map?.level,map?.radius,zoom]);
  async function action(path:string,body:object={}){
    if(!map||map.id!==position.sceneId||pending.current||!connected)return;
    pending.current=true;setBusy(true);
    try{
      const result=await api<{path?:Hex[]}>(path,(path==='/production/start'||path==='/character/action')?body:{version:map.worldVersion,...body});
      if(latest.current.position.sceneId!==map.id)return;
      if(path==='/scene/move'){
        setWalking(result.path??[]);
        setPreview([]);
      }else if(path==='/stop')setWalking([]);
    }catch(e){onMessage((e as Error).message);}
    finally{pending.current=false;setBusy(false);}
  }
  const gatheringBlock=(object:SceneObject)=>object.depleted?'恢复中':object.inUse?'有人正在采集':
    object.code==='wood'&&props.equippedTool!=='axe'?'需主手装备斧头':
    object.code==='iron_ore'&&props.equippedTool!=='pickaxe'?'需主手装备镐':null;
  const ready=!props.closingBattle&&connected&&alive&&!moving&&!busy&&!!cells.length;
  const ownLoot=loot.filter(item=>item.battleQ===position.q&&item.battleR===position.r);
  const ownObjects=objects.filter(o=>distance(position,o)===(o.kind==='facility'?1:0));
  const cell=selected&&index.get(cellKey(selected));
  const atCell=!!selected&&same(position,selected);
  const actionDoor=selected?selectedDoor:ownDoor;
  const atDoor=!!actionDoor&&same(actionDoor.cell,position);
  const task=production?.task;
  const resting=task?.kind==='rest';
  const keeper=residents.some(resident=>resident.kind==='service'&&resident.life==='alive');
  const canRest=ready&&keeper&&!task&&!lifeBusy;
  const roomName=map?.name??'正在载入场景';
  const targetName=chosenComponent?.label??(selectedDoor?(map?.level===3?'返回街道的门':shortName(selectedDoor.name))
    :counterSelected?'柜台区':cell?objects.find(o=>same(o,cell))?.name??terrainModules[selectedTerrain??cell.terrain]?.name??'地面'
    :actionDoor&&map?.level===2?shortName(actionDoor.name):roomName);
  const showRoomService=chosenComponent?chosenComponent.kind==='service':!selected||counterSelected||atCell&&!actionDoor;
  const enterLabel=map?.level===3?'返回街道':'进入'+(actionDoor?shortName(actionDoor.name):'房间');
  const restAction=<QyButton disabled={!canRest} onClick={onRest}>旅店休整</QyButton>;
  const enterAction=actionDoor&&atDoor&&<QyButton disabled={!ready||!actionDoor.open}
    onClick={()=>void action('/scene/door',{doorId:actionDoor.id})}>{enterLabel}</QyButton>;
  const stopAction=<QyButton disabled={busy||!connected} onClick={()=>void action('/stop')}>停止移动</QyButton>;
  function moveToCell(target:Hex,hit?:typeof interactions[number]){
    if(!ready)return;
    const cell=index.get(cellKey(target));
    if(!cell){onMessage('请选择地图内的格子');return;}
    if(same(position,target)){onMessage('已在这个格子');return;}
    const door=doors.find(item=>same(item.cell,target)&&(!hit||hit.id===item.id));
    if(door?.open===false){onMessage('门已关闭');return;}
    const terrain=shownTerrain.get(cellKey(target))??cell.terrain;
    const facility=objects.some(item=>item.kind==='facility'&&same(item,target)&&(!hit||hit.id===item.id));
    const counter=service==='inn'&&(!hit||hit.kind==='service')&&terrain==='inn-counter';
    const adjacent=facility||counter;
    if(!cell.walkable&&!adjacent){onMessage('这格无法通行');return;}
    setExplorationTarget(null);
    void action('/scene/move',{q:target.q,r:target.r,adjacent});
  }
  const serviceAction=showRoomService&&service==='inn'?restAction
    :showRoomService&&service==='shop'?<QyButton disabled={!ready||!keeper} onClick={onShop}>商店交易</QyButton>:null;
  const focusedObject=ownObjects.find(object=>object.id===chosenComponent?.id);
  const focusedLoot=loot.find(item=>item.id===chosenComponent?.id)??(cellComponents.length===1?loot.find(item=>item.id===cellComponents[0]?.id):undefined);
  const lootState=focusedLoot?lootInteraction(focusedLoot,{connected,busy:busy||moving||!!props.closingBattle,sameCell:focusedLoot.battleQ===position.q&&focusedLoot.battleR===position.r,alive,clock,me,viewerId:props.chestViews?.[focusedLoot.id]?.viewerId,battle:false,myTurn:false,points:0}):null;
  const focusedAction=focusedObject
    ? <QyButton disabled={!ready||(focusedObject.kind==="resource"&&!!gatheringBlock(focusedObject))} onClick={()=>{
        if(focusedObject.kind==='facility')onFacility(focusedObject);
        else void action('/production/start',{kind:'gather',objectId:focusedObject.id});
      }}>{focusedObject.kind==='facility'?'制作':gatheringBlock(focusedObject)??'采集'}</QyButton>
    : focusedLoot?<QyButton disabled={!lootState?.canOpen} onClick={()=>onLoot(focusedLoot.id)}>{focusedLoot.kind==='chest'?'打开货箱':'查看遗留物'}</QyButton>:null;
  const primary=resting?<QyButton disabled={lifeBusy} onClick={onCancelRest}>取消休整</QyButton>
    :moving?stopAction
    :selectedDoor?enterAction:focusedAction||serviceAction||enterAction;
  const remaining=route.length;
  const status=resting?`休整中 · 剩 ${Math.max(0,Math.ceil((task.dueAt-clock)/1000))} 秒`
    :moving?`正在移动${remaining?` · 剩 ${remaining} 格`:''}`
    :closedDoor?'门已关闭'
    :atDoor?'已到门口'
    :planning?'正在查找路线…'
    :planError|| (preview.length?`距${selectedDoor?'门口':'目标'} ${preview.length} 格`:selected&&!atCell&&!cell?.walkable&&!adjacentTarget?'这格无法通行':selected&&atCell?'已到达':'');
  const span=Math.max(580,(map?.radius??6)*130+80);
  const zoomBy=useCallback((factor:number)=>{if(renderer3d.current){renderer3d.current.zoom(factor);return;}setZoom(z=>Math.min(4,Math.max(.45,z*factor)));},[]);
  const fit=useCallback(()=>{if(renderer3d.current){renderer3d.current.fit();return;}setCenter({x:0,y:0});setZoom(.9);},[]);
  const locate=useCallback((h:Hex)=>{if(renderer3d.current){renderer3d.current.locate(h);return;}setCenter(scenePoint(h));},[]);
  const sharedMap=useMemo<SceneBattleMap>(()=>({setControls:setCombat,locate,zoom:zoomBy,fit}),[locate,zoomBy,fit]);
  const combatDraw=combat?.drawOverlay;
  const combatLoot=battleView?.loot,combatActors=battleView?.battle.actors;
  const combatOverlay=useCallback<DrawScene>(layer=>{
    if(!combatDraw||!combatLoot||!combatActors)return;
    const markers=new Graphics();layer.addChild(markers);
    for(const item of combatLoot)if(item.battleQ!=null&&item.battleR!=null)
      localMarker(markers,{q:item.battleQ,r:item.battleR},item.kind);
    const engaged=new Set(combatActors.map(actor=>actor.accountId));
    for(const resident of residents){
      if(engaged.has(resident.id)||resident.life==='dead'||!index.has(cellKey(resident)))continue;
      const actor=sceneActor(layer,resident.id,resident),sprite=actor.addChild(new Graphics());
      const profile=profiles.get(resident.id);
      drawWorldActor(sprite,{color:profile?.color??'#628aa0',online:profile?.online??true,kind:resident.kind,species:profile?.species??null},false);
      sprite.scale.set(1.25);
      if(resident.life==='down')sprite.rotation=Math.PI/2;
      sceneLabel(actor,resident.username,0,-34);
    }
    combatDraw(layer);
  },[combatDraw,combatLoot,combatActors,residents,profiles,index]);
  const extraActions=[
    ...(serviceAction&&atDoor&&actionDoor&&!selected?[<QyButton key="exit"  disabled={!ready||!actionDoor.open}
      onClick={()=>void action('/scene/door',{doorId:actionDoor.id})}>{enterLabel}</QyButton>]:[]),
    ...(map?.level===2?[<QyButton variant="secondary" key="leave"  disabled={!ready} onClick={()=>void action('/scene/leave')}>返回青屿大陆</QyButton>]:[]),
    ...(map?.level===2?sceneSides(position,map.radius).map(direction=><QyButton  key={direction} disabled={!ready}
      onClick={()=>void action('/scene/cross',{direction})}>向{names[direction]}跨越</QyButton>):[]),
    ...ownObjects.filter(o=>o.id!==focusedObject?.id).map(o=>o.kind==='facility'
      ?<QyButton  key={o.id} disabled={!ready} onClick={()=>onFacility(o)}>{o.name}制作</QyButton>
      :<QyButton  key={o.id} disabled={!ready||!!gatheringBlock(o)} onClick={()=>void action('/production/start',{kind:'gather',objectId:o.id})}>{gatheringBlock(o)??`采集${o.name}`}</QyButton>),
    ...ownLoot.filter(o=>o.id!==focusedLoot?.id).map(o=>{const state=lootInteraction(o,{connected,busy:busy||moving||!!props.closingBattle,sameCell:true,alive,clock,me,viewerId:props.chestViews?.[o.id]?.viewerId,battle:false,myTurn:false,points:0});return <QyButton key={o.id} disabled={!state.canOpen} title={state.hint} onClick={()=>onLoot(o.id)}>查看{o.name}</QyButton>;}),
    ...residents.filter(p=>selected&&same(p,selected)&&p.id!==me&&p.life==='alive'&&distance(p,position)===1)
      .map(p=><QyButton  key={'trade:'+p.id} onClick={()=>props.onTrade(p.id)}>与{p.username}交接</QyButton>),
    ...residents.filter(p=>selected&&same(p,selected)&&p.id!==me&&p.life!=='dead').map(p=><QyButton  key={p.id} disabled={!ready}
      onClick={()=>onBattle(p.id)}>与{p.username}战斗</QyButton>),
  ];
  const secondary=extraActions.length===1?extraActions[0]:extraActions.length>1?<details><summary className="place-secondary">更多操作</summary><div>{extraActions}</div></details>:null;
  const battleSelf=battleView?.battle.actors.find(actor=>actor.accountId===me);
  const battleEvents=battleView?.battle.events??props.closingBattle?.events;
  const effectClock=useRef(clock);effectClock.current=clock;
  const explorationSelection=useMemo(()=>{
    if(explorationTarget==='skill:fireball')
      return createCellSelection(cells.filter(cell=>distance(position,cell)<=6),spellSelectionStyle);
    if(explorationTarget==='attack'){
      const weapon=props.weapon;
      return createCellSelection(weapon?cells.filter(cell=>{
        const shape=attackCells(weapon,position,cell);
        return shape.length>0&&shape.every(tile=>index.has(cellKey(tile)));
      }):[],attackSelectionStyle);
    }
  },[cells,index,explorationTarget,position.q,position.r,props.weapon]);
  const cancelSelection=()=>setExplorationTarget(null);
  const selection=!inBattle&&!props.closingBattle&&explorationSelection&&explorationTarget?{
    ...explorationSelection,
    onSelect:(cell:Hex)=>{
      void action('/scene/action',{action:explorationTarget,q:cell.q,r:cell.r,requestId:crypto.randomUUID()});
      cancelSelection();
    },
    onCancel:cancelSelection,
    onInvalid:()=>onMessage(explorationTarget==='skill:fireball'?'请选择六格内的落点':'请选择武器可攻击的格子')
  }:undefined;
  const sceneMotionFeed=useMemo(()=>sceneMotion(props.sceneEffects.filter(e=>e.sceneId===position.sceneId)),[props.sceneEffects,position.sceneId]);
  const [explorationNumbers,setExplorationNumbers]=useState<CombatNumber[]>([]);
  const previousLife=useRef(new Map<string,number>());
  const wasInBattle=useRef(false);
  const hitSequence=useRef(0);
  useEffect(()=>{
    const next=new Map(residents.map(actor=>[actor.id,actor.hp]));
    if(!wasInBattle.current){
      const hits=residents.flatMap(actor=>{
        const amount=(previousLife.current.get(actor.id)??actor.hp)-actor.hp;
        if(amount<=0||is3D()&&props.sceneEffects.some(e=>e.sceneId===position.sceneId&&e.hits?.some(h=>h.targetId===actor.id)))return [];
        const meteor=props.sceneEffects.find(effect=>effect.kind==='meteor'&&effect.sceneId===position.sceneId&&same(effect,actor));
        return [{id:'scene-number:'+(++hitSequence.current),cell:actor,targetId:actor.id,amount,heal:false,meteorId:meteor?'scene:'+meteor.id:undefined}];
      });
      if(hits.length)setExplorationNumbers(hits);
    }
    wasInBattle.current=inBattle;
    previousLife.current=next;
  },[residents,inBattle,position.sceneId,props.sceneEffects]);
  useEffect(()=>{
    if(!explorationNumbers.length)return;
    const timer=window.setTimeout(()=>setExplorationNumbers([]),1800);
    return ()=>window.clearTimeout(timer);
  },[explorationNumbers]);
  const numbers=useMemo(()=>[...(is3D()?sceneMotionFeed.numbers:[]),...explorationNumbers,...combatNumbers(battleEvents??[],effectClock.current,battleView?.battle.actors)],
    [sceneMotionFeed,explorationNumbers,battleEvents,battleView?.battle.actors]);
  const meteors=useMemo(()=>[
    ...props.sceneEffects.filter(e=>e.kind==='meteor'&&e.sceneId===position.sceneId).map(e=>({id:'scene:'+e.id,cell:e})),
    ...(battleEvents??[]).flatMap(e=>e.kind==='meteor'&&e.q!=null&&e.r!=null&&effectClock.current-e.happenedAt<=1800?[{id:'battle:'+e.id,cell:{q:e.q,r:e.r}}]:[]),
  ],[props.sceneEffects,position.sceneId,battleEvents]);
  const entryPulse=battleView&&battleSelf?{id:battleView.battle.id,cell:battleSelf}:props.closingBattle;
  const assembledProps=useMemo(()=>sceneProps({level:map?.level??2,cells:artCells,doors,objects,loot,chestViews:props.chestViews,interactions,entry:entry??undefined}),[props.chestViews,map?.level,artCells,doors,objects,loot,interactions,entry]);
  const annotations:RenderAnnotation[]=[...(!inBattle&&progress&&actionProgress(progress,clock)?.short?[{...progress,kind:'progress' as const,text:progress.kind}]:[]),...props.emotes.flatMap(e=>{const actor=(inBattle?combat?.renderFrame.actors:residents)?.find(p=>p.id===e.accountId);return actor?[{id:`emote:${e.accountId}:${e.startedAt}`,cell:actor,actorId:e.accountId,startedAt:e.startedAt,kind:'emote' as const,code:e.code,expiresAt:e.expiresAt}]:[];}),...(props.results??[]).filter(r=>r.actor===me&&r.sceneId===position.sceneId).map(r=>({id:r.id,cell:r.q!=null&&r.r!=null?{q:r.q,r:r.r}:position,kind:'result' as const,text:r.message,expiresAt:r.happenedAt+1800}))];
  const renderFrame=useMemo<RenderFrame>(()=>({id:position.sceneId,clock:effectClock.current,motion:{actions:[...sceneMotionFeed.actions,...resultMotion((props.results??[]).filter(r=>r.sceneId===position.sceneId)),...(combat?.renderFrame.motion?.actions??[])],impacts:{...sceneMotionFeed.impacts,...combat?.renderFrame.motion?.impacts},activities:{}},layout:'local',level:map?.level??2,cells:artCells,blockedEdges:map?.blockedEdges,actors:combat?.renderFrame&&inBattle?combat.renderFrame.actors.map(a=>({...a,activity:residents.find(r=>r.id===a.id)?.activity??a.activity})):residents.map(actor=>({...actor,activity:visualActivity(props.visualActions?.find(a=>a.actor===actor.id))??actor.activity,name:actor.username,color:players.find(p=>p.id===actor.id)?.color??'#567d70',relation:actor.id===me?'ally':'neutral'})),props:assembledProps,selected:inBattle?combat?.renderFrame.selected:selected,route:inBattle?combat?.renderFrame.route:route,ranges:inBattle?combat?.renderFrame.ranges:explorationTarget==='move'?cells.filter(c=>c.walkable):[],danger:inBattle?combat?.renderFrame.danger:[]}),[props.results,sceneMotionFeed,props.visualActions,fireballPreparation,position.sceneId,map,artCells,residents,players,me,assembledProps,selected,route,combat?.renderFrame,inBattle,explorationTarget,cells]);
  return <section className="scene-view" hidden={hidden} data-level={map?.level} data-scene-id={position.sceneId}
    aria-label={map?.level===3?'室内地图':'城镇及野外地图'}>
    <SceneCanvas renderFrame={{...renderFrame,battle:inBattle,annotations,interactions,activeComponent:componentId}} onRenderReady={renderReady} onRenderZoom={setRendererZoom} host={host} camera={{center,zoom,span}} onCamera={next=>{setCenter(next.center);setZoom(next.zoom);}}
      className="scene-board" entryPulse={entryPulse} meteors={meteors} exitRing={battleView?.battle.exitCells??props.closingBattle?.exitCells} ringClosing={!!props.closingBattle} label={inBattle?'六边形战场':'场景六边格'} drawGround={ground} drawOverlay={inBattle&&combat?combatOverlay:overlay}
      drawActivity={drawActivity} drawHighlights={inBattle?combat?.drawHighlights:undefined} selection={selection}
      selectionMode={inBattle?combat?.selectionMode:explorationTarget??"inspect"} onCancelSelection={explorationTarget==='move'?cancelSelection:undefined}
      canSelect={inBattle?combat?.canSelect:explorationTarget==='move'?h=>!!index.get(cellKey(h))?.walkable:undefined} numbers={numbers} onHover={inBattle?combat?.onHover:undefined} onSelect={(h,point)=>{
        if(props.closingBattle)return;
        if(inBattle){combat?.onSelect(h);return;}
        const hit=point?hitInteraction(interactions,point,scenePoint):undefined;
        const target=hit?.cell??h;
        if(explorationTarget==='move'){
          setComponentId(hit?.id??null);
          setSelected(index.has(cellKey(target))?target:null);
          moveToCell(target,hit);
          return;
        }
        if(selected&&same(target,selected)&&componentId===(hit?.id??null))return;
        if(!selected||!same(target,selected)||componentId!==(hit?.id??null))setPreview([]);
        setComponentId(hit?.id??null);
        setSelected(index.has(cellKey(target))?target:null);
      }}/>
    {battleView?<BattleView key={battleView.battle.id} {...battleView} sharedMap={sharedMap}/>:
      <div className={'exploration-controls '+(props.explorationCollapsed?'folded':'')}>
        <button className="exploration-toggle" aria-label={props.explorationCollapsed?'展开探索栏':'收起探索栏'} aria-controls="exploration-tools" aria-expanded={!props.explorationCollapsed} onClick={()=>{setExplorationTarget(null);props.onToggleExploration();}}>{props.explorationCollapsed?'▴':'▾'}</button>
        <div id="exploration-tools" hidden={props.explorationCollapsed}>
      <Hotbar exploration portrait={renderFrame.actors.find(a=>a.id===me)} character={residents.find(p=>p.id===me)?{name:residents.find(p=>p.id===me)!.username,hp:residents.find(p=>p.id===me)!.hp,maxHp:residents.find(p=>p.id===me)!.maxHp}:undefined} signature={JSON.stringify([hotbarRevision,fireballPreparation,position.sceneId])} connected={connected}
        busy={busy||moving} mode={explorationTarget??'inspect'} points={null} armor={0} onMessage={onMessage}
        onEdit={()=>setExplorationTarget(null)} onAction={entry=>{
          if(entry.command==='equipment'){cancelSelection();onEquipment();return;}
          if(['potion','antidote','bandage'].includes(entry.command)){
            cancelSelection();
            void action('/character/action',{action:entry.command});return;
          }
          if(entry.command==='move'){setExplorationTarget(mode=>mode==='move'?null:'move');return;}
          if(entry.command==='skill:fireball'&&fireballPreparation!=='READY'){
            cancelSelection();
            void action('/scene/action',{action:entry.command,requestId:crypto.randomUUID()});return;
          }
          setExplorationTarget(entry.command==='quick-shot'?'attack':entry.command);
        }}
        commands={<QyButton variant="secondary" aria-pressed={!explorationTarget} onClick={cancelSelection}>{explorationTarget?'取消选格':'查看 / 交互'}</QyButton>}/></div></div>}
    {!inBattle&&<MapChrome title={map?.name??'正在载入场景'} subtitle={map?.level===3?`${worldName} › ${map.name.split(' · ')[0]}`:worldName} zoom={rendererZoom??Math.round(zoom*100)}
      onZoom={zoomBy} onFit={fit} onLocate={()=>locate(position)} onMessage={onMessage} toolsClass="scene-tools"/>}
    {error&&<div className="scene-error" role="alert">{error}<QyButton onClick={()=>setReload(v=>v+1)}>重试</QyButton></div>}
    {map&&!inBattle&&<PlaceActions title={targetName} subtitle={lootState?.hint??status} primary={primary} progress={<>
      {progress&&selected&&same(selected,progress.cell)&&
        (progress.personal?(!chosenComponent||chosenComponent.kind==='service'):componentId===progress.targetId||!componentId&&cellComponents.length<=1)&&
        <ActionProgressCard action={progress} clock={clock} disabled={busy||!connected} onStop={()=>void action('/production/cancel')}/>}
      {focusedLoot?.kind==='chest'&&<p className="chest-view-status" aria-live="polite">
        {props.chestViews?.[focusedLoot.id]?(props.chestViews[focusedLoot.id].viewerId===me?'你正在查看':'有人正在查看'):'货箱可查看'}
        {props.chestRestocks?.[focusedLoot.id]?` · ${props.chestRestocks[focusedLoot.id]>clock?`补货剩 ${Math.ceil((props.chestRestocks[focusedLoot.id]-clock)/1000)} 秒`:'补货已就绪，等待关闭货箱'}`:''}
      </p>}
    </>} secondary={<>{secondary}<span ref={props.onSocialHost}/></>}
      choices={<PlaceComponents items={cellComponents} selected={chosenComponent?.id} onSelect={id=>{if(id!==componentId){setPreview([]);setComponentId(id);}}}/>}
      onClose={selected?()=>{setSelected(null);setComponentId(null);}:undefined}>
      {service==='inn'&&showRoomService&&!resting&&<p>{keeper?'停下后可休整 · 5 铜币 · 10 秒':'掌柜暂时无法提供服务'}</p>}
      {selectedDoor&&map.level!==3&&!atDoor&&!closedDoor&&<p>到门口后可以进入。</p>}
    </PlaceActions>}
  </section>;
}
