export type LoadPhase='idle'|'checking'|'downloading'|'preparing'|'ready'|'error';
export type LoadSnapshot={phase:LoadPhase;error?:string};
/** Cancellation invalidates continuations, including native imports which cannot be aborted. */
export class RendererSwitchLoad {
 private generation=0;
 private value:LoadSnapshot={phase:'idle'};
 private emit:(state:LoadSnapshot)=>void;
 constructor(emit:(state:LoadSnapshot)=>void){this.emit=emit;}
 get snapshot(){return this.value;}
 private set(state:LoadSnapshot){this.value=state;this.emit(state);}
 cancel(){this.generation++;this.set({phase:'idle'});}
 async start(check:()=>void|Promise<void>,load:(phase:(p:LoadPhase)=>void)=>Promise<void>,enter:()=>void){
  if(['checking','downloading','preparing','ready'].includes(this.value.phase))return;
  const token=++this.generation,valid=()=>token===this.generation;
  const phase=(p:LoadPhase)=>{if(valid())this.set({phase:p});};
  phase('checking');
  try{await check();if(!valid())return;phase('downloading');await load(phase);if(!valid())return;phase('ready');enter();}
  catch(error){if(valid())this.set({phase:'error',error:error instanceof Error?error.message:'3D资源加载失败，请重试'});}
 }
}
