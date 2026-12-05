import {useEffect,useRef} from 'react';
import {ForestLife} from './ForestLife';
import {paintForest,FOREST_WIDTH,FOREST_HEIGHT} from './forestPainter';
import type {LoadSnapshot} from '../rendererSwitchState';
import './forestLoading.css';
const labels={idle:'准备切换',checking:'检查图形支持',downloading:'正在下载3D资源',preparing:'正在准备3D画面',ready:'准备完成',error:'加载未完成'};
/** This stage illustration deliberately has no percentage: native module import has no byte total. */
export function ForestLoading({state,onCancel,onRetry}:{state:LoadSnapshot;onCancel:()=>void;onRetry:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),dialog=useRef<HTMLElement>(null),life=useRef(new ForestLife()),latest=useRef(state);latest.current=state;
 useEffect(()=>{const before=document.activeElement as HTMLElement|null;dialog.current?.querySelector('button')?.focus();return()=>{if(before?.isConnected)before.focus();};},[]);
 useEffect(()=>{
  const node=canvas.current,g=node?.getContext('2d');if(!g)return;
  let frame=0,previous=0;const media=matchMedia('(prefers-reduced-motion: reduce)');
  const draw=(time:number)=>{
   life.current.applyLoad(latest.current);
   if(!document.hidden){life.current.step(previous?(time-previous)/1000:0,media.matches);paintForest(g,life.current);}
   previous=time;frame=requestAnimationFrame(draw);
  };frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
 },[]);
 return <section ref={dialog} className="forest-loading" role="dialog" aria-modal="true" aria-label="切换游戏画面" onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();onCancel();}if(event.key==='Tab'){const buttons=[...dialog.current!.querySelectorAll('button')];const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}}}>
  <h2>{labels[state.phase]}</h2><canvas ref={canvas} width={FOREST_WIDTH} height={FOREST_HEIGHT} aria-label="精灵浇灌森林，动物在林间活动" onClick={()=>{life.current.reaction=1;}}/>
  <p role="status" aria-live="polite">{state.error??'正在切换画面，游戏中的行动和回合仍会继续。'}</p>
  <div>{state.phase==='error'&&<button onClick={onRetry}>重试</button>}<button onClick={onCancel}>取消切换</button></div>
 </section>;
}
