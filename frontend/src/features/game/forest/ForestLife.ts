/** Original presentation simulation. Reference ideas: layered ecology and a watering frontier.
 * It never changes the loader, network state or game world. Values are not download percentages. */
import type {LoadSnapshot} from '../rendererSwitchState';
export class ForestLife {
 private goal=0;
 front=0;time=0;gardener=28;bloom=0;complete=false;reaction=0;
 readonly animals=Array.from({length:9},(_,i)=>({x:32+i*35,y:i<3?35+i*8:86,visible:0}));
 get target(){return this.goal;}
 applyLoad(state:LoadSnapshot){this.target=state.phase==='ready'?1:state.phase==='preparing'?.82:state.phase==='downloading'?.4:.05;this.complete=state.phase==='ready';}
 set target(value:number){if(Number.isFinite(value))this.goal=Math.max(this.goal,Math.min(1,Math.max(0,value)));}
 step(seconds:number,reduced=false){
  const dt=Math.max(0,Math.min(.05,seconds));this.time+=dt;this.reaction=Math.max(0,this.reaction-dt);
  const desired=28+this.goal*360;
  this.gardener=reduced?desired:Math.min(desired,this.gardener+dt*42);
  this.front=(this.gardener-28)/360;
  this.bloom=Math.min(1,this.bloom+(this.complete?dt*3:0));
  this.animals.forEach((a,i)=>{const active=this.front>(i+1)/13; a.visible=reduced?(active?1:0):Math.min(1,Math.max(0,a.visible+(active?dt*2:-dt*2)));const base=30+i*35;
   a.x=base+(reduced?0:Math.sin(this.time*(.45+i*.09)+i)*9);a.y=i<3?34+i*8+(reduced?0:Math.cos(this.time*1.6+i)*3):91+(i%2)*4;
  });
 }
}
