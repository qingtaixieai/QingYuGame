/** Keep HUD clearance in screen space: Three applies zoom around the frustum center. */
export function cameraBounds(width:number,height:number,local:boolean,zoom:number){
 const half=12,aspect=Math.max(.1,width/Math.max(1,height));
 const bias=local?(height<600&&width>height?.4:.2):0;
 const center=-half*bias/Math.max(.01,zoom);
 return {left:-half*aspect,right:half*aspect,top:half+center,bottom:-half+center};
}
