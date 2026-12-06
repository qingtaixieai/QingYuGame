import {Group,Mesh,MeshBasicMaterial,RingGeometry,IcosahedronGeometry,Vector3,type Frustum} from 'three';
/** Fixed budgets: eight chimney emitters, three puffs each, and six boat wake rings. */
export class AmbientEffects{
 readonly root=new Group();private smoke=new Group();private wake=new Group();
 private puffGeometry=new IcosahedronGeometry(.12,0);private ring=new RingGeometry(.15,.19,12);
 private mist=new MeshBasicMaterial({color:'#c5c5b6',transparent:true,opacity:.18,depthWrite:false});
 private foam=new MeshBasicMaterial({color:'#d6e8d6',transparent:true,opacity:.35,depthWrite:false});
 constructor(){this.root.add(this.smoke,this.wake);for(let i=0;i<6;i++){const n=new Mesh(this.ring,this.foam);n.rotation.x=-Math.PI/2;this.wake.add(n);}}
 sync(chimneys:readonly {x:number;y:number;z:number}[]){
  this.smoke.clear();for(const p of chimneys.slice(0,8)){const group=new Group();group.position.set(p.x,p.y,p.z);for(let i=0;i<3;i++)group.add(new Mesh(this.puffGeometry,this.mist));this.smoke.add(group);}
 }
 tick(now:number,reduced:boolean,frustum?:Frustum){
  this.smoke.visible=!reduced;
  for(const [j,g] of this.smoke.children.entries()){g.visible=!frustum||frustum.containsPoint(g.position);for(let i=0;i<g.children.length;i++){const age=(now/3200+i/3+j*.17)%1,n=g.children[i];n.position.set(age*.23,age*.8,Math.sin(age*3+j)*.06);n.scale.setScalar(Math.sin(age*Math.PI)*(.5+age));}}
 }
 boat(p:{x:number;z:number},yaw:number,now:number,traveling:boolean,reduced:boolean){
  this.wake.visible=traveling&&!reduced;this.wake.position.set(p.x,.015,p.z);this.wake.rotation.y=yaw;
  for(const [i,n] of this.wake.children.entries()){const age=(now/1100+i/6)%1;n.position.z=-.7-age*2;n.scale.set(.6+age*1.2,.3+age*.5,1);}
 }
 dispose(){this.smoke.clear();this.wake.clear();this.root.clear();this.root.removeFromParent();this.puffGeometry.dispose();this.ring.dispose();this.mist.dispose();this.foam.dispose();}
}
