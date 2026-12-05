import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults as legacy} from '../src/model.js';
import {eyeControlDefaults, expressionDefaults, presets} from '../src/project.ts';

class Control {
  attrs = {};
  events = {};
  dataset = {};
  classList = {add() {}, toggle() {}};
  value = '';
  addEventListener(name, listener) { this.events[name] = listener; }
  emit(name, fields = {}) {
    let prevented = false;
    this.events[name]?.({preventDefault() { prevented = true; }, ...fields});
    return prevented;
  }
  click() { return this.onclick?.(); }
  setAttribute(k, v) { this.attrs[k] = v; }
}

test('legacy autosave migrates, editing queues a saved history step, and keyboard shortcuts respect text fields', async () => {
  const elements = new Map();
  const el = id => {
    if (!elements.has(id)) elements.set(id, new Control());
    return elements.get(id);
  };
  const pose = Object.assign(new Control(), {dataset: {pose:'wave'}});
  const pilot = Object.assign(new Control(), {dataset: {preset:'pilot'}});
  const win = new Control(), downloadNames = [];
  const old = JSON.stringify({...legacy, name: 'Original character', hair: 'bob'});
  const store = new Map([['kata-persona-v1', old]]);
  let denyWrite = false, rendered, frame;
  const document = {
    activeElement: null,
    getElementById: el, querySelector: el,
    querySelectorAll(s) { return s === '[data-pose]' ? [pose] : s === '[data-preset]' ? [pilot] : []; },
    createElement() { return {click() { downloadNames.push(this.download); }}; },
  };
  Object.assign(globalThis, {
    document, window: win, location: {search: ''},
    previewFixture: {
      info: {mode:'webgl'}, triangleCount: 123,
      update() {}, render(yaw, focus) { rendered = {yaw, focus}; },
    },
    localStorage: {
      getItem(k) { return store.get(k) ?? null; },
      setItem(k,v) { if (denyWrite) throw Error('storage denied'); store.set(k,v); },
    },
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() {}, ResizeObserver: class {observe() {}}, setTimeout: () => 1,
  });

  await import('../src/app.ts');
  await new Promise(setImmediate);
  const read = () => JSON.parse(store.get('kata-persona-v2'));
  assert.equal(read().name, 'Original character');
  assert.equal(read().hair, 'crop');
  assert.equal(read().legacySource.hair, 'bob');
  assert.equal(store.get('kata-persona-v1'), old);
  assert.equal(el('legacy-notice').hidden, false);
  assert.match(el('status').textContent, /converted approximately/);
  assert.equal(el('stage').dataset.mode, 'webgl');

  el('focus-face').click();
  frame();
  assert.equal(rendered.focus, 'face');
  assert.equal(el('focus-body').attrs['aria-pressed'], 'false');
  assert.equal(el('focus-face').attrs['aria-pressed'], 'true');
  assert.equal(el('stage').emit('keydown', {key:'Home'}), false);
  const yaw = read().yaw;
  assert.equal(el('stage').emit('keydown', {key:'ArrowLeft'}), true);
  assert.ok(Math.abs(read().yaw - (yaw - .1)) < 1e-10);
  assert.equal(el('stage').emit('keydown', {key:'ArrowRight'}), true);
  assert.ok(Math.abs(read().yaw - yaw) < 1e-10);
  el('stage').emit('pointermove', {clientX:120});
  frame();
  assert.ok(Math.abs(rendered.yaw - yaw) < 1e-10);

  pilot.click();
  assert.equal(read().name, presets.pilot.name);
  assert.ok(Math.abs(read().yaw - yaw) < 1e-10);
  assert.equal(pilot.attrs['aria-pressed'], 'true');
  pose.click();
  assert.equal(read().pose, 'wave');
  assert.equal(pose.attrs['aria-pressed'], 'true');
  assert.equal(pilot.attrs['aria-pressed'], 'false');

  el('blinkLeft').value = '.9';
  el('blinkLeft').emit('input');
  assert.notEqual(read().blinkLeft, .9);
  el('blinkLeft').emit('change');
  assert.equal(read().blinkLeft, .9);
  el('reset-eyes').click();
  assert.equal(read().blinkLeft, eyeControlDefaults.blinkLeft);
  el('smile').value = '.8';
  el('smile').emit('input');
  el('smile').emit('change');
  assert.equal(read().smile, .8);
  el('reset-expressions').click();
  assert.equal(read().smile, expressionDefaults.smile);
  el('eyeColor').value = '#123abc';
  el('eyeColor').emit('input');
  assert.notEqual(read().eyeColor, '#123abc');
  el('eyeColor').emit('change');
  assert.equal(read().eyeColor, '#123abc');
  el('hair').value = 'crop';
  el('hair').emit('change');
  assert.equal(read().hair, 'crop');

  el('name').value = '   ';
  el('name').emit('change');
  assert.equal(read().name, 'Untitled');
  document.activeElement = {tagName: 'INPUT'};
  assert.equal(win.emit('keydown', {key:'z', ctrlKey:true}), false);
  assert.equal(read().name, 'Untitled');
  document.activeElement = null;
  assert.equal(win.emit('keydown', {key:'z', metaKey:true}), true);
  assert.equal(read().name, presets.pilot.name);
  assert.equal(win.emit('keydown', {key:'Z', ctrlKey:true, shiftKey:true}), true);
  assert.equal(read().name, 'Untitled');

  denyWrite = true;
  el('name').value = 'Unsaved edit';
  el('name').emit('change');
  assert.equal(read().name, 'Untitled');
  assert.match(el('status').textContent, /storage is unavailable/);
  assert.equal(win.emit('keydown', {key:'s', ctrlKey:true}), true);
  assert.deepEqual(downloadNames, ['Unsaved-edit.persona']);
});
