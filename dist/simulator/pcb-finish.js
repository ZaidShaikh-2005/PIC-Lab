import * as THREE from 'three';

/** Apply the shared dark-green PCB and laminate finish used by both board views. */
export function applyOriginalPCBFinish(root) {
  const pcb = root.getObjectByName('PCB');
  if (!pcb) return;

  pcb.traverse(object => {
    if (!object.isMesh) return;
    const name = object.material?.name;
    if (name === 'mat_27' || name === 'mat_28') {
      object.material = new THREE.MeshStandardMaterial({
        name: `${name}_original_green`,
        color: 0x234329,
        roughness: .72,
        metalness: .12,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      object.renderOrder = 0;
    } else if (name === 'mat_29') {
      object.material = new THREE.MeshStandardMaterial({
        name: 'pcb_laminate_edge',
        color: 0x3b4424,
        roughness: .82,
        metalness: .08,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
    } else if (name === 'mat_25' || name === 'mat_26') {
      object.renderOrder = 2;
    }
  });
}
