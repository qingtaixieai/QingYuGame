import test from 'node:test';import assert from 'node:assert/strict';
import {ForestLife} from '../frontend/src/features/game/forest/ForestLife.ts';
test('growth never self-completes while stalled; creatures keep local motion',()=>{const f=new ForestLife();f.target=.45;for(let i=0;i<600;i++)f.step(1/60);assert(f.front<=.45);const before=f.animals.map(a=>a.x);for(let i=0;i<60;i++)f.step(1/60);assert(f.front<=.45);assert(f.animals.some((a,i)=>a.x!==before[i]));assert.equal(f.bloom,0);});
test('resuming from background cannot teleport gardener, and target is monotonic',()=>{const f=new ForestLife();f.target=.8;const x=f.gardener;f.step(100);assert(f.gardener-x<3);f.target=.2;assert.equal(f.target,.8);f.complete=true;for(let i=0;i<120;i++)f.step(1/60);assert(f.bloom>0);});

import {RendererSwitchLoad} from '../frontend/src/features/game/rendererSwitchState.ts';
test('actual loader ready sets completion immediately; failure does not bloom',async()=>{const f=new ForestLife(),loader=new RendererSwitchLoad(s=>f.applyLoad(s));await loader.start(()=>{},async phase=>phase('preparing'),()=>assert.equal(f.complete,true));assert.equal(f.complete,true);const failed=new ForestLife(),bad=new RendererSwitchLoad(s=>failed.applyLoad(s));await bad.start(()=>{},async()=>{throw Error('network');},()=>assert.fail());assert.equal(failed.complete,false);assert.equal(failed.bloom,0);});
