import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {Sparkles,X} from 'lucide-react';
import {QyChoice} from './QyControls';
import {QyButton} from './QyButton';
import type {BuffEffect,BuffIcon} from '../shared/buffEffects';
import './BuffBar.css';

export function BuffSymbol({icon}:{icon:BuffIcon}){
 const index=icon==='poison'?12:2;
 return icon==='effect'?<Sparkles className="qy-buff-symbol" aria-hidden="true"/>:<span aria-hidden="true" className="qy-buff-symbol qy-buff-sprite" style={{backgroundPosition:`${index%4*100/3}% ${Math.floor(index/4)*100/3}%`}}/>;
}
/** Shared rendering only. Callers adapt authoritative statuses and combat snapshots. */
export function BuffBar({effects,floating=false,layoutKey=''}:{effects:readonly BuffEffect[];floating?:boolean;layoutKey?:string|number}){
 const host=useRef<HTMLElement>(null),detailId=useId();
 const [selected,setSelected]=useState<string|null>(null),[anchor,setAnchor]=useState<CSSProperties>({});
 const keys=effects.map(effect=>effect.id).join('|'),active=effects.find(effect=>effect.id===selected);
 useEffect(()=>{if(selected&&!effects.some(effect=>effect.id===selected))setSelected(null);},[keys,selected]);
 useEffect(()=>{if(!active)return;const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!host.current?.contains(event.target))setSelected(null);};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setSelected(null);};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[active?.id]);
 useLayoutEffect(()=>{
  const bar=host.current,shell=bar?.closest<HTMLElement>('.game-shell');if(!floating||!keys||!bar||!shell)return;
  let frame=0;const visible=(element:Element)=>{const box=element.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(element).visibility!=='hidden';};
  const blockers=Array.from(shell.querySelectorAll('.map-title,.initiative-shell,.battle-resources')).filter(visible);
  const measure=()=>{const box=shell.getBoundingClientRect(),style=getComputedStyle(shell);const rail=parseFloat(style.getPropertyValue('--rail-width'))||42,header=parseFloat(style.getPropertyValue('--top-height'))||42;let top=header+8;
   const left=box.left+rail+12,width=Math.min(bar.offsetWidth||280,280);
   for(const obstacle of shell.querySelectorAll('.map-title,.initiative-shell'))if(visible(obstacle)){const rect=obstacle.getBoundingClientRect();if(rect.left<left+width+8&&rect.right>left-8)top=Math.max(top,rect.bottom-box.top+6);}
   const next={left:rail+12,top:Math.round(top),maxWidth:Math.max(44,Math.min(280,box.width-rail-28))};
   setAnchor(old=>old.left===next.left&&old.top===next.top&&old.maxWidth===next.maxWidth?old:next);
   shell.style.setProperty('--qy-buff-top',next.top+'px');shell.style.setProperty('--qy-buff-shift',Math.min(bar.offsetWidth,280)+8+'px');
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};measure();const observer=new ResizeObserver(schedule);observer.observe(bar);observer.observe(shell);blockers.forEach(element=>observer.observe(element));window.addEventListener('resize',schedule);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',schedule);shell.style.removeProperty('--qy-buff-top');shell.style.removeProperty('--qy-buff-shift');};
 },[floating,keys,layoutKey]);
 if(!effects.length)return null;
 return <section ref={host} className={'qy-buff-bar '+(floating?'qy-buff-floating':'qy-buff-inline')} style={floating?anchor:undefined} aria-label="角色状态">
  <div className="qy-buff-list">{effects.map(effect=><QyChoice key={effect.id} className={'qy-buff-chip qy-buff-'+effect.tone} selected={selected===effect.id} aria-label={`${effect.name}，剩余${effect.count}${effect.unit}${effect.paused?'，暂停结算':''}`} aria-expanded={selected===effect.id} aria-controls={selected===effect.id?detailId:undefined} title={effect.description+(effect.paused?' 探索中暂停结算。':'')} onClick={()=>setSelected(id=>id===effect.id?null:effect.id)}><BuffSymbol icon={effect.icon}/><span><strong>{effect.name} <b>{effect.count}{effect.unit}</b></strong>{effect.paused&&<small>暂停结算</small>}</span></QyChoice>)}</div>
  {active&&<div id={detailId} className="qy-buff-detail" role="region" aria-label={active.name+'状态详情'}><header><strong>{active.name}</strong><QyButton variant="secondary" aria-label="关闭状态详情" onClick={()=>setSelected(null)}><X size={16}/></QyButton></header><p>{active.description}</p>{active.paused&&<p>探索中暂停结算，状态仍保留。</p>}</div>}
 </section>;
}
