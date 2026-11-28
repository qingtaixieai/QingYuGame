import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from '../frontend/node_modules/typescript/lib/typescript.js';

const source = readFileSync(new URL('../frontend/src/components/buttonFeedback.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { ButtonPress, playButtonPress } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const press = new ButtonPress();
assert.equal(press.begin('Space', true), false, 'disabled cannot begin');
assert.equal(press.begin('Space', false, true), false, 'repeat cannot begin');
assert.equal(press.begin('Space', false), true);
assert.equal(press.begin('Space', false), false, 'held key must not replay sound');
assert.equal(press.begin('pointer:2', false), false, 'second input must not replay sound');
assert.equal(press.end('Enter'), false, 'unrelated release must not end press');
assert.equal(press.end('Space'), true);
assert.equal(press.begin('pointer:2', false), true);
press.cancel();
assert.equal(press.end('pointer:2'), false, 'cancel clears held state');
assert.equal(press.begin('Enter', false), true, 'input works after cancel');
press.cancel();
let contexts = 0;
let resumes = 0;
const tones = [];
const frequencies = [];
globalThis.window = { AudioContext: class {
  state = 'suspended'; currentTime = 1; destination = {};
  constructor() { contexts++; }
  resume() { resumes++; this.state = 'running'; return Promise.resolve(); }
  createOscillator() {
    return { frequency: { setValueAtTime: value => frequencies.push(value), exponentialRampToValueAtTime: value => frequencies.push(value) },
      connect() {}, disconnect() {}, start: time => tones.push(time), stop() {} };
  }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
} };
assert.equal(tones.length, 0, 'import must not start audio');
playButtonPress();
await Promise.resolve();
playButtonPress();
assert.equal(contexts, 1, 'all buttons share one audio context');
assert.equal(resumes, 1, 'first gesture unlocks audio');
assert.equal(tones.length, 2, 'each accepted press plays once');
assert.deepEqual(frequencies, [820, 490, 820, 490]);
delete globalThis.window;
assert.doesNotThrow(playButtonPress, 'audio unavailability must not block input');
console.log('button feedback: disabled, repeats, overlapping inputs, release and cancellation passed');
