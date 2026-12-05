import {TreePine} from "lucide-react";


export function Brand({hideMark=false}:{hideMark?:boolean}={}){return <div className="brand">{!hideMark&&<span className="brand-mark"><TreePine size={22}/></span>}<div><strong>青屿</strong><span>一方天地，万种旅途</span></div></div>}
