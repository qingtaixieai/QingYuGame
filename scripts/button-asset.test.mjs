import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {test} from 'node:test';

test('production button frame has exact slice geometry and clean transparent edges', async()=>{
 const root=new URL('../frontend/src/components/assets/',import.meta.url);
 const meta=JSON.parse(await readFile(new URL('qingyu-button-frame.json',root),'utf8'));
 const png=await readFile(new URL('qingyu-button-frame.png',root));
 assert.equal(png.subarray(1,4).toString(),'PNG');
 const chunks=[];let width,height;
 for(let p=8;p<png.length;){const size=png.readUInt32BE(p),type=png.toString('ascii',p+4,p+8),data=png.subarray(p+8,p+8+size);if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);assert.equal(data[8],8);assert.equal(data[9],6);}if(type==='IDAT')chunks.push(data);p+=12+size;}
 assert.deepEqual([width,height],[192,64]);assert.deepEqual([meta.width,meta.height],[width,height]);
 assert.deepEqual(meta.slice,{top:12,right:32,bottom:12,left:32});
 const raw=inflateSync(Buffer.concat(chunks)),stride=width*4+1;
 let visible=0;
 for(let y=0;y<height;y++){
  assert.equal(raw[y*stride],0,'generator must use unfiltered RGBA scanlines');
  for(let x=0;x<width;x++){
   const i=y*stride+1+x*4,[r,g,b,a]=raw.subarray(i,i+4);
   assert([0,128,255].includes(a),'single alpha feather, no blurred fringe');
   if(x>=32&&x<160&&y>=12&&y<52)assert.equal(a,0,'renderer owns center fill');
   if(x===0||y===0||x===width-1||y===height-1)assert.equal(a,0);
   if(a){visible++;assert(r<245&&g<245&&b<245,'no white matte');}
  }
 }
 assert(visible>6000&&visible<8000,'frame must contain border and fixed end artwork');
});
