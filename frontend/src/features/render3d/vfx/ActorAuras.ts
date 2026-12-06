import {Group,Mesh,MeshBasicMaterial,RingGeometry,IcosahedronGeometry} from 'three';
import type {RenderActor} from '../contracts/frame';
/** Bounded shared assets: no per-particle RAF, physics, lights or inventory state. */
export class ActorAuras{
 readonly root=new Group();
 private ring=new RingGeometry(.28,.31,16);
 private spark=new IcosahedronGeometry(.035,0);
 private gold=new MeshBasicMaterial({color:'#f2bd67',transparent:true,opacity:.6,depthWrite:false});
 private green=new MeshBasicMaterial({color:'#85ad57',transparent:true,opacity:.6,depthWrite:false});
 private nodes=new Map<string,Group>();
 sync(actors:readonly RenderActor[]){
  const active=new Set<string>();
  for(const a of actors){
   const cast=a.activity==='chant'||a.activity==='ready',poison=a.statuses?.includes('poison');
   if(a.life!=='alive'||!cast&&!poison||active.size>=32)continue;
   active.add(a.id);let node=this.nodes.get(a.id);
   if(!node){node=new Group();const ring=new Mesh(this.ring,this.gold);ring.rotation.x=-Math.PI/2;ring.position.y=.04;node.add(ring);for(let i=0;i<4;i++)node.add(new Mesh(this.spark,this.gold));this.nodes.set(a.id,node);this.root.add(node);}
   node.userData.ready=a.activity==='ready';node.userData.poison=!cast&&poison;
   for(const child of node.children)(child as Mesh).material=node.userData.poison?this.green:this.gold;
  }
  for(const [id,n] of this.nodes)if(!active.has(id)){n.removeFromParent();this.nodes.delete(id);}
 }
 tick(now:number,reduced:boolean,actor:(id:string)=>Group|undefined){
  for(const [id,n] of this.nodes){const a=actor(id);n.visible=!!a;if(!a)continue;n.position.copy(a.position);const ready=n.userData.ready;
   n.children[0].scale.setScalar(ready?.75:1);
   for(let i=1;i<n.children.length;i++){const t=(reduced?0:now*.0015)+i*Math.PI/2;n.children[i].visible=!reduced;n.children[i].position.set(Math.cos(t)*.32,.55+(ready?.35:((now*.0005+i*.23)%1))*.5,Math.sin(t)*.32);}
  }
 }
 dispose(){this.nodes.clear();this.root.clear();this.root.removeFromParent();this.ring.dispose();this.spark.dispose();this.gold.dispose();this.green.dispose();}
}
