import test from 'node:test';import assert from 'node:assert/strict';
import {PropAnimator} from '../frontend/src/features/render3d/animation/PropAnimator.ts';
import {ModelLibrary} from '../frontend/src/features/render3d/models/ModelLibrary.ts';
import {visualActivity} from '../frontend/src/features/render3d/animation/visualActivity.ts';
test('same-cell chest hinges remain independent, snapshots do not restart a transition',()=>{
 const a=new PropAnimator(),lib=new ModelLibrary(),one=lib.create('chest'),two=lib.create('chest');
 a.sync('1',one,false,0);a.sync('2',two,false,0);a.sync('1',one,true,10);a.sample(100,false);
 const angle=one.getObjectByName('hinge').rotation.x;assert.ok(angle<0);assert.equal(two.getObjectByName('hinge').rotation.x,0);
 a.sync('1',one,true,110);a.sample(400,false);assert.ok(one.getObjectByName('hinge').rotation.x<angle);
 a.sample(500,true);assert.ok(one.getObjectByName('hinge').rotation.x<-.9);a.removeMissing(new Set(['2']));assert.equal(a.size,1);lib.dispose();
});
test('continuous visible tasks use public kind/code and never require recipes',()=>{
 assert.equal(visualActivity({kind:'gather',code:'wood'}),'chop');assert.equal(visualActivity({kind:'gather',code:'stone'}),'mine');assert.equal(visualActivity({kind:'skin'}),'skin');assert.equal(visualActivity(),undefined);
});
