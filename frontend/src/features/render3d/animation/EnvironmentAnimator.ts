import {Mesh,MeshStandardMaterial,type Material,type Object3D} from 'three';
export type EnvironmentKind='wind'|'water'|'sail'|'glow';
/** Shader motion preserves instanced batches. Clones belong here; base assets belong to ModelLibrary. */
export class EnvironmentAnimator{
 readonly time={value:0};readonly motion={value:1};
 private clones=new Map<string,MeshStandardMaterial>();
 material(base:Material,kind:EnvironmentKind):Material{
  if(!(base instanceof MeshStandardMaterial))return base;
  const key=base.uuid+':'+kind,old=this.clones.get(key);if(old)return old;
  const value=base.clone();value.userData.environment=kind;
  value.customProgramCacheKey=()=> 'qy-environment-v1:'+kind;
  value.onBeforeCompile=shader=>{
   shader.uniforms.qyTime=this.time;shader.uniforms.qyMotion=this.motion;
   const uniforms='uniform float qyTime;\nuniform float qyMotion;\n';
   shader.vertexShader=uniforms+shader.vertexShader;
   shader.fragmentShader=uniforms+shader.fragmentShader;
   if(kind!=='glow'){
    const world='vec4 qyP=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nqyP=instanceMatrix*qyP;\n#endif\nqyP=modelMatrix*qyP;\n';
    const deform=kind==='water'?'transformed.y+=sin(qyTime*1.2+qyP.x*.9+qyP.z*.7)*.012*qyMotion;':kind==='sail'?'transformed.z+=sin(qyTime*1.7+qyP.x+qyP.z)*.04*(position.x+.5)*qyMotion;':'transformed.x+=sin(qyTime*1.1+qyP.x*.45+qyP.z*.6)*.018*(position.y+.5)*qyMotion;';
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+world+deform);
   }else shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10*(.9+.1*sin(qyTime*1.7)*qyMotion);');
  };
  this.clones.set(key,value);return value;
 }
 decorate(root:Object3D,kind:string){
  const leaves=new Set(['496f50','678659','64864b','e4c685']),glow=new Set(['e9bf70','d5b56e','e3bc70']);
  root.traverse(node=>{if(!(node instanceof Mesh)||Array.isArray(node.material)||!(node.material instanceof MeshStandardMaterial))return;
   const color=node.material.color.getHexString();
   if(/tree|wood|forest|flowers/.test(kind)&&leaves.has(color))node.material=this.material(node.material,'wind');
   else if(['a5c2b0','eee2bc'].includes(color))node.material=this.material(node.material,'sail');
   else if(glow.has(color))node.material=this.material(node.material,'glow');
  });
 }
 tick(now:number,reduced:boolean){this.time.value=now/1000;this.motion.value=reduced?0:1;}
 dispose(){for(const m of this.clones.values())m.dispose();this.clones.clear();}
}
