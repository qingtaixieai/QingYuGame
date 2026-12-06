export type BoatPose={y:number;roll:number;pitch:number;yaw:number};
export function boatPose(now:number,traveling:boolean,reduced:boolean,yaw:number):BoatPose{
 if(reduced)return {y:0,roll:0,pitch:0,yaw};
 const strength=traveling?1:.45;
 return {y:Math.sin(now*.0015)*.025*strength,roll:Math.sin(now*.0019)*.025*strength,pitch:Math.cos(now*.0016)*.017*strength,yaw};
}
/** The passenger root uses exactly the deck's yaw, roll and pitch, including its vertical displacement. */
export function aboardPoint(p:{x:number;z:number},pose:BoatPose,index:number){
 const x=index%2?-.39:.39,z=Math.floor(index/2)*.6-.3,y=.35;
 const rollX=x*Math.cos(pose.roll)-y*Math.sin(pose.roll),rollY=x*Math.sin(pose.roll)+y*Math.cos(pose.roll);
 const py=rollY*Math.cos(pose.pitch)-z*Math.sin(pose.pitch),pz=rollY*Math.sin(pose.pitch)+z*Math.cos(pose.pitch);
 return {x:p.x+rollX*Math.cos(pose.yaw)+pz*Math.sin(pose.yaw),y:pose.y+py,z:p.z-rollX*Math.sin(pose.yaw)+pz*Math.cos(pose.yaw)};
}
