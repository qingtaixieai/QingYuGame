export type RendererUi={tab?:'places'|'players'|'inventory'|'chat'|'codex';characterPage?:'equipment'|'bag'|'craft';sidebarOpen?:boolean;chatMode?:'public'|'private'|'journal';chatPeer?:string|null;view?:'world'|'battle';battleId?:string};
export function readRendererUi(user:string):RendererUi{
 try{const data=JSON.parse(sessionStorage.getItem('qingyu-renderer-ui-v1:'+user)??'null');if(!data||typeof data.at!=='number'||Date.now()-data.at<0||Date.now()-data.at>300000)return {};const value=data.value,result:RendererUi={};
 if(['places','players','inventory','chat','codex'].includes(value?.tab))result.tab=value.tab;
 if(['equipment','bag','craft'].includes(value?.characterPage))result.characterPage=value.characterPage;
 if(typeof value?.sidebarOpen==='boolean')result.sidebarOpen=value.sidebarOpen;
 if(['public','private','journal'].includes(value?.chatMode))result.chatMode=value.chatMode;
 if(value?.chatPeer===null||typeof value?.chatPeer==='string')result.chatPeer=value.chatPeer;
 if(['world','battle'].includes(value?.view))result.view=value.view;
 if(typeof value?.battleId==='string')result.battleId=value.battleId;
 return result;}catch{return {};}
}
export function saveRendererUi(user:string,value:RendererUi){try{sessionStorage.setItem('qingyu-renderer-ui-v1:'+user,JSON.stringify({at:Date.now(),value}));}catch{}}
export function clearRendererUi(user:string){try{sessionStorage.removeItem('qingyu-renderer-ui-v1:'+user);}catch{}}
