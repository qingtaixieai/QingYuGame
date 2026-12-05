import test from 'node:test';import assert from 'node:assert/strict';
import {EffectsTimeline,retreatPose} from '../frontend/src/features/render3d/vfx/EffectsTimeline.ts';
test('meteor damage and red flash start at impact, and repeated snapshots never restart them',()=>{
 const timeline=new EffectsTimeline(),feed={meteors:[{id:'m',cell:{q:1,r:0}}],numbers:[{id:'n',cell:{q:1,r:0},amount:7,heal:false,targetId:'enemy',meteorId:'m'}]};
 timeline.feed(feed,100);assert.equal(timeline.sample(859).numbers.length,0);assert.equal(timeline.sample(859).flashes.length,0);
 const impact=timeline.sample(860);assert.equal(impact.numbers.length,1);assert.equal(impact.flashes[0].id,'enemy');assert.equal(impact.numbers[0].age,0);
 timeline.feed(feed,900);assert.equal(timeline.sample(900).numbers[0].age,40);assert.equal(timeline.sample(1100).flashes.length,0);assert.equal(timeline.sample(2261).numbers.length,0);
 timeline.feed(feed,20000);assert.equal(timeline.sample(20000).numbers.length,0);
});
test('missing linked meteor and long background suspension never emit delayed stale damage',()=>{
 const timeline=new EffectsTimeline();timeline.feed({numbers:[{id:'lost',cell:{q:0,r:0},amount:8,heal:false,targetId:'enemy',meteorId:'absent'}]},0);assert.equal(timeline.sample(1700).numbers.length,0);
 const suspended=new EffectsTimeline();suspended.feed({meteors:[{id:'m',cell:{q:0,r:0}}],numbers:[{id:'n',cell:{q:0,r:0},amount:8,heal:false,meteorId:'m'}]},0);assert.equal(suspended.sample(20000).numbers.length,0);
});
test('reduced motion keeps impact feedback immediate; retreat uses original lift and alpha timing',()=>{
 const timeline=new EffectsTimeline();timeline.feed({meteors:[{id:'m',cell:{q:0,r:0}}],numbers:[{id:'n',cell:{q:0,r:0},amount:1,heal:false,meteorId:'m'}]},0);assert.equal(timeline.sample(0,true).numbers.length,1);
 assert.ok(retreatPose(0,0,false,false).y<0);assert.equal(retreatPose(500,0,false,false).opacity,.25);assert.equal(retreatPose(500,0,true,false).opacity,0);assert.ok(retreatPose(500,0,true,false).y<0);
 assert.equal(retreatPose(0,0,true,true).opacity,0);
});
