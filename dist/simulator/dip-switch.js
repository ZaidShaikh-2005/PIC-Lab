import * as THREE from 'three';

const DIP_BANKS = [
  ['SW14', 8],
  ['SW20', 8],
  ['SW24', 5],
];

function makeLabelTexture(count) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d7434b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff4ec';
  ctx.font = 'bold 23px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(27, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('ON  ↑', 0, 0);
  ctx.restore();
  ctx.font = 'bold 23px Arial, sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i < count; i++) {
    const y = 64 + (i + .5) * (canvas.height - 128) / count;
    ctx.fillText(String(i + 1), 248, y);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeBank(scene, source, count) {
  source.updateWorldMatrix(true, false);
  const bounds = new THREE.Box3().setFromObject(source);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const alongX = size.x > size.z;
  const length = Math.max(size.x, size.z) * .965;
  const width = Math.min(size.x, size.z) * .95;
  const pitch = Math.min(.00254, length / (count - .75));
  const group = new THREE.Group();
  group.name = `${source.name}_realistic_dip`;
  group.userData.ref = source.name;
  group.position.set(center.x, bounds.min.y, center.z);
  if (alongX) group.rotation.y = Math.PI / 2;

  const boardSurface = Math.max(0, -bounds.min.y);
  const bodyBottom = boardSurface + .00015;
  const bodyHeight = Math.max(.0018, (bounds.max.y - bounds.min.y) * .56);
  const toggleHeight = Math.max(.00075, (bounds.max.y - bounds.min.y) * .18);
  const bodyLength = length * .965;
  const bodyWidth = width * .82;
  const black = new THREE.MeshStandardMaterial({ color: 0x242427, roughness: .72, metalness: .05 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd7434b, roughness: .62, metalness: .02 });
  const darkRed = new THREE.MeshStandardMaterial({ color: 0xa72b36, roughness: .72 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9b9ad, metalness: .72, roughness: .32 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: .54 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 1.04, .00038, bodyLength * 1.015), black);
  base.position.set(0, bodyBottom + .00019, 0);
  group.add(base);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyLength), red);
  shell.position.set(0, bodyBottom + bodyHeight / 2, 0);
  group.add(shell);
  const endA = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * .88, .00034, .00022), darkRed);
  const endB = endA.clone();
  endA.position.set(0, bodyBottom + bodyHeight * .52, -bodyLength / 2);
  endB.position.set(0, bodyBottom + bodyHeight * .52, bodyLength / 2);
  group.add(endA, endB);

  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyWidth * .96, bodyLength * .96),
    new THREE.MeshBasicMaterial({ map: makeLabelTexture(count), side: THREE.DoubleSide, toneMapped: false }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, bodyBottom + bodyHeight + .000006, 0);
  group.add(label);

  const toggleW = Math.min(pitch * .61, bodyWidth * .44);
  const toggleL = Math.min(pitch * .56, bodyLength / count * .62);
  const toggleY = bodyBottom + bodyHeight + toggleHeight / 2;
  const toggles = [];
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * pitch;
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(toggleW * 1.18, .00012, toggleL * 1.14),
      darkRed,
    );
    bezel.position.set(0, bodyBottom + bodyHeight + .00006, z);
    group.add(bezel);
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(toggleW, toggleHeight, toggleL),
      ivory,
    );
    lever.position.set(0, toggleY, z);
    lever.castShadow = true;
    group.add(lever);
    toggles.push(lever);
  }

  const pinPitch = Math.min(.00254, length / (count + .1));
  const pinX = bodyWidth * .56;
  const pinW = Math.max(.00024, width * .045);
  const pinH = Math.max(.0012, bodyBottom + .00015);
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * pinPitch;
    for (const x of [-pinX, pinX]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(pinW, pinH, pinW), metal);
      pin.position.set(x, pinH / 2, z);
      group.add(pin);
    }
  }

  group.userData.switchCount = count;
  group.userData.switches = toggles;
  group.userData.setState = bits => {
    for (let i = 0; i < toggles.length; i++) {
      const on = !!(bits & (1 << i));
      toggles[i].position.x = on ? -toggleW * .19 : toggleW * .19;
      toggles[i].userData.on = on;
    }
    group.userData.bits = bits & ((1 << count) - 1);
  };
  group.userData.setState(0);

  source.visible = false;
  group.traverse(object => {
    if (object.isMesh) object.userData.ref = source.name;
  });
  scene.add(group);
  return group;
}

/** Replace generic black DIP footprints with one consistent, physical switch-bank model. */
export function replaceDipSwitchModels(scene, objects) {
  const replacements = new Map();
  for (const [ref, count] of DIP_BANKS) {
    const source = objects.get(ref);
    if (!source) continue;
    const replacement = makeBank(scene, source, count);
    objects.set(ref, replacement);
    replacements.set(ref, replacement);
  }
  return replacements;
}
