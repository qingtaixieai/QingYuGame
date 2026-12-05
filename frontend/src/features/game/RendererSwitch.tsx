import {useEffect,useRef,useState} from 'react';
import {TreePine} from 'lucide-react';
import {is3D} from '../render3d/core/mode';
import {RendererSwitchLoad,type LoadSnapshot} from './rendererSwitchState';
import {ForestLoading} from './forest/ForestLoading';

export function RendererSwitch({onBeforeSwitch}:{onBeforeSwitch?:()=>void}){
 const before=useRef(onBeforeSwitch);before.current=onBeforeSwitch;
 const [state,setState]=useState<LoadSnapshot>({phase:'idle'}),loader=useRef<RendererSwitchLoad|null>(null),abort=useRef<AbortController|null>(null);
 if(!loader.current)loader.current=new RendererSwitchLoad(setState);
 const cancel=()=>{loader.current?.cancel();abort.current?.abort();};
 useEffect(()=>()=>{loader.current?.cancel();abort.current?.abort();},[]);
 const start=()=>{
  if(is3D()){before.current?.();const url=new URL(location.href);url.searchParams.set('renderer','2d');location.assign(url.href);return;}
  void loader.current!.start(()=>{
   const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');if(!gl)throw Error('当前设备无法使用WebGL2，请继续使用2D画面。');gl.getExtension('WEBGL_lose_context')?.loseContext();
  },async phase=>{
   const controller=new AbortController();abort.current=controller;const timeout=setTimeout(()=>controller.abort(),45000);
   try{
   if(!import.meta.env.DEV){
    const response=await fetch(import.meta.env.BASE_URL+'renderer-assets.json',{signal:controller.signal,cache:'no-cache'});
    if(!response.ok)throw Error('资源清单加载失败，请重试。');
    const manifest=await response.json() as {buildId:string;files:string[]};if(manifest.buildId!==__QY_BUILD_ID__)throw Error('游戏已更新，请先刷新当前2D页面再切换。');if(!Array.isArray(manifest.files)||!manifest.files.length)throw Error('资源清单不完整，请刷新后重试。');
    for(const file of manifest.files){const url=new URL(file,new URL(import.meta.env.BASE_URL,location.origin));if(url.origin!==location.origin)throw Error('资源地址与游戏不一致。');const asset=await fetch(url,{signal:controller.signal});if(!asset.ok)throw Error('3D资源暂不可用，请刷新或重试。');await asset.arrayBuffer();}
   }
   if(controller.signal.aborted)throw Error('加载已取消或超时，请重试。');
   await Promise.all([import('../render3d/WorldMap3D'),import('../render3d/SceneSurface3D')]);
   if(controller.signal.aborted)throw Error('加载已取消或超时，请重试。');phase('preparing');
   }catch(error){if(controller.signal.aborted)throw Error('加载已取消或超时，请重试。');throw error;}finally{clearTimeout(timeout);}
  },()=>{before.current?.();const url=new URL(location.href);url.searchParams.set('renderer','3d');location.assign(url.href);});
 };
 return <><button className="top-toggle renderer-switch" title={is3D()?'切换到2D画面':'加载并切换到3D画面'} aria-label={is3D()?'切换到2D画面':'加载并切换到3D画面'} onClick={start}><TreePine size={22}/></button>{state.phase!=='idle'&&<ForestLoading key={state.phase==='error'?'error':'loading'} state={state} onCancel={cancel} onRetry={start}/>}</>;
}
