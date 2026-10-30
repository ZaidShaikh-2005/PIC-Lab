import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { replaceDipSwitchModels } from '../dist/simulator/dip-switch.js';
import { applyOriginalPCBFinish } from '../dist/simulator/pcb-finish.js';

globalThis.document = {
  createElement() {
    return {
      width: 0,
      height: 0,
      getContext() {
        return { fillRect() {}, fillText() {}, save() {}, restore() {}, translate() {}, rotate() {} };
      },
    };
  },
};

test('both board views receive correctly sized interactive DIP replacements', () => {
  const scene = new THREE.Scene();
  const objects = new Map();
  for (const [ref, dimensions] of [
    ['SW14', [.008, .007, .019]],
    ['SW20', [.019, .007, .008]],
    ['SW24', [.013, .007, .008]],
  ]) {
    const source = new THREE.Group();
    source.name = ref;
    source.add(new THREE.Mesh(new THREE.BoxGeometry(...dimensions)));
    scene.add(source);
    objects.set(ref, source);
  }

  const replacements = replaceDipSwitchModels(scene, objects);
  assert.deepEqual([...replacements.keys()], ['SW14', 'SW20', 'SW24']);
  for (const [ref, count] of [['SW14', 8], ['SW20', 8], ['SW24', 5]]) {
    const replacement = replacements.get(ref);
    assert.equal(objects.get(ref), replacement);
    assert.equal(replacement.userData.switchCount, count);
    assert.equal(replacement.userData.switches.length, count);
    assert.equal(replacement.userData.bits, 0);
    replacement.userData.setState(5);
    assert.equal(replacement.userData.bits, 5 & ((1 << count) - 1));
    assert.equal(replacement.userData.switches[0].userData.on, true);
    assert.equal(replacement.userData.switches[1].userData.on, false);
    assert.equal(replacement.userData.switches[2].userData.on, true);
  }
  assert.equal(scene.getObjectByName('SW20').visible, false);
});

test('shared PCB finish keeps the explorer and simulator material palette identical and lit', () => {
  const root = new THREE.Group();
  const pcb = new THREE.Group();
  pcb.name = 'PCB';
  root.add(pcb);
  const surface = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ name: 'mat_27' }));
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ name: 'mat_29' }));
  const silkscreen = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ name: 'mat_25' }));
  pcb.add(surface, edge, silkscreen);

  applyOriginalPCBFinish(root);
  assert.ok(surface.material instanceof THREE.MeshStandardMaterial);
  assert.equal(surface.material.color.getHex(), 0x234329);
  assert.ok(edge.material instanceof THREE.MeshStandardMaterial);
  assert.equal(edge.material.color.getHex(), 0x3b4424);
  assert.equal(silkscreen.renderOrder, 2);
});
