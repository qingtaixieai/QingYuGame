import {QyInput} from './components/QyControls';
import {QyButton} from './components/QyButton';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Skull,Package,X} from 'lucide-react';
import {api} from './api';
import {queueChestLease} from './shared/chestLeaseQueue';
import {ItemIcon} from './CharacterPanel';
import type {BattleState,Hex,Item,LootContainer} from './types';
import './pixel.css';
import './container.css';

const attributes=[['strength','力量'],['agility','敏捷'],['constitution','体魄'],['intellect','智识'],['perception','感知'],['willpower','意志']] as const;
const kindName=(k:string)=>k==='corpse'?'尸体':k==='chest'?'宝箱':'掉落堆';
function remaining(expires:number|null,clock:number){if(expires===null)return '携带中 · 计时暂停';if(expires>=Number.MAX_SAFE_INTEGER)return '固定货箱';const s=Math.max(0,Math.ceil((expires-clock)/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} 后消失`;}

/** 单个容器的独立大页面：点尸体/宝箱/掉落堆 → 复用人物页模板展示。 */
export function ContainerPage({version,battle,me,clock,connected,position,scenePosition,containerId,chestRestocks,onClose,onChanged}:{version:string;battle:BattleState;me:string;clock:number;connected:boolean;position:Hex;scenePosition?:Hex|null;containerId:string;chestRestocks?:Record<string,number>;onClose:()=>void;onChanged:()=>Promise<void>}){
 const [container,setContainer]=useState<LootContainer|null>(null);
 const [contents,setContents]=useState<Item[]>([]);
 const [itemCode,setItemCode]=useState('');
 const [quantity,setQuantity]=useState(1);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [lease,setLease]=useState<{id:string;token:string;scope:string}|null>(null),[readError,setReadError]=useState(''),[retry,setRetry]=useState(0),[openRetry,setOpenRetry]=useState(0);
 const pending=useRef(false),contentReq=useRef(0),panel=useRef<HTMLElement>(null);
 const battleId=battle.active?battle.id:null,own=battle.active?battle.actors.find(a=>a.accountId===me):null;
 const query=`?version=${encodeURIComponent(version)}${battleId?'&battleId='+battleId:''}`;
 const selectedItem=contents.find(i=>i.code===itemCode)||contents[0];
 const sameCell=!!container&&container.id===containerId&&(container.carrierId===me||(!battle.active?scenePosition?container.battleQ===scenePosition.q&&container.battleR===scenePosition.r:container.q===position.q&&container.r===position.r:container.battleQ===own?.q&&container.battleR===own?.r));
 const available=connected&&(!battle.active||battle.turnAccountId===me&&own?.character.life==='alive'&&battle.turnPoints>=2);
 const expired=container?.expiresAt!=null&&container.expiresAt<=clock;
 const isChest=container?.kind==='chest';
 const leaseScope=version+':'+(battleId||'');
 const hasAccess=!isChest||lease?.id===containerId&&lease.scope===leaseScope;
 const restockAt=chestRestocks?.[containerId];
 const canTake=available&&sameCell&&!expired&&!busy&&!loading&&hasAccess&&!readError;
 const cost=battle.active?' · 2点':'';
 useEffect(()=>{panel.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!pending.current){e.stopPropagation();onClose();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 useEffect(()=>{let alive=true;api<{ground:LootContainer[];carried:LootContainer[]}>('/loot'+query).then(d=>{if(!alive)return;const c=[...d.ground,...d.carried].find(x=>x.id===containerId)||null;setContainer(c);if(!c)setError('此处遗留物已被拿走或消失');}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[containerId,query]);
 // Keep the lease tied to identity/location, never to refreshed inventory objects.
 useEffect(()=>{
  let disposed=false,token:string|undefined;
  setLease(null);
  if(!isChest||!sameCell||expired||!connected)return;
  setReadError('');setLoading(true);
  const close=(value:string)=>api('/loot/'+containerId+'/close',{token:value});
  void queueChestLease(containerId,async()=>{
   if(disposed)return;
   const d=await api<{token:string;viewerId:string}>('/loot/'+containerId+'/open',{version,battleId});
   if(disposed){await close(d.token);return;}
   token=d.token;
   setLease({id:containerId,token:d.token,scope:version+':'+(battleId||'')});
  }).catch(e=>{if(!disposed){setReadError(e.message);setLoading(false);}});
  return()=>{
   disposed=true;
   if(token){const closing=token;token=undefined;void queueChestLease(containerId,()=>close(closing)).catch(()=>{});}
  };
 },[isChest,containerId,sameCell,expired,connected,version,battleId,openRetry]);
 useEffect(()=>{
  const req=++contentReq.current;
  setContents([]);setLoading(true);setQuantity(1);
  if(!container||!sameCell||expired||!connected){setLoading(false);return;}
  if(!hasAccess)return;
  setReadError('');
  api<Item[]>('/loot/'+container.id+query).then(d=>{
   if(req===contentReq.current){setContents(d);setItemCode(old=>d.some(x=>x.code===old)?old:d[0]?.code||'');}
  }).catch(e=>{if(req===contentReq.current)setReadError(e.message);}).finally(()=>{if(req===contentReq.current)setLoading(false);});
  return()=>{contentReq.current++;};
 },[container,sameCell,expired,connected,query,hasAccess,retry]);
 async function act(action:string,code?:string,amount?:number){if(pending.current||!container||(action!=='dropCorpse'&&!canTake))return;pending.current=true;setBusy(true);setError('');setNotice('');try{await api('/loot/action',{action,containerId:container.id,code,quantity:amount,version,battleId});setNotice(action==='carry'?'尸体已装入背包，消失计时暂停':action==='dropCorpse'?'尸体已放回地上，按剩余时间继续计时':'物品已放入背包');await onChanged();const d=await api<{ground:LootContainer[];carried:LootContainer[]}>('/loot'+query);const updated=[...d.ground,...d.carried].find(x=>x.id===container.id);if(!updated){onClose();return;}setContainer(updated);setQuantity(1);}catch(e){setError((e as Error).message);}finally{pending.current=false;setBusy(false);}}
 return createPortal(<div className="container-overlay" onClick={e=>e.stopPropagation()}><section ref={panel} tabIndex={-1} className="container-page qy-panel" role="dialog" aria-modal="true" aria-label="遗留物">
  <header className="container-head">
    <span className={'container-glyph kind-'+(container?.kind||'corpse')}>{container?.kind==='corpse'?<Skull size={30}/>:<Package size={30}/>}</span>
    <div className="container-title">
      <h2>{container?container.name:'遗留物'}</h2>
      {container&&<small>{kindName(container.kind)}{container.carrierId?' · 背包中':battle.active||scenePosition?` · 当前场景 ${container.battleQ},${container.battleR}`:` · 地上 ${container.q},${container.r}`} · {remaining(container.expiresAt,clock)}</small>}
    </div>
    {container?.kind==='corpse'&&<span className={'container-badge '+(container.itemCount>0?'fresh':'done')}>{container.itemCount>0?'未搜刮':'已搜刮'}</span>}
    <button className="icon-button" aria-label="关闭" disabled={busy} onClick={onClose}><X size={18}/></button>
  </header>
  <div className="container-body">
    <aside className={'container-portrait kind-'+(container?.kind||'corpse')}>{container?.kind==='corpse'?<Skull size={72}/>:<Package size={72}/>}<span>{container?kindName(container.kind):''}</span></aside>
    <div className="container-detail">
      {!container?<p className="container-note">{error||'正在读取…'}</p>
       :!sameCell?<p className="container-note warn">必须站在此来源所在格，才能打开和拿取。</p>
       :expired?<p className="container-note warn">已到期消失。</p>
       :!connected?<p className="container-note warn">连接或移动状态已变化，请重新打开查看。</p>
       :readError?<div className="container-note warn" role="alert">{readError}<QyButton variant="secondary" className="container-retry" onClick={()=>{setReadError('');if(isChest&&!hasAccess)setOpenRetry(v=>v+1);else setRetry(v=>v+1);}}>重新查看</QyButton></div>
       :loading||!hasAccess?<p className="container-note">{isChest&&!hasAccess?'正在打开货箱…':'正在查看物品…'}</p>
       :<>
        {container.kind==='corpse'&&<div className="container-attrs">{attributes.map(([key,name])=><div key={key}><span>{name}</span><strong>{container[key]}</strong></div>)}</div>}
        <h3 className="container-subtitle">物品 {contents.length>0&&<em>{contents.length} 种</em>}</h3>
        <div className="container-grid">{contents.map(i=><button key={i.code} className={'container-slot '+(selectedItem?.code===i.code?'selected':'')} title={i.description} aria-label={`查看${i.name}`} onClick={()=>{setItemCode(i.code);setQuantity(1);}}><ItemIcon code={i.code}/><span>{i.name}</span><b>{i.quantity}</b></button>)}{!contents.length&&<p className="container-empty">{isChest&&restockAt?(restockAt>clock?`等待补货 · ${Math.ceil((restockAt-clock)/1000)} 秒后到点`:'补货已到点，关闭货箱后补货'):'已搜空'}{container.kind==='corpse'&&!container.carrierId?'，仍可拿走整具尸体。':''}</p>}</div>
        {selectedItem&&<div className="container-item-detail"><strong>{selectedItem.name}</strong><p>{selectedItem.description}</p><label>拿取数量 <QyInput aria-label="拿取数量" type="number" min="1" max={selectedItem.quantity} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label></div>}
       </>}
    </div>
  </div>
  <footer className="container-foot">
    <span className="container-feedback" aria-live="polite">{error||readError||notice||(!available&&battle.active?'等待自己的回合并保留至少2行动点':'')}</span>
    {container&&<div className="container-actions">
      <QyButton variant="secondary" disabled={!canTake||!selectedItem||!Number.isInteger(quantity)||quantity<1||quantity>(selectedItem?.quantity||0)} onClick={()=>void act('take',selectedItem?.code,quantity)}>拿取所选{cost}</QyButton>
      <QyButton variant="secondary" disabled={!canTake||!contents.length} onClick={()=>void act('takeAll')}>全部拿取{cost}</QyButton>
      {container.kind==='corpse'&&(container.carrierId?<QyButton variant="danger" disabled={!connected||busy||battle.active} onClick={()=>void act('dropCorpse')}>丢下尸体</QyButton>:<QyButton variant="primary" disabled={!canTake||contents.length>0} title="请先取空尸体内部物品" onClick={()=>void act('carry')}>拿走空尸体{cost}</QyButton>)}
    </div>}
  </footer>
 </section></div>,document.body);
}
