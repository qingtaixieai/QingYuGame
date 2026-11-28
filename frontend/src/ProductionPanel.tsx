import {ItemIcon} from './CharacterPanel';
import {QyChoice} from './components/QyControls';
import {QyButton} from './components/QyButton';
import type {SceneObject,Recipe,Task,ProductionState} from './shared/production';
export type {SceneObject,Recipe,Task,ProductionState} from './shared/production';
import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {api} from './api';
import type {Item} from './types';
import './production.css';
const facilities:Record<string,string>={portable:'随身',workbench:'工作台',furnace:'熔炉',anvil:'铁砧'};
export function ProductionPanel({state,items,facility,host,disabled,battle,onMessage}:{state:ProductionState|null;items:Item[];facility:SceneObject|null;host:HTMLElement|null;onView:()=>void;disabled:boolean;battle:boolean;clock:number;onMessage:(s:string)=>void}){
 const [busy,setBusy]=useState(false),[selected,setSelected]=useState('bandage'),[batches,setBatches]=useState(1),[message,setMessage]=useState('');
 const lastNotice=useRef<number|undefined>(undefined);
 const recipeList=useRef<HTMLElement>(null);
 useEffect(()=>{const list=recipeList.current,active=list?.querySelector<HTMLElement>('[aria-pressed="true"]');if(!list||!active)return;const top=active.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop;if(top<list.scrollTop)list.scrollTop=top;else if(top+active.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=top+active.offsetHeight-list.clientHeight;},[selected,state?.recipes.length,host]);
 useEffect(()=>{if(!state)return;const timestamp=state.notice?.created_at??0;if(lastNotice.current!==undefined&&timestamp>lastNotice.current&&state.notice)onMessage(state.notice.message);lastNotice.current=timestamp;},[state?.notice?.created_at]);
 useEffect(()=>{if(facility){const r=state?.recipes.find(x=>x.facility===facility.code);if(r){setSelected(current=>state?.recipes.some(recipe=>recipe.code===current&&recipe.facility===facility.code)?current:r.code);setBatches(1);}}},[facility?.id,state?.recipes.length]);
 const task=state?.task,recipe=state?.recipes.find(r=>r.code===selected&&(!facility||r.facility===facility.code)),name=(code:string)=>items.find(i=>i.code===code)?.name||code;
 async function command(path:string,body:object={}){if(busy)return;setBusy(true);setMessage('');try{await api('/production/'+path,body);}catch(e){setMessage((e as Error).message);onMessage((e as Error).message);}finally{setBusy(false);}}
 const enough=!!recipe&&Object.entries(recipe.materials).every(([code,n])=>(items.find(i=>i.code===code)?.available??items.find(i=>i.code===code)?.quantity??0)>=n*batches);
 const hasFacility=recipe?.facility==='portable'||recipe?.facility===facility?.code;
 return <>

 {host&&createPortal(<section aria-label="制作" className="production-in-character qy-panel-content"><p>{facility?`${facility.name} · ${facility.inUse?'有人使用':'空闲'}`:'基础配方随时可看；设施配方需走到设施旁，再点击设施。'}</p><div className="production-columns"><nav ref={recipeList} aria-label="配方列表">{state?.recipes.filter(r=>!facility||r.facility===facility.code).map(r=><QyChoice aria-pressed={r.code===selected} key={r.code} onClick={()=>{setSelected(r.code);setBatches(1);}}><ItemIcon code={r.code}/><span><strong>{r.name}</strong><small>{facilities[r.facility]} · {r.duration/1000}秒</small></span></QyChoice>)}</nav><section>{recipe&&<><h3>{recipe.name} · 每批{recipe.output}件</h3><ul>{Object.entries(recipe.materials).map(([code,n])=>{const i=items.find(i=>i.code===code);const missing=Math.max(0,n*batches-(i?.available??i?.quantity??0));return <li key={code}><strong>{name(code)} ×{n*batches}</strong><small>总量 {i?.quantity||0} / 可用 {i?.available??i?.quantity??0} / 预留 {i?.reserved||0}</small>{missing>0&&<span className="qy-hint qy-hint--danger">缺少 {missing}</span>}</li>;})}</ul><div className="production-batches">{(recipe.batch?[1,5,10]:[1]).map(n=><QyChoice key={n} aria-pressed={n===batches} onClick={()=>setBatches(n)}>{n}批</QyChoice>)}</div><QyButton disabled={busy||disabled||battle||!!task||!enough||!hasFacility} onClick={()=>void command('start',{kind:'craft',recipe:recipe.code,batches,objectId:recipe.facility==='portable'?null:facility?.id})}>开始制作</QyButton>{!hasFacility&&<p>需要在{facilities[recipe.facility]}旁操作</p>}{!enough&&<p>可用材料不足</p>}</>}{task&&<section><h3>正在进行 · 已完成{task.completed}/{task.total}</h3>{state?.reserved.map(r=><p key={r.item_code}>{name(r.item_code)}：预留 {r.quantity}</p>)}<QyButton disabled={busy||disabled} onClick={()=>void command('cancel')}>取消当前任务</QyButton><small>未完成这批的进度丢失；未用材料释放。</small></section>}{!!state?.skinTargets?.length&&<section><h3>可剥皮尸体</h3>{state.skinTargets.map(c=><QyButton key={c.id} disabled={busy||disabled||battle||!!task} onClick={()=>void command('start',{kind:'skin',corpseId:c.id})}>{c.name} · 剥皮8秒</QyButton>)}<p>需手持匕首；成功获得1兽皮，成功或失败都会消耗尸体。</p></section>}</section></div><p role="status">{message||state?.notice?.message}</p></section>,host)}
 </>;
}
