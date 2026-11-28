/** Deterministic source artwork for the approved moss-stone button.
 * Creates a new texture from drawing primitives; does not edit the rejected AI candidates.
 * Run from the repository root: node scripts/generate-button-assets.mjs
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
const width=192,height=64,pixels=Buffer.alloc(width*height*4);
const palette={fill:[52,92,73],edge:[30,59,44],shade:[36,72,53],light:[62,106,85],leaf:[143,174,114],stone:[124,138,107],cream:[232,230,210]};
function inside(x,y){
  if(x<1||x>=width-1||y<1||y>=height-1)return false;
  const dy=Math.min(y,height-1-y),inset=dy===1?7:dy===2?5:dy<5?3:1;
  return x>=inset&&x<width-inset;
}
function paint(x,y,color,alpha=255){if(!inside(x,y))return;const i=(y*width+x)*4;pixels.set([...palette[color],alpha],i);}
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!inside(x,y)||x>=32&&x<160&&y>=12&&y<52)continue;
  const boundary=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!inside(x+dx,y+dy));
  paint(x,y,boundary?'edge':y<5?'light':y>=height-5||x<4||x>=width-4?'shade':'fill',boundary?128:255);
}
function rect(x,y,w,h,color){for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)paint(xx,yy,color);}
// Ornaments stay wholly inside the fixed left/right AND bottom corner slices.
rect(9,55,2,4,'cream');rect(11,57,3,2,'cream');
rect(18,56,2,3,'leaf');rect(22,54,2,5,'leaf');rect(26,52,2,7,'leaf');
rect(178,55,2,4,'cream');rect(174,57,4,2,'cream');
rect(164,54,2,5,'leaf');rect(168,56,2,3,'leaf');
rect(159+3,58,8,2,'stone');rect(162+2,56,4,2,'stone');
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([size,t,data,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
const scanlines=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)pixels.copy(scanlines,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(scanlines)),chunk('IEND',Buffer.alloc(0))]);
const directory=new URL('../frontend/src/components/assets/',import.meta.url);await mkdir(directory,{recursive:true});
await writeFile(new URL('qingyu-button-frame.png',directory),png);
await writeFile(new URL('qingyu-button-frame.json',directory),JSON.stringify({width,height,slice:{top:12,right:32,bottom:12,left:32},fill:'#345C49',center:'transparent; filled by renderer',edgeAlpha:[0,128,255],source:'scripts/generate-button-assets.mjs',design:'Claude Opus 5.5 moss-stone concept approved 2026-11-28'},null,2)+'\n');
console.log('Generated 192x64 moss-stone frame; text-free; one-pixel alpha boundary; ornaments confined to fixed corners.');
