import type {Status} from './shared/status';
export type {Status} from './shared/status';
import {useEffect,useState} from 'react';
import {api} from './api';
import {BuffBar} from './components/BuffBar';
import {persistentBuffs,guardBuffs} from './shared/buffEffects';
import type {GuardState} from './shared/buffEffects';
import './statuses.css';
type Data={statuses:Status[];paused:boolean;selectedAmmo:string};
export function StatusPanel({revision,compact=false,ammoOnly=false,inBattle=false,battleStatuses,guard,layoutKey}:{revision:string|number;compact?:boolean;ammoOnly?:boolean;inBattle?:boolean;battleStatuses?:Status[];guard?:GuardState;layoutKey?:string|number}){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 useEffect(()=>{if(compact&&inBattle)return;let alive=true;api<Data>('/character/status').then(d=>{if(alive){setData(d);setError('');}}).catch(e=>{if(alive)setError((e as Error).message);});return()=>{alive=false;};},[revision,compact,inBattle]);
 async function ammo(code:string){setSaving(true);try{await api('/character/ammo',{code});setData(d=>d?{...d,selectedAmmo:code}:d);setError('');}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
 const effects=[...persistentBuffs(compact&&inBattle?battleStatuses??[]:data?.statuses??[],compact&&inBattle?false:data?.paused??false),...(compact?guardBuffs(guard):[])];
 if(compact)return <BuffBar effects={effects} floating layoutKey={layoutKey??revision}/>;
 return <section className={'status-panel'+(ammoOnly?' status-ammo-only':'')} aria-label={ammoOnly?'弹药选择':'状态与弹药'}><h3>{ammoOnly?'弹药':'状态与弹药'}</h3><label>使用弹药 <select disabled={!data||saving} aria-busy={saving} value={data?.selectedAmmo??'arrow'} onChange={e=>void ammo(e.target.value)}><option value="arrow">普通箭</option><option value="poison_arrow">毒箭</option></select></label><small>耗尽后不会自动替换</small>{!ammoOnly&&<BuffBar effects={effects}/>}{!ammoOnly&&!effects.length&&<p>当前没有状态效果</p>}{error&&<p role="status">{error}</p>}</section>;
}
