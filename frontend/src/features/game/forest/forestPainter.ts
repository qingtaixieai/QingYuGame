import type {ForestLife} from './ForestLife';
export const FOREST_WIDTH=448,FOREST_HEIGHT=112;
const seed=(i:number)=>(Math.sin(i*42.35+3)*7819.41)%1;
/** Original Canvas2D artwork; no downloaded source or external image dependencies. */
export function paintForest(g:CanvasRenderingContext2D,f:ForestLife){
 const box=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
 const blob=(x:number,y:number,w:number,h:number,c:string)=>{box(x-w/2+2,y-h/2,w-4,h,c);box(x-w/2,y-h/2+2,w,h-4,c);};
 g.clearRect(0,0,448,112);g.save();g.beginPath();g.roundRect(1,1,446,110,27);g.clip();
 box(0,0,448,112,'#e6e8cf');box(0,36,448,48,'#c6d3b2');
 blob(47,22,24,24,'#fbefba');
 for(let i=0;i<6;i++){const x=(i*87+f.time*5)%540-45;blob(x,21+i%2*6,40,8,'#bdcbb7');blob(x,19+i%2*6,40,8,'#fff5dc');}
 for(let i=0;i<19;i++){const x=i*26;blob(x,62,38,28+Math.abs(seed(i))*20,'#a5b89b');}
 box(0,83,448,29,'#957049');box(0,83,448,4,'#c6ac76');
 for(let i=0;i<100;i++)box((i*47)%448,90+(i*13)%23,2+i%3,1,i%2?'#ae895b':'#7e613f');
 const edge=f.gardener+23;
 // Unreached land still has rocks, dry stems and seed bundles; it is not a blank bar.
 for(let i=0;i<22;i++){
  const x=10+i*21;if(x<edge-8)continue;
  if(i%3===0){blob(x,82,13,9,'#8f9986');blob(x-2,79,8,5,'#c1c5a7');box(x+6,83,4,3,'#a7ad95');}
  else{box(x,77,1,9,'#a29863');box(x-3,76,3,1,'#b7ac75');box(x+1,73,3,1,'#c2b483');}
  if(i%4===0){box(x+8,84,7,4,'#947046');box(x+9,82,5,2,'#c1a46a');}
 }
 box(0,81,Math.max(1,edge),5,'#789253');
 // Three different depth rows: silhouettes overlap, rather than isolated tree icons.
 for(let layer=0;layer<3;layer++)for(let i=0;i<14-layer*3;i++){
  const x=15+i*(32+layer*9)+layer*11,base=77+layer*2;
  const amount=Math.max(0,Math.min(1,(edge-x)/31));if(amount<=0)continue;
  const height=(35+Math.abs(seed(i+layer*31))*27-layer*6)*amount;
  const top=base-height,colors=layer===0?['#748f81','#8aa38a','#a2b593']:layer===1?['#42694b','#66854c','#9bab60']:['#345d3c','#6e9148','#b3c16c'];
  box(x-2,top+height*.3,4,base-top-height*.3,'#775c3f');box(x,top+height*.4,1,base-top-height*.4,'#ac8554');
  for(let k=0;k<4;k++){box(x+(k%2?-k:k),base-12-k*5,4,2,'#80603e');box(x+(k%2?-k:k)+2,base-15-k*5,2,4,'#80603e');}
  const sway=Math.round(Math.sin(f.time*1.4+i)*amount);
  for(let crown=0;crown<5;crown++){const dx=[-8,8,0,-4,7][crown]*amount,dy=[12,13,4,0,3][crown]*amount;blob(x+dx+sway,top+dy,24*amount,19*amount,colors[crown%3]);}
  for(let leaf=0;leaf<13;leaf++){const dx=Math.sin(leaf*4.1+i)*15*amount,dy=(leaf%5)*4*amount;box(x+dx+sway,top+dy,3*amount,2*amount,colors[leaf%3]);}
  if(layer===1&&i%3===0){box(x+3,base-14,1,10,'#9aab64');box(x+4,base-13,3,2,'#b5bc73');}
 }
 // Roots and pebbles populate the soil cross-section below the living surface.
 for(let i=0;i<24;i++){const x=12+i*18;if(x>edge)continue;
  box(x,88,2,10,'#6b4423');box(x-3,94,4,2,'#6b4423');box(x-5,95,2,5,'#6b4423');box(x+2,97,5,1,'#bd9b66');
  if(i%2===0){blob(x+9,103,6,4,'#7d8070');box(x+7,101,3,1,'#b4b59c');}
 }
 for(let i=0;i<80;i++){
  const x=5+i*5.6,a=Math.max(0,Math.min(1,(edge-x)/14));if(!a)continue;const h=(3+i%5)*a;
  box(x,87-h,1,h,'#66894c');box(x-2,88-h,2,2,'#9bab62');
  if(i%4===0){box(x,86-h,2,1,'#e2c382');box(x-2,85-h,5,2,i%3?'#c7a179':'#ae785e');}
  if(i%7===0){for(let j=0;j<3;j++){box(x-j,84-j*2,1,6,'#6f8c50');box(x-j-2,83-j*2,4,1,'#a7b773');}}
  if(f.bloom>0&&i%2===0){g.globalAlpha=f.bloom;blob(x,84-h,5,5,i%3?'#f4dcaa':'#dba7a0');box(x,83-h,1,1,'#c49a52');g.globalAlpha=1;}
 }
 // Each animal has persistent motion; no frame recomputes or teleports its position.
 f.animals.forEach((a,i)=>{if(a.visible<.01)return;g.save();g.globalAlpha=a.visible;g.translate(a.x,a.y);g.scale(1.3,1.3);const x=0,y=0;
  if(i<3){const wing=Math.sin(f.time*9+i)*3;blob(x,y,7,6,'#bc9460');box(x+3,y-2,3,2,'#e6c37f');box(x+2,y-3,1,1,'#354532');box(x-4,y+wing,5,2,'#718d89');}
  else if(i%3===0){blob(x,y-4,11,7,'#e2d3a8');box(x+1,y-13,2,8,'#eadfba');box(x+5,y-11,2,7,'#eadfba');box(x+6,y-5,1,1,'#3f493a');}
  else if(i%3===1){blob(x,y-5,14,7,'#bb814c');blob(x+7,y-9,7,7,'#ce9257');box(x+7,y-15,2,4,'#a76b42');box(x-12,y-7,8,4,'#c69a6b');box(x-12,y-7,3,3,'#efe0b8');for(const leg of [-4,4])box(x+leg,y-2,2,4+Math.sin(f.time*6+i+leg),'#755a3d');}
  else{const wing=2+Math.abs(Math.sin(f.time*8+i))*4;blob(x-wing/2,y,wing,6,'#ddb790');blob(x+wing/2,y,wing,6,'#b8b8cc');box(x,y-3,1,7,'#785e46');}g.restore();
 });
 const x=f.gardener,y=84-Math.sin(Math.min(1,f.reaction)*Math.PI)*8,walk=Math.sin(f.time*8)*1.5;
 blob(x,y+2,15,3,'#786b47');box(x-5,y-7,3,8+walk,'#5d5843');box(x+2,y-7,3,8-walk,'#5d5843');
 box(x-6,y-21,13,15,'#628654');box(x-4,y-20,3,11,'#9ba664');box(x-5,y-31,11,11,'#e9c598');
 box(x-6,y-31,3,6,'#67503b');box(x+3,y-27,1,2,'#39463a');box(x-11,y-34,24,4,'#c3a064');box(x-6,y-40,14,7,'#e4c087');box(x-6,y-35,15,2,'#997344');
 box(x+4,y-19,10,3,'#dbb784');box(x+12,y-21,9,8,'#789c9a');box(x+11,y-23,5,2,'#b5c3ac');box(x+20,y-20,5,2,'#789c9a');
 if(!f.complete)for(let i=0;i<9;i++){const t=(f.time*1.8+i/9)%1;box(x+24+t*9,y-18+t*t*16,1,2,'#d8e9cf');}
 if(f.complete)for(let i=0;i<30;i++){const t=(f.time*.8+i/30)%1;box(12+i*14,77-t*45,2,2,i%2?'#f7df91':'#ebbb9b');}
 g.restore();g.strokeStyle=f.complete?'#d4b565':'#819071';g.lineWidth=2;g.beginPath();g.roundRect(1,1,446,110,27);g.stroke();
}
