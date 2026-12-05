import test from 'node:test';import assert from 'node:assert/strict';
import {RendererSwitchLoad} from '../frontend/src/features/game/rendererSwitchState.ts';
test('cancelled import completion cannot navigate; retry can complete once',async()=>{
 const states=[];const loader=new RendererSwitchLoad(s=>states.push(s.phase));let release,entries=0;
 const pending=loader.start(()=>{},()=>new Promise(r=>release=r),()=>entries++);await Promise.resolve();loader.cancel();release();await pending;assert.equal(entries,0);assert.equal(loader.snapshot.phase,'idle');
 await loader.start(()=>{},async p=>p('preparing'),()=>entries++);assert.equal(entries,1);assert.equal(loader.snapshot.phase,'ready');
});
test('duplicate click is ignored; WebGL failure never downloads or navigates',async()=>{
 let calls=0,release;const loader=new RendererSwitchLoad(()=>{});
 const first=loader.start(()=>{},()=>{calls++;return new Promise(r=>release=r);},()=>{});await Promise.resolve();await loader.start(()=>{},async()=>{calls++;},()=>{});assert.equal(calls,1);release();await first;
 const failure=new RendererSwitchLoad(()=>{});await failure.start(()=>{throw Error('WebGL2不可用');},async()=>{calls++;},()=>assert.fail());assert.equal(calls,1);assert.equal(failure.snapshot.error,'WebGL2不可用');
});
test('a cancelled request rejection cannot override a successful retry',async()=>{let reject;const loader=new RendererSwitchLoad(()=>{});const old=loader.start(()=>{},()=>new Promise((_,r)=>reject=r),()=>assert.fail());await Promise.resolve();loader.cancel();await loader.start(()=>{},async()=>{},()=>{});reject(Error('old failure'));await old;assert.equal(loader.snapshot.phase,'ready');});
test('an asynchronous download failure reports error without entering',async()=>{const loader=new RendererSwitchLoad(()=>{});await loader.start(()=>{},async()=>{throw Error('download interrupted');},()=>assert.fail());assert.equal(loader.snapshot.phase,'error');assert.equal(loader.snapshot.error,'download interrupted');});
