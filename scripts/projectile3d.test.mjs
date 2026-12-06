import test from 'node:test';import assert from 'node:assert/strict';
import {projectileProgress} from '../frontend/src/features/render3d/animation/MotionTimeline.ts';
test('projectile flight uses elapsed time, independent of absolute performance clock',()=>{
 const m={at:10000,hitAt:10220,age:220};assert.equal(projectileProgress(m),1);assert.equal(projectileProgress({...m,age:35}),0);assert.ok(projectileProgress({...m,age:120})>.4);
});
