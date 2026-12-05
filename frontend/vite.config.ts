import { defineConfig,loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>{
 const buildId=Date.now().toString(36);
 const backend=loadEnv(mode,'.','QINGYU_').QINGYU_DEV_BACKEND||'http://127.0.0.1:8080';
 return {
  define:{__QY_BUILD_ID__:JSON.stringify(buildId)},
  plugins:[react(),{name:'qingyu-renderer-assets',generateBundle(_options,bundle){
    const files=new Set<string>();
    const collect=(name:string)=>{if(files.has(name))return;const asset=bundle[name];if(!asset)return;files.add(name);if(asset.type==='chunk'){asset.imports.forEach(collect);const css=(asset as typeof asset&{viteMetadata?:{importedCss:Set<string>}}).viteMetadata?.importedCss;css?.forEach(collect);}};
    for(const asset of Object.values(bundle))if(asset.type==='chunk'&&/WorldMap3D|SceneSurface3D|PreviewQueue/.test(asset.name))collect(asset.fileName);
    this.emitFile({type:'asset',fileName:'renderer-assets.json',source:JSON.stringify({buildId,files:[...files]})});
   }}],
  build:{rollupOptions:{input:{game:'index.html'}}},
  server:{port:5173,strictPort:true,proxy:{'/api':{target:backend},'/ws':{target:backend.replace(/^http/,'ws'),ws:true}}}
 };
});
