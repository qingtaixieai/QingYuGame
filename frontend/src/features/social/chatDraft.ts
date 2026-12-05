type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const key=(user:string,peer:string|null)=>`qingyu-draft-v1:${user}:${peer??'public'}`;
export function readDraft(storage:StorageLike,user:string,peer:string|null,now=Date.now()){
 try{const item=JSON.parse(storage.getItem(key(user,peer))??'null');return item&&typeof item.text==='string'&&typeof item.at==='number'&&now-item.at>=0&&now-item.at<3600000?item.text.slice(0,1000):'';}catch{return '';}
}
export function saveDraft(storage:StorageLike,user:string,peer:string|null,text:string,now=Date.now()){
 try{if(!text)storage.removeItem(key(user,peer));else storage.setItem(key(user,peer),JSON.stringify({text:text.slice(0,1000),at:now}));}catch{/* Storage denial must never block chat. */}
}
